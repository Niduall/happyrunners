import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, act, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { AuthProvider } from './useAuth'
import { useAttendance, type Attendee } from './useAttendance'
import { getWeekAttendances, setAttendance, deleteWeekVote, getUserProfile } from '../services/supabaseService'

vi.mock('../services/supabaseService', () => ({
  getWeekAttendances: vi.fn(),
  setAttendance: vi.fn(),
  deleteWeekVote: vi.fn(),
  getUserProfile: vi.fn(),
  createUserProfile: vi.fn(),
  updateUserProfile: vi.fn(),
  findProfileByName: vi.fn(),
  getWeekTallies: vi.fn(),
  getWeekVotes: vi.fn(),
  castWeekVote: vi.fn(),
  touchLastSeen: vi.fn().mockResolvedValue(undefined),
}))

const mockAttendances = vi.mocked(getWeekAttendances)
const mockSet = vi.mocked(setAttendance)
const mockDeleteVote = vi.mocked(deleteWeekVote)
const mockGetProfile = vi.mocked(getUserProfile)

const wrapper = ({ children }: { children: ReactNode }) => <AuthProvider>{children}</AuthProvider>

/** user_number 1 = Alice Dupont (la personne connectée dans ces tests) */
const ALICE = 1

const dbProfile = (over: Partial<Record<string, unknown>> = {}) => ({
  id: 'uuid-1',
  user_number: ALICE,
  first_name: 'Alice',
  last_name: 'Dupont',
  pin_hash: null,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
  ...over,
})

const attendee = (
  userNumber: number,
  status: 'going' | 'skip',
  firstName = 'Alice',
  lastName = 'Dupont'
) => ({ userNumber, firstName, lastName, status })

const renderAttendance = () => renderHook(() => useAttendance(), { wrapper })

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

describe('useAttendance — « pas aujourd’hui » retire le choix de parcours', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.clearAllMocks()

    localStorage.setItem(
      'running_user',
      JSON.stringify({ id: ALICE, firstName: 'Alice', lastName: 'Dupont', name: 'Alice Dupont' })
    )
    // Le profil existe en base, sans PIN → connexion directe
    mockGetProfile.mockResolvedValue(dbProfile() as never)
    mockAttendances.mockResolvedValue([])
    mockSet.mockResolvedValue(undefined)
    mockDeleteVote.mockResolvedValue(undefined)
  })

  it('« je viens » NE supprime PAS le vote de parcours', async () => {
    const { result } = renderAttendance()
    await waitFor(() => expect(result.current.loading).toBe(false))

    await act(async () => {
      await result.current.setMyStatus('going')
    })

    expect(mockSet).toHaveBeenCalledWith({ weekKey: result.current.weekKey, userNumber: ALICE, status: 'going' })
    expect(mockDeleteVote).not.toHaveBeenCalled()
  })

  it('« pas aujourd’hui » SUPPRIME le vote de parcours', async () => {
    const { result } = renderAttendance()
    await waitFor(() => expect(result.current.loading).toBe(false))

    await act(async () => {
      await result.current.setMyStatus('skip')
    })

    expect(mockSet).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'skip', userNumber: ALICE })
    )
    expect(mockDeleteVote).toHaveBeenCalledTimes(1)
    const [userNumber, weekKey] = mockDeleteVote.mock.calls[0]
    expect(userNumber).toBe(ALICE)
    expect(weekKey).toBe(result.current.weekKey)
  })

  it('skip puis going : la suppression n’a lieu qu’une fois', async () => {
    const { result } = renderAttendance()
    await waitFor(() => expect(result.current.loading).toBe(false))

    await act(async () => {
      await result.current.setMyStatus('skip')
    })
    expect(mockDeleteVote).toHaveBeenCalledTimes(1)

    await act(async () => {
      await result.current.setMyStatus('going')
    })
    expect(mockDeleteVote).toHaveBeenCalledTimes(1)
  })

  it('garde la présence si la suppression du vote échoue', async () => {
    // La présence est la source de vérité ; le trigger DB retire le vote.
    // Un échec du filet de sécurité client ne doit pas annuler la réponse.
    mockDeleteVote.mockRejectedValue(new Error('network down'))
    mockAttendances.mockResolvedValue([attendee(ALICE, 'going')])
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})

    const { result } = renderAttendance()
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.myStatus).toBe('going')

    await act(async () => {
      await result.current.setMyStatus('skip')
    })

    expect(mockSet).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'skip', userNumber: ALICE })
    )
    // La réponse reste enregistrée : pas de retour arrière ni d'erreur
    expect(result.current.myStatus).toBe('skip')
    expect(result.current.error).toBeNull()
    expect(warn).toHaveBeenCalled()

    warn.mockRestore()
  })

  it('revient à l’état précédent si la présence n’a pas pu être enregistrée', async () => {
    mockSet.mockRejectedValue(new Error('network down'))
    mockAttendances.mockResolvedValue([attendee(ALICE, 'going')])

    const { result } = renderAttendance()
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.myStatus).toBe('going')

    await act(async () => {
      await result.current.setMyStatus('skip')
    })

    expect(result.current.myStatus).toBe('going')
    expect(result.current.error).toBeTruthy()
    // La suppression du vote part en parallèle : elle est best-effort et ne
    // bloque pas le retour arrière de la présence.
    expect(mockDeleteVote).toHaveBeenCalledTimes(1)
  })

  it('lance la présence et la suppression du vote en parallèle', async () => {
    const attendanceWrite = deferred<void>()
    const voteDelete = deferred<void>()
    mockSet.mockReturnValue(attendanceWrite.promise)
    mockDeleteVote.mockReturnValue(voteDelete.promise)

    const { result } = renderAttendance()
    await waitFor(() => expect(result.current.loading).toBe(false))

    let save!: Promise<void>
    await act(async () => {
      save = result.current.setMyStatus('skip')
      await Promise.resolve()
    })

    // Les deux requêtes sont parties sans attendre la première.
    expect(mockSet).toHaveBeenCalledTimes(1)
    expect(mockDeleteVote).toHaveBeenCalledTimes(1)

    await act(async () => {
      voteDelete.resolve()
      attendanceWrite.resolve()
      await save
    })

    expect(result.current.myStatus).toBe('skip')
    expect(result.current.error).toBeNull()
  })

  it('ne propose un parcours qu’après « je viens »', async () => {
    // Régression : sans réponse (myStatus === null), les parcours étaient
    // proposés. Un nouveau membre pouvait donc voter avant d'avoir dit
    // qu'il venait, et son vote pesait sur le choix du groupe.
    const { result } = renderAttendance()
    await waitFor(() => expect(result.current.loading).toBe(false))

    // Pas encore répondu → pas de parcours proposés
    expect(result.current.myStatus).toBeNull()
    expect(result.current.showParcours).toBe(false)

    await act(async () => {
      await result.current.setMyStatus('going')
    })
    expect(result.current.showParcours).toBe(true)

    await act(async () => {
      await result.current.setMyStatus('skip')
    })
    expect(result.current.showParcours).toBe(false)
  })

  it('une réponse de chargement partie avant l’écriture n’écrase pas « je viens »', async () => {
    // Régression vue en E2E : cliquer « Je viens » pendant le chargement
    // initial laissait les parcours verrouillés jusqu'au polling suivant,
    // car la réponse partie avant l'écriture réappliquait l'ancien état.
    const initialLoad = deferred<Attendee[]>()
    mockAttendances.mockReturnValue(initialLoad.promise)

    const { result } = renderAttendance()
    await waitFor(() => expect(mockAttendances).toHaveBeenCalled())

    await act(async () => {
      await result.current.setMyStatus('going')
    })
    expect(result.current.myStatus).toBe('going')
    expect(result.current.showParcours).toBe(true)

    // La requête partie avant l'écriture revient avec l'état d'avant.
    await act(async () => {
      initialLoad.resolve([])
      await initialLoad.promise
    })

    expect(result.current.myStatus).toBe('going')
    expect(result.current.showParcours).toBe(true)
  })

  it('ré-affiche les préférences si on revient sur « je viens »', async () => {
    const { result } = renderAttendance()
    await waitFor(() => expect(result.current.loading).toBe(false))

    await act(async () => {
      await result.current.setMyStatus('skip')
    })
    expect(result.current.showParcours).toBe(false)

    await act(async () => {
      await result.current.setMyStatus('going')
    })
    expect(result.current.showParcours).toBe(true)
  })

  it('expose le statut de chacun via statusOf', async () => {
    mockAttendances.mockResolvedValue([
      attendee(ALICE, 'skip'),
      attendee(2, 'going', 'Bob', 'Martin'),
    ])

    const { result } = renderAttendance()
    await waitFor(() => expect(result.current.loading).toBe(false))

    expect(result.current.statusOf(ALICE)).toBe('skip')
    expect(result.current.statusOf(2)).toBe('going')
    expect(result.current.statusOf(99)).toBeNull()
  })

  it('remplace la ligne existante au lieu de la dupliquer', async () => {
    mockAttendances.mockResolvedValue([attendee(ALICE, 'going')])

    const { result } = renderAttendance()
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.attendees).toHaveLength(1)

    await act(async () => {
      await result.current.setMyStatus('skip')
    })

    // Toujours 1 seule ligne pour cette personne
    expect(result.current.attendees.filter((a) => a.userNumber === ALICE)).toHaveLength(1)
    expect(result.current.myStatus).toBe('skip')
  })

  it('garde la même référence quand le polling renvoie les mêmes présences', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    mockAttendances.mockImplementation(() =>
      Promise.resolve([attendee(ALICE, 'going')])
    )

    const { result, unmount } = renderAttendance()
    try {
      await waitFor(() => expect(result.current.loading).toBe(false))
      const attendees = result.current.attendees

      await act(async () => {
        await vi.advanceTimersByTimeAsync(30_000)
      })

      expect(result.current.attendees).toBe(attendees)
    } finally {
      unmount()
      vi.useRealTimers()
    }
  })

  it('refuse une réponse sans être connecté', async () => {
    localStorage.clear()

    const { result } = renderAttendance()
    await waitFor(() => expect(result.current.loading).toBe(false))

    await act(async () => {
      await result.current.setMyStatus('skip')
    })

    expect(mockSet).not.toHaveBeenCalled()
    expect(result.current.error).toBeTruthy()
  })
})
