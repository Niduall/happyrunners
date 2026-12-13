import { describe, it, expect, vi, beforeEach } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AdminMergeModal } from './AdminMergeModal'
import type {
  MergeProfilePreview,
  MergeProfilesResult,
  ProfileWithPinStatus,
} from '../services/supabaseService'

const PROFILES: ProfileWithPinStatus[] = [
  { user_number: 9, first_name: 'Julie', last_name: 'Dalla Valle', hasPin: true },
  { user_number: 13, first_name: 'Cécile', last_name: 'HOUTMANN', hasPin: false },
  { user_number: 14, first_name: 'Julie', last_name: 'Moudin', hasPin: false },
]

const SOURCE = PROFILES[2]

const PREVIEW: MergeProfilePreview = {
  attendances: { source: 3, target: 1, conflicts: 2 },
  messages: { source: 1, target: 0, conflicts: 0 },
  notification_preferences: { source: 1, target: 1, conflicts: 1 },
}

const RESULT: MergeProfilesResult = {
  source: 14,
  target: 9,
  moved: { attendances: 1, messages: 1, notification_preferences: 0 },
  dropped: { attendances: 2, notification_preferences: 1 },
}

function setup(
  overrides: Partial<Parameters<typeof AdminMergeModal>[0]> = {}
) {
  const onClose = vi.fn()
  const onPreview = vi.fn().mockResolvedValue(PREVIEW)
  const onMerge = vi.fn().mockResolvedValue(RESULT)
  const user = userEvent.setup()

  render(
    <AdminMergeModal
      source={SOURCE}
      profiles={PROFILES}
      onClose={onClose}
      onPreview={onPreview}
      onMerge={onMerge}
      {...overrides}
    />
  )

  return { onClose, onPreview, onMerge, user }
}

async function chooseTarget(
  user: ReturnType<typeof userEvent.setup>,
  target = '9'
) {
  await user.selectOptions(screen.getByLabelText('Profil à conserver'), target)
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('AdminMergeModal — aperçu', () => {
  it('charge l’aperçu du profil choisi et montre les doublons', async () => {
    const { onPreview, user } = setup()

    await chooseTarget(user)

    expect(onPreview).toHaveBeenCalledWith(14, 9)
    expect(
      await screen.findByText('1 à déplacer · 2 ignorés')
    ).toBeInTheDocument()
    expect(screen.getByText('1 à déplacer')).toBeInTheDocument()
    expect(screen.getByText('0 à déplacer · 1 ignoré')).toBeInTheDocument()
    expect(screen.getByText('Présences')).toBeInTheDocument()
    expect(screen.getByText('Messages')).toBeInTheDocument()
  })

  it('n’affiche pas les tables sans donnée', async () => {
    const { user } = setup()
    await chooseTarget(user)
    await screen.findByText('Présences')

    expect(screen.queryByText('Sorties déclarées')).not.toBeInTheDocument()
    expect(screen.queryByText('Réactions')).not.toBeInTheDocument()
  })

  it('annonce quand il n’y a rien à reporter', async () => {
    const empty = {
      attendances: { source: 0, target: 0, conflicts: 0 },
      messages: { source: 0, target: 2, conflicts: 0 },
    }
    const { user } = setup({
      onPreview: vi.fn().mockResolvedValue(empty),
    })

    await chooseTarget(user)

    expect(
      await screen.findByText(
        'Aucune donnée à reporter : ce profil sera simplement supprimé.'
      )
    ).toBeInTheDocument()
  })

  it('affiche l’erreur d’aperçu et permet de réessayer', async () => {
    const onPreview = vi
      .fn()
      .mockRejectedValueOnce(new Error('réseau'))
      .mockResolvedValueOnce(PREVIEW)
    const { user } = setup({ onPreview })

    await chooseTarget(user)

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Impossible de calculer l’aperçu'
    )
    await user.click(screen.getByRole('button', { name: 'Réessayer' }))

    expect(await screen.findByText('Présences')).toBeInTheDocument()
    expect(onPreview).toHaveBeenCalledTimes(2)
  })
})

describe('AdminMergeModal — confirmation', () => {
  it('exige une cible et la confirmation avant de fusionner', async () => {
    const { onMerge, user } = setup()

    const mergeButton = screen.getByRole('button', {
      name: 'Fusionner définitivement',
    })
    expect(mergeButton).toBeDisabled()

    await chooseTarget(user)
    await screen.findByText('Présences')
    expect(mergeButton).toBeDisabled()

    await user.click(screen.getByRole('checkbox'))
    expect(mergeButton).toBeEnabled()

    await user.click(mergeButton)

    expect(onMerge).toHaveBeenCalledWith(14, 9)
    expect(await screen.findByText('Fusion faite')).toBeInTheDocument()
    expect(
      screen.getByText(/Lignes déplacées : 2 · doublons ignorés : 3/)
    ).toBeInTheDocument()
  })

  it('garde la fenêtre ouverte et affiche l’erreur de fusion', async () => {
    const onMerge = vi.fn().mockRejectedValue({
      message: 'Fusion interrompue : des lignes pointent encore vers le profil 14',
    })
    const { onClose, user } = setup({ onMerge })

    await chooseTarget(user)
    await screen.findByText('Présences')
    await user.click(screen.getByRole('checkbox'))
    await user.click(
      screen.getByRole('button', { name: 'Fusionner définitivement' })
    )

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Fusion interrompue'
    )
    expect(onClose).not.toHaveBeenCalled()
    expect(
      screen.getByRole('button', { name: 'Fusionner définitivement' })
    ).toBeEnabled()
  })

  it('ne permet pas de fusionner le profil de la session en cours', () => {
    const { onPreview } = setup({ currentUserNumber: 14 })

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Ce profil est celui avec lequel tu es connecté'
    )
    expect(
      screen.queryByLabelText('Profil à conserver')
    ).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Fermer' })).toBeInTheDocument()
    expect(onPreview).not.toHaveBeenCalled()
  })

  it('se ferme avec Échap', () => {
    const { onClose } = setup()

    fireEvent.keyDown(window, { key: 'Escape' })

    expect(onClose).toHaveBeenCalledTimes(1)
  })
})
