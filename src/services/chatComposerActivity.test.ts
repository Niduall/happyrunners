import { describe, it, expect, beforeEach, vi } from 'vitest'
import {
  getChatComposerActive,
  setChatComposerActive,
  subscribeChatComposerActivity,
} from './chatComposerActivity'

beforeEach(() => {
  setChatComposerActive(false)
})

describe('chatComposerActivity — saisie partagée', () => {
  it('est inactive au départ', () => {
    expect(getChatComposerActive()).toBe(false)
  })

  it('prévient les abonnés quand la saisie commence et se termine', () => {
    const listener = vi.fn()
    const unsubscribe = subscribeChatComposerActivity(listener)

    setChatComposerActive(true)
    expect(getChatComposerActive()).toBe(true)
    expect(listener).toHaveBeenCalledTimes(1)

    setChatComposerActive(false)
    expect(getChatComposerActive()).toBe(false)
    expect(listener).toHaveBeenCalledTimes(2)

    unsubscribe()
  })

  it('ne notifie pas sans changement', () => {
    const listener = vi.fn()
    subscribeChatComposerActivity(listener)

    setChatComposerActive(false)

    expect(listener).not.toHaveBeenCalled()
  })

  it('oublie un abonné après désabonnement', () => {
    const listener = vi.fn()
    const unsubscribe = subscribeChatComposerActivity(listener)

    unsubscribe()
    setChatComposerActive(true)

    expect(listener).not.toHaveBeenCalled()
  })
})
