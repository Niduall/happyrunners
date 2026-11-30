import { describe, it, expect, beforeEach } from 'vitest'
import {
  ADOPTION_MAX_DISMISSALS,
  ADOPTION_SNOOZE_DAYS,
  readPushAdoption,
  registerPushInstallation,
  shouldShowPushAdoption,
  snoozePushAdoption,
  resetPushAdoptionForTests,
} from './pushAdoption'

const DAY_MS = 24 * 60 * 60 * 1000
const NOW = Date.UTC(2026, 10, 29, 12, 0, 0)

beforeEach(() => {
  localStorage.clear()
  resetPushAdoptionForTests()
})

describe('pushAdoption', () => {
  it('affiche la carte par défaut', () => {
    expect(shouldShowPushAdoption(readPushAdoption(), NOW)).toBe(true)
  })

  it('« Plus tard » masque la carte une semaine et compte un refus', () => {
    const state = snoozePushAdoption(NOW)

    expect(state.dismissals).toBe(1)
    expect(state.snoozedUntil).toBe(NOW + ADOPTION_SNOOZE_DAYS * DAY_MS)
    expect(shouldShowPushAdoption(state, NOW)).toBe(false)
    expect(
      shouldShowPushAdoption(state, NOW + ADOPTION_SNOOZE_DAYS * DAY_MS - 1)
    ).toBe(false)
    expect(
      shouldShowPushAdoption(state, NOW + ADOPTION_SNOOZE_DAYS * DAY_MS)
    ).toBe(true)
  })

  it('s’arrête après trois refus', () => {
    snoozePushAdoption(NOW)
    snoozePushAdoption(NOW + 8 * DAY_MS)
    const state = snoozePushAdoption(NOW + 16 * DAY_MS)

    expect(state.dismissals).toBe(ADOPTION_MAX_DISMISSALS)
    expect(shouldShowPushAdoption(state, NOW + 365 * DAY_MS)).toBe(false)
  })

  it('une installation rouvre droit à un seul rappel', () => {
    snoozePushAdoption(NOW)
    snoozePushAdoption(NOW + 8 * DAY_MS)
    snoozePushAdoption(NOW + 16 * DAY_MS)

    const afterInstall = registerPushInstallation(true)
    expect(afterInstall.installed).toBe(true)
    expect(afterInstall.dismissals).toBe(0)
    expect(afterInstall.snoozedUntil).toBeNull()
    expect(shouldShowPushAdoption(afterInstall, NOW)).toBe(true)

    // Une seconde installation ne remet pas les compteurs à zéro.
    const dismissed = snoozePushAdoption(NOW)
    expect(registerPushInstallation(true).dismissals).toBe(dismissed.dismissals)
  })

  it('une installation déjà enregistrée ne change rien', () => {
    const first = registerPushInstallation(true)
    const state = snoozePushAdoption(NOW)

    expect(registerPushInstallation(true)).toEqual(state)
    expect(first.installed).toBe(true)
  })

  it('un stockage illisible retombe sur l’état par défaut', () => {
    localStorage.setItem('happyrunners:push-adoption:v1', '{pas du json')
    expect(readPushAdoption()).toEqual({
      dismissals: 0,
      snoozedUntil: null,
      installed: false,
    })
  })

  it('borne un nombre de refus incohérent', () => {
    localStorage.setItem(
      'happyrunners:push-adoption:v1',
      JSON.stringify({ dismissals: 99, snoozedUntil: null, installed: false })
    )
    expect(readPushAdoption().dismissals).toBe(ADOPTION_MAX_DISMISSALS)
  })
})
