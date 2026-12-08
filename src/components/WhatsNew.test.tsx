import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { WhatsNew } from './WhatsNew'
import { WHATS_NEW, WHATS_NEW_VERSION } from '../config/whatsNew'

beforeEach(() => {
  localStorage.clear()
})

describe('WhatsNew — pastille des nouveautés', () => {
  it('affiche le bandeau tant que le lot n’est pas lu', () => {
    render(<WhatsNew />)

    expect(
      screen.getByRole('button', { name: /Nouveautés/ })
    ).toBeInTheDocument()
    expect(screen.getByText(WHATS_NEW[0].title)).toBeInTheDocument()
  })

  it('ouvre la liste et marque le lot comme lu', async () => {
    const user = userEvent.setup()
    render(<WhatsNew />)

    await user.click(screen.getByRole('button', { name: /Nouveautés/ }))

    expect(
      screen.getByRole('dialog', { name: 'Nouveautés' })
    ).toBeInTheDocument()
    expect(screen.getByText('Les parcours en une ligne')).toBeInTheDocument()
    expect(screen.getByText('Une météo plus discrète')).toBeInTheDocument()
    expect(localStorage.getItem('happyrunners:whatsnew:v1')).toBe(
      WHATS_NEW_VERSION
    )
  })

  it('disparaît une fois refermé', async () => {
    const user = userEvent.setup()
    render(<WhatsNew />)

    await user.click(screen.getByRole('button', { name: /Nouveautés/ }))
    await user.click(screen.getByRole('button', { name: 'Compris' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: /Nouveautés/ })
    ).not.toBeInTheDocument()
  })

  it('reste absente quand le lot est déjà lu', () => {
    localStorage.setItem('happyrunners:whatsnew:v1', WHATS_NEW_VERSION)

    render(<WhatsNew />)

    expect(screen.queryByText('Nouveautés')).not.toBeInTheDocument()
  })

  it('se ferme avec Échap', async () => {
    const user = userEvent.setup()
    render(<WhatsNew />)

    await user.click(screen.getByRole('button', { name: /Nouveautés/ }))
    await user.keyboard('{Escape}')

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})
