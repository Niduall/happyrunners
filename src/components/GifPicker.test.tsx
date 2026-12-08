import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { GifPicker } from './GifPicker'
import { searchGifs } from '../services/gifs'

vi.mock('../services/gifs', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../services/gifs')>()
  return { ...actual, searchGifs: vi.fn() }
})

const mockSearch = vi.mocked(searchGifs)

const GIFS = [
  {
    id: '1',
    title: 'Hello',
    url: 'https://static.klipy.com/ii/1/2/hello.webp',
  },
  {
    id: '2',
    title: 'Course à pied',
    url: 'https://static.klipy.com/ii/3/4/course.webp',
  },
]

function renderPicker() {
  const onSelect = vi.fn()
  const onClose = vi.fn()
  render(<GifPicker onSelect={onSelect} onClose={onClose} />)
  return { onSelect, onClose }
}

beforeEach(() => {
  vi.clearAllMocks()
  mockSearch.mockResolvedValue(GIFS)
})

describe('GifPicker — tendances et recherche', () => {
  it('affiche les tendances à l’ouverture', async () => {
    renderPicker()

    expect(
      await screen.findByRole('button', { name: 'Envoyer le GIF : Hello' })
    ).toBeInTheDocument()
    expect(mockSearch).toHaveBeenCalledWith('', expect.any(AbortSignal))
  })

  it('cherche après une courte pause et remplace la grille', async () => {
    const user = userEvent.setup()
    renderPicker()
    await screen.findByRole('button', { name: /Hello/ })
    mockSearch.mockClear()
    mockSearch.mockResolvedValue([
      {
        id: '3',
        title: 'Marathon',
        url: 'https://static.klipy.com/ii/5/6/marathon.webp',
      },
    ])

    await user.type(screen.getByLabelText('Rechercher un GIF'), 'course')

    expect(
      await screen.findByRole('button', {
        name: 'Envoyer le GIF : Marathon',
      })
    ).toBeInTheDocument()
    expect(mockSearch).toHaveBeenLastCalledWith(
      'course',
      expect.any(AbortSignal)
    )
  })

  it('signale une recherche vide', async () => {
    const user = userEvent.setup()
    mockSearch.mockResolvedValue([])
    renderPicker()

    expect(await screen.findByText('Aucun GIF pour le moment.')).toBeInTheDocument()

    await user.type(screen.getByLabelText('Rechercher un GIF'), 'introuvable')
    expect(
      await screen.findByText('Aucun GIF trouvé pour « introuvable ».')
    ).toBeInTheDocument()
  })

  it('affiche l’erreur et permet de réessayer', async () => {
    const user = userEvent.setup()
    mockSearch
      .mockRejectedValueOnce(new Error('Réseau indisponible'))
      .mockResolvedValueOnce(GIFS)
    renderPicker()

    expect(
      await screen.findByText('Réseau indisponible')
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Réessayer' }))

    expect(
      await screen.findByRole('button', { name: /Hello/ })
    ).toBeInTheDocument()
    expect(mockSearch).toHaveBeenCalledTimes(2)
  })
})

describe('GifPicker — pas de zoom sur mobile', () => {
  it('laisse le champ à 16 px et ne prend pas le focus tout seul', () => {
    renderPicker()

    const field = screen.getByLabelText('Rechercher un GIF')
    // Sous 16 px, Safari iOS zoome sur le champ et la page reste agrandie.
    expect(field).toHaveClass('text-base')
    expect(field).not.toHaveFocus()
  })
})

describe('GifPicker — feuille mobile', () => {
  it('épouse la zone visible au-dessus du clavier', () => {
    Object.defineProperty(window, 'visualViewport', {
      configurable: true,
      value: {
        height: 420,
        offsetTop: 100,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      },
    })

    try {
      renderPicker()
      const sheet = screen.getByRole('dialog', {
        name: 'Choisir un GIF',
      }).parentElement as HTMLElement

      expect(sheet).toHaveStyle({ top: '100px', height: '420px' })
    } finally {
      Object.defineProperty(window, 'visualViewport', {
        configurable: true,
        value: undefined,
      })
    }
  })

  it('ferme au clic sur le fond', () => {
    const { onClose } = renderPicker()
    const sheet = screen.getByRole('dialog', {
      name: 'Choisir un GIF',
    }).parentElement as HTMLElement

    fireEvent.click(sheet)

    expect(onClose).toHaveBeenCalled()
  })
})

describe('GifPicker — choix et fermeture', () => {
  it('renvoie l’URL du GIF choisi', async () => {
    const user = userEvent.setup()
    const { onSelect } = renderPicker()

    await user.click(
      await screen.findByRole('button', { name: 'Envoyer le GIF : Hello' })
    )

    expect(onSelect).toHaveBeenCalledWith(GIFS[0].url)
  })

  it('ferme le sélecteur', async () => {
    const user = userEvent.setup()
    const { onClose } = renderPicker()

    await screen.findByRole('button', { name: /Hello/ })
    await user.click(
      screen.getByRole('button', { name: 'Fermer le sélecteur de GIF' })
    )

    expect(onClose).toHaveBeenCalled()
  })
})
