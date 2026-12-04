import { describe, it, expect } from 'vitest'
import {
  badgesFor,
  bestStreakOf,
  buildLeague,
  LEAGUE_BADGE_RULES,
  yearWeekKeys,
  type LeagueTotals,
} from './league'
import { pastWeekKeys } from './history'
import type { ProfileIdentity, WeeklyRun } from '../types/supabase'

const ALICE = { user_number: 1, first_name: 'Alice', last_name: 'Martin' }
const BOB = { user_number: 2, first_name: 'Bob', last_name: 'Durand' }
const CHLOE = { user_number: 3, first_name: 'Chloé', last_name: 'Petit' }

function run(over: Partial<WeeklyRun> = {}): WeeklyRun {
  return {
    week_key: '2026-11-04',
    user_number: 1,
    parcours_id: 'p1',
    parcours_name: 'Bords de Marne',
    source: 'manual',
    distance_km: 8.4,
    elevation_gain_m: 120,
    declared_at: '2026-11-04T18:30:00Z',
    updated_at: '2026-11-04T18:30:00Z',
    ...over,
  }
}

function totals(over: Partial<LeagueTotals> = {}): LeagueTotals {
  return { runs: 0, bestStreak: 0, distanceKm: 0, ...over }
}

describe('bestStreakOf', () => {
  it('compte les mercredis consécutifs, dans n’importe quel ordre', () => {
    expect(
      bestStreakOf(['2026-10-21', '2026-11-04', '2026-10-28', '2026-11-11'])
    ).toBe(4)
  })

  it('garde la plus longue série, même ancienne', () => {
    expect(
      bestStreakOf([
        '2026-09-30',
        '2026-10-07',
        '2026-10-14',
        // trou d’une semaine
        '2026-11-04',
      ])
    ).toBe(3)
  })

  it('traverse le changement d’année', () => {
    expect(bestStreakOf(['2026-12-23', '2026-12-30', '2027-01-06'])).toBe(3)
  })

  it('ignore les doublons et renvoie 0 sans sortie', () => {
    expect(bestStreakOf([])).toBe(0)
    expect(bestStreakOf(['2026-11-04', '2026-11-04'])).toBe(1)
  })
})

describe('yearWeekKeys', () => {
  it('remonte jusqu’au premier mercredi de l’année', () => {
    const keys = yearWeekKeys('2026-12-09')
    expect(keys).toHaveLength(48)
    expect(keys[0]).toBe('2026-12-02')
    expect(keys[keys.length - 1]).toBe('2026-01-07')
  })

  it('ne mélange pas deux années civiles', () => {
    // Au début janvier, le dernier mercredi passé appartient à l'année
    // précédente : le classement de l'année en cours est encore vide.
    expect(yearWeekKeys('2027-01-06')).toEqual([])
    expect(yearWeekKeys('2027-01-13')).toEqual(['2027-01-06'])
  })
})

describe('badgesFor', () => {
  it('n’accorde rien sous le premier palier', () => {
    expect(badgesFor(totals({ runs: 9, bestStreak: 4, distanceKm: 99 }))).toEqual(
      []
    )
  })

  it('accorde chaque palier atteint, du plus petit au plus grand', () => {
    const badges = badgesFor(
      totals({ runs: 25, bestStreak: 5, distanceKm: 120 })
    )
    expect(badges.map((badge) => badge.id)).toEqual([
      'runs_10',
      'runs_25',
      'streak_5',
      'distance_100',
    ])
  })

  it('ne récompense pas une distance inconnue', () => {
    // Les sorties sans distance comptent 0 : un coureur régulier en « autre »
    // ne doit pas recevoir un badge kilométrique inventé.
    const badges = badgesFor(totals({ runs: 50, distanceKm: 0 }))
    expect(badges.some((badge) => badge.kind === 'distance')).toBe(false)
  })

  it('garde des identifiants et des libellés uniques', () => {
    const ids = LEAGUE_BADGE_RULES.map((rule) => rule.id)
    const labels = LEAGUE_BADGE_RULES.map((rule) => rule.label)
    expect(new Set(ids).size).toBe(ids.length)
    expect(new Set(labels).size).toBe(labels.length)
  })
})

describe('buildLeague', () => {
  const WINDOW = ['2026-11-11', '2026-11-04', '2026-10-28']

  it('classe par nombre de mercredis, pas par kilomètres', () => {
    const profiles: ProfileIdentity[] = [ALICE, BOB]
    const runs = [
      // Alice : deux mercredis, 2 km au total.
      run({ user_number: 1, week_key: '2026-11-04', distance_km: 1 }),
      run({ user_number: 1, week_key: '2026-10-28', distance_km: 1 }),
      // Bob : un seul mercredi, mais 40 km.
      run({ user_number: 2, week_key: '2026-11-11', distance_km: 40 }),
    ]

    const league = buildLeague({ profiles, runs, windowKeys: WINDOW })
    expect(league.entries.map((entry) => entry.userNumber)).toEqual([1, 2])
    expect(league.entries[0].weeks).toBe(2)
    expect(league.entries[0].rank).toBe(1)
    expect(league.entries[1].rank).toBe(2)
  })

  it('partage le rang des ex æquo et saute le suivant', () => {
    const profiles: ProfileIdentity[] = [ALICE, BOB, CHLOE]
    const runs = [
      run({ user_number: 1, week_key: '2026-11-04' }),
      run({ user_number: 2, week_key: '2026-11-04' }),
      run({ user_number: 3, week_key: '2026-11-11' }),
      run({ user_number: 3, week_key: '2026-11-04' }),
    ]

    const league = buildLeague({ profiles, runs, windowKeys: WINDOW })
    // Chloé devant, puis Alice et Bob ex æquo au rang 2.
    expect(league.entries.map((entry) => entry.rank)).toEqual([1, 2, 2])
    expect(league.entries[0].firstName).toBe('Chloé')
  })

  it('départage les ex æquo par nom, de façon stable', () => {
    const profiles: ProfileIdentity[] = [BOB, ALICE]
    const runs = [
      run({ user_number: 2, week_key: '2026-11-04' }),
      run({ user_number: 1, week_key: '2026-11-04' }),
    ]

    const league = buildLeague({ profiles, runs, windowKeys: WINDOW })
    expect(league.entries.map((entry) => entry.firstName)).toEqual([
      'Alice',
      'Bob',
    ])
  })

  it('cumule les badges sur tout l’historique, pas seulement la fenêtre', () => {
    const profiles: ProfileIdentity[] = [ALICE]
    const runs = [
      // Neuf sorties anciennes, hors fenêtre.
      ...pastWeekKeys('2026-09-02', 9).map((weekKey) =>
        run({ user_number: 1, week_key: weekKey })
      ),
      run({ user_number: 1, week_key: '2026-11-04' }),
    ]

    const league = buildLeague({ profiles, runs, windowKeys: WINDOW })
    expect(league.entries[0].runs).toBe(10)
    expect(league.entries[0].weeks).toBe(1)
    expect(league.entries[0].badges.map((badge) => badge.id)).toContain('runs_10')
  })

  it('ne classe pas un profil sans sortie dans la fenêtre', () => {
    const profiles: ProfileIdentity[] = [ALICE, BOB]
    const runs = [run({ user_number: 2, week_key: '2026-01-07' })]

    const league = buildLeague({ profiles, runs, windowKeys: WINDOW })
    expect(league.entries).toEqual([])
    expect(league.idleCount).toBe(2)
    expect(league.memberCount).toBe(2)
  })

  it('compte une sortie sans distance comme 0 km', () => {
    const profiles: ProfileIdentity[] = [ALICE]
    const runs = [
      run({ user_number: 1, week_key: '2026-11-04', distance_km: null }),
      run({ user_number: 1, week_key: '2026-10-28', distance_km: 10 }),
    ]

    const league = buildLeague({ profiles, runs, windowKeys: WINDOW })
    expect(league.entries[0].distanceKm).toBe(10)
    expect(league.entries[0].runs).toBe(2)
  })

  it('ne compte qu’une fois une personne qui a plusieurs lignes', () => {
    const profiles: ProfileIdentity[] = [ALICE]
    const runs = [
      run({ user_number: 1, week_key: '2026-11-04' }),
      run({ user_number: 1, week_key: '2026-11-11' }),
    ]

    const league = buildLeague({ profiles, runs, windowKeys: WINDOW })
    expect(league.entries).toHaveLength(1)
    expect(league.entries[0].weeks).toBe(2)
    expect(league.idleCount).toBe(0)
  })
})
