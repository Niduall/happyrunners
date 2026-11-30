import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { PushAdoptionCard } from './PushAdoptionCard'
import { useAuth } from '../hooks/useAuth'
import { useInstallPrompt } from '../hooks/useInstallPrompt'
import { usePushState } from '../hooks/usePushNotifications'
import { isStandalone } from '../services/push'
import { resetPushAdoptionForTests, snoozePushAdoption } from '../services/pushAdoption'

vi.mock('../hooks/useAuth', () => ({ useAuth: vi.fn() }))
vi.mock('../hooks/usePushNotifications', () => ({ usePushState: vi.fn() }))
vi.mock('../hooks/useInstallPrompt', () => ({ useInstallPrompt: vi.fn() }))
vi.mock('../services/push', () => ({ isStandalone: vi.fn() }))

const mockAuth = vi.mocked(useAuth)
const mockPush = vi.mocked(usePushState)
const mockInstall = vi.mocked(useInstallPrompt)
const mockStandalone = vi.mocked(isStandalone)

const pushState = (status: 'available' | 'denied' | 'needs-install' | 'subscribed' | 'loading') => ({
  status,
  preferences: { messages: true, runReminder: true },
  saving: false,
  error: '',
  enable: vi.fn().mockResolvedValue(undefined),
  disable: vi.fn().mockResolvedValue(undefined),
  setPreference: vi.fn().mockResolvedValue(undefined),
})

const installState = (over: Partial<ReturnType<typeof useInstallPrompt>> = {}) => ({
  canInstall: false,
  installed: false,
  promptInstall: vi.fn().mockResolvedValue('unavailable' as const),
  ...over,
})

beforeEach(() => {
  localStorage.clear()
  resetPushAdoptionForTests()
  vi.clearAllMocks()
  mockAuth.mockReturnValue({ isAuthenticated: true } as never)
  mockPush.mockReturnValue(pushState('available') as never)
  mockInstall.mockReturnValue(installState() as never)
  mockStandalone.mockReturnValue(false)
})

describe('PushAdoptionCard', () => {
  it('ne montre rien une fois abonné', () => {
    mockPush.mockReturnValue(pushState('subscribed') as never)
    render(<PushAdoptionCard />)
    expect(screen.queryByText('Active les notifications')).not.toBeInTheDocument()
  })

  it('ne montre rien pour un visiteur', () => {
    mockAuth.mockReturnValue({ isAuthenticated: false } as never)
    render(<PushAdoptionCard />)
    expect(screen.queryByText('Active les notifications')).not.toBeInTheDocument()
  })

  it('propose d’activer les notifications quand l’installation n’est pas requise', async () => {
    const push = pushState('available')
    mockPush.mockReturnValue(push as never)
    const user = userEvent.setup()

    render(<PushAdoptionCard />)
    await user.click(screen.getByRole('button', { name: /Activer les notifications/ }))

    expect(push.enable).toHaveBeenCalledTimes(1)
  })

  it('montre les étapes Safari sur iPhone', () => {
    mockPush.mockReturnValue(pushState('needs-install') as never)
    render(<PushAdoptionCard />)

    expect(
      screen.getByText('Installe l’app pour recevoir les notifications')
    ).toBeInTheDocument()
    expect(screen.getByText('Partager')).toBeInTheDocument()
    expect(screen.getByText('Sur l’écran d’accueil')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Installer l’app/ })).not.toBeInTheDocument()
  })

  it('installe l’app sur Android quand le navigateur le permet', async () => {
    const install = installState({ canInstall: true })
    mockInstall.mockReturnValue(install as never)
    const user = userEvent.setup()

    render(<PushAdoptionCard />)
    expect(screen.getByText('Installe l’app HappyRunners')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Installer l’app/ }))
    expect(install.promptInstall).toHaveBeenCalledTimes(1)
  })

  it('explique le blocage quand la permission est refusée', () => {
    mockPush.mockReturnValue(pushState('denied') as never)
    render(<PushAdoptionCard />)
    expect(screen.getByText('Les notifications sont bloquées')).toBeInTheDocument()
  })

  it('ne relance pas après un retrait explicite', () => {
    localStorage.setItem('happyrunners_push_optout', '1')
    render(<PushAdoptionCard />)
    expect(screen.queryByText('Active les notifications')).not.toBeInTheDocument()
  })

  it('« Plus tard » masque la carte', async () => {
    const user = userEvent.setup()
    render(<PushAdoptionCard />)

    await user.click(screen.getByRole('button', { name: 'Plus tard' }))

    expect(screen.queryByText('Active les notifications')).not.toBeInTheDocument()
    expect(localStorage.getItem('happyrunners:push-adoption:v1')).toContain(
      '"dismissals":1'
    )
  })

  it('reste absente après trois refus', () => {
    const now = Date.now()
    snoozePushAdoption(now)
    snoozePushAdoption(now + 8 * 24 * 60 * 60 * 1000)
    snoozePushAdoption(now + 16 * 24 * 60 * 60 * 1000)

    render(<PushAdoptionCard />)
    expect(screen.queryByText('Active les notifications')).not.toBeInTheDocument()
  })

  it('passe à l’activation une fois l’app installée', () => {
    mockStandalone.mockReturnValue(true)
    render(<PushAdoptionCard />)
    expect(screen.getByText('Active les notifications')).toBeInTheDocument()
  })
})
