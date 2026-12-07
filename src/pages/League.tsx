import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  Flame,
  Footprints,
  RefreshCw,
  Route,
  Trophy,
} from 'lucide-react'
import { Button } from '../components/ui/Button'
import { Card, CardContent, CardHeader } from '../components/ui/Card'
import { OfflineBanner } from '../components/OfflineBanner'
import { useAuth } from '../hooks/useAuth'
import { useLeague, type LeaguePeriod } from '../hooks/useLeague'
import { useTargetWednesday } from '../hooks/useTargetWednesday'
import { cn } from '../lib/utils'
import { formatKm } from '../services/history'
import {
  LEAGUE_BADGE_RULES,
  type LeagueBadgeKind,
  type LeagueBadgeRule,
  type LeagueEntry,
} from '../services/league'

const BADGE_ICONS = {
  runs: Footprints,
  streak: Flame,
  distance: Route,
} as const

const BADGE_KIND_LABELS: Record<LeagueBadgeKind, string> = {
  runs: 'Sorties',
  streak: 'Séries',
  distance: 'Distance',
}

function rankClass(rank: number): string {
  if (rank === 1) return 'border-amber-300 bg-amber-100 text-amber-800'
  if (rank === 2) return 'border-gray-300 bg-gray-100 text-gray-700'
  if (rank === 3) return 'border-orange-300 bg-orange-100 text-orange-800'
  return 'border-gray-200 bg-white text-gray-600'
}

function BadgePill({ rule }: { rule: LeagueBadgeRule }) {
  const Icon = BADGE_ICONS[rule.kind]
  return (
    <span
      title={rule.description}
      className="inline-flex items-center gap-1 rounded-full border border-accent/20 bg-accent-light px-2 py-0.5 text-xs font-medium text-accent-dark"
    >
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {rule.label}
    </span>
  )
}

/** « 12 mercredis » ou « l’année 2026 » — la fenêtre, dite une seule fois. */
function windowLabel(period: LeaguePeriod, year: string): string {
  return period === 'year' ? `l’année ${year}` : 'les 12 derniers mercredis'
}

function RankRow({
  entry,
  isMe,
  windowWeeks,
}: {
  entry: LeagueEntry
  isMe: boolean
  windowWeeks: number
}) {
  const weeksLabel = entry.weeks > 1 ? 'mercredis' : 'mercredi'

  return (
    <li>
      <Card className={cn(isMe && 'ring-2 ring-accent/40')}>
        <CardContent className="flex items-start gap-3 py-3">
          <span
            className={cn(
              'flex h-9 w-9 shrink-0 items-center justify-center rounded-full border text-sm font-bold',
              rankClass(entry.rank)
            )}
            aria-label={`Rang ${entry.rank}`}
          >
            {entry.rank}
          </span>

          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold text-gray-900">
              {entry.firstName} {entry.lastName}
              {isMe && (
                <span className="ml-2 rounded-full bg-accent-light px-2 py-0.5 text-xs font-medium text-accent-dark">
                  vous
                </span>
              )}
            </p>
            <p className="mt-0.5 text-sm text-gray-600">
              {entry.weeks} {weeksLabel} sur {windowWeeks}{' '}
              {windowWeeks > 1 ? 'mercredis' : 'mercredi'}
              {entry.distanceKm > 0 && ` · ${formatKm(entry.distanceKm)} cumulés`}
            </p>

            {entry.badges.length > 0 && (
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {entry.badges.map((badge) => (
                  <BadgePill key={badge.id} rule={badge} />
                ))}
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </li>
  )
}

export function League() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { weekKey } = useTargetWednesday()
  const [period, setPeriod] = useState<LeaguePeriod>('recent')
  const { data, loading, refreshing, error, refresh } = useLeague(period)

  const year = weekKey.slice(0, 4)
  const label = windowLabel(period, year)
  const me = user?.id ?? null
  const ranked = data?.entries ?? []
  const iAmRanked = ranked.some((entry) => entry.userNumber === me)

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="sticky top-0 z-10 border-b border-gray-200 bg-white">
        <div className="mx-auto flex max-w-3xl items-center gap-2 px-4 py-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate('/')}
            aria-label="Retour à l'accueil"
            className="shrink-0 px-2 sm:px-3"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="ml-1 hidden sm:inline">Accueil</span>
          </Button>
          <h1 className="flex items-center gap-2 text-xl font-bold text-primary">
            <Trophy className="h-5 w-5" aria-hidden="true" />
            Ligue
          </h1>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => void refresh()}
            disabled={loading || refreshing}
            aria-label="Actualiser la ligue"
            className="ml-auto shrink-0 px-2 sm:px-3"
          >
            <RefreshCw className={cn('w-4 h-4', refreshing && 'animate-spin')} />
            <span className="ml-1 hidden sm:inline">Actualiser</span>
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-6 px-4 pt-6 pb-24">
        <OfflineBanner />

        <Card>
          <CardContent className="space-y-3 py-4 text-sm text-gray-600">
            <div
              role="group"
              aria-label="Période du classement"
              className="flex flex-wrap gap-2"
            >
              <Button
                variant={period === 'recent' ? 'primary' : 'outline'}
                size="sm"
                aria-pressed={period === 'recent'}
                onClick={() => setPeriod('recent')}
              >
                12 derniers mercredis
              </Button>
              <Button
                variant={period === 'year' ? 'primary' : 'outline'}
                size="sm"
                aria-pressed={period === 'year'}
                onClick={() => setPeriod('year')}
              >
                Année {year}
              </Button>
            </div>
            <p>
              Classement sur {label}. Une sortie déclarée compte une semaine,
              quel que soit le parcours ou la distance.
            </p>
            <p>
              Les badges cumulent tout l’historique. Seules les distances
              connues sont additionnées : une sortie sans chiffres ne compte
              pas 0 km, elle n’est simplement pas comptée.
            </p>
          </CardContent>
        </Card>

        {error && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
          >
            <span>{error}</span>
            <Button variant="ghost" size="sm" onClick={() => void refresh()}>
              <RefreshCw className="w-4 h-4" />
              Réessayer
            </Button>
          </div>
        )}

        {loading ? (
          <div className="flex justify-center py-10">
            <div
              role="status"
              aria-label="Chargement de la ligue"
              className="h-8 w-8 animate-spin rounded-full border-b-2 border-primary"
            />
          </div>
        ) : ranked.length === 0 ? (
          <p className="py-8 text-center text-sm text-gray-500">
            Aucune sortie déclarée sur {label}.
          </p>
        ) : (
          <section aria-labelledby="classement-ligue" className="space-y-3">
            <div className="flex items-baseline justify-between gap-3">
              <h2
                id="classement-ligue"
                className="text-base font-semibold text-gray-900"
              >
                Classement
              </h2>
              <p className="text-sm text-gray-500">
                {ranked.length} {ranked.length > 1 ? 'classés' : 'classé'}
              </p>
            </div>

            <ol className="space-y-2">
              {ranked.map((entry) => (
                <RankRow
                  key={entry.userNumber}
                  entry={entry}
                  isMe={entry.userNumber === me}
                  windowWeeks={data?.windowWeeks ?? 0}
                />
              ))}
            </ol>

            {data && data.idleCount > 0 && (
              <p className="text-sm text-gray-500">
                {data.idleCount}{' '}
                {data.idleCount > 1 ? 'membres n’ont' : 'membre n’a'} pas de
                sortie sur la période.
              </p>
            )}
          </section>
        )}

        {!loading && data && !iAmRanked && (
          <Card>
            <CardContent className="flex flex-wrap items-center justify-between gap-3 py-4">
              <p className="text-sm text-gray-600">
                Tu n’as pas de sortie sur {label}.
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigate('/historique')}
              >
                Déclarer ma sortie
              </Button>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <h2 className="text-base font-semibold text-gray-900">Les badges</h2>
          </CardHeader>
          <CardContent className="space-y-4">
            {(['runs', 'streak', 'distance'] as const).map((kind) => (
              <div key={kind}>
                <h3 className="text-sm font-semibold text-gray-700">
                  {BADGE_KIND_LABELS[kind]}
                </h3>
                <ul className="mt-1.5 space-y-1">
                  {LEAGUE_BADGE_RULES.filter((rule) => rule.kind === kind).map(
                    (rule) => (
                      <li key={rule.id} className="flex items-start gap-2 text-sm">
                        <BadgePill rule={rule} />
                        <span className="text-gray-600">{rule.description}</span>
                      </li>
                    )
                  )}
                </ul>
              </div>
            ))}
          </CardContent>
        </Card>
      </main>
    </div>
  )
}
