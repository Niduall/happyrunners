import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react'
import { useAuth } from './useAuth'
import {
  getNotificationPreferences,
  saveNotificationPreferences,
  savePushSubscription,
  deletePushSubscription,
} from '../services/supabaseService'
import {
  getCurrentSubscription,
  isPushConfigured,
  isPushSupported,
  needsInstallForPush,
  permissionState,
  subscribeToPush,
  unsubscribeFromPush,
} from '../services/push'
import { syncDeviceSubscription } from '../services/pushSync'
import {
  clearPushConfig,
  currentPushConfig,
  savePushConfig,
} from '../services/pushConfigStore'
import {
  clearPushDeviceUser,
  clearPushOptOut,
  markPushDeviceUser,
  markPushOptedOut,
} from '../services/pushDevice'
import type { NotificationPreferences } from '../types/supabase'

/**
 * `needs-install` : iPhone dans Safari, où Apple refuse le push tant que
 * l'app n'est pas sur l'écran d'accueil.
 */
export type PushStatus =
  | 'loading'
  | 'unsupported'
  | 'unconfigured'
  | 'needs-install'
  | 'denied'
  | 'subscribed'
  | 'available'

const DEFAULT_PREFERENCES: NotificationPreferences = {
  messages: true,
  runReminder: true,
}

async function resolveStatus(): Promise<PushStatus> {
  if (!isPushSupported()) return 'unsupported'
  if (!isPushConfigured()) return 'unconfigured'
  if (needsInstallForPush()) return 'needs-install'
  if (permissionState() === 'denied') return 'denied'

  const subscription = await getCurrentSubscription()
  return subscription ? 'subscribed' : 'available'
}

/**
 * Abonnement push de l'appareil + préférences de la personne.
 *
 * L'abonnement est par appareil ; les préférences (messages, rappel) sont par
 * personne et vivent en base. L'activation doit partir d'un clic : iOS exige
 * un geste pour la demande de permission.
 *
 * À chaque ouverture, `syncDeviceSubscription` réaligne la base sur
 * l'abonnement réel du navigateur : un abonnement évincé est recréé et
 * réenregistré sans que la personne ait à y penser.
 */
export function usePushNotifications(userNumber: number | null) {
  const [status, setStatus] = useState<PushStatus>('loading')
  const [preferences, setPreferences] =
    useState<NotificationPreferences>(DEFAULT_PREFERENCES)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false

    void (async () => {
      if (userNumber) {
        try {
          await syncDeviceSubscription(userNumber)
        } catch (err) {
          // Une resynchronisation ratée ne doit pas empêcher l'écran de
          // s'afficher : l'état réel sera relu juste après.
          console.warn('[PUSH] Synchronisation impossible:', err)
        }
      }

      if (cancelled) return
      const next = await resolveStatus()
      if (cancelled) return
      setStatus(next)

      if (!userNumber) return
      try {
        const saved = await getNotificationPreferences(userNumber)
        if (!cancelled) setPreferences(saved)
      } catch {
        // Valeurs par défaut : on n'empêche pas l'écran de s'afficher.
      }
    })()

    return () => {
      cancelled = true
    }
  }, [userNumber])

  const enable = useCallback(async () => {
    if (!userNumber) return
    setSaving(true)
    setError('')
    try {
      const record = await subscribeToPush()
      await savePushSubscription(userNumber, record)
      await savePushConfig(currentPushConfig(userNumber))
      clearPushOptOut()
      markPushDeviceUser(userNumber)
      setStatus('subscribed')
    } catch (err) {
      if (err instanceof Error && err.message === 'Permission refusée') {
        setStatus('denied')
        setError(
          'Le navigateur a refusé les notifications. Autorise-les dans ses réglages, puis réessaie.'
        )
      } else {
        console.error('[PUSH] Erreur activation:', err)
        setError(
          err instanceof Error
            ? err.message
            : 'Impossible d’activer les notifications.'
        )
      }
    } finally {
      setSaving(false)
    }
  }, [userNumber])

  const disable = useCallback(async () => {
    setSaving(true)
    setError('')
    try {
      const endpoint = await unsubscribeFromPush()
      // Le navigateur est déjà désabonné : on ne bloque pas là-dessus. Un
      // envoi vers une ligne restée en base recevra 410 et sera nettoyé.
      if (endpoint) {
        await deletePushSubscription(endpoint).catch(() => {})
      }
      // Mémorise le retrait : la resynchronisation du prochain démarrage ne
      // doit pas recréer ce que la personne vient de couper.
      markPushOptedOut()
      clearPushDeviceUser()
      await clearPushConfig()
      setStatus('available')
    } catch (err) {
      console.error('[PUSH] Erreur désactivation:', err)
      setError('Impossible de désactiver les notifications sur cet appareil.')
    } finally {
      setSaving(false)
    }
  }, [])

  const setPreference = useCallback(
    async (key: keyof NotificationPreferences, value: boolean) => {
      if (!userNumber) return

      const previous = preferences
      const next = { ...preferences, [key]: value }
      setPreferences(next)
      setSaving(true)
      setError('')

      try {
        await saveNotificationPreferences(userNumber, next)
      } catch (err) {
        console.error('[PUSH] Erreur enregistrement du réglage:', err)
        setPreferences(previous)
        setError('Impossible d’enregistrer ce réglage. Réessaie.')
      } finally {
        setSaving(false)
      }
    },
    [userNumber, preferences]
  )

  return {
    status,
    preferences,
    saving,
    error,
    enable,
    disable,
    setPreference,
  }
}

export type PushNotificationsState = ReturnType<typeof usePushNotifications>

/**
 * État neutre hors `PushProvider`.
 *
 * Les écrans montés isolément dans les tests (accueil, menu) ne doivent pas
 * échouer faute de provider : ils n'affichent simplement aucune carte
 * d'adoption. En production, `PushProvider` est monté à la racine.
 */
const DISABLED_PUSH: PushNotificationsState = {
  status: 'loading',
  preferences: DEFAULT_PREFERENCES,
  saving: false,
  error: '',
  enable: async () => {},
  disable: async () => {},
  setPreference: async () => {},
}

const PushContext = createContext<PushNotificationsState | null>(null)

/**
 * Un seul abonnement pour toute l'application.
 *
 * La carte d'adoption de l'accueil et le menu du profil lisent le même état :
 * activer depuis l'un met l'autre à jour sans rechargement, et la
 * resynchronisation de l'appareil ne part qu'une fois.
 */
export function PushProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const push = usePushNotifications(user?.id ?? null)
  return <PushContext.Provider value={push}>{children}</PushContext.Provider>
}

/** État partagé des notifications (voir `PushProvider`). */
export function usePushState(): PushNotificationsState {
  return useContext(PushContext) ?? DISABLED_PUSH
}
