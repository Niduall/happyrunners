import { describe, it, expect, beforeEach, vi } from 'vitest'
import { recordVisit, shouldRecordVisit } from './lastSeen'

const NOON = new Date('2026-12-01T12:00:00.000Z')

describe('trace de passage', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('écrit la première ouverture de la journée', () => {
    expect(shouldRecordVisit(3, NOON)).toBe(true)

    recordVisit(3, NOON)

    expect(shouldRecordVisit(3, NOON)).toBe(false)
  })

  it('réécrit le lendemain, même à quelques minutes d’intervalle', () => {
    // Dates locales : le repère est un jour calendaire, pas un UTC.
    const lateNight = new Date(2026, 11, 1, 23, 58)
    const justAfterMidnight = new Date(2026, 11, 2, 0, 2)

    recordVisit(3, lateNight)

    expect(shouldRecordVisit(3, justAfterMidnight)).toBe(true)
  })

  it('garde un repère par personne', () => {
    recordVisit(3, NOON)

    expect(shouldRecordVisit(3, NOON)).toBe(false)
    expect(shouldRecordVisit(4, NOON)).toBe(true)
  })

  it('réécrit quand le stockage est illisible', () => {
    const getItem = vi
      .spyOn(Storage.prototype, 'getItem')
      .mockImplementation(() => {
        throw new Error('quota')
      })

    expect(shouldRecordVisit(3, NOON)).toBe(true)
    getItem.mockRestore()
  })

  it('n’échoue pas si le stockage refuse l’écriture', () => {
    const setItem = vi
      .spyOn(Storage.prototype, 'setItem')
      .mockImplementation(() => {
        throw new Error('quota')
      })

    expect(() => recordVisit(3, NOON)).not.toThrow()
    setItem.mockRestore()
  })
})
