import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { Home } from './Home'
import { useAuth } from '../hooks/useAuth'
import { useAttendance } from '../hooks/useAttendance'
import { useTargetWednesday } from '../hooks/useTargetWednesday'
import { useParcoursVotes } from '../hooks/useParcoursVotes'
import { getWeeklyRunSkip, getWeeklyRuns } from '../services/supabaseService'

vi.mock('../hooks/useAuth', () => ({ useAuth: vi.fn() }))
vi.mock('../hooks/useUnreadMessages', () => ({ useUnreadMessages: vi.fn(() => 0) }))
vi.mock('../hooks/useWeather', () => ({
  useWeather: () => ({
    weather: null,
    loading: false,
    error: null,
    refresh: vi.fn(),
    fetchedAt: null,
  }),
}))
vi.mock('../hooks/useParcours', () => ({
  useParcours: () => ({
    parcoursList: [
      {
        id: 'p1',
        name: 'Bords de Marne',
        distance_km: 8,
        elevation_gain_m: 100,
        created_by: 1,
        created_at: '2026-09-01T00:00:00Z',
        updated_at: '2026-09-01T00:00:00Z',
      },
    ],
    loading: false,
  }),
}))
vi.mock('../hooks/useParcoursVotes', () => ({ useParcoursVotes: vi.fn() }))
vi.mock('../hooks/useAttendance', () => ({ useAttendance: vi.fn() }))
vi.mock('../hooks/useProfiles', () => ({ useProfiles: () => ({ profiles: [] }) }))
vi.mock('../hooks/useTargetWednesday', () => ({ useTargetWednesday: vi.fn() }))
vi.mock('../services/weatherApi', () => ({
  getRunForecast: () => null,
  getRunWindow: () => [],
  daysUntilRun: () => 0,
  WEATHER_TIMEZONE: 'Europe/Paris',
}))
vi.mock('../services/supabaseService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../services/supabaseService')>()
  return {
    ...actual,
    getWeeklyRuns: vi.fn(),
    getWeeklyRunSkip: vi.fn(),
  }
})

const mockAuth = vi.mocked(useAuth)
const mockAttendance = vi.mocked(useAttendance)
const mockVotes = vi.mocked(useParcoursVotes)
const mockTarget = vi.mocked(useTargetWednesday)
const mockRuns = vi.mocked(getWeeklyRuns)
const mockSkipLookup = vi.mocked(getWeeklyRunSkip)

function attendance(over: Partial<ReturnType<typeof useAttendance>> = {}) {
  return {
    myStatus: null,
    attendees: [],
    loading: false,
    saving: false,
    error: null,
    setMyStatus: vi.fn(),
    showParcours: false,
    ...over,
  } as ReturnType<typeof useAttendance>
}

function renderHome() {
  return render(
    <MemoryRouter>
      <Home />
    </MemoryRouter>
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  mockAuth.mockReturnValue({
    isAuthenticated: true,
    user: { id: 14, firstName: 'Julie', lastName: 'Moudin', name: 'Julie Moudin' },
  } as ReturnType<typeof useAuth>)
  mockTarget.mockReturnValue({
    weekKey: '2026-11-11',
    weekLabel: 'semaine du 11 nov.',
    date: new Date(2026, 10, 11),
    isRunDay: false,
    runStarted: false,
  })
  mockAttendance.mockReturnValue(attendance())
  mockVotes.mockReturnValue({
    tallies: { p1: { parcoursId: 'p1', yes: 2, no: 0 } },
    myChoice: null,
    weekKey: '2026-11-11',
    weekLabel: 'semaine du 11 nov.',
    loading: false,
    savingParcoursId: null,
    error: null,
    toggleChoice: vi.fn(),
    choiceOf: () => null,
    rankedParcoursIds: ['p1'],
    winners: [],
    isTie: false,
  })
  mockRuns.mockResolvedValue([])
  mockSkipLookup.mockResolvedValue(false)
})

describe('Accueil — parcours avant la réponse', () => {
  it('montre les parcours et les votes même sans avoir répondu', async () => {
    renderHome()

    expect(await screen.findByText('Parcours proposés')).toBeInTheDocument()
    expect(screen.getByText('Bords de Marne')).toBeInTheDocument()
    expect(screen.getByText('2 personnes')).toBeInTheDocument()
    expect(
      screen.getByText(/Dis que tu viens pour voter/)
    ).toBeInTheDocument()
  })

  it('ne propose pas de ligne sélectionnable tant que la présence n’est pas confirmée', async () => {
    renderHome()

    await screen.findByText('Bords de Marne')
    expect(
      screen.queryByRole('button', { name: /Bords de Marne/ })
    ).not.toBeInTheDocument()
  })

  it('ouvre le vote une fois « Je viens » choisi', async () => {
    mockAttendance.mockReturnValue(attendance({ myStatus: 'going', showParcours: true }))

    renderHome()

    expect(
      await screen.findByRole('button', { name: /Bords de Marne/ })
    ).toHaveAttribute('aria-pressed', 'false')
  })

  it('masque les parcours après « Pas cette semaine »', async () => {
    mockAttendance.mockReturnValue(attendance({ myStatus: 'skip' }))

    renderHome()

    // Attendre la fin du squelette : sinon l'absence serait vraie avant même
    // que la question de présence ne soit posée.
    await screen.findByText('Tu viens ?')
    expect(screen.queryByText('Parcours proposés')).not.toBeInTheDocument()
  })
})
