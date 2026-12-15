import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RunHistoryRow } from './RunHistoryRow'
import { getWeeklyRunPoints } from '../services/supabaseService'
import type { HistoryRun } from '../services/history'

vi.mock('../services/supabaseService', () => ({
  getWeeklyRunPoints: vi.fn(),
}))

// Leaflet a besoin de dimensions réelles : on isole la carte.
vi.mock('./MapView', () => ({
  MapView: ({ points }: { points: unknown[] }) => (
    <div data-testid="map-view">Points : {points.length}</div>
  ),
}))

const mockGetPoints = vi.mocked(getWeeklyRunPoints)

const run: HistoryRun = {
  userNumber: 1,
  firstName: 'Alice',
  lastName: 'Martin',
  parcoursId: null,
  parcoursName: 'Boucle improvisée',
  source: 'gpx',
  distanceKm: 8.4,
  elevationGainM: 120,
  durationSeconds: 3120,
  hasTrace: true,
  declaredAt: '2026-12-02T18:30:00Z',
}

const POINTS = [
  { lat: 48.6, lng: 6.1 },
  { lat: 48.7, lng: 6.2 },
]

beforeEach(() => {
  vi.clearAllMocks()
  mockGetPoints.mockResolvedValue(POINTS)
})

describe('RunHistoryRow — ligne de sortie', () => {
  it('affiche une ligne de texte quand aucun tracé n’est disponible', () => {
    render(
      <ul>
        <RunHistoryRow
          run={{ ...run, hasTrace: false }}
          weekKey="2026-12-02"
          userNumber={1}
        />
      </ul>
    )

    expect(screen.getByText('Alice (vous)')).toBeInTheDocument()
    expect(screen.getByText(/Boucle improvisée/)).toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('affiche la distance, le temps et l’allure', () => {
    render(
      <ul>
        <RunHistoryRow
          run={{ ...run, hasTrace: false }}
          weekKey="2026-12-02"
          userNumber={1}
        />
      </ul>
    )

    expect(screen.getByText('8,4 km · 52 min · 6:11/km · 9,7 km/h')).toBeInTheDocument()
  })

  it('n’affiche pas d’allure sans temps connu', () => {
    render(
      <ul>
        <RunHistoryRow
          run={{ ...run, durationSeconds: null, hasTrace: false }}
          weekKey="2026-12-02"
          userNumber={1}
        />
      </ul>
    )

    expect(screen.getByText('8,4 km')).toBeInTheDocument()
    expect(screen.queryByText(/\/km/)).not.toBeInTheDocument()
    expect(screen.queryByText(/km\/h/)).not.toBeInTheDocument()
  })

  it('charge le tracé seulement à l’ouverture', async () => {
    const user = userEvent.setup()
    render(
      <ul>
        <RunHistoryRow run={run} weekKey="2026-12-02" userNumber={2} />
      </ul>
    )

    expect(mockGetPoints).not.toHaveBeenCalled()
    expect(
      screen.queryByRole('button', { name: /tracé/ })
    ).toBeInTheDocument()

    await user.click(
      screen.getByRole('button', { name: 'Voir le tracé de Boucle improvisée par Alice' })
    )

    expect(await screen.findByTestId('map-view')).toHaveTextContent('Points : 2')
    expect(mockGetPoints).toHaveBeenCalledWith({
      weekKey: '2026-12-02',
      userNumber: 1,
    })
    expect(
      screen.getByRole('button', {
        name: 'Masquer le tracé de Boucle improvisée par Alice',
      })
    ).toHaveAttribute('aria-expanded', 'true')
  })

  it('ne recharge pas un tracé déjà ouvert', async () => {
    const user = userEvent.setup()
    render(
      <ul>
        <RunHistoryRow run={run} weekKey="2026-12-02" userNumber={1} />
      </ul>
    )

    const button = screen.getByRole('button', { name: /Voir le tracé/ })
    await user.click(button)
    await screen.findByTestId('map-view')
    await user.click(screen.getByRole('button', { name: /Masquer le tracé/ }))
    await user.click(screen.getByRole('button', { name: /Voir le tracé/ }))

    expect(await screen.findByTestId('map-view')).toBeInTheDocument()
    expect(mockGetPoints).toHaveBeenCalledTimes(1)
  })

  it('signale un tracé vide', async () => {
    const user = userEvent.setup()
    mockGetPoints.mockResolvedValue([])
    render(
      <ul>
        <RunHistoryRow run={run} weekKey="2026-12-02" userNumber={1} />
      </ul>
    )

    await user.click(screen.getByRole('button', { name: /Voir le tracé/ }))

    expect(await screen.findByText('Aucun tracé disponible')).toBeInTheDocument()
  })

  it('affiche l’erreur et permet de réessayer', async () => {
    const user = userEvent.setup()
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    mockGetPoints
      .mockRejectedValueOnce(new Error('Réseau indisponible'))
      .mockResolvedValueOnce(POINTS)

    render(
      <ul>
        <RunHistoryRow run={run} weekKey="2026-12-02" userNumber={1} />
      </ul>
    )

    await user.click(screen.getByRole('button', { name: /Voir le tracé/ }))
    expect(
      await screen.findByText('Impossible de charger le tracé')
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Réessayer' }))

    expect(await screen.findByTestId('map-view')).toBeInTheDocument()
    expect(mockGetPoints).toHaveBeenCalledTimes(2)

    consoleError.mockRestore()
  })
})
