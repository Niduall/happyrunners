import { useEffect, useState } from 'react'
import { AlertTriangle, GitMerge, X } from 'lucide-react'
import { Button } from './ui/Button'
import type {
  MergeProfilePreview,
  MergeProfilesResult,
  ProfileWithPinStatus,
} from '../services/supabaseService'

const TABLE_LABELS: Record<string, string> = {
  attendances: 'Présences',
  participations: 'Votes de parcours',
  weekly_runs: 'Sorties déclarées',
  weekly_run_skips: '« Pas couru »',
  message_reactions: 'Réactions',
  messages: 'Messages',
  message_replies: 'Réponses citées',
  notification_preferences: 'Préférences de notification',
  push_subscriptions: 'Appareils notifiés',
}

const TABLE_ORDER = [
  'attendances',
  'participations',
  'weekly_runs',
  'weekly_run_skips',
  'message_reactions',
  'messages',
  'message_replies',
  'notification_preferences',
  'push_subscriptions',
]

interface AdminMergeModalProps {
  /** Profil qui sera supprimé après report de ses données. */
  source: ProfileWithPinStatus
  /** Tous les profils, pour choisir celui qui sera conservé. */
  profiles: ProfileWithPinStatus[]
  /** Profil actuellement connecté dans l'application, s'il existe. */
  currentUserNumber?: number
  onClose: () => void
  onPreview: (
    source: number,
    target: number
  ) => Promise<MergeProfilePreview>
  onMerge: (source: number, target: number) => Promise<MergeProfilesResult>
}

function plural(count: number, one: string, many: string): string {
  return `${count} ${count > 1 ? many : one}`
}

/** Message lisible d'une erreur Supabase, sans exposer la pile technique. */
function messageOf(error: unknown, fallback: string): string {
  if (typeof error === 'object' && error !== null) {
    const message = (error as { message?: unknown }).message
    if (typeof message === 'string' && message.trim() !== '') return message
  }
  return fallback
}

function fullName(profile: ProfileWithPinStatus): string {
  return `${profile.first_name} ${profile.last_name}`
}

/**
 * Fusion de deux profils créés pour la même personne.
 *
 * Le profil ouvert ici est celui qui disparaît ; l'admin choisit celui qui est
 * conservé. L'aperçu est chargé avant toute écriture, et la fusion exige une
 * confirmation explicite : c'est une opération définitive.
 *
 * Si le profil source est celui de la session en cours, la fusion est refusée :
 * l'identité locale pointerait vers un profil supprimé. Il faut d'abord se
 * connecter avec le profil à conserver.
 */
export function AdminMergeModal({
  source,
  profiles,
  currentUserNumber,
  onClose,
  onPreview,
  onMerge,
}: AdminMergeModalProps) {
  const [targetNumber, setTargetNumber] = useState<number | ''>('')
  const [preview, setPreview] = useState<MergeProfilePreview | null>(null)
  const [previewLoading, setPreviewLoading] = useState(false)
  const [previewError, setPreviewError] = useState('')
  const [previewTick, setPreviewTick] = useState(0)
  const [confirmed, setConfirmed] = useState(false)
  const [merging, setMerging] = useState(false)
  const [mergeError, setMergeError] = useState('')
  const [result, setResult] = useState<MergeProfilesResult | null>(null)

  const name = fullName(source)
  const target =
    targetNumber === ''
      ? null
      : profiles.find((profile) => profile.user_number === targetNumber) ??
        null
  const targetName = target ? fullName(target) : ''
  const isSelf = currentUserNumber === source.user_number
  const otherProfiles = profiles.filter(
    (profile) => profile.user_number !== source.user_number
  )

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !merging) onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, merging])

  useEffect(() => {
    setConfirmed(false)
    setMergeError('')
    setResult(null)
  }, [targetNumber])

  useEffect(() => {
    if (targetNumber === '' || isSelf) {
      setPreview(null)
      setPreviewError('')
      setPreviewLoading(false)
      return
    }

    let cancelled = false
    setPreviewLoading(true)
    setPreviewError('')
    setPreview(null)

    onPreview(source.user_number, targetNumber)
      .then((data) => {
        if (!cancelled) setPreview(data)
      })
      .catch((error: unknown) => {
        if (cancelled) return
        console.error('[ADMIN] Erreur aperçu fusion:', error)
        setPreviewError('Impossible de calculer l’aperçu. Réessaie.')
      })
      .finally(() => {
        if (!cancelled) setPreviewLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [source.user_number, targetNumber, previewTick, isSelf, onPreview])

  const handleMerge = async () => {
    if (targetNumber === '' || !confirmed) return
    setMerging(true)
    setMergeError('')
    try {
      const summary = await onMerge(source.user_number, targetNumber)
      setResult(summary)
    } catch (error: unknown) {
      console.error('[ADMIN] Erreur fusion profils:', error)
      setMergeError(
        messageOf(error, 'Impossible de fusionner les profils. Réessaie.')
      )
    } finally {
      setMerging(false)
    }
  }

  const rows = preview
    ? TABLE_ORDER.map((table) => ({
        table,
        label: TABLE_LABELS[table] ?? table,
        counts: preview[table],
      })).filter(({ counts }) => counts && counts.source > 0)
    : []

  const movedTotal = result
    ? Object.values(result.moved).reduce((sum, value) => sum + value, 0)
    : 0
  const droppedTotal = result
    ? Object.values(result.dropped).reduce((sum, value) => sum + value, 0)
    : 0

  const canMerge =
    targetNumber !== '' &&
    confirmed &&
    !merging &&
    !previewLoading &&
    previewError === '' &&
    preview !== null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-merge-title"
    >
      <div className="max-h-[90vh] w-full max-w-lg space-y-5 overflow-y-auto rounded-lg bg-white p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3
              id="admin-merge-title"
              className="flex items-center gap-2 text-lg font-semibold text-gray-900"
            >
              <GitMerge className="h-5 w-5 text-primary" aria-hidden="true" />
              Fusionner {name}
            </h3>
            <p className="mt-0.5 text-sm text-gray-500">
              Numéro #{source.user_number}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-gray-400 hover:text-gray-700"
            aria-label="Fermer la fenêtre"
            disabled={merging}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {isSelf ? (
          <div className="space-y-4">
            <div
              role="alert"
              className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <p>
                Ce profil est celui avec lequel tu es connecté. Pour le
                fusionner, connecte-toi d’abord avec le profil à conserver, puis
                relance la fusion sur ce profil.
              </p>
            </div>
            <div className="flex justify-end">
              <Button onClick={onClose}>Fermer</Button>
            </div>
          </div>
        ) : result ? (
          <div className="space-y-4">
            <div
              role="status"
              className="space-y-2 rounded-lg border border-green-200 bg-green-50 p-4"
            >
              <p className="font-medium text-green-800">Fusion faite</p>
              <p className="text-sm text-green-800">
                {name} a été supprimé. Ses données sont maintenant rattachées à{' '}
                {targetName}.
              </p>
              <p className="text-sm text-green-800">
                Lignes déplacées : {movedTotal}
                {droppedTotal > 0 ? ` · doublons ignorés : ${droppedTotal}` : ''}
              </p>
            </div>
            <div className="flex justify-end">
              <Button onClick={onClose}>Terminé</Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-sm text-gray-600">
              Choisis le profil à conserver. Les présences, votes, messages,
              réactions, sorties et notifications de {name} y seront rattachés.
              En cas de doublon, c’est le profil conservé qui fait foi.
            </p>

            <div>
              <label
                htmlFor="admin-merge-target"
                className="mb-1 block text-sm font-medium text-gray-700"
              >
                Profil à conserver
              </label>
              <select
                id="admin-merge-target"
                value={targetNumber}
                onChange={(event) =>
                  setTargetNumber(
                    event.target.value === ''
                      ? ''
                      : Number(event.target.value)
                  )
                }
                disabled={merging}
                autoFocus
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm focus:border-transparent focus:ring-2 focus:ring-primary"
              >
                <option value="">Choisir une personne…</option>
                {otherProfiles.map((profile) => (
                  <option
                    key={profile.user_number}
                    value={profile.user_number}
                  >
                    {profile.first_name} {profile.last_name} (#
                    {profile.user_number})
                  </option>
                ))}
              </select>
            </div>

            {previewLoading && (
              <p role="status" className="text-sm text-gray-500">
                Calcul de l’aperçu…
              </p>
            )}

            {previewError && (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
              >
                <span>{previewError}</span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setPreviewTick((tick) => tick + 1)}
                >
                  Réessayer
                </Button>
              </div>
            )}

            {preview && rows.length === 0 && (
              <p className="rounded-lg bg-gray-50 p-3 text-sm text-gray-600">
                Aucune donnée à reporter : ce profil sera simplement supprimé.
              </p>
            )}

            {preview && rows.length > 0 && (
              <div className="rounded-lg border border-gray-200">
                <p className="border-b border-gray-200 px-3 py-2 text-sm font-medium text-gray-700">
                  Aperçu
                </p>
                <ul className="divide-y divide-gray-100">
                  {rows.map(({ table, label, counts }) => {
                    const moved = counts.source - counts.conflicts
                    return (
                      <li
                        key={table}
                        className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm"
                      >
                        <span className="text-gray-700">{label}</span>
                        <span className="text-gray-500">
                          {moved} à déplacer
                          {counts.conflicts > 0
                            ? ` · ${plural(
                                counts.conflicts,
                                'ignoré',
                                'ignorés'
                              )}`
                            : ''}
                        </span>
                      </li>
                    )
                  })}
                </ul>
              </div>
            )}

            <div className="flex items-start gap-3 rounded-lg border border-error/20 bg-error/5 p-3 text-sm text-gray-700">
              <AlertTriangle
                className="mt-0.5 h-4 w-4 shrink-0 text-error"
                aria-hidden="true"
              />
              <p>
                Cette action est définitive : {name} sera supprimé et ne pourra
                pas être restauré depuis l’application.
              </p>
            </div>

            <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-gray-200 p-3 text-sm has-[:checked]:border-error has-[:checked]:bg-error/5">
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(event) => setConfirmed(event.target.checked)}
                disabled={!preview || merging}
                className="mt-0.5"
              />
              <span>
                Je comprends que <strong>{name}</strong> sera supprimé
                définitivement.
              </span>
            </label>

            {mergeError && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
              >
                {mergeError}
              </div>
            )}

            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="secondary"
                onClick={onClose}
                disabled={merging}
              >
                Annuler
              </Button>
              <Button
                type="button"
                variant="danger"
                onClick={() => void handleMerge()}
                disabled={!canMerge}
              >
                {merging ? 'Fusion en cours…' : 'Fusionner définitivement'}
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
