import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { League } from './League'
import { getAllProfiles, getAllWeeklyRuns } from '../services/supabaseService'
import type { WeeklyRun } from '../types/supabase'

// Le compte connecté et la semaine sont figés : le classement ne dépend pas
// du jour où la suite tourne.
vi.mock('../hooks/useAuth', () => ({
  useAuth: () => ({
    user: { id: 1, firstName: 'Alice', lastName: 'Martin', name: 'Alice Martin' },
    loading: false,
    isAuthenticated: true,
  }),
}))

vi.mock('../hooks/useTargetWednesday', () => ({
  useTargetWednesday: () => ({
    weekKey: '2026-11-11',
    weekLabel: 'semaine du 11 nov.',
    date: new Date(2026, 10, 11),
    isRunDay: false,
  }),
}))

vi.mock('../services/supabaseService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../services/supabaseService')>()
  return {
    ...actual,
    getAllProfiles: vi.fn(),
    getAllWeeklyRuns: vi.fn(),
  }
})

const mockProfiles = vi.mocked(getAllProfiles)
const mockRuns = vi.mocked(getAllWeeklyRuns)

const PROFILES = [
  { user_number: 1, first_name: 'Alice', last_name: 'Martin' },
  { user_number: 2, first_name: 'Bob', last_name: 'Durand' },
  { user_number: 3, first_name: 'Chloé', last_name: 'Petit' },
]

function declaredRun(over: Partial<WeeklyRun> = {}): WeeklyRun {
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

function renderLeague() {
  return render(
    <MemoryRouter initialEntries={['/ligue']}>
      <League />
    </MemoryRouter>
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  mockProfiles.mockResolvedValue(PROFILES)
  mockRuns.mockResolvedValue([
    // Alice : deux mercredis dans la fenêtre, une sortie ancienne pour les badges.
    declaredRun({ user_number: 1, week_key: '2026-11-04', distance_km: 8.4 }),
    declaredRun({ user_number: 1, week_key: '2026-10-28', distance_km: 6 }),
    ...Array.from({ length: 8 }, (_, index) =>
      declaredRun({
        user_number: 1,
        week_key: `2025-0${(index % 9) + 1}-01`,
        distance_km: 5,
      })
    ),
    // Bob : un mercredi récent, un mercredi de mars.
    declaredRun({ user_number: 2, week_key: '2026-11-04' }),
    declaredRun({ user_number: 2, week_key: '2026-03-04' }),
  ])
})

describe('League', () => {
  it('affiche le classement par régularité', async () => {
    renderLeague()

    await screen.findByText('Classement')

    const alice = screen.getByText('Alice Martin')
    expect(alice).toBeInTheDocument()
    expect(
      screen.getByText(/2 mercredis sur 12 mercredis/)
    ).toBeInTheDocument()
    expect(
      screen.getByText(/1 mercredi sur 12 mercredis/)
    ).toBeInTheDocument()
    expect(screen.getByText('2 classés')).toBeInTheDocument()
  })

  it('signale la personne connectée', async () => {
    renderLeague()

    await screen.findByText('Classement')
    expect(screen.getByText('vous')).toBeInTheDocument()
  })

  it('affiche les badges cumulés et la fenêtre expliquée', async () => {
    renderLeague()

    await screen.findByText('Classement')
    // 10 sorties au total (2 dans la fenêtre + 8 anciennes) : le badge
    // apparaît dans le classement, et la règle est rappelée plus bas.
    const aliceRow = screen.getByText('Alice Martin').closest('li')
    expect(aliceRow).not.toBeNull()
    expect(within(aliceRow as HTMLElement).getByText('10 sorties')).toBeInTheDocument()
    expect(
      screen.getByText(/Classement sur les 12 derniers mercredis/)
    ).toBeInTheDocument()
  })

  it('compte les membres sans sortie sur la période', async () => {
    renderLeague()

    await screen.findByText('Classement')
    expect(
      screen.getByText(/1 membre n’a pas de sortie sur la période/)
    ).toBeInTheDocument()
  })

  it('bascule entre le trimestre et l’année civile', async () => {
    const user = userEvent.setup()
    renderLeague()

    await screen.findByText('Classement')
    const yearButton = screen.getByRole('button', { name: 'Année 2026' })
    expect(yearButton).toHaveAttribute('aria-pressed', 'false')

    await user.click(yearButton)
    expect(yearButton).toHaveAttribute('aria-pressed', 'true')

    // Bob a deux mercredis en 2026, dont un hors des douze dernières semaines.
    const bobRow = screen.getByText('Bob Durand').closest('li')
    expect(bobRow).not.toBeNull()
    expect(
      within(bobRow as HTMLElement).getByText(/2 mercredis sur \d+ mercredis/)
    ).toBeInTheDocument()
    expect(
      within(bobRow as HTMLElement).getByLabelText('Rang 1')
    ).toBeInTheDocument()
  })

  it('affiche l’erreur et permet de réessayer', async () => {
    mockRuns.mockRejectedValueOnce(new Error('réseau indisponible'))
    renderLeague()

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('réseau indisponible')
    expect(
      screen.getByRole('button', { name: /réessayer/i })
    ).toBeInTheDocument()
  })

  it('annonce une période vide sans inventer de classement', async () => {
    mockRuns.mockResolvedValue([])
    renderLeague()

    await waitFor(() =>
      expect(
        screen.getByText(/Aucune sortie déclarée sur les 12 derniers mercredis/)
      ).toBeInTheDocument()
    )
  })
})
