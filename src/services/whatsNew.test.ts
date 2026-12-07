import { describe, it, expect, beforeEach } from 'vitest'
import { hasUnreadNews, markNewsRead } from './whatsNew'
import { WHATS_NEW_VERSION } from '../config/whatsNew'

describe('whatsNew — mémorisation par appareil', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('annonce le lot quand rien n’a encore été lu', () => {
    expect(hasUnreadNews()).toBe(true)
  })

  it('ne réannonce pas un lot déjà lu', () => {
    markNewsRead()

    expect(localStorage.getItem('happyrunners:whatsnew:v1')).toBe(
      WHATS_NEW_VERSION
    )
    expect(hasUnreadNews()).toBe(false)
  })

  it('réannonce un nouveau déploiement', () => {
    localStorage.setItem('happyrunners:whatsnew:v1', '2026-11-01')

    expect(hasUnreadNews()).toBe(true)
  })
})
