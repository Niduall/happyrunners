import { useEffect, useState } from 'react'
import { Search, X } from 'lucide-react'
import {
  GIF_SEARCH_DEBOUNCE_MS,
  searchGifs,
  type GifResult,
} from '../services/gifs'

interface GifPickerProps {
  /** Envoie le GIF choisi ; le parent ferme le sélecteur. */
  onSelect: (url: string) => void
  onClose: () => void
}

/**
 * Sélecteur de GIF, posé au-dessus de la zone de saisie.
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
      role="dialog"
      aria-label="Choisir un GIF"
      aria-busy={loading}
      className="flex max-h-[60vh] flex-col overflow-hidden rounded-xl border border-gray-200 bg-white shadow-xl"
    >
      <div className="flex items-center gap-2 border-b border-gray-100 px-2 py-2">
        <Search
          className="h-4 w-4 shrink-0 text-gray-400"
          aria-hidden="true"
        />
        <label htmlFor="gif-search" className="sr-only">
          Rechercher un GIF
        </label>
        <input
          id="gif-search"
          type="search"
          autoFocus
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            // Le champ vit dans la page du chat : Entrée ne doit pas envoyer
            // le brouillon texte pendant qu'on cherche un GIF.
            if (event.key === 'Enter') event.preventDefault()
          }}
          placeholder="Rechercher un GIF…"
          className="min-w-0 flex-1 border-0 bg-transparent px-1 py-1 text-sm text-gray-900 placeholder:text-gray-500 focus:outline-none"
        />
        <button
          type="button"
          onClick={onClose}
          aria-label="Fermer le sélecteur de GIF"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-gray-500 hover:bg-gray-100 hover:text-gray-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-2">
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

      <div className="border-t border-gray-100 px-3 py-1.5 text-right">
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
  )
}
