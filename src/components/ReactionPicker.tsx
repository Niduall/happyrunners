import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Search, X } from 'lucide-react'
import {
  REACTION_CATEGORIES,
  reactionsInCategory,
  searchReactions,
  type ReactionCategory,
  type ReactionKey,
} from '../services/reactions'
import { cn } from '../lib/utils'

interface ReactionPickerProps {
  open: boolean
  /** La réaction déjà choisie par la personne connectée, s'il y en a une. */
  myReaction?: ReactionKey | null
  onClose: () => void
  onSelect: (key: ReactionKey) => void
}

/**
 * Sélecteur complet, ouvert depuis « Plus » dans la palette rapide.
 *
 * Une feuille en bas de l'écran sur mobile, une boîte centrée sur ordinateur.
 * La recherche ignore les accents (« coeur » trouve « Cœur brisé ») et porte
 * sur le libellé, les mots-clés et la clé.
 */
export function ReactionPicker({
  open,
  myReaction,
  onClose,
  onSelect,
}: ReactionPickerProps) {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<ReactionCategory>('visage')
  const searchRef = useRef<HTMLInputElement>(null)
  const returnFocusRef = useRef<HTMLElement | null>(null)
  // Le parent recrée `onClose` à chaque rendu, et le fil se rafraîchit toutes
  // les 5 s. Garder une copie à jour sans en faire une dépendance évite de
  // relancer l'effet : il viderait la recherche en pleine frappe.
  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    if (!open) return

    returnFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null
    setQuery('')
    setCategory('visage')
    searchRef.current?.focus()

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.stopPropagation()
      onCloseRef.current()
    }

    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      returnFocusRef.current?.focus()
      returnFocusRef.current = null
    }
  }, [open])

  if (!open) return null

  const trimmed = query.trim()
  const results = trimmed
    ? searchReactions(trimmed)
    : reactionsInCategory(category)

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-gray-900/40 sm:items-center"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="reaction-picker-title"
        className="flex max-h-[80vh] w-full max-w-md flex-col rounded-t-2xl bg-white shadow-xl sm:rounded-2xl"
      >
        <div className="flex items-center justify-between px-4 pt-3">
          <h2
            id="reaction-picker-title"
            className="text-base font-semibold text-gray-900"
          >
            Choisir une réaction
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="inline-flex h-11 w-11 items-center justify-center rounded-full text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="px-4 pt-2">
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-gray-400"
              aria-hidden="true"
            />
            <input
              ref={searchRef}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Rechercher un emoji"
              aria-label="Rechercher un emoji"
              className="h-11 w-full rounded-xl border border-gray-200 pr-3 pl-9 text-base text-gray-900 placeholder:text-gray-400 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30 sm:text-sm"
            />
          </div>
        </div>

        {!trimmed && (
          <div
            role="tablist"
            aria-label="Catégories de réactions"
            className="flex gap-1 overflow-x-auto px-3 pt-2 pb-1"
          >
            {REACTION_CATEGORIES.map((entry) => (
              <button
                key={entry.id}
                type="button"
                role="tab"
                aria-selected={category === entry.id}
                onClick={() => setCategory(entry.id)}
                className={cn(
                  'shrink-0 rounded-full px-3 py-2 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                  category === entry.id
                    ? 'bg-accent text-white'
                    : 'text-gray-600 hover:bg-gray-100'
                )}
              >
                {entry.label}
              </button>
            ))}
          </div>
        )}

        <div className="min-h-0 flex-1 overflow-y-auto px-2 pt-1 pb-4">
          {results.length === 0 ? (
            <p
              role="status"
              className="px-2 py-6 text-center text-sm text-gray-500"
            >
              Aucun emoji pour « {trimmed} ».
            </p>
          ) : (
            <div
              className="grid grid-cols-8 gap-1"
              role="group"
              aria-label={
                trimmed ? 'Résultats de la recherche' : 'Emoji de la catégorie'
              }
            >
              {results.map((entry) => (
                <button
                  key={entry.key}
                  type="button"
                  onClick={() => {
                    onSelect(entry.key)
                    onClose()
                  }}
                  aria-label={entry.label}
                  aria-pressed={myReaction === entry.key}
                  title={entry.label}
                  className={cn(
                    'flex h-11 w-11 items-center justify-center rounded-lg text-2xl transition-colors hover:bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                    myReaction === entry.key && 'bg-accent-light ring-1 ring-accent'
                  )}
                >
                  <span aria-hidden="true">{entry.emoji}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  )
}
