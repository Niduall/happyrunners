import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor, within, act } from '@testing-library/react'
import { ChatComposer } from './ChatComposer'
import {
  getChatComposerActive,
  setChatComposerActive,
} from '../services/chatComposerActivity'

const GIF_URL =
  'https://static.klipy.com/ii/935d7ab9d8c6202580a668421940ec81/14/af/y6iepZM7.gif'

vi.mock('./GifPicker', () => ({
  GifPicker: ({
    onSelect,
    onClose,
  }: {
    onSelect: (url: string) => void
    onClose: () => void
  }) => (
    <div role="dialog" aria-label="Choisir un GIF">
      <button
        type="button"
        onClick={() =>
          onSelect(
            'https://static.klipy.com/ii/935d7ab9d8c6202580a668421940ec81/14/af/y6iepZM7.gif'
          )
        }
      >
        Choisir Hello
      </button>
      <button type="button" onClick={onClose}>
        Fermer
      </button>
    </div>
  ),
}))

function setup(overrides: Partial<Parameters<typeof ChatComposer>[0]> = {}) {
  const onSend = vi.fn().mockResolvedValue(true)
  const onIdentify = vi.fn()

  const view = render(
    <ChatComposer
      canWrite
      onSend={onSend}
      onIdentify={onIdentify}
      {...overrides}
    />
  )

  return {
    onSend,
    onIdentify,
    textarea: screen.getByLabelText('Ton message'),
    unmount: view.unmount,
  }
}

describe('ChatComposer — envoi', () => {
  it('envoie avec Entrée et vide la zone', async () => {
    const { onSend, textarea } = setup()

    fireEvent.change(textarea, { target: { value: '  salut  ' } })
    fireEvent.keyDown(textarea, { key: 'Enter' })

    await waitFor(() => expect(onSend).toHaveBeenCalledWith('salut'))
    await waitFor(() => expect(textarea).toHaveValue(''))
  })

  it('Maj+Entrée n’envoie pas', () => {
    const { onSend, textarea } = setup()

    fireEvent.change(textarea, { target: { value: 'ligne 1' } })
    fireEvent.keyDown(textarea, { key: 'Enter', shiftKey: true })

    expect(onSend).not.toHaveBeenCalled()
  })

  it('n’envoie pas pendant la composition d’un accent', () => {
    const { onSend, textarea } = setup()

    fireEvent.change(textarea, { target: { value: 'accent' } })
    fireEvent.keyDown(textarea, { key: 'Enter', isComposing: true })

    expect(onSend).not.toHaveBeenCalled()
  })

  it('désactive l’envoi tant que la zone est vide', () => {
    setup()

    expect(
      screen.getByRole('button', { name: 'Envoyer le message' })
    ).toBeDisabled()
  })
})

describe('ChatComposer — longueur', () => {
  it('affiche le compteur au-delà de 400 caractères', () => {
    const { textarea } = setup()

    fireEvent.change(textarea, { target: { value: 'a'.repeat(401) } })

    expect(screen.getByText('401/500')).toBeInTheDocument()
  })

  it('refuse un message de plus de 500 caractères', () => {
    const { textarea } = setup()

    fireEvent.change(textarea, { target: { value: 'a'.repeat(501) } })

    expect(screen.getByRole('alert')).toHaveTextContent('501/500')
    expect(
      screen.getByRole('button', { name: 'Envoyer le message' })
    ).toBeDisabled()
  })
})

describe('ChatComposer — lecture sans identité', () => {
  it('propose de se connecter au lieu d’écrire', () => {
    const onIdentify = vi.fn()
    render(
      <ChatComposer canWrite={false} onSend={vi.fn()} onIdentify={onIdentify} />
    )

    expect(screen.getByText('Choisis ton nom pour écrire.')).toBeInTheDocument()
    expect(screen.queryByLabelText('Ton message')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Se connecter' }))
    expect(onIdentify).toHaveBeenCalledTimes(1)
  })
})

describe('ChatComposer — réponse citée', () => {
  const replyTo = { id: 'm1', body: 'Question importante', userNumber: 2 }

  it('affiche l’auteur et l’aperçu du message cité', () => {
    setup({ replyTo, replyToName: 'Ada' })

    expect(screen.getByText('Réponse à Ada')).toBeInTheDocument()
    expect(screen.getByText('Question importante')).toBeInTheDocument()
  })

  it('donne le focus à la saisie quand on choisit de répondre', () => {
    const { textarea } = setup({ replyTo, replyToName: 'Ada' })

    expect(textarea).toHaveFocus()
  })

  it('annule la réponse et rend le focus à la saisie', () => {
    const onCancelReply = vi.fn()
    const { textarea } = setup({ replyTo, replyToName: 'Ada', onCancelReply })

    fireEvent.click(screen.getByRole('button', { name: 'Annuler la réponse' }))

    expect(onCancelReply).toHaveBeenCalledTimes(1)
    expect(textarea).toHaveFocus()
  })

  it('n’affiche aucun bandeau sans message cité', () => {
    setup()

    expect(screen.queryByText(/Réponse à/)).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Annuler la réponse' })
    ).not.toBeInTheDocument()
  })
})

describe('ChatComposer — GIF', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_KLIPY_API_KEY', 'cle-de-test')
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('masque le bouton quand aucune clé n’est configurée', () => {
    vi.stubEnv('VITE_KLIPY_API_KEY', '')

    setup()

    expect(
      screen.queryByRole('button', { name: 'Choisir un GIF' })
    ).not.toBeInTheDocument()
  })

  it('envoie le GIF choisi sans vider le brouillon', async () => {
    const { onSend, textarea } = setup()
    fireEvent.change(textarea, { target: { value: 'mon brouillon' } })

    fireEvent.click(screen.getByRole('button', { name: 'Choisir un GIF' }))
    expect(
      screen.getByRole('dialog', { name: 'Choisir un GIF' })
    ).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Choisir Hello' }))

    await waitFor(() => expect(onSend).toHaveBeenCalledWith(GIF_URL))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(textarea).toHaveValue('mon brouillon')
  })

  it('ferme le sélecteur avec Échap', () => {
    setup()
    fireEvent.click(screen.getByRole('button', { name: 'Choisir un GIF' }))

    fireEvent.keyDown(document, { key: 'Escape' })

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('affiche « GIF » dans la citation au lieu de l’URL', () => {
    setup({ replyTo: { id: 'm1', body: GIF_URL, userNumber: 2 } })

    const banner = screen.getByRole('status')
    expect(within(banner).getByText('GIF')).toBeInTheDocument()
    expect(within(banner).queryByText(GIF_URL)).not.toBeInTheDocument()
  })
})

describe('ChatComposer — clavier mobile', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_KLIPY_API_KEY', 'cle-de-test')
    setChatComposerActive(false)
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    setChatComposerActive(false)
  })

  it('signale la saisie quand le champ prend le focus', () => {
    const { textarea } = setup()

    act(() => textarea.focus())

    expect(getChatComposerActive()).toBe(true)
  })

  it('reste actif quand le focus passe au sélecteur de GIF', () => {
    const { textarea } = setup()

    act(() => textarea.focus())
    act(() =>
      screen.getByRole('button', { name: 'Choisir un GIF' }).focus()
    )

    expect(getChatComposerActive()).toBe(true)
  })

  it('libère la barre quand le focus quitte le composeur', () => {
    const { textarea } = setup()

    act(() => textarea.focus())
    act(() => textarea.blur())

    expect(getChatComposerActive()).toBe(false)
  })

  it('libère la barre au démontage de la page', () => {
    const { textarea, unmount } = setup()

    act(() => textarea.focus())
    unmount()

    expect(getChatComposerActive()).toBe(false)
  })
})
