import { useEffect, useState } from 'react'
import { Search, X } from 'lucide-react'
import {
  GIF_SEARCH_DEBOUNCE_MS,
  searchGifs,
  type GifResult,
} from '../services/gifs'
import { useVisualViewport } from '../hooks/useVisualViewport'
import { cn } from '../lib/utils'

interface GifPickerProps {
  /** Envoie le GIF choisi ; le parent ferme le sélecteur. */
  onSelect: (url: string) => void
  onClose: () => void
}

/**
 * Sélecteur de GIF, en feuille plein écran sur mobile.
 *
 * Il est posé **au-dessus** du chat, pas dans le composeur : un panneau
 * flottant au-dessus de la zone de saisie sortait de l'écran dès que le
 * clavier s'ouvrait. Ici la feuille suit `visualViewport`, le champ de
 * recherche reste en haut et la grille défile en dessous.
 *
 * Les tendances s'affichent à l'ouverture, puis la recherche remplace la
 * grille après une courte pause. La requête précédente est annulée à chaque
 * frappe : une réponse lente ne doit pas écraser une recherche plus récente.
 */
export function GifPicker({ onSelect, onClose }: GifPickerProps) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<GifResult[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const viewport = useVisualViewport()

  const trimmed = query.trim()

  useEffect(() => {
    const controller = new AbortController()
    let active = true

    setError('')
    const timer = setTimeout(
      () => {
        setLoading(true)
        searchGifs(trimmed, controller.signal)
          .then((rows) => {
            if (active) setResults(rows)
          })
          .catch((err: unknown) => {
            if (!active || controller.signal.aborted) return
            setResults([])
            setError(
              err instanceof Error
                ? err.message
                : 'Impossible de chercher des GIFs'
            )
          })
          .finally(() => {
            if (active) setLoading(false)
          })
      },
      trimmed ? GIF_SEARCH_DEBOUNCE_MS : 0
    )

    return () => {
      active = false
      clearTimeout(timer)
      controller.abort()
    }
  }, [trimmed, attempt])

  return (
    <div
      className={cn(
        // Même boîte que la page du chat : la feuille reste dans la zone
        // visible quand le clavier s'ouvre.
        'fixed inset-x-0 z-40 flex justify-center bg-black/40',
        viewport === null ? 'inset-y-0' : 'items-stretch',
        'sm:items-center sm:p-6'
      )}
      style={
        viewport === null
          ? undefined
          : { top: `${viewport.offsetTop}px`, height: `${viewport.height}px` }
      }
      onClick={(event) => {
        // Le fond sombre ferme ; un tap dans la feuille ne fait rien.
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Choisir un GIF"
        aria-busy={loading}
        className="flex h-full w-full flex-col overflow-hidden bg-white shadow-xl sm:h-[80vh] sm:max-h-[640px] sm:max-w-lg sm:rounded-2xl"
      >
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-gray-100 px-4 py-2.5">
          <h2 className="text-sm font-semibold text-gray-900">
            Choisir un GIF
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer le sélecteur de GIF"
            className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-gray-500 after:absolute after:-inset-1.5 after:content-[''] hover:bg-gray-100 hover:text-gray-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex shrink-0 items-center gap-2 border-b border-gray-100 px-3 py-2">
          <Search className="h-4 w-4 shrink-0 text-gray-400" aria-hidden="true" />
          <label htmlFor="gif-search" className="sr-only">
            Rechercher un GIF
          </label>
          <input
            id="gif-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              // Le champ vit dans la page du chat : Entrée ne doit pas envoyer
              // le brouillon texte pendant qu'on cherche un GIF.
              if (event.key === 'Enter') event.preventDefault()
            }}
            placeholder="Rechercher un GIF…"
            className="min-w-0 flex-1 border-0 bg-transparent px-1 py-1 text-base text-gray-900 placeholder:text-gray-500 focus:outline-none sm:text-sm"
          />
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2">
          {loading && results.length === 0 ? (
            <p className="flex h-40 items-center justify-center text-sm text-gray-500">
              Chargement des GIF…
            </p>
          ) : error ? (
            <div className="flex h-40 flex-col items-center justify-center gap-2 px-4 text-center">
              <p className="text-sm text-gray-600">{error}</p>
              <button
                type="button"
                onClick={() => setAttempt((current) => current + 1)}
                className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                Réessayer
              </button>
            </div>
          ) : results.length === 0 ? (
            <p className="flex h-40 items-center justify-center px-4 text-center text-sm text-gray-500">
              {trimmed
                ? `Aucun GIF trouvé pour « ${trimmed} ».`
                : 'Aucun GIF pour le moment.'}
            </p>
          ) : (
            <ul className="grid grid-cols-3 gap-1.5 sm:grid-cols-4">
              {results.map((gif) => (
                <li key={`${gif.id}-${gif.url}`}>
                  <button
                    type="button"
                    onClick={() => onSelect(gif.url)}
                    aria-label={`Envoyer le GIF : ${gif.title}`}
                    className="block aspect-square w-full overflow-hidden rounded-lg bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    <img
                      src={gif.url}
                      alt=""
                      loading="lazy"
                      draggable={false}
                      className="h-full w-full object-cover"
                    />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="shrink-0 border-t border-gray-100 px-3 pb-[calc(0.375rem+env(safe-area-inset-bottom))] pt-1.5 text-right">
          <a
            href="https://klipy.com"
            target="_blank"
            rel="noreferrer"
            className="text-[11px] text-gray-500 underline-offset-2 hover:text-gray-700 hover:underline"
          >
            GIF par KLIPY
          </a>
        </div>

        <span role="status" className="sr-only">
          {loading ? 'Recherche en cours' : `${results.length} GIFs affichés`}
        </span>
      </div>
    </div>
  )
}
