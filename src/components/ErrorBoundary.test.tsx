import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ErrorBoundary } from './ErrorBoundary'

/** Enfant qui casse au rendu, avec le message voulu. */
function Bomb({ message }: { message: string }): never {
  throw new Error(message)
}

function memoryStorage() {
  const values = new Map<string, string>()
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value)
    },
  }
}

describe('ErrorBoundary', () => {
  beforeEach(() => {
    // React journalise chaque erreur rattrapée : inutile dans la sortie.
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('laisse passer une application sans erreur', () => {
    render(
      <ErrorBoundary reload={vi.fn()}>
        <p>Contenu normal</p>
      </ErrorBoundary>
    )

    expect(screen.getByText('Contenu normal')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('affiche un écran lisible et propose de recharger', async () => {
    const user = userEvent.setup()
    const reload = vi.fn()

    render(
      <ErrorBoundary reload={reload} storage={memoryStorage()}>
        <Bomb message="Cannot read properties of undefined" />
      </ErrorBoundary>
    )

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('L’application n’a pas pu s’afficher')
    expect(alert).toHaveTextContent('Tes données ne sont pas perdues')

    await user.click(screen.getByRole('button', { name: 'Recharger la page' }))
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('recharge seule quand un fichier différé a disparu', () => {
    const reload = vi.fn()

    render(
      <ErrorBoundary reload={reload} storage={memoryStorage()} now={() => 1_000}>
        <Bomb message="Failed to fetch dynamically imported module: /assets/Chat-abc.js" />
      </ErrorBoundary>
    )

    expect(reload).toHaveBeenCalledTimes(1)
    // Rien ne clignote : la navigation va remplacer la page.
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('montre l’écran d’erreur si le rechargement n’a pas suffi', async () => {
    const reload = vi.fn()
    const storage = memoryStorage()
    storage.setItem('happyrunners:chunk-reload', String(5_000))

    render(
      <ErrorBoundary reload={reload} storage={storage} now={() => 10_000}>
        <Bomb message="Failed to fetch dynamically imported module: /assets/Chat-abc.js" />
      </ErrorBoundary>
    )

    expect(reload).not.toHaveBeenCalled()
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'L’application n’a pas pu s’afficher'
    )
  })
})
