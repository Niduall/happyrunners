import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, act } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { BottomNav } from './BottomNav'
import { useAuth } from '../hooks/useAuth'
import { useUnreadMessages } from '../hooks/useUnreadMessages'
import { setChatComposerActive } from '../services/chatComposerActivity'

vi.mock('../hooks/useAuth', () => ({ useAuth: vi.fn() }))
vi.mock('../hooks/useUnreadMessages', () => ({ useUnreadMessages: vi.fn(() => 0) }))

const mockAuth = vi.mocked(useAuth)
const mockUnread = vi.mocked(useUnreadMessages)

function renderNav(path = '/') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <BottomNav />
    </MemoryRouter>
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  setChatComposerActive(false)
  mockUnread.mockReturnValue(0)
  mockAuth.mockReturnValue({
    isAuthenticated: true,
    user: { id: 14, firstName: 'Julie', lastName: 'Moudin', name: 'Julie Moudin' },
  } as ReturnType<typeof useAuth>)
})

describe('BottomNav — navigation principale', () => {
  it('n’affiche rien pour un visiteur', () => {
    mockAuth.mockReturnValue({
      isAuthenticated: false,
      user: null,
    } as ReturnType<typeof useAuth>)

    renderNav()

    expect(
      screen.queryByRole('navigation', { name: 'Navigation principale' })
    ).not.toBeInTheDocument()
    // Aucun comptage ne part sans identité.
    expect(mockUnread).toHaveBeenCalledWith(false, null)
  })

  it('propose les quatre destinations une fois connecté', () => {
    renderNav()

    for (const name of ['Accueil', 'Historique', 'Ligue', 'Messages']) {
      expect(screen.getByRole('link', { name })).toBeInTheDocument()
    }
    expect(mockUnread).toHaveBeenCalledWith(true, 14)
  })

  it('marque la page courante', () => {
    renderNav('/ligue')

    expect(screen.getByRole('link', { name: 'Ligue' })).toHaveAttribute(
      'aria-current',
      'page'
    )
    expect(screen.getByRole('link', { name: 'Accueil' })).not.toHaveAttribute(
      'aria-current'
    )
  })

  it('affiche le nombre de messages non lus', () => {
    mockUnread.mockReturnValue(3)

    renderNav()

    expect(
      screen.getByRole('link', { name: 'Messages, 3 non lus' })
    ).toBeInTheDocument()
    expect(screen.getByText('3')).toBeInTheDocument()
  })

  it('accorde le libellé au singulier', () => {
    mockUnread.mockReturnValue(1)

    renderNav()

    expect(
      screen.getByRole('link', { name: 'Messages, 1 non lu' })
    ).toBeInTheDocument()
  })

  it('éteint la pastille dès qu’on est sur Messages', () => {
    mockUnread.mockReturnValue(3)

    renderNav('/messages')

    // Ouvrir le chat vaut lecture : la pastille ne doit pas attendre le
    // prochain sondage pour disparaître.
    expect(screen.getByRole('link', { name: 'Messages' })).toBeInTheDocument()
    expect(screen.queryByText('3')).not.toBeInTheDocument()
  })

  it('reste absente des pages d’outils', () => {
    renderNav('/parcours')

    expect(
      screen.queryByRole('navigation', { name: 'Navigation principale' })
    ).not.toBeInTheDocument()
  })

  it('s’efface pendant la saisie pour laisser le composeur au clavier', () => {
    renderNav('/messages')

    expect(
      screen.getByRole('navigation', { name: 'Navigation principale' })
    ).toBeInTheDocument()

    act(() => setChatComposerActive(true))

    expect(
      screen.queryByRole('navigation', { name: 'Navigation principale' })
    ).not.toBeInTheDocument()
  })

  it('revient quand la saisie se termine', () => {
    renderNav('/messages')
    act(() => setChatComposerActive(true))

    act(() => setChatComposerActive(false))

    expect(
      screen.getByRole('navigation', { name: 'Navigation principale' })
    ).toBeInTheDocument()
  })
})
