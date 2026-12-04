import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { getAllProfiles, getAllWeeklyRuns } from '../services/supabaseService'
import {
  buildLeague,
  LEAGUE_WINDOW_WEEKS,
  yearWeekKeys,
  type LeagueData,
} from '../services/league'
import { pastWeekKeys } from '../services/history'
import { useTargetWednesday } from './useTargetWednesday'
import type { ProfileIdentity, WeeklyRun } from '../types/supabase'

/** Fenêtre choisie sur la page : le trimestre glissant ou l'année civile. */
export type LeaguePeriod = 'recent' | 'year'

interface LeagueSource {
  profiles: ProfileIdentity[]
  runs: WeeklyRun[]
}

/**
 * Charge la ligue : annuaire complet + toutes les sorties déclarées.
 *
 * Les deux lectures passent par `readThrough` : hors ligne, la page relit le
 * dernier instantané au lieu d'attendre une réponse qui ne viendra pas.
 * Aucune écriture : la ligue ne fait que lire `weekly_runs`.
 *
 * Les données brutes sont chargées une fois ; changer de période ne relit
 * pas la base, il recalcule seulement la fenêtre. C'est ce qui rend le
 * sélecteur instantané.
 */
export function useLeague(period: LeaguePeriod) {
  const { weekKey } = useTargetWednesday()
  const windowKeys = useMemo(
    () =>
      period === 'year'
        ? yearWeekKeys(weekKey)
        : pastWeekKeys(weekKey, LEAGUE_WINDOW_WEEKS),
    [weekKey, period]
  )

  const [source, setSource] = useState<LeagueSource | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const requestIdRef = useRef(0)

  const refresh = useCallback(async () => {
    const requestId = ++requestIdRef.current
    const isStale = () => requestId !== requestIdRef.current

    setRefreshing(true)
    try {
      const [profiles, runs] = await Promise.all([
        getAllProfiles(),
        getAllWeeklyRuns(),
      ])
      if (isStale()) return

      setSource({ profiles, runs })
      setError(null)
    } catch (err) {
      if (isStale()) return
      console.error('[LIGUE] Erreur chargement:', err)
      setError(
        err instanceof Error ? err.message : 'Erreur chargement de la ligue'
      )
    } finally {
      if (!isStale()) {
        setLoading(false)
        setRefreshing(false)
      }
    }
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const data = useMemo<LeagueData | null>(
    () => (source ? buildLeague({ ...source, windowKeys }) : null),
    [source, windowKeys]
  )

  return { data, loading, refreshing, error, refresh, windowKeys }
}
