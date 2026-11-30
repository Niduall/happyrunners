import { useEffect, useState, type ReactNode } from 'react'
import {
  AlertTriangle,
  Bell,
  Download,
  Share,
  Smartphone,
} from 'lucide-react'
import { Button } from './ui/Button'
import { useAuth } from '../hooks/useAuth'
import { useInstallPrompt } from '../hooks/useInstallPrompt'
import { usePushState } from '../hooks/usePushNotifications'
import { isStandalone } from '../services/push'
import { isPushOptedOut } from '../services/pushDevice'
import {
  readPushAdoption,
  registerPushInstallation,
  shouldShowPushAdoption,
  snoozePushAdoption,
  type PushAdoptionState,
} from '../services/pushAdoption'

/**
 * Carte d'accueil pour installer l'app puis activer les notifications.
 *
 * Deux temps, dans cet ordre :
 * 1. installer — vrai bouton natif sur Android/ordinateur, étapes Safari sur
 *    iPhone (Apple n'expose aucun déclencheur) ;
 * 2. activer — une fois l'app installée (ou quand l'installation n'est pas
 *    nécessaire), un clic demande la permission.
 *
 * « Plus tard » masque la carte une semaine ; trois refus l'arrêtent.
 * L'installation rouvre droit à un seul rappel, celui de l'activation.
 */
export function PushAdoptionCard() {
  const { isAuthenticated } = useAuth()
  const push = usePushState()
  const install = useInstallPrompt()
  const [adoption, setAdoption] = useState<PushAdoptionState>(readPushAdoption)
  const [installing, setInstalling] = useState(false)

  const installed = isStandalone() || install.installed

  useEffect(() => {
    if (!installed) return
    setAdoption(registerPushInstallation(true))
  }, [installed])

  if (!isAuthenticated) return null

  // Un retrait explicite depuis le menu n'est pas un oubli : la carte ne
  // relance pas quelqu'un qui a déjà dit non sur cet appareil.
  if (isPushOptedOut()) return null

  // Rien à proposer : pas de support, pas de configuration, déjà abonné, ou
  // état encore en cours de lecture.
  if (
    push.status === 'loading' ||
    push.status === 'unsupported' ||
    push.status === 'unconfigured' ||
    push.status === 'subscribed'
  ) {
    return null
  }

  if (!shouldShowPushAdoption(adoption)) return null

  const later = () => setAdoption(snoozePushAdoption())

  const handleInstall = async () => {
    setInstalling(true)
    try {
      const outcome = await install.promptInstall()
      if (outcome === 'accepted') {
        setAdoption(registerPushInstallation(true))
      }
    } finally {
      setInstalling(false)
    }
  }

  const iosNeedsInstall = push.status === 'needs-install'
  const canInstallNow = !installed && install.canInstall

  if (push.status === 'denied') {
    return (
      <Shell
        icon={<AlertTriangle className="h-5 w-5 text-amber-600" aria-hidden="true" />}
        title="Les notifications sont bloquées"
        onLater={later}
      >
        <p className="mt-1 text-sm text-gray-600">
          Autorise-les dans les réglages du navigateur pour HappyRunners, puis
          reviens sur cette page.
        </p>
      </Shell>
    )
  }

  if (iosNeedsInstall || canInstallNow) {
    return (
      <Shell
        icon={
          iosNeedsInstall ? (
            <Smartphone className="h-5 w-5 text-accent" aria-hidden="true" />
          ) : (
            <Download className="h-5 w-5 text-accent" aria-hidden="true" />
          )
        }
        title={
          iosNeedsInstall
            ? 'Installe l’app pour recevoir les notifications'
            : 'Installe l’app HappyRunners'
        }
        action={
          canInstallNow ? (
            <Button
              variant="accent"
              size="sm"
              onClick={() => void handleInstall()}
              disabled={installing}
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              {installing ? 'Installation…' : 'Installer l’app'}
            </Button>
          ) : undefined
        }
        onLater={later}
      >
        {iosNeedsInstall ? (
          <>
            <p className="mt-1 text-sm text-gray-600">
              Apple ne permet les notifications qu’aux applications ajoutées à
              l’écran d’accueil.
            </p>
            <ol className="mt-3 space-y-2 text-sm text-gray-700">
              <li className="flex gap-2">
                <Share className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                <span>
                  Ouvre le menu <strong>Partager</strong> de Safari.
                </span>
              </li>
              <li className="flex gap-2">
                <StepNumber value={2} />
                <span>
                  Choisis <strong>Sur l’écran d’accueil</strong>.
                </span>
              </li>
              <li className="flex gap-2">
                <StepNumber value={3} />
                <span>
                  Ouvre HappyRunners depuis l’icône, puis active les
                  notifications.
                </span>
              </li>
            </ol>
          </>
        ) : (
          <p className="mt-1 text-sm text-gray-600">
            Un accès direct depuis l’écran d’accueil, puis les notifications en
            un geste.
          </p>
        )}
      </Shell>
    )
  }

  if (push.status === 'available') {
    return (
      <Shell
        icon={<Bell className="h-5 w-5 text-accent" aria-hidden="true" />}
        title="Active les notifications"
        action={
          <Button
            variant="accent"
            size="sm"
            onClick={() => void push.enable()}
            disabled={push.saving}
          >
            <Bell className="h-4 w-4" aria-hidden="true" />
            {push.saving ? 'Activation…' : 'Activer les notifications'}
          </Button>
        }
        onLater={later}
      >
        <p className="mt-1 text-sm text-gray-600">
          Sois prévenu des nouveaux messages et du rappel du mardi, même quand
          l’app est fermée.
        </p>
        {push.error && (
          <p role="alert" className="mt-2 text-sm text-red-700">
            {push.error}
          </p>
        )}
      </Shell>
    )
  }

  return null
}

function StepNumber({ value }: { value: number }) {
  return (
    <span
      aria-hidden="true"
      className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-accent/10 text-[11px] font-semibold text-accent"
    >
      {value}
    </span>
  )
}

function Shell({
  icon,
  title,
  action,
  onLater,
  children,
}: {
  icon: ReactNode
  title: string
  action?: ReactNode
  onLater: () => void
  children: ReactNode
}) {
  return (
    <div className="rounded-xl border border-accent/20 bg-accent-light p-4 shadow-sm">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 shrink-0">{icon}</span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-gray-900">{title}</p>
          {children}
          <div className="mt-3 flex flex-wrap gap-2">
            {action}
            <Button variant="ghost" size="sm" onClick={onLater}>
              Plus tard
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
