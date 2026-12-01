import { createContext, useContext, useMemo, useState, useEffect, useCallback, type ReactNode } from 'react'
import { getUser, setUser as setUserStorage, clearUser, type User } from '../services/storage'
import {
  getUserProfile,
  createUserProfile as createProfileInDb,
  updateUserProfile,
  findProfileByName,
  touchLastSeen,
} from '../services/supabaseService'
import { hashPin } from '../services/pin'
import { forgetDevice, isDeviceTrusted, trustDevice } from '../services/pinTrust'
import { isAdminLockEnabled } from '../services/adminCode'
import { recordVisit, shouldRecordVisit } from '../services/lastSeen'
import type { ProfileIdentity, UserIdentity } from '../types'

export type { User }

export type AuthMode = 'loading' | 'first_login' | 'pin_verification' | 'authenticated'

/** Identité en attente de vérification du PIN — voir `UserIdentity`. */
export type PendingUser = UserIdentity

export interface AuthState {
  user: User | null
  mode: AuthMode
  pendingUser: PendingUser | null
  loading: boolean
  isAuthenticated: boolean
  isFirstLogin: boolean
  needsPin: boolean
  createUserProfile: (firstName: string, lastName: string, pin?: string) => Promise<boolean>
  /**
   * Un profil existe-t-il déjà pour ce nom ?
   * Permet d'afficher l'écran de création (avec PIN) AVANT d'écrire en base.
   *
   * Contrat des méthodes booléennes (`profileExists`, `verifyUserPin`,
   * `setPin`, `clearPin`) : `false` = refus métier (nom inconnu, PIN
   * incorrect…), jamais une panne. Une erreur réseau/base est levée pour
   * que l'interface affiche un message distinct.
   */
  profileExists: (firstName: string, lastName: string) => Promise<boolean>
  /** Vérifie le PIN. `false` = PIN incorrect ; une panne lève une exception. */
  verifyUserPin: (pin: string) => Promise<boolean>
  updateName: (firstName: string, lastName: string) => Promise<boolean>
  /**
   * Ajoute un PIN, ou le change si `currentPin` est fourni.
   * `false` = refus métier (ancien PIN incorrect…) ; une panne lève.
   */
  setPin: (newPin: string, currentPin?: string) => Promise<boolean>
  /**
   * Retire le PIN (nécessite le PIN actuel).
   * `false` = refus métier ; une panne lève une exception.
   */
  clearPin: (currentPin: string) => Promise<boolean>
  /** Le verrou admin est-il configuré ? (sinon aucun cadenas affiché) */
  adminLockEnabled: boolean
  /** Revient à l'écran d'identité (utile pour « changer de nom ») */
  resetToIdentity: () => void
  logout: () => void
}

const AuthContext = createContext<AuthState | null>(null)

/** Profil base (snake_case) → identité application (camelCase). */
function identityOf(profile: ProfileIdentity): UserIdentity {
  return {
    userNumber: profile.user_number,
    firstName: profile.first_name,
    lastName: profile.last_name,
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [mode, setMode] = useState<AuthMode>('loading')
  const [pendingUser, setPendingUser] = useState<PendingUser | null>(null)

  const connect = useCallback(
    (profile: ProfileIdentity) => {
      const { userNumber, firstName, lastName } = identityOf(profile)
      const localUser: User = {
        id: userNumber,
        firstName,
        lastName,
        name: `${firstName} ${lastName}`.trim(),
      }
      setUserStorage(localUser)
      setUser(localUser)
      setPendingUser(null)
      setMode('authenticated')
    },
    []
  )

  const requestPin = useCallback(
    (profile: ProfileIdentity) => {
      setPendingUser(identityOf(profile))
      setMode('pin_verification')
    },
    []
  )

  // Résolution au mount
  useEffect(() => {
    const stored = getUser()
    if (!stored) {
      setMode('first_login')
      return
    }

    let cancelled = false

    const resolve = async () => {
      try {
        const profile = await getUserProfile(stored.id)
        if (cancelled) return
        if (!profile) {
          // Le profil a été supprimé entre-temps
          setMode('first_login')
          return
        }
        if (profile.pin_hash) {
          // Appareil déjà vérifié récemment : ne pas redemander le PIN à
          // chaque ouverture. Au-delà de 30 jours, on le redemande.
          if (isDeviceTrusted(profile.user_number)) {
            connect(profile)
          } else {
            requestPin(profile)
          }
        } else {
          connect(profile)
        }
      } catch (err) {
        console.error('[AUTH] Erreur lecture profil, fallback local:', err)
        if (!cancelled) {
          // Hors ligne : on laisse l'utilisateur passer avec le cache local.
          // ⚠️ Sauf si l'erreur vient d'un user_number invalide (cache d'avant
          // la migration) : dans ce cas on invalide le cache pour ne pas
          // connecter quelqu'un avec un identifiantfantôme.
          const isInvalidNumber =
            err &&
            typeof err === 'object' &&
            'code' in err &&
            (err as { code?: string }).code === '22P02'

          if (isInvalidNumber) {
            clearUser()
            setUser(null)
            setMode('first_login')
          } else {
            setUser(stored)
            setMode('authenticated')
          }
        }
      }
    }

    void resolve()
    return () => {
      cancelled = true
    }
  }, [connect, requestPin])

  /**
   * Trace de passage : au plus une écriture par jour et par appareil.
   *
   * Sert à masquer les profils dormants sur l'accueil. On n'écrit qu'après
   * coup et sans bloquer l'interface ; un échec (hors ligne) sera retenté à
   * la prochaine ouverture puisque le repère local n'est pas posé.
   */
  useEffect(() => {
    if (mode !== 'authenticated' || !user) return

    const userNumber = user.id
    if (!shouldRecordVisit(userNumber)) return

    void touchLastSeen(userNumber)
      .then(() => recordVisit(userNumber))
      .catch(() => {
        // Hors ligne ou base indisponible : rien à signaler à la personne.
      })
  }, [mode, user])

  /**
   * Création ou reconnexion par nom.
   *
   * - Profil existant sans PIN → connexion directe
   * - Profil existant AVEC PIN → bascule en vérification
   * - Aucun profil → création, la base attribue le user_number
   */
  const createUserProfile = useCallback(
    async (firstName: string, lastName: string, pin?: string): Promise<boolean> => {
      const trimmedFirst = firstName.trim()
      const trimmedLast = lastName.trim()

      try {
        const existing = await findProfileByName(trimmedFirst, trimmedLast)

        if (existing) {
          if (existing.pin_hash) {
            requestPin(existing)
            return false
          }
          connect(existing)
          return true
        }

        // Nouveau profil → la base attribue user_number
        const created = await createProfileInDb({
          first_name: trimmedFirst,
          last_name: trimmedLast,
          pin_hash: pin ? hashPin(pin) : null,
        })
        // Le PIN vient d'être choisi sur cet appareil : on le mémorise.
        if (pin) trustDevice(created.user_number)
        connect(created)
        return true
      } catch (err) {
        console.error('[AUTH] Erreur création/lecture profil:', err)
        throw err
      }
    },
    [connect, requestPin]
  )

  const profileExists = useCallback(
    async (firstName: string, lastName: string): Promise<boolean> => {
      const first = firstName.trim()
      const last = lastName.trim()
      if (!first || !last) return false

      try {
        const existing = await findProfileByName(first, last)
        return !!existing
      } catch (err) {
        console.error('[AUTH] Erreur recherche profil:', err)
        throw err
      }
    },
    []
  )

  const verifyUserPin = useCallback(
    async (pin: string): Promise<boolean> => {
      if (!pendingUser) return false

      try {
        const profile = await getUserProfile(pendingUser.userNumber)
        if (!profile) {
          setMode('first_login')
          return false
        }

        if (!profile.pin_hash || profile.pin_hash === hashPin(pin)) {
          // Le PIN vient d'être prouvé : cet appareil n'aura plus à le
          // redemander avant 30 jours (ou une déconnexion).
          trustDevice(profile.user_number)
          connect(profile)
          return true
        }
        return false
      } catch (err) {
        console.error('[AUTH] Erreur vérification PIN:', err)
        throw err
      }
    },
    [pendingUser, connect]
  )

  /**
   * Change le nom sans toucher à l'identifiant.
   * Comme user_number est indépendant du nom, les votes, le PIN et
   * l'historique restent attachés à la bonne personne.
   */
  const updateName = useCallback(
    async (firstName: string, lastName: string): Promise<boolean> => {
      if (!user) return false
      const trimmedFirst = firstName.trim()
      const trimmedLast = lastName.trim()
      if (!trimmedFirst || !trimmedLast) return false

      try {
        const updated = await updateUserProfile(user.id, {
          first_name: trimmedFirst,
          last_name: trimmedLast,
        })
        connect(updated)
        return true
      } catch (err) {
        console.error('[AUTH] Erreur changement de nom:', err)
        throw err
      }
    },
    [user, connect]
  )

  /**
   * Ajoute un PIN, ou le remplace si `currentPin` est fourni.
   *
   * - Profil sans PIN → ajout direct
   * - Profil avec PIN → l'ancien doit être correct, sinon false
   */
  const setPin = useCallback(
    async (newPin: string, currentPin?: string): Promise<boolean> => {
      if (!user) return false

      try {
        const profile = await getUserProfile(user.id)
        if (!profile) return false

        // PIN existant : on exige l'ancien avant de le changer
        if (profile.pin_hash && (!currentPin || profile.pin_hash !== hashPin(currentPin))) {
          return false
        }

        await updateUserProfile(user.id, { pin_hash: hashPin(newPin) })
        // Le PIN vient d'être prouvé (ou choisi) sur cet appareil.
        trustDevice(user.id)
        return true
      } catch (err) {
        console.error('[AUTH] Erreur changement de PIN:', err)
        throw err
      }
    },
    [user]
  )

  /** Retire le PIN du profil (l'ancien PIN est exigé) */
  const clearPin = useCallback(
    async (currentPin: string): Promise<boolean> => {
      if (!user) return false

      try {
        const profile = await getUserProfile(user.id)
        if (!profile || !profile.pin_hash) return false
        if (profile.pin_hash !== hashPin(currentPin)) return false

        await updateUserProfile(user.id, { pin_hash: null })
        return true
      } catch (err) {
        console.error('[AUTH] Erreur suppression du PIN:', err)
        throw err
      }
    },
    [user]
  )

  /** Revient à l'écran d'identité — pour « Changer de nom » */
  const resetToIdentity = useCallback(() => {
    setPendingUser(null)
    setMode('first_login')
  }, [])

  const logout = useCallback(() => {
    clearUser()
    // Se déconnecter, c'est aussi retirer la confiance : sur un appareil
    // partagé, la personne suivante devra saisir son PIN.
    forgetDevice()
    setUser(null)
    setPendingUser(null)
    setMode('first_login')
    // Aucun verrou admin à nettoyer ici : il appartient à la page de gestion
    // des parcours, qui l'oublie en se démontant, et qui se reverrouille si
    // l'identité change (voir ParcoursList).
  }, [])

  const value = useMemo<AuthState>(
    () => ({
      user,
      mode,
      pendingUser,
      loading: mode === 'loading',
      isAuthenticated: mode === 'authenticated',
      isFirstLogin: mode === 'first_login',
      needsPin: mode === 'pin_verification',
      createUserProfile,
      profileExists,
      verifyUserPin,
      updateName,
      setPin,
      clearPin,
      adminLockEnabled: isAdminLockEnabled(),
      resetToIdentity,
      logout,
    }),
    [
      user,
      mode,
      pendingUser,
      createUserProfile,
      profileExists,
      verifyUserPin,
      updateName,
      setPin,
      clearPin,
      resetToIdentity,
      logout,
    ]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth doit être utilisé dans un <AuthProvider>')
  }
  return ctx
}
