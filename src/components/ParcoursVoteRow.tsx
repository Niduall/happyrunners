import { useEffect } from 'react'
import { Check, Trophy, MapPin, Scale, Eye } from 'lucide-react'
import type { ParcoursSummary } from '../types/supabase'
import { Button } from './ui/Button'
import { LazyMapView } from './LazyMapView'
import { useParcoursPoints } from '../hooks/useParcoursPoints'
import { cn } from '../lib/utils'

interface ParcoursVoteRowProps {
  parcours: ParcoursSummary
  isMyChoice: boolean
  yesCount: number
  isWinner: boolean
  /** true si le winner est un match nul (badge différent) */
  isTied?: boolean
  saving: boolean
  onToggle: () => void
  /**
   * Vote verrouillé : la présence n'est pas encore confirmée.
   * Les parcours restent visibles et les compteurs lisibles, mais la ligne
   * n'est pas cliquable — on n'affiche pas une action qui rejette un clic.
   * Le tracé reste consultable.
   */
  voteLocked?: boolean
  /** Carte du tracé ouverte (contrôlée par le parent). */
  mapOpen?: boolean
  /** Ouvre/ferme la carte ; absent → pas de bouton. */
  onToggleMap?: () => void
}

/**
 * Une ligne de parcours, sélectionnable d'un tap.
 *
 * Cinq cartes pleine largeur avec un bouton prenaient ~730 px et noyaient le
 * classement des parcours. La ligne garde tout ce qui sert à choisir (nom,
 * distance, D+, votes, tracé) et réserve le bouton de tracé à droite.
 */
export function ParcoursVoteRow({
  parcours,
  isMyChoice,
  yesCount,
  isWinner,
  isTied = false,
  saving,
  onToggle,
  voteLocked = false,
  mapOpen = false,
  onToggleMap,
}: ParcoursVoteRowProps) {
  const { points, loading, error, load } = useParcoursPoints(parcours.id)

  useEffect(() => {
    if (mapOpen) void load()
  }, [mapOpen, load])

  const content = (
    <>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="truncate font-semibold text-gray-900">
            {parcours.name}
          </span>
          {isWinner && (
            <span
              className={cn(
                'inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium',
                isTied
                  ? 'bg-amber-100 text-amber-800'
                  : 'bg-primary/10 text-primary'
              )}
            >
              {isTied ? (
                <>
                  <Scale className="h-3 w-3" aria-hidden="true" />
                  Égalité
                </>
              ) : (
                <>
                  <Trophy className="h-3 w-3" aria-hidden="true" />
                  En tête
                </>
              )}
            </span>
          )}
        </span>
        <span className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-sm text-gray-500">
          <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="whitespace-nowrap">
            {parcours.distance_km.toFixed(1)} km
            {parcours.elevation_gain_m
              ? ` · +${Math.round(parcours.elevation_gain_m)} m`
              : ''}
          </span>
          <span aria-hidden="true">·</span>
          <span className="whitespace-nowrap">
            {yesCount} {yesCount > 1 ? 'personnes' : 'personne'}
          </span>
        </span>
      </span>

      {voteLocked && isMyChoice && (
        <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-primary">
          <Check className="h-3.5 w-3.5" aria-hidden="true" />
          Mon choix
        </span>
      )}

      {!voteLocked && (
        <span
          aria-hidden="true"
          className={cn(
            'flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition-colors',
            isMyChoice
              ? 'border-primary bg-primary text-white'
              : 'border-gray-300 text-transparent'
          )}
        >
          <Check className="h-4 w-4" />
        </span>
      )}
    </>
  )

  return (
    <li
      className={cn(
        'border-b border-gray-100 transition-colors last:border-b-0',
        isMyChoice && !voteLocked && 'bg-primary/5'
      )}
    >
      <div className="flex items-stretch">
        {voteLocked ? (
          <div className="flex min-w-0 flex-1 items-center gap-3 px-4 py-3">
            {content}
          </div>
        ) : (
          <button
            type="button"
            onClick={onToggle}
            disabled={saving}
            aria-pressed={isMyChoice}
            className="flex min-w-0 flex-1 items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-gray-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent disabled:opacity-60"
          >
            {content}
          </button>
        )}

        {/* Le tracé est un bouton à part : il ne doit pas déclencher le vote,
            et un bouton ne peut pas en contenir un autre. */}
        {onToggleMap && (
          <button
            type="button"
            onClick={onToggleMap}
            aria-expanded={mapOpen}
            aria-controls={`parcours-map-${parcours.id}`}
            aria-label={mapOpen ? 'Masquer le tracé' : 'Voir le tracé'}
            title={mapOpen ? 'Masquer le tracé' : 'Voir le tracé'}
            className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center self-center rounded-lg text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <Eye className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {mapOpen && (
        <div id={`parcours-map-${parcours.id}`} className="px-4 pb-4">
          {error ? (
            <div className="h-60 rounded-lg bg-red-50 border border-red-200 flex flex-col items-center justify-center gap-2 px-4 text-center">
              <p className="text-sm text-red-700">{error}</p>
              <Button variant="outline" size="sm" onClick={() => void load()}>
                Réessayer
              </Button>
            </div>
          ) : loading || points === null ? (
            <div className="h-60 rounded-lg bg-gray-100 flex items-center justify-center text-sm text-gray-500">
              Chargement du tracé…
            </div>
          ) : points.length > 0 ? (
            <div className="relative h-60 rounded-lg overflow-hidden">
              <LazyMapView points={points} height={240} interactive={false} />
            </div>
          ) : (
            <div className="h-60 rounded-lg bg-gray-100 flex items-center justify-center text-sm text-gray-500">
              Aucun tracé disponible
            </div>
          )}
        </div>
      )}
    </li>
  )
}
