import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { ParcoursList } from './ParcoursList'
import { AuthProvider } from '../hooks/useAuth'
import { getParcours, deleteParcours, updateParcours, getWeekTallies } from '../services/supabaseService'
import { parseGPX } from '../services/gpxParser'

vi.mock('../services/supabaseService', () => ({
  getParcours: vi.fn(),
  getParcoursPoints: vi.fn(),
  addParcours: vi.fn(),
  deleteParcours: vi.fn(),
  updateParcours: vi.fn(),
  getUserProfile: vi.fn().mockResolvedValue(null),
  upsertUserProfile: vi.fn(),
  findProfileByName: vi.fn(),
  updateUserProfile: vi.fn(),
  createUserProfile: vi.fn(),
  getWeekTallies: vi.fn(),
  getWeekVotes: vi.fn(),
  castWeekVote: vi.fn(),
  deleteWeekVote: vi.fn(),
  getWeekAttendances: vi.fn(),
  setAttendance: vi.fn(),
  getRoster: vi.fn(),
  touchLastSeen: vi.fn().mockResolvedValue(undefined),
}))

vi.mock('../services/gpxParser', () => ({ parseGPX: vi.fn() }))

const mockGetParcours = vi.mocked(getParcours)
const mockDeleteParcours = vi.mocked(deleteParcours)
const mockUpdateParcours = vi.mocked(updateParcours)
const mockParseGPX = vi.mocked(parseGPX)
const mockGetTallies = vi.mocked(getWeekTallies)

const seed = () => {
  localStorage.setItem(
    'running_user',
    JSON.stringify({ id: 3, firstName: 'Paul', lastName: 'Martin', name: 'Paul Martin' })
  )
}

const parcours = (id: string, name: string) => ({
  id,
  name,
  distance_km: 5,
  elevation_gain_m: 50,
  points: [],
  created_by: 3,
})

const renderPage = () =>
  render(
    <MemoryRouter>
      <AuthProvider>
        <ParcoursList />
      </AuthProvider>
    </MemoryRouter>
  )

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  vi.clearAllMocks()
  vi.restoreAllMocks()
  // Le verrou admin dépend de VITE_ADMIN_CODE. Sans ce stub, ces tests
  // passeraient ou échoueraient selon le .env du développeur.
  //
  // On le neutralise ici (pas de code configuré) : ces tests portent sur la
  // confirmation de suppression. Le cadenas et son déverrouillage ont leurs
  // propres tests dans ParcoursList.admin.test.tsx.
  vi.stubEnv('VITE_ADMIN_CODE', '')
  seed()
  mockDeleteParcours.mockResolvedValue(undefined)
  mockUpdateParcours.mockResolvedValue({} as never)
  mockGetTallies.mockResolvedValue([] as never)
  mockGetParcours.mockResolvedValue([
    parcours('p1', 'Bois de Haye'),
    parcours('p2', 'Bosserville'),
  ] as never)
})

describe('ParcoursList — suppression', () => {
  it('un clic ouvre une confirmation et ne supprime rien', async () => {
    // ⚠️ Régression observée en prod : la suppression partait sans confirmation
    // lisible et la liste ne se rechargeait pas (30 s d'attente).
    const user = userEvent.setup()
    renderPage()

    await screen.findByText('Bois de Haye')
    await user.click(screen.getAllByLabelText('Supprimer')[0])

    // Une modale explicite apparaît, et rien n'est encore supprimé
    expect(await screen.findByRole('dialog')).toBeInTheDocument()
    expect(screen.getByText('Supprimer ce parcours ?')).toBeInTheDocument()
    // Le nom est rappelé dans la modale, pour ne pas supprimer le mauvais
    expect(
      within(screen.getByRole('dialog')).getByText('Bois de Haye')
    ).toBeInTheDocument()
    expect(mockDeleteParcours).not.toHaveBeenCalled()
  })

  it('« Annuler » ne supprime rien', async () => {
    const user = userEvent.setup()
    renderPage()

    await screen.findByText('Bois de Haye')
    await user.click(screen.getAllByLabelText('Supprimer')[0])
    await screen.findByRole('dialog')

    await user.click(screen.getByRole('button', { name: 'Annuler' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(mockDeleteParcours).not.toHaveBeenCalled()
    expect(screen.getByText('Bois de Haye')).toBeInTheDocument()
  })

  it('« Supprimer » ne supprime qu’un seul parcours', async () => {
    // ⚠️ Régression : un clic unique partait sur DEUX requêtes DELETE.
    const user = userEvent.setup()
    renderPage()

    await screen.findByText('Bois de Haye')
    await user.click(screen.getAllByLabelText('Supprimer')[0])
    await screen.findByRole('dialog')

    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Supprimer' })
    )

    await waitFor(() => expect(mockDeleteParcours).toHaveBeenCalled())
    expect(mockDeleteParcours).toHaveBeenCalledTimes(1)
    expect(mockDeleteParcours).toHaveBeenCalledWith('p1')
  })

  it('retire le parcours de la liste sans rechargement manuel', async () => {
    const user = userEvent.setup()
    renderPage()

    await screen.findByText('Bois de Haye')

    // Après suppression, la base ne renvoie plus que p2
    mockGetParcours.mockResolvedValue([parcours('p2', 'Bosserville')] as never)

    await user.click(screen.getAllByLabelText('Supprimer')[0])
    await screen.findByRole('dialog')
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Supprimer' })
    )

    await waitFor(() => expect(screen.queryByText('Bois de Haye')).not.toBeInTheDocument())
    // Le parcours suivant est toujours là
    expect(screen.getByText('Bosserville')).toBeInTheDocument()
  })

  it('annonce le nombre de votes qui seront perdus', async () => {
    const user = userEvent.setup()
    mockGetTallies.mockResolvedValue([
      { parcoursId: 'p1', yes: 3, no: 1 },
      { parcoursId: 'p2', yes: 0, no: 0 },
    ] as never)

    renderPage()
    await screen.findByText('Bois de Haye')

    await user.click(screen.getAllByLabelText('Supprimer')[0])

    expect(await screen.findByText(/3 votes seront perdus/)).toBeInTheDocument()
  })

  it('n’annonce pas de votes quand le parcours n’en a aucun', async () => {
    const user = userEvent.setup()
    mockGetTallies.mockResolvedValue([{ parcoursId: 'p2', yes: 1, no: 0 }] as never)

    renderPage()
    await screen.findByText('Bois de Haye')

    await user.click(screen.getAllByLabelText('Supprimer')[0])
    await screen.findByRole('dialog')

    expect(screen.queryByText(/vote/)).not.toBeInTheDocument()
  })

  it('affiche une erreur si la suppression échoue et garde le parcours', async () => {
    const user = userEvent.setup()
    mockDeleteParcours.mockRejectedValue(new Error('network'))
    const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {})

    renderPage()
    await screen.findByText('Bois de Haye')
    await user.click(screen.getAllByLabelText('Supprimer')[0])
    await screen.findByRole('dialog')
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Supprimer' })
    )

    await waitFor(() =>
      expect(alertSpy).toHaveBeenCalledWith('Impossible de supprimer « Bois de Haye »')
    )
    // Le parcours est toujours dans la liste : rien n'a été supprimé
    expect(screen.getAllByText('Bois de Haye').length).toBeGreaterThan(0)
    expect(screen.getByText('Bosserville')).toBeInTheDocument()
  })
})

describe('ParcoursList — modification', () => {
  it('le crayon ouvre le renommage et enregistre le nouveau nom', async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('Bois de Haye')

    await user.click(screen.getAllByLabelText('Modifier')[0])

    const dialog = await screen.findByRole('dialog')
    const input = within(dialog).getByLabelText('Nom du parcours')
    expect(input).toHaveValue('Bois de Haye')

    // Après l'écriture, la base renvoie le nouveau nom
    mockGetParcours.mockResolvedValue([
      parcours('p1', 'Boucle du lac'),
      parcours('p2', 'Bosserville'),
    ] as never)

    await user.clear(input)
    await user.type(input, 'Boucle du lac')
    await user.click(within(dialog).getByRole('button', { name: 'Enregistrer' }))

    await waitFor(() =>
      expect(mockUpdateParcours).toHaveBeenCalledWith('p1', { name: 'Boucle du lac' })
    )
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(await screen.findByText('Boucle du lac')).toBeInTheDocument()
    // Le nom d'origine a bien disparu, aucun doublon
    expect(screen.queryByText('Bois de Haye')).not.toBeInTheDocument()
  })

  it('« Annuler » ne modifie rien', async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('Bois de Haye')

    await user.click(screen.getAllByLabelText('Modifier')[0])
    await screen.findByRole('dialog')
    await user.click(screen.getByRole('button', { name: 'Annuler' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(mockUpdateParcours).not.toHaveBeenCalled()
  })

  it('garde la modale ouverte et affiche l’erreur si le renommage échoue', async () => {
    const user = userEvent.setup()
    mockUpdateParcours.mockRejectedValue(new Error('network'))
    renderPage()
    await screen.findByText('Bois de Haye')

    await user.click(screen.getAllByLabelText('Modifier')[0])
    const dialog = await screen.findByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: 'Enregistrer' }))

    expect(await within(dialog).findByRole('alert')).toHaveTextContent('network')
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('« Remplacer le GPX » met à jour le tracé sans changer le nom', async () => {
    const user = userEvent.setup()
    mockParseGPX.mockReturnValue({
      id: '',
      name: 'GPX',
      distance_km: 6.4,
      elevation_gain_m: 120,
      points: [{ lat: 48.6, lng: 6.1 }],
      created_by: null,
      created_at: '',
      updated_at: '',
    })
    renderPage()
    await screen.findByText('Bois de Haye')

    const input = document.getElementById('gpx-upload-p1') as HTMLInputElement
    await user.upload(input, new File(['<gpx />'], 'trace.gpx', { type: 'application/gpx+xml' }))

    await waitFor(() =>
      expect(mockUpdateParcours).toHaveBeenCalledWith('p1', {
        distance_km: 6.4,
        elevation_gain_m: 120,
        points: [{ lat: 48.6, lng: 6.1 }],
      })
    )
    expect(await screen.findByText('Tracé remplacé.')).toBeInTheDocument()
    // Le nom n'est pas dans la requête : il reste inchangé
    expect(screen.getByText('Bois de Haye')).toBeInTheDocument()
  })

  it('signale un GPX invalide sans écrire en base', async () => {
    const user = userEvent.setup()
    mockParseGPX.mockReturnValue(null)
    renderPage()
    await screen.findByText('Bois de Haye')

    const input = document.getElementById('gpx-upload-p1') as HTMLInputElement
    await user.upload(input, new File(['pas un gpx'], 'trace.gpx'))

    expect(await screen.findByRole('alert')).toHaveTextContent('Fichier GPX invalide')
    expect(mockUpdateParcours).not.toHaveBeenCalled()
  })
})

describe('ParcoursList — formulaire accessible', () => {
  it('associe le nom et le fichier GPX à leurs labels', async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('Bois de Haye')

    await user.click(screen.getByRole('button', { name: 'Ajouter un parcours' }))

    expect(screen.getByLabelText('Nom du parcours')).toBeInTheDocument()
    expect(screen.getByLabelText(/Fichier GPX/)).toHaveAttribute('type', 'file')
    expect(screen.getByRole('button', { name: 'Fermer le formulaire' })).toBeInTheDocument()
  })
})

afterEach(() => {
  vi.unstubAllEnvs()
})