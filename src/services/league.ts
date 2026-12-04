import type { ProfileIdentity, WeeklyRun } from '../types/supabase'
import { pastWeekKeys } from './history'
import { weeksBetween } from './weekKey'

/**
 * Ligue du club : régularité sur les douze derniers mercredis, et badges
 * cumulés sur tout l'historique.
 *
 * Fonction pure, comme `history.ts` : la page et les tests passent les mêmes
 * tableaux et obtiennent le même résultat, sans Supabase ni horloge.
 *
 * Le classement principal est la **régularité** et non les kilomètres : une
 * sortie « autre » peut ne pas avoir de distance, et une personne qui court
 * beaucoup sans chiffres ne doit pas être sous-classée. Les km servent
 * seulement aux badges, et on ne compte que les valeurs connues.
 */

/** Fenêtre du classement : un trimestre, comme l'historique. */
export const LEAGUE_WINDOW_WEEKS = 12

/**
 * Les mercredis écoulés de l'année civile du mercredi cible.
 *
 * Sert au classement annuel. On part des semaines passées et on s'arrête au
 * changement d'année : en janvier, l'année en cours peut donc être vide, ce
 * qui est honnête — le premier mercredi n'a pas encore eu lieu.
 *
 * 53 semaines couvrent l'année la plus longue (une année peut contenir 53
 * mercredis) ; la boucle s'arrête de toute façon à la première autre année.
 */
export function yearWeekKeys(currentWeekKey: string): string[] {
  const year = currentWeekKey.slice(0, 4)
  const keys: string[] = []

  for (const key of pastWeekKeys(currentWeekKey, 53)) {
    if (key.slice(0, 4) !== year) break
    keys.push(key)
  }

  return keys
}

export type LeagueBadgeKind = 'runs' | 'streak' | 'distance'

export interface LeagueBadgeRule {
  id: string
  kind: LeagueBadgeKind
  threshold: number
  label: string
  description: string
}

/**
 * Paliers volontairement simples et lisibles : trois familles, pas une
 * collection à collectionner. Les seuils sont des faits vérifiables dans
 * `weekly_runs`, jamais des points calculés à partir de plusieurs sources.
 */
export const LEAGUE_BADGE_RULES: readonly LeagueBadgeRule[] = [
  {
    id: 'runs_10',
    kind: 'runs',
    threshold: 10,
    label: '10 sorties',
    description: 'Dix sorties déclarées, toutes semaines confondues.',
  },
  {
    id: 'runs_25',
    kind: 'runs',
    threshold: 25,
    label: '25 sorties',
    description: 'Vingt-cinq sorties déclarées.',
  },
  {
    id: 'runs_50',
    kind: 'runs',
    threshold: 50,
    label: '50 sorties',
    description: 'Cinquante sorties déclarées.',
  },
  {
    id: 'streak_5',
    kind: 'streak',
    threshold: 5,
    label: '5 d’affilée',
    description: 'Cinq mercredis consécutifs avec une sortie.',
  },
  {
    id: 'streak_10',
    kind: 'streak',
    threshold: 10,
    label: '10 d’affilée',
    description: 'Dix mercredis consécutifs avec une sortie.',
  },
  {
    id: 'distance_100',
    kind: 'distance',
    threshold: 100,
    label: '100 km',
    description: 'Cent kilomètres cumulés sur les sorties dont la distance est connue.',
  },
  {
    id: 'distance_500',
    kind: 'distance',
    threshold: 500,
    label: '500 km',
    description: 'Cinq cents kilomètres cumulés sur les sorties dont la distance est connue.',
  },
] as const

export interface LeagueTotals {
  /** Sorties déclarées, toutes semaines confondues. */
  runs: number
  /** Plus longue suite de mercredis consécutifs avec une sortie. */
  bestStreak: number
  /** Somme des distances connues ; les sorties sans distance comptent 0. */
  distanceKm: number
}

export interface LeagueEntry extends LeagueTotals {
  userNumber: number
  firstName: string
  lastName: string
  /** Mercredis de la fenêtre où une sortie est déclarée (0 à 12). */
  weeks: number
  /** Rang de compétition : deux ex æquo partagent le rang, le suivant saute. */
  rank: number
  badges: LeagueBadgeRule[]
}

export interface LeagueData {
  entries: LeagueEntry[]
  /** Profils sans aucune sortie dans la fenêtre. */
  idleCount: number
  /** Taille de l'annuaire, pour le dénominateur. */
  memberCount: number
  windowWeeks: number
}

export interface BuildLeagueParams {
  profiles: ProfileIdentity[]
  /** Toutes les sorties, y compris hors fenêtre : les badges sont cumulés. */
  runs: WeeklyRun[]
  /** Les mercredis de la fenêtre, du plus récent au plus ancien. */
  windowKeys: string[]
}

/** Les badges acquis, dans l'ordre de `LEAGUE_BADGE_RULES`. */
export function badgesFor(totals: LeagueTotals): LeagueBadgeRule[] {
  return LEAGUE_BADGE_RULES.filter((rule) => {
    if (rule.kind === 'runs') return totals.runs >= rule.threshold
    if (rule.kind === 'distance') return totals.distanceKm >= rule.threshold
    return totals.bestStreak >= rule.threshold
  })
}

/**
 * Plus longue série de mercredis consécutifs.
 *
 * `weeksBetween` compte en semaines UTC : deux clés séparées d'une semaine
 * valent 1. Une série peut être ancienne — un badge ne disparaît pas parce
 * qu'on a manqué un mercredi depuis.
 */
export function bestStreakOf(weekKeys: readonly string[]): number {
  const sorted = [...new Set(weekKeys)].sort()
  let best = 0
  let current = 0

  for (let index = 0; index < sorted.length; index += 1) {
    if (index === 0 || weeksBetween(sorted[index - 1], sorted[index]) === 1) {
      current += 1
    } else {
      current = 1
    }
    if (current > best) best = current
  }

  return best
}

function nameKey(entry: { firstName: string; lastName: string }): string {
  return `${entry.firstName} ${entry.lastName}`
}

/**
 * Construit le classement.
 *
 * Seuls les profils ayant au moins une sortie dans la fenêtre sont classés :
 * une liste de seize lignes à zéro n'apprend rien. Les autres sont comptés
 * dans `idleCount`, et la page les mentionne.
 *
 * Les ex æquo partagent le rang (1, 1, 3) puis sont ordonnés par nom : sans
 * ce départage, l'ordre dépendrait du hasard de la base et changerait d'un
 * chargement à l'autre.
 */
export function buildLeague({
  profiles,
  runs,
  windowKeys,
}: BuildLeagueParams): LeagueData {
  const window = new Set(windowKeys)
  const runsByNumber = new Map<number, WeeklyRun[]>()

  for (const run of runs) {
    const list = runsByNumber.get(run.user_number) ?? []
    list.push(run)
    runsByNumber.set(run.user_number, list)
  }

  const entries: LeagueEntry[] = []

  for (const profile of profiles) {
    const personRuns = runsByNumber.get(profile.user_number) ?? []
    if (personRuns.length === 0) continue

    const weeks = personRuns.filter((run) => window.has(run.week_key)).length
    if (weeks === 0) continue

    const distanceKm = personRuns.reduce(
      (total, run) => total + (run.distance_km ?? 0),
      0
    )
    const totals: LeagueTotals = {
      runs: personRuns.length,
      bestStreak: bestStreakOf(personRuns.map((run) => run.week_key)),
      distanceKm,
    }

    entries.push({
      userNumber: profile.user_number,
      firstName: profile.first_name,
      lastName: profile.last_name,
      weeks,
      rank: 0,
      ...totals,
      badges: badgesFor(totals),
    })
  }

  entries.sort(
    (a, b) =>
      b.weeks - a.weeks ||
      nameKey(a).localeCompare(nameKey(b), 'fr', { sensitivity: 'base' }) ||
      a.userNumber - b.userNumber
  )

  let previousWeeks: number | null = null
  let previousRank = 0
  entries.forEach((entry, index) => {
    if (entry.weeks !== previousWeeks) {
      previousRank = index + 1
      previousWeeks = entry.weeks
    }
    entry.rank = previousRank
  })

  const idleCount = profiles.filter((profile) => {
    const personRuns = runsByNumber.get(profile.user_number) ?? []
    return !personRuns.some((run) => window.has(run.week_key))
  }).length

  return {
    entries,
    idleCount,
    memberCount: profiles.length,
    windowWeeks: windowKeys.length,
  }
}
