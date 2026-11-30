import { describe, it, expect, beforeEach } from 'vitest'
import {
  canPromptInstall,
  promptInstall,
  resetInstallPromptForTests,
  wasInstalled,
} from './installPrompt'

type InstallEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

function installEvent(outcome: 'accepted' | 'dismissed'): InstallEvent {
  const event = new Event('beforeinstallprompt') as InstallEvent
  event.prompt = () => Promise.resolve()
  event.userChoice = Promise.resolve({ outcome })
  return event
}

beforeEach(() => {
  resetInstallPromptForTests()
})

describe('installPrompt', () => {
  it('reste indisponible sans événement du navigateur', async () => {
    expect(canPromptInstall()).toBe(false)
    expect(await promptInstall()).toBe('unavailable')
  })

  it('retient l’événement et installe après acceptation', async () => {
    window.dispatchEvent(installEvent('accepted'))

    expect(canPromptInstall()).toBe(true)
    expect(await promptInstall()).toBe('accepted')
    expect(wasInstalled()).toBe(true)
    // L'événement est à usage unique.
    expect(canPromptInstall()).toBe(false)
  })

  it('un refus n’installe pas mais consomme l’événement', async () => {
    window.dispatchEvent(installEvent('dismissed'))

    expect(await promptInstall()).toBe('dismissed')
    expect(wasInstalled()).toBe(false)
    expect(canPromptInstall()).toBe(false)
  })

  it('`appinstalled` marque l’app installée et retire le bouton', () => {
    window.dispatchEvent(installEvent('accepted'))
    expect(canPromptInstall()).toBe(true)

    window.dispatchEvent(new Event('appinstalled'))

    expect(wasInstalled()).toBe(true)
    expect(canPromptInstall()).toBe(false)
  })
})
