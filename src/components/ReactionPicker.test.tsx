import { describe, it, expect, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ReactionPicker } from './ReactionPicker'

function setup(
  props: Partial<Parameters<typeof ReactionPicker>[0]> = {}
) {
  const onClose = vi.fn()
  const onSelect = vi.fn()
  render(
    <ReactionPicker
      open
      onClose={onClose}
      onSelect={onSelect}
      {...props}
    />
  )
  return { onClose, onSelect }
}

describe('ReactionPicker', () => {
  it('ne rend rien quand il est fermé', () => {
    render(
      <ReactionPicker open={false} onClose={vi.fn()} onSelect={vi.fn()} />
    )

    expect(
      screen.queryByRole('dialog', { name: 'Choisir une réaction' })
    ).not.toBeInTheDocument()
  })

  it('ouvre la recherche, les catégories et la première catégorie', () => {
    setup()

    const dialog = screen.getByRole('dialog', { name: 'Choisir une réaction' })
    expect(within(dialog).getByLabelText('Rechercher un emoji')).toHaveFocus()
    expect(
      within(dialog).getByRole('tab', { name: 'Visages', selected: true })
    ).toBeInTheDocument()
    expect(
      within(dialog).getByRole('button', { name: 'Sourire' })
    ).toBeInTheDocument()
  })

  it('change de catégorie', () => {
    setup()

    fireEvent.click(screen.getByRole('tab', { name: 'Course' }))

    expect(screen.getByRole('tab', { name: 'Course', selected: true })).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'On court' })
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Sourire' })
    ).not.toBeInTheDocument()
  })

  it('filtre par recherche, accents ignorés', async () => {
    const user = userEvent.setup()
    setup()

    await user.type(screen.getByLabelText('Rechercher un emoji'), 'coeur')

    expect(screen.getByRole('button', { name: 'Cœur brisé' })).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Sourire' })
    ).not.toBeInTheDocument()
  })

  it('explique quand la recherche ne trouve rien', async () => {
    const user = userEvent.setup()
    setup()

    await user.type(screen.getByLabelText('Rechercher un emoji'), 'zzzzz')

    expect(screen.getByRole('status')).toHaveTextContent(
      'Aucun emoji pour « zzzzz »'
    )
  })

  it('choisit une réaction et ferme', () => {
    const { onClose, onSelect } = setup()

    fireEvent.click(screen.getByRole('button', { name: 'Sourire' }))

    expect(onSelect).toHaveBeenCalledWith('smile')
    expect(onClose).toHaveBeenCalled()
  })

  it('marque la réaction déjà choisie', () => {
    setup({ myReaction: 'heart_eyes' })

    expect(
      screen.getByRole('button', { name: 'Yeux en cœur' })
    ).toHaveAttribute('aria-pressed', 'true')
    expect(
      screen.getByRole('button', { name: 'Sourire' })
    ).toHaveAttribute('aria-pressed', 'false')
  })

  it('garde la recherche pendant que le fil se rafraîchit', async () => {
    const user = userEvent.setup()
    // Le parent passe une nouvelle fonction à chaque rendu (arrow inline) :
    // un effet dépendant de `onClose` se relancerait toutes les 5 s et
    // viderait la saisie en pleine frappe.
    const { rerender } = render(
      <ReactionPicker open onClose={() => {}} onSelect={() => {}} />
    )

    await user.type(screen.getByLabelText('Rechercher un emoji'), 'coeur')
    rerender(<ReactionPicker open onClose={() => {}} onSelect={() => {}} />)

    const input = screen.getByLabelText('Rechercher un emoji')
    expect(input).toHaveValue('coeur')
    expect(input).toHaveFocus()
  })

  it('se ferme avec Échap', () => {
    const { onClose } = setup()

    fireEvent.keyDown(document, { key: 'Escape' })

    expect(onClose).toHaveBeenCalled()
  })

  it('se ferme avec le bouton Fermer', () => {
    const { onClose } = setup()

    fireEvent.click(screen.getByRole('button', { name: 'Fermer' }))

    expect(onClose).toHaveBeenCalled()
  })
})
