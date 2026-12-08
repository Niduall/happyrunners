import { NavLink, useLocation } from 'react-router-dom'
import { House, History, Trophy, MessageCircle } from 'lucide-react'
import { useAuth } from '../hooks/useAuth'
import { useUnreadMessages } from '../hooks/useUnreadMessages'
import { useChatComposerActive } from '../hooks/useChatComposerActive'
import { cn } from '../lib/utils'

/**
 * Destinations principales de l'application. Elles vivaient dans le menu du
 * compte ; une barre basse les rend accessibles en un tap, sans ouvrir de
 * menu. Les pages d'outils (`/parcours`, `/admin`) gardent leur retour dédié
 * et ne font pas partie de la barre.
 */
const NAV_ITEMS = [
  { to: '/', label: 'Accueil', icon: House, end: true },
  { to: '/historique', label: 'Historique', icon: History, end: false },
  { to: '/ligue', label: 'Ligue', icon: Trophy, end: false },
  { to: '/messages', label: 'Messages', icon: MessageCircle, end: false },
] as const

const NAV_PATHS: readonly string[] = NAV_ITEMS.map((item) => item.to)

/**
 * Navigation principale, fixée en bas de l'écran.
 *
 * Elle n'existe que pour une personne connectée et sur les quatre pages
 * concernées : sur la connexion ou une page d'outil, elle n'aurait rien à
 * proposer. Le badge des messages remplace l'ancienne icône de l'en-tête, pour
 * ne pas dupliquer l'entrée ni le comptage.
 */
export function BottomNav() {
  const { isAuthenticated, user } = useAuth()
  const { pathname } = useLocation()
  const unread = useUnreadMessages(isAuthenticated, user?.id ?? null)
  // Pendant la saisie dans le chat, la barre fixée en bas remontait au-dessus
  // du clavier et recouvrait le composeur. Elle s'efface le temps d'écrire.
  const composing = useChatComposerActive()
  // Le chat ouvert vaut lecture : la pastille s'éteint dès l'arrivée sur la
  // page, sans attendre le chargement ni le prochain sondage.
  const onMessages = pathname === '/messages'

  if (!isAuthenticated || !NAV_PATHS.includes(pathname) || composing) return null

  return (
    <nav
      aria-label="Navigation principale"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-gray-200 bg-white pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="mx-auto flex max-w-3xl">
        {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => {
          const hasBadge = to === '/messages' && unread > 0 && !onMessages
          return (
            <li key={to} className="flex-1">
              <NavLink
                to={to}
                end={end}
                aria-label={
                  hasBadge
                    ? `Messages, ${unread} non lu${unread > 1 ? 's' : ''}`
                    : undefined
                }
                className={({ isActive }) =>
                  cn(
                    'relative flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent',
                    isActive
                      ? 'font-medium text-primary'
                      : 'text-gray-500 hover:text-gray-700'
                  )
                }
              >
                <span className="relative flex items-center justify-center">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                  {hasBadge && (
                    <span
                      aria-hidden="true"
                      className="absolute -right-2.5 -top-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-error px-1 text-xs font-semibold text-white"
                    >
                      {unread > 99 ? '99+' : unread}
                    </span>
                  )}
                </span>
                <span>{label}</span>
              </NavLink>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
