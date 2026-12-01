import type { PresenceRow, ProfileIdentity } from '../types'
import type { Attendee } from './supabaseService'

/**
 * Un profil qui n'a plus donné signe de vie depuis ce délai quitte le tableau.
 * Quatre semaines : assez pour couvrir une absence (vacances, blessure) sans
 * laisser un compte dormant occuper une ligne pour toujours.
 */
export const ACTIVE_WINDOW_DAYS = 28

export interface PresenceOptions {
  /** Instant de référence ; injecté pour des tests déterministes. */
  now?: Date
  /**
   * La personne connectée n'est jamais masquée. Son horodatage peut être
   * ancien : repère hors ligne, ou écriture qui vient d'échouer.
   */
  keep?: number | null
}

/**
 * Vrai si le profil a été vu dans les 4 dernières semaines.
 *
 * Sans horodatage (instantané hors ligne d'avant la migration) ou avec une
 * date illisible, on ne masque pas : une ligne de trop vaut mieux qu'une
 * personne active qui disparaît.
 */
export function isProfileActive(
  profile: ProfileIdentity,
  now: Date = new Date()
): boolean {
  if (!profile.last_seen_at) return true
  const seen = Date.parse(profile.last_seen_at)
  if (Number.isNaN(seen)) return true
  return now.getTime() - seen < ACTIVE_WINDOW_DAYS * 24 * 60 * 60 * 1000
}

/**
 * Fusionne l'annuaire complet et les réponses de la semaine.
 *
 * Le tableau « Qui vient ? » doit montrer **tout le monde** : les présents,
 * les absents, et ceux qui n'ont pas encore répondu (`status: null`).
 * L'ancien affichage ne listait que les réponses : une personne silencieuse
 * était invisible, donc impossible de relancer.
 *
 * Exception : les profils dormants (aucune ouverture depuis 4 semaines) sont
 * retirés, des trois groupes à la fois. Une réponse qui n'a pas de profil dans
 * l'annuaire — cache en retard, nouvel inscrit — est tout de même affichée :
 * mieux vaut une ligne de plus qu'une réponse qui disparaît du tableau.
 */
export function mergePresenceRows(
  profiles: ProfileIdentity[],
  attendees: Attendee[],
  parcoursNameOf: (userNumber: number) => string | null,
  options: PresenceOptions = {}
): PresenceRow[] {
  const now = options.now ?? new Date()
  const keep = options.keep ?? null
  const byNumber = new Map(profiles.map((p) => [p.user_number, p]))
  const rows: PresenceRow[] = []
  const seen = new Set<number>()

  const visible = (userNumber: number): boolean => {
    if (userNumber === keep) return true
    const profile = byNumber.get(userNumber)
    // Profil inconnu de l'annuaire : on ne peut rien affirmer, on garde.
    if (!profile) return true
    return isProfileActive(profile, now)
  }

  for (const attendee of attendees) {
    seen.add(attendee.userNumber)
    if (!visible(attendee.userNumber)) continue
    const profile = byNumber.get(attendee.userNumber)
    rows.push({
      userNumber: attendee.userNumber,
      firstName: profile?.first_name ?? attendee.firstName,
      lastName: profile?.last_name ?? attendee.lastName,
      status: attendee.status,
      // Un vote résiduel d'un absent ne doit jamais apparaître dans le tableau.
      parcoursName: attendee.status === 'going' ? parcoursNameOf(attendee.userNumber) : null,
    })
  }

  for (const profile of profiles) {
    if (seen.has(profile.user_number)) continue
    if (!visible(profile.user_number)) continue
    rows.push({
      userNumber: profile.user_number,
      firstName: profile.first_name,
      lastName: profile.last_name,
      status: null,
      parcoursName: null,
    })
  }

  return rows
}
