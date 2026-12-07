import { useEffect, useState } from 'react'
import { Sparkles, ChevronRight, X } from 'lucide-react'
import { WHATS_NEW } from '../config/whatsNew'
import { hasUnreadNews, markNewsRead } from '../services/whatsNew'
import { Button } from './ui/Button'

/**
 * Bandeau « Nouveautés » de l'accueil.
 *
 * Il n'apparaît que si la version courante n'a pas encore été lue sur cet
 * appareil. L'ouvrir marque le lot comme lu : le bandeau disparaît, la page
 * n'est pas alourdie durablement. Il vit au-dessus des autres cartes, une
 * seule fois par déploiement.
 */
export function WhatsNew() {
  const [unread, setUnread] = useState(hasUnreadNews)
  const [open, setOpen] = useState(false)

  // Échap ferme la modale, comme les autres.
  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  if (!unread && !open) return null

  const openNews = () => {
    setOpen(true)
    setUnread(false)
    markNewsRead()
  }

  return (
    <>
      {unread && (
        <button
          type="button"
          onClick={openNews}
          className="flex w-full items-center gap-3 rounded-xl border border-accent/20 bg-accent-light px-4 py-3 text-left transition-colors hover:bg-accent/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <Sparkles className="h-5 w-5 shrink-0 text-accent" aria-hidden="true" />
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-2">
              <span className="text-sm font-medium text-gray-900">Nouveautés</span>
              <span className="rounded-full bg-accent px-1.5 py-0.5 text-xs font-semibold text-white">
                Nouveau
              </span>
            </span>
            <span className="mt-0.5 block truncate text-sm text-gray-600">
              {WHATS_NEW[0]?.title}
            </span>
          </span>
          <ChevronRight className="h-5 w-5 shrink-0 text-gray-400" aria-hidden="true" />
        </button>
      )}

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="whats-new-title"
        >
          <div className="max-h-[85dvh] w-full max-w-md overflow-y-auto rounded-lg bg-white p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  id="whats-new-title"
                  className="flex items-center gap-2 text-lg font-semibold text-gray-900"
                >
                  <Sparkles className="h-5 w-5 text-accent" aria-hidden="true" />
                  Nouveautés
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                  Ce qui a changé récemment.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Fermer les nouveautés"
                title="Fermer"
                className="-mr-2 -mt-2 inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <ul className="mt-4 space-y-4">
              {WHATS_NEW.map((entry) => (
                <li key={entry.id}>
                  <p className="text-xs text-gray-500">{entry.date}</p>
                  <h3 className="mt-0.5 font-medium text-gray-900">
                    {entry.title}
                  </h3>
                  <p className="mt-0.5 text-sm text-gray-600">
                    {entry.description}
                  </p>
                </li>
              ))}
            </ul>

            <div className="mt-6 flex justify-end">
              <Button onClick={() => setOpen(false)}>Compris</Button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
