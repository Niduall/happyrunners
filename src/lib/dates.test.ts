import { describe, expect, it } from 'vitest'
import {
  formatDayLabel,
  formatShortDate,
  formatTime,
  isSameLocalDay,
  localDayKey,
  previousDay,
} from './dates'

describe('dates — formatage local sans date-fns', () => {
  it('construit une clé locale sans décalage UTC', () => {
    expect(localDayKey(new Date(2026, 0, 2, 23, 30))).toBe('2026-01-02')
    expect(localDayKey(new Date(2026, 11, 31, 0, 5))).toBe('2026-12-31')
  })

  it('compare deux instants du même jour local', () => {
    expect(
      isSameLocalDay(new Date(2026, 10, 2, 0, 1), new Date(2026, 10, 2, 23, 59))
    ).toBe(true)
    expect(
      isSameLocalDay(new Date(2026, 10, 2, 23, 59), new Date(2026, 10, 3, 0, 0))
    ).toBe(false)
  })

  it('recule d’un jour, y compris au changement de mois et d’année', () => {
    expect(localDayKey(previousDay(new Date(2026, 2, 1, 12)))).toBe('2026-02-28')
    expect(localDayKey(previousDay(new Date(2026, 0, 1, 12)))).toBe('2025-12-31')
  })

  it('écrit les libellés français attendus', () => {
    expect(formatDayLabel(new Date(2026, 9, 28, 12))).toBe('Mercredi 28 octobre')
    expect(formatShortDate(new Date(2026, 9, 1, 12))).toBe('01 oct. 2026')
    expect(formatTime(new Date(2026, 10, 2, 9, 5))).toBe('09:05')
  })
})
