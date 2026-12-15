import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, act, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { AuthProvider } from '../hooks/useAuth'
import { Chat } from './Chat'
import { setChatComposerActive } from '../services/chatComposerActivity'
import {
  getAllProfiles,
  getRecentMessages,
  pinMessage,
  purgeOldMessages,
} from '../services/supabaseService'
import { MESSAGES_LAST_READ_KEY } from '../services/messages'
import type { Message } from '../types/supabase'

// Mock partiel : on ne remplace que ce que la page appelle réellement.
vi.mock('../services/supabaseService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../services/supabaseService')>()
  return {
    ...actual,
    getRecentMessages: vi.fn(),
    getAllProfiles: vi.fn(),
    purgeOldMessages: vi.fn(),
    pinMessage: vi.fn(),
  }
})

const mockGet = vi.mocked(getRecentMessages)
const mockProfiles = vi.mocked(getAllProfiles)
const mockPurge = vi.mocked(purgeOldMessages)
const mockPin = vi.mocked(pinMessage)

const NOW = new Date().toISOString()

function message(id: string, userNumber: number, body: string): Message {
  return { id, user_number: userNumber, body, created_at: NOW }
}

function renderChat() {
  return render(
    <MemoryRouter initialEntries={['/messages']}>
      <AuthProvider>
        <Chat />
      </AuthProvider>
    </MemoryRouter>
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  setChatComposerActive(false)
  mockGet.mockResolvedValue([])
  mockPurge.mockResolvedValue(undefined)
  mockPin.mockResolvedValue(undefined)
  mockProfiles.mockResolvedValue([
    { user_number: 2, first_name: 'Ada', last_name: 'Lovelace' },
  ])
})

describe('Chat — lecture ouverte', () => {
  it('affiche les messages avec le prénom de leur auteur', async () => {
    mockGet.mockResolvedValue([
      message('m1', 2, 'Bonjour tout le monde'),
      message('m2', 2, 'Ça va ?'),
    ])

    renderChat()

    expect(await screen.findByText('Bonjour tout le monde')).toBeInTheDocument()
    expect(screen.getByText('Ça va ?')).toBeInTheDocument()
    expect(screen.getByText('Aujourd’hui')).toBeInTheDocument()
    // Deux messages consécutifs du même auteur : le prénom n'est écrit qu'une fois.
    expect(screen.getAllByText('Ada')).toHaveLength(1)
  })

  it('distingue deux personnes qui partagent un prénom', async () => {
    // Le groupe compte deux Julie : « Julie » seul ne dirait pas qui parle.
    mockProfiles.mockResolvedValue([
      { user_number: 9, first_name: 'Julie', last_name: 'Dalla Valle' },
      { user_number: 14, first_name: 'Julie', last_name: 'Moudin' },
    ])
    mockGet.mockResolvedValue([
      message('m1', 9, 'Je pars de la gare'),
      message('m2', 14, 'Moi aussi'),
    ])

    renderChat()

    expect(await screen.findByText('Julie D.')).toBeInTheDocument()
    expect(screen.getByText('Julie M.')).toBeInTheDocument()
  })

  it('propose de se connecter pour écrire sans identité', async () => {
    renderChat()

    expect(
      await screen.findByText('Choisis ton nom pour écrire.')
    ).toBeInTheDocument()
    expect(screen.queryByLabelText('Ton message')).not.toBeInTheDocument()
  })

  it('invite à lancer la conversation quand le fil est vide', async () => {
    renderChat()

    expect(
      await screen.findByText(/Aucun message pour l’instant/)
    ).toBeInTheDocument()
  })

  it('marque le fil comme lu après chargement', async () => {
    mockGet.mockResolvedValue([message('m1', 2, 'Bonjour')])

    renderChat()
    await screen.findByText('Bonjour')

    await waitFor(() =>
      expect(localStorage.getItem(MESSAGES_LAST_READ_KEY)).not.toBeNull()
    )
  })

  it('signale une erreur de chargement sans casser la page', async () => {
    mockGet.mockRejectedValue(new Error('lecture refusée'))

    renderChat()

    expect(await screen.findByRole('alert')).toHaveTextContent('lecture refusée')
    // La zone de saisie reste disponible : l'erreur est passagère.
    expect(
      screen.getByText('Choisis ton nom pour écrire.')
    ).toBeInTheDocument()
  })
})

describe('Chat — clavier mobile', () => {
  it('se cale sur la hauteur visible et libère la place de la barre en saisie', () => {
    Object.defineProperty(window, 'visualViewport', {
      configurable: true,
      value: {
        height: 500,
        offsetTop: 40,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      },
    })

    try {
      const { container } = renderChat()
      const root = container.firstElementChild as HTMLElement

      expect(root).toHaveStyle({ height: '500px', top: '40px' })
      expect(root.className).toContain('pb-[calc(3.5rem')

      act(() => setChatComposerActive(true))

      // La barre basse est masquée : sa réserve de hauteur disparaît, le
      // composeur vient se poser juste au-dessus du clavier.
      expect(root.className).not.toContain('pb-[calc(3.5rem')
    } finally {
      Object.defineProperty(window, 'visualViewport', {
        configurable: true,
        value: undefined,
      })
      setChatComposerActive(false)
    }
  })

  it('empêche le document de défiler derrière le chat', () => {
    const { unmount } = renderChat()

    expect(document.body.style.overflow).toBe('hidden')

    unmount()

    expect(document.body.style.overflow).toBe('')
  })
})

describe('Chat — le fil reste au bas', () => {
  function setScrollMetrics(
    element: HTMLElement,
    scrollHeight: number,
    clientHeight: number
  ) {
    Object.defineProperty(element, 'scrollHeight', {
      configurable: true,
      value: scrollHeight,
    })
    Object.defineProperty(element, 'clientHeight', {
      configurable: true,
      value: clientHeight,
    })
  }

  function installViewport(height: number) {
    const listeners = new Map<string, Set<() => void>>()
    const viewport = {
      height,
      offsetTop: 0,
      addEventListener: vi.fn((type: string, listener: () => void) => {
        if (!listeners.has(type)) listeners.set(type, new Set())
        listeners.get(type)?.add(listener)
      }),
      removeEventListener: vi.fn((type: string, listener: () => void) => {
        listeners.get(type)?.delete(listener)
      }),
    }

    Object.defineProperty(window, 'visualViewport', {
      configurable: true,
      value: viewport,
    })

    return {
      viewport,
      resize(nextHeight: number) {
        viewport.height = nextHeight
        for (const listener of listeners.get('resize') ?? []) listener()
      },
      restore() {
        Object.defineProperty(window, 'visualViewport', {
          configurable: true,
          value: undefined,
        })
      },
    }
  }

  it('recale le dernier message quand on commence à écrire', async () => {
    mockGet.mockResolvedValue([message('m1', 2, 'Bonjour')])
    renderChat()
    const log = await screen.findByRole('log')
    // Attendre le message : sinon l'effet d'arrivée en bas peut s'exécuter
    // après le réglage manuel du défilement et fausser le test.
    await screen.findByText('Bonjour')
    setScrollMetrics(log, 1200, 0)
    log.scrollTop = 0

    act(() => setChatComposerActive(true))

    expect(log.scrollTop).toBe(1200)
    setChatComposerActive(false)
  })

  it('garde le bas quand le clavier réduit la hauteur visible', async () => {
    const fake = installViewport(900)

    try {
      mockGet.mockResolvedValue([message('m1', 2, 'Bonjour')])
      renderChat()
      const log = await screen.findByRole('log')
      // Attendre le message : sinon l'effet d'arrivée en bas peut s'exécuter
      // après le réglage manuel du défilement et fausser le test.
      await screen.findByText('Bonjour')
      setScrollMetrics(log, 1400, 0)

      act(() => fake.resize(420))

      expect(log.scrollTop).toBe(1400)
    } finally {
      fake.restore()
    }
  })

  it('reste au bas quand une image finit de charger', async () => {
    let notifyResize: (() => void) | null = null

    class FakeResizeObserver {
      constructor(callback: () => void) {
        notifyResize = callback
      }
      observe() {}
      unobserve() {}
      disconnect() {
        notifyResize = null
      }
    }

    vi.stubGlobal('ResizeObserver', FakeResizeObserver)

    try {
      mockGet.mockResolvedValue([message('m1', 2, 'Bonjour')])
      renderChat()
      const log = await screen.findByRole('log')
      // Attendre le message : sinon l'effet d'arrivée en bas peut s'exécuter
      // après le réglage manuel du défilement et fausser le test.
      await screen.findByText('Bonjour')
      setScrollMetrics(log, 1200, 400)
      log.scrollTop = 800

      // Le GIF du dernier message vient d'ajouter sa hauteur.
      act(() => notifyResize?.())

      expect(log.scrollTop).toBe(1200)
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('ne recale pas le fil quand une image charge pendant une lecture plus haut', async () => {
    let notifyResize: (() => void) | null = null

    class FakeResizeObserver {
      constructor(callback: () => void) {
        notifyResize = callback
      }
      observe() {}
      unobserve() {}
      disconnect() {
        notifyResize = null
      }
    }

    vi.stubGlobal('ResizeObserver', FakeResizeObserver)

    try {
      mockGet.mockResolvedValue([message('m1', 2, 'Bonjour')])
      renderChat()
      const log = await screen.findByRole('log')
      // Attendre le message : sinon l'effet d'arrivée en bas peut s'exécuter
      // après le réglage manuel du défilement et fausser le test.
      await screen.findByText('Bonjour')
      setScrollMetrics(log, 1400, 400)

      log.scrollTop = 0
      fireEvent.scroll(log)

      act(() => notifyResize?.())

      expect(log.scrollTop).toBe(0)
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('ne vole pas le défilement de quelqu’un qui lit plus haut', async () => {
    const fake = installViewport(900)

    try {
      mockGet.mockResolvedValue([message('m1', 2, 'Bonjour')])
      renderChat()
      const log = await screen.findByRole('log')
      // Attendre le message : sinon l'effet d'arrivée en bas peut s'exécuter
      // après le réglage manuel du défilement et fausser le test.
      await screen.findByText('Bonjour')
      setScrollMetrics(log, 1400, 400)
      log.scrollTop = 0
      fireEvent.scroll(log)

      act(() => fake.resize(420))

      expect(log.scrollTop).toBe(0)
    } finally {
      fake.restore()
    }
  })
})

describe('Chat — message épinglé', () => {  it('garde le message épinglé au-dessus du fil', async () => {
    mockGet.mockResolvedValue([
      {
        ...message('m1', 2, 'Parcours du jour : les berges'),
        pinned_at: NOW,
      },
      message('m2', 2, 'D’accord'),
    ])

    renderChat()

    const banner = await screen.findByLabelText('Aller au message épinglé')
    expect(banner).toHaveTextContent('Message épinglé · Ada')
    expect(banner).toHaveTextContent('Parcours du jour : les berges')
  })

  it('retire l’épingle depuis le bandeau', async () => {
    mockGet.mockResolvedValue([
      {
        ...message('m1', 2, 'Consignes de sécurité'),
        pinned_at: NOW,
      },
    ])
    const user = userEvent.setup()

    renderChat()

    await user.click(await screen.findByLabelText('Retirer l’épingle'))

    expect(mockPin).toHaveBeenCalledWith(null)
    await waitFor(() =>
      expect(
        screen.queryByLabelText('Aller au message épinglé')
      ).not.toBeInTheDocument()
    )
  })
})
