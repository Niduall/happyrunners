import { useCallback, useId, useState } from 'react'
import { ChevronDown, Route } from 'lucide-react'
import type { HistoryRun } from '../services/history'
import { getWeeklyRunPoints } from '../services/supabaseService'
import {
  formatDuration,
  formatKm,
  formatPace,
  formatSpeed,
  paceSecondsPerKm,
} from '../services/history'
import { LazyMapView } from './LazyMapView'
import type { GPXPoint } from '../types/supabase'

interface RunHistoryRowProps {
  run: HistoryRun
  weekKey: string
  /** Personne connectée : sert seulement à écrire « (vous) ». */
  userNumber: number | null
}

/**
 * Une sortie déclarée dans l'historique.
 *
 * Quand un GPX a été joint, la ligne entière ouvre le tracé : la carte reste
 * repliée par défaut (douze semaines de cartes ouvertes seraient illisibles)
 * et n'est téléchargée qu'à la première ouverture. Sans tracé, la ligne reste
 * une simple ligne de texte.
 */
export function RunHistoryRow({ run, weekKey, userNumber }: RunHistoryRowProps) {
  const isMe = run.userNumber === userNumber
  const [open, setOpen] = useState(false)
  const [points, setPoints] = useState<GPXPoint[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const mapId = useId()

  const load = useCallback(async () => {
    if (loading) return
    setLoading(true)
    setError('')
    try {
      const loaded = await getWeeklyRunPoints({
        weekKey,
        userNumber: run.userNumber,
      })
      setPoints(loaded)
    } catch (err) {
      console.error('Erreur chargement du tracé de la sortie :', err)
      setError('Impossible de charger le tracé')
    } finally {
      setLoading(false)
    }
  }, [loading, run.userNumber, weekKey])

  const toggle = () => {
    if (!open && points === null) void load()
    setOpen((current) => !current)
  }

  const pace = paceSecondsPerKm(run.durationSeconds, run.distanceKm)
  const details = [
    run.distanceKm != null ? formatKm(run.distanceKm) : null,
    run.durationSeconds != null ? formatDuration(run.durationSeconds) : null,
    pace != null ? formatPace(pace) : null,
    pace != null ? formatSpeed(pace) : null,
  ]
    .filter((item): item is string => item != null)
    .join(' · ')

  const content = (
    <>
      <span className="min-w-0 text-sm text-gray-600">
        {run.firstName}
        {isMe && ' (vous)'}
      </span>
      <span className="flex min-w-0 flex-wrap items-center justify-end gap-x-2 gap-y-1 text-right">
        <span className="min-w-0 text-sm font-medium text-gray-900">
          {run.parcoursName}
        </span>
        {details && (
          <span className="shrink-0 text-xs text-gray-500">{details}</span>
        )}
        {run.hasTrace && (
          <Route
            className="h-4 w-4 shrink-0 text-gray-400"
            aria-hidden="true"
          />
        )}
      </span>
    </>
  )

  return (
    <li className="px-3 py-2">
      {run.hasTrace ? (
        <button
          type="button"
          onClick={toggle}
          aria-expanded={open}
          aria-controls={mapId}
          aria-label={`${open ? 'Masquer' : 'Voir'} le tracé de ${run.parcoursName}${
            isMe ? '' : ` par ${run.firstName}`
          }`}
          className="flex w-full items-center justify-between gap-3 rounded-md text-left transition-colors hover:bg-gray-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          {content}
          <ChevronDown
            className={`h-4 w-4 shrink-0 text-gray-400 transition-transform ${
              open ? 'rotate-180' : ''
            }`}
            aria-hidden="true"
          />
        </button>
      ) : (
        <div className="flex items-center justify-between gap-3">{content}</div>
      )}

      {open && (
        <div id={mapId} className="mt-2">
          {error ? (
            <div className="flex h-60 flex-col items-center justify-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 text-center">
              <p className="text-sm text-red-700">{error}</p>
              <button
                type="button"
                onClick={() => void load()}
                className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                Réessayer
              </button>
            </div>
          ) : loading || points === null ? (
            <div className="flex h-60 items-center justify-center rounded-lg bg-gray-100 text-sm text-gray-500">
              Chargement du tracé…
            </div>
          ) : points.length === 0 ? (
            <div className="flex h-60 items-center justify-center rounded-lg bg-gray-100 text-sm text-gray-500">
              Aucun tracé disponible
            </div>
          ) : (
            <div className="relative h-60 overflow-hidden rounded-lg">
              <LazyMapView points={points} height={240} interactive={false} />
            </div>
          )}
        </div>
      )}
    </li>
  )
}
