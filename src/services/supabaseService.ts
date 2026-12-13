import { supabase } from '../lib/supabase'
import { readThrough } from './offlineCache'
import { goingSet, summarizeVotes } from './voteTallies'
import { normalizeMessageBody, type ReplyTarget } from './messages'
import { hashPin } from './pin'
import { parseTrace } from './trace'
import type {
  Parcours,
  ParcoursSummary,
  ParcoursInsert,
  ParticipationInsert,
  AttendanceInsert,
  AttendanceStatus,
  UserProfile,
  UserProfileInsert,
  UserProfileUpdate,
  ProfileIdentity,
  GPXPoint,
  Message,
  MessageReaction,
  NotificationPreferences,
  ReactionKey,
  WeeklyRun,
  WeeklyRunInsert,
  WeeklyRunSource,
} from '../types/supabase'
import type { PushSubscriptionRecord } from './push'

export type { AttendanceStatus }

// ===== PARCOURS =====

/**
 * Colonnes de la liste : tout sauf `points`.
 * Les coordonnées représentent ~1,1 Mo pour 5 parcours et ne servent qu'à la
 * carte dépliée ; les inclure dans le polling de 30 s était du gaspillage.
 */
const PARCOURS_SUMMARY_COLUMNS =
  'id, name, description, distance_km, elevation_gain_m, created_by, created_at, updated_at'

/**
 * Colonnes des sorties pour les listes : tout sauf `points`.
 * Un tracé simplifié pèse ~20 Ko ; le charger pour douze semaines ou pour
 * toute la ligue ferait passer une liste de quelques dizaines de Ko à
 * plusieurs mégaoctets. `has_trace` dit seulement qu'une carte existe, et
 * `getWeeklyRunPoints` va la chercher à l'ouverture.
 */
const WEEKLY_RUN_SUMMARY_COLUMNS =
  'week_key, user_number, parcours_id, parcours_name, source, distance_km, elevation_gain_m, duration_seconds, declared_at, updated_at, has_trace'

async function fetchParcours(): Promise<ParcoursSummary[]> {
  const { data, error } = await supabase
    .from('parcours')
    .select(PARCOURS_SUMMARY_COLUMNS)
    .order('created_at', { ascending: false })

  if (error) throw error
  return (data || []) as ParcoursSummary[]
}

/**
 * Liste des parcours, servie depuis le cache quand l'appareil est hors ligne.
 * Les tracés (`points`) n'en font pas partie : la carte reste indisponible
 * hors ligne, et c'est acceptable.
 */
export function getParcours(): Promise<ParcoursSummary[]> {
  return readThrough('parcours', fetchParcours)
}

/** Charge uniquement le tracé d'un parcours, à la demande. */
export async function getParcoursPoints(id: string): Promise<GPXPoint[]> {
  const { data, error } = await supabase
    .from('parcours')
    .select('points')
    .eq('id', id)
    .single()

  if (error) throw error
  return ((data as { points?: GPXPoint[] } | null)?.points ?? [])
}

export async function addParcours(parcours: ParcoursInsert): Promise<Parcours> {
  const { data, error } = await supabase
    .from('parcours')
    .insert(parcours)
    .select()
    .single()

  if (error) throw error
  return data
}

/**
 * Modifie un parcours existant (nom et/ou tracé).
 * `updated_at` est écrit ici : le trigger SQL est désactivé (voir A9).
 */
export async function updateParcours(
  id: string,
  updates: Partial<ParcoursInsert>
): Promise<Parcours> {
  const { data, error } = await supabase
    .from('parcours')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single()

  if (error) throw error
  return data
}

export async function deleteParcours(id: string): Promise<void> {
  const { error } = await supabase.from('parcours').delete().eq('id', id)
  if (error) throw error
}

// ===== USER PROFILES =====

/**
 * Récupère le profil par identifiant technique (user_number).
 * Retourne null si le profil n'existe pas encore (première connexion).
 */
export async function getUserProfile(userNumber: number): Promise<UserProfile | null> {
  const { data, error } = await supabase
    .from('user_profiles')
    .select('*')
    .eq('user_number', userNumber)
    .maybeSingle()

  if (error) throw error
  return data || null
}

/** Crée un profil et retourne son user_number attribué par la base */
export async function createUserProfile(profile: UserProfileInsert): Promise<UserProfile> {
  const { data, error } = await supabase
    .from('user_profiles')
    .insert(profile)
    .select()
    .single()

  if (error) throw error
  return data
}

/**
 * Met à jour un profil par user_number.
 * Comme l'identifiant ne dépend pas du nom, changer de nom ne casse rien :
 * votes, PIN et historique restent attachés à la bonne personne.
 */
export async function updateUserProfile(
  userNumber: number,
  updates: UserProfileUpdate
): Promise<UserProfile> {
  const { data, error } = await supabase
    .from('user_profiles')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('user_number', userNumber)
    .select()
    .single()

  if (error) throw error
  return data
}

/**
 * Horodate l'ouverture de l'app.
 *
 * Écrit `last_seen_at` sans toucher `updated_at` : ce n'est pas une
 * modification du profil, seulement une trace de passage. Appelé au plus une
 * fois par jour et par appareil (`src/services/lastSeen.ts`).
 */
export async function touchLastSeen(userNumber: number): Promise<void> {
  const { error } = await supabase
    .from('user_profiles')
    .update({ last_seen_at: new Date().toISOString() })
    .eq('user_number', userNumber)

  if (error) throw error
}

/**
 * Récupère le profil d'une personne par son nom.
 * Sert à retrouver son user_number sur un nouvel appareil, puisque
 * l'identifiant technique n'est plus dérivé du nom.
 */
export async function findProfileByName(
  firstName: string,
  lastName: string
): Promise<UserProfile | null> {
  const { data, error } = await supabase
    .from('user_profiles')
    .select('*')
    .ilike('first_name', firstName.trim())
    .ilike('last_name', lastName.trim())
    .maybeSingle()

  if (error) throw error
  return data || null
}

/**
 * Tout l'annuaire, du plus petit au plus grand numéro.
 *
 * Trois colonnes seulement : le tableau de présence affiche les noms des
 * personnes qui n'ont pas encore répondu, sans charger leur PIN ni leurs
 * dates. `ProfileIdentity` évite de réécrire la forme à la main.
 */
async function fetchAllProfiles(): Promise<ProfileIdentity[]> {
  const { data, error } = await supabase
    .from('user_profiles')
    .select('user_number,first_name,last_name,last_seen_at')
    .order('user_number')

  if (error) throw error
  return (data || []) as ProfileIdentity[]
}

/** Annuaire complet, servi depuis le cache quand l'appareil est hors ligne. */
export function getAllProfiles(): Promise<ProfileIdentity[]> {
  return readThrough('profiles', fetchAllProfiles)
}

/**
 * Annuaire pour la console d'administration : identité + présence d'un PIN.
 *
 * ⚠️ Le `pin_hash` est lu uniquement pour en déduire un booléen. Il ne sort
 * jamais de cette fonction : ni les composants, ni les tests, ni l'écran ne
 * manipulent le hash.
 */
export interface ProfileWithPinStatus extends ProfileIdentity {
  hasPin: boolean
}

export async function getProfilesWithPinStatus(): Promise<ProfileWithPinStatus[]> {
  const { data, error } = await supabase
    .from('user_profiles')
    .select('user_number,first_name,last_name,pin_hash')
    .order('last_name')
    .order('first_name')

  if (error) throw error

  return ((data || []) as Array<ProfileIdentity & { pin_hash: string | null }>).map(
    ({ user_number, first_name, last_name, pin_hash }) => ({
      user_number,
      first_name,
      last_name,
      hasPin: Boolean(pin_hash),
    })
  )
}

/** Remplace le PIN d'une personne (console admin, sans connaître l'ancien). */
export async function resetUserPin(userNumber: number, pin: string): Promise<void> {
  await updateUserProfile(userNumber, { pin_hash: hashPin(pin) })
}

/** Retire la protection du profil : la personne se connecte sans code. */
export async function removeUserPin(userNumber: number): Promise<void> {
  await updateUserProfile(userNumber, { pin_hash: null })
}

/** Une ligne de l'aperçu de fusion : lignes source, lignes cible, doublons. */
export interface MergeProfilePreviewRow {
  source: number
  target: number
  conflicts: number
}

/** Comptes par table renvoyés par `merge_profiles_preview`. */
export type MergeProfilePreview = Record<string, MergeProfilePreviewRow>

/** Résumé renvoyé par `merge_profiles` après la fusion. */
export interface MergeProfilesResult {
  source: number
  target: number
  moved: Record<string, number>
  dropped: Record<string, number>
}

/**
 * Compte ce qu'une fusion déplacerait, sans rien écrire.
 *
 * `source` est le profil supprimé, `target` celui qui est conservé. En cas de
 * conflit (même semaine, même message), la ligne du profil conservé gagne.
 */
export async function getMergeProfilePreview(
  source: number,
  target: number
): Promise<MergeProfilePreview> {
  const { data, error } = await supabase.rpc('merge_profiles_preview', {
    p_source: source,
    p_target: target,
  })

  if (error) throw error
  return data as MergeProfilePreview
}

/**
 * Fusionne deux profils en une transaction, puis supprime le profil source.
 *
 * Toutes les références (présences, votes, messages, réactions, sorties,
 * notifications) passent au profil conservé. L'opération est définitive :
 * l'écran admin demande une confirmation explicite avant l'appel.
 */
export async function mergeUserProfiles(
  source: number,
  target: number
): Promise<MergeProfilesResult> {
  const { data, error } = await supabase.rpc('merge_profiles', {
    p_source: source,
    p_target: target,
  })

  if (error) throw error
  return data as MergeProfilesResult
}

// ===== ATTENDANCES (réponse globale) =====

/** Une réponse "je viens / je ne viens pas", avec le nom affiché */
export interface Attendee {
  userNumber: number
  firstName: string
  lastName: string
  status: AttendanceStatus
}

/** Atttendances + noms, pour le tableau de présence */
interface AttendanceWithNames extends AttendanceInsert {
  id: string
  created_at: string
  updated_at: string
}

async function fetchWeekAttendances(weekKey: string): Promise<Attendee[]> {
  const { data, error } = await supabase
    .from('attendances')
    .select('id,user_number,status,created_at,updated_at')
    .eq('week_key', weekKey)

  if (error) throw error

  const rows = (data || []) as AttendanceWithNames[]
  if (rows.length === 0) return []

  // Les noms vivent dans user_profiles : une seconde requête évite de les
  // dupliquer dans cette table
  const { data: profiles, error: profilesError } = await supabase
    .from('user_profiles')
    .select('user_number,first_name,last_name')
    .in('user_number', rows.map((r) => r.user_number))

  if (profilesError) {
    // Les statuts restent valides : on dégrade les noms plutôt que de perdre
    // toute la liste. Le repli « Membre #N » rend l'échec visible.
    console.warn('[ATTENDANCE] Noms indisponibles, repli sur les numéros:', profilesError)
  }

  const names = new Map(
    ((profiles || []) as ProfileIdentity[]).map((p) => [
      p.user_number,
      { firstName: p.first_name, lastName: p.last_name },
    ])
  )

  return rows.map((row) => ({
    userNumber: row.user_number,
    firstName: names.get(row.user_number)?.firstName || 'Membre',
    lastName: names.get(row.user_number)?.lastName || `#${row.user_number}`,
    status: row.status as AttendanceStatus,
  }))
}

/** Réponses de la semaine, servies depuis le cache quand l'appareil est hors ligne. */
export function getWeekAttendances(weekKey: string): Promise<Attendee[]> {
  return readThrough(`attendances:${weekKey}`, () => fetchWeekAttendances(weekKey))
}

/**
 * Enregistre la réponse globale pour la semaine.
 * Idempotent via UNIQUE(week_key, user_number).
 */
export async function setAttendance(params: {
  weekKey: string
  userNumber: number
  status: AttendanceStatus
}): Promise<void> {
  const { weekKey, userNumber, status } = params

  const { error } = await supabase.from('attendances').upsert(
    {
      week_key: weekKey,
      user_number: userNumber,
      status,
    } as AttendanceInsert,
    { onConflict: 'week_key,user_number' }
  )

  if (error) throw error
}

// ===== PARTICIPATIONS (choix du parcours) =====

export interface WeekVote {
  parcoursId: string
  userNumber: number
  status: 'yes' | 'no'
}

export interface ParcoursTally {
  parcoursId: string
  yes: number
  no: number
}

/** Tous les votes d'une semaine, tous parcours confondus */
async function fetchWeekVotes(weekKey: string): Promise<WeekVote[]> {
  const { data, error } = await supabase
    .from('participations')
    .select('parcours_id,user_number,status')
    .eq('week_key', weekKey)

  if (error) throw error

  // ⚠️ PostgREST renvoie du snake_case ; on mappe explicitement en camelCase.
  return (data || []).map((row) => ({
    parcoursId: row.parcours_id as string,
    userNumber: row.user_number as number,
    status: row.status as 'yes' | 'no',
  }))
}

/** Votes de la semaine, servis depuis le cache quand l'appareil est hors ligne. */
export function getWeekVotes(weekKey: string): Promise<WeekVote[]> {
  return readThrough(`votes:${weekKey}`, () => fetchWeekVotes(weekKey))
}

/** Compteurs yes/no par parcours pour une semaine, présents uniquement */
export async function getWeekTallies(weekKey: string): Promise<ParcoursTally[]> {
  const [votesResult, attendancesResult] = await Promise.allSettled([
    getWeekVotes(weekKey),
    getWeekAttendances(weekKey),
  ])

  if (votesResult.status === 'rejected') throw votesResult.reason

  // Présences indisponibles : on compte tout plutôt que de renvoyer zéro.
  if (attendancesResult.status === 'rejected') {
    console.warn('[TALLIES] Présences indisponibles : comptage non filtré')
  }
  const going =
    attendancesResult.status === 'fulfilled' ? goingSet(attendancesResult.value) : null

  return Object.values(summarizeVotes(votesResult.value, going).tallies)
}

/**
 * Enregistre le choix de parcours pour la semaine.
 * UNIQUE(user_number, week_key) : un seul choix par personne et par semaine.
 * Changer de parcours REMPLACE le précédent automatiquement.
 */
export async function castWeekVote(params: {
  parcoursId: string
  userNumber: number
  weekKey: string
}): Promise<void> {
  const { parcoursId, userNumber, weekKey } = params

  const { error } = await supabase.from('participations').upsert(
    {
      parcours_id: parcoursId,
      user_number: userNumber,
      week_key: weekKey,
      status: 'yes',
    } as ParticipationInsert,
    { onConflict: 'user_number,week_key' }
  )

  if (error) throw error
}

/**
 * Retire le choix de parcours d'une personne pour la semaine.
 *
 * ⚠️ Utilisé aussi quand la personne répond « pas aujourd'hui » : son choix
 * ne doit plus peser sur le vote d'un parcours.
 */
export async function deleteWeekVote(
  userNumber: number,
  weekKey: string
): Promise<void> {
  const { error } = await supabase
    .from('participations')
    .delete()
    .eq('user_number', userNumber)
    .eq('week_key', weekKey)

  if (error) throw error
}

// ===== HISTORIQUE (parcours réellement couru) =====

/** Une présence passée, avec le nom affiché. */
export interface HistoryAttendance {
  weekKey: string
  userNumber: number
  firstName: string
  lastName: string
  status: AttendanceStatus
}

/**
 * Présences de plusieurs semaines en UNE requête.
 *
 * L'historique affiche 12 mercredis : appeler `getWeekAttendances` en boucle
 * ferait 12 allers-retours, plus un par semaine pour les noms. Ici les lignes
 * arrivent ensemble, puis un seul `IN` ramène les profils.
 */
async function fetchHistoryAttendances(
  weekKeys: string[]
): Promise<HistoryAttendance[]> {
  if (weekKeys.length === 0) return []

  const { data, error } = await supabase
    .from('attendances')
    .select('week_key,user_number,status')
    .in('week_key', weekKeys)

  if (error) throw error

  const rows = (data || []) as Array<{
    week_key: string
    user_number: number
    status: AttendanceStatus
  }>
  if (rows.length === 0) return []

  const { data: profiles, error: profilesError } = await supabase
    .from('user_profiles')
    .select('user_number,first_name,last_name')
    .in('user_number', [...new Set(rows.map((r) => r.user_number))])

  if (profilesError) {
    console.warn(
      '[HISTORY] Noms indisponibles, repli sur les numéros:',
      profilesError
    )
  }

  const names = new Map(
    ((profiles || []) as ProfileIdentity[]).map((p) => [
      p.user_number,
      { firstName: p.first_name, lastName: p.last_name },
    ])
  )

  return rows.map((row) => ({
    weekKey: row.week_key,
    userNumber: row.user_number,
    firstName: names.get(row.user_number)?.firstName || 'Membre',
    lastName: names.get(row.user_number)?.lastName || `#${row.user_number}`,
    status: row.status,
  }))
}

/** Présences passées, servies depuis le cache quand l'appareil est hors ligne. */
export function getHistoryAttendances(
  weekKeys: string[]
): Promise<HistoryAttendance[]> {
  if (weekKeys.length === 0) return Promise.resolve([])
  return readThrough(`history:attendances:${weekKeys.join(',')}`, () =>
    fetchHistoryAttendances(weekKeys)
  )
}

/** Un vote passé, rattaché à sa semaine. */
export interface HistoryVote {
  weekKey: string
  parcoursId: string
  userNumber: number
  status: 'yes' | 'no'
}

/** Tous les votes des semaines demandées, en une requête. */
async function fetchHistoryVotes(
  weekKeys: string[]
): Promise<HistoryVote[]> {
  if (weekKeys.length === 0) return []

  const { data, error } = await supabase
    .from('participations')
    .select('week_key,parcours_id,user_number,status')
    .in('week_key', weekKeys)

  if (error) throw error

  return ((data || []) as Array<{
    week_key: string
    parcours_id: string
    user_number: number
    status: 'yes' | 'no'
  }>).map((row) => ({
    weekKey: row.week_key,
    parcoursId: row.parcours_id,
    userNumber: row.user_number,
    status: row.status,
  }))
}

/** Votes passés, servis depuis le cache quand l'appareil est hors ligne. */
export function getHistoryVotes(weekKeys: string[]): Promise<HistoryVote[]> {
  if (weekKeys.length === 0) return Promise.resolve([])
  return readThrough(`history:votes:${weekKeys.join(',')}`, () =>
    fetchHistoryVotes(weekKeys)
  )
}

/** Confirmations de parcours pour les semaines demandées. */
async function fetchWeeklyRuns(weekKeys: string[]): Promise<WeeklyRun[]> {
  if (weekKeys.length === 0) return []

  const { data, error } = await supabase
    .from('weekly_runs')
    .select(WEEKLY_RUN_SUMMARY_COLUMNS)
    .in('week_key', weekKeys)

  if (error) throw error
  return (data || []) as WeeklyRun[]
}

/** Sorties déclarées, servies depuis le cache quand l'appareil est hors ligne. */
export function getWeeklyRuns(weekKeys: string[]): Promise<WeeklyRun[]> {
  if (weekKeys.length === 0) return Promise.resolve([])
  return readThrough(`runs:${weekKeys.join(',')}`, () => fetchWeeklyRuns(weekKeys))
}

/**
 * Charge le tracé d'une sortie déclarée, à la demande.
 *
 * La liste ne le contient pas : seule la personne qui ouvre la carte paie le
 * téléchargement. Un tracé absent ou illisible renvoie `[]`.
 */
export async function getWeeklyRunPoints(params: {
  weekKey: string
  userNumber: number
}): Promise<GPXPoint[]> {
  const { data, error } = await supabase
    .from('weekly_runs')
    .select('points')
    .eq('week_key', params.weekKey)
    .eq('user_number', params.userNumber)
    .maybeSingle()

  if (error) throw error
  return parseTrace((data as { points?: unknown } | null)?.points)
}

/**
 * Toutes les sorties déclarées, pour les badges de la ligue.
 *
 * Les badges cumulent tout l'historique (10/25/50 sorties, 100/500 km) : une
 * fenêtre de douze semaines ne permettrait jamais d'y arriver. La table reste
 * petite (une ligne par personne et par mercredi) ; la limite protège d'une
 * lecture accidentellement énorme sans jamais couper un club réel.
 */
async function fetchAllWeeklyRuns(): Promise<WeeklyRun[]> {
  const { data, error } = await supabase
    .from('weekly_runs')
    .select(WEEKLY_RUN_SUMMARY_COLUMNS)
    .order('week_key', { ascending: false })
    .limit(5000)

  if (error) throw error
  return (data || []) as WeeklyRun[]
}

/** Toutes les sorties, servies depuis le cache quand l'appareil est hors ligne. */
export function getAllWeeklyRuns(): Promise<WeeklyRun[]> {
  return readThrough('runs:all', fetchAllWeeklyRuns)
}

/**
 * Déclare (ou corrige) la sortie réellement courue par une personne.
 *
 * Deux écritures, dans cet ordre :
 *   1. la présence de la semaine passe à « going » — quelqu'un qui a couru
 *      sans avoir répondu doit apparaître présent, sinon le tableau de la
 *      semaine contredirait l'historique ;
 *   2. la sortie est enregistrée, avec le nom, la distance, le dénivelé et le
 *      temps figés à cet instant.
 *
 * Upsert sur `(week_key, user_number)` : une seule sortie par personne et par
 * semaine, la dernière écriture gagne. Aucun trigger de présence ne bloque :
 * la règle est explicitement « déclarer sa sortie rend présent ».
 */
export async function declareWeeklyRun(params: {
  weekKey: string
  userNumber: number
  parcoursId: string | null
  parcoursName: string
  distanceKm?: number | null
  elevationGainM?: number | null
  /** Temps de course en secondes ; omis ou NULL = inconnu. */
  durationSeconds?: number | null
  /**
   * D'où viennent les chiffres : `manual` par défaut, `gpx` quand la distance,
   * le D+ et le temps sont lus dans un fichier joint à une sortie « autre ».
   */
  source?: WeeklyRunSource
  /**
   * Tracé simplifié d'une sortie « autre ». Omis = on ne touche pas au tracé
   * déjà enregistré (on corrige seulement les chiffres) ; `[]` = on l'efface.
   */
  points?: GPXPoint[]
}): Promise<void> {
  await setAttendance({
    weekKey: params.weekKey,
    userNumber: params.userNumber,
    status: 'going',
  })

  const payload: WeeklyRunInsert = {
    week_key: params.weekKey,
    user_number: params.userNumber,
    parcours_id: params.parcoursId,
    parcours_name: params.parcoursName,
    source: params.source ?? 'manual',
    distance_km: params.distanceKm ?? null,
    elevation_gain_m: params.elevationGainM ?? null,
    duration_seconds: params.durationSeconds ?? null,
  }
  if (params.points !== undefined) payload.points = params.points

  const { error } = await supabase.from('weekly_runs').upsert(payload, {
    onConflict: 'week_key,user_number',
  })

  if (error) throw error
}

/**
 * Retire la sortie déclarée d'une personne pour une semaine.
 *
 * Ne touche **pas** à la présence : elle exprime une intention (« je viens »),
 * pas une preuve de course. Déclarer l'avait passée à « going » ; l'annulation
 * ne doit pas effacer une réponse réelle ni en inventer une.
 */
export async function deleteWeeklyRun(params: {
  weekKey: string
  userNumber: number
}): Promise<void> {
  const { error } = await supabase
    .from('weekly_runs')
    .delete()
    .eq('week_key', params.weekKey)
    .eq('user_number', params.userNumber)

  if (error) throw error
}

/**
 * La personne a-t-elle répondu « je n'ai pas couru » pour cette semaine ?
 *
 * Requête ciblée sur une seule ligne : le rappel de l'accueil ne vise qu'une
 * semaine et qu'une personne, inutile de charger les réponses du groupe.
 */
async function fetchWeeklyRunSkip(params: {
  weekKey: string
  userNumber: number
}): Promise<boolean> {
  const { data, error } = await supabase
    .from('weekly_run_skips')
    .select('week_key')
    .eq('week_key', params.weekKey)
    .eq('user_number', params.userNumber)
    .maybeSingle()

  if (error) throw error
  return data != null
}

/** Réponse « je n'ai pas couru », servie depuis le cache hors ligne. */
export function getWeeklyRunSkip(params: {
  weekKey: string
  userNumber: number
}): Promise<boolean> {
  return readThrough(`skip:${params.weekKey}:${params.userNumber}`, () =>
    fetchWeeklyRunSkip(params)
  )
}

/**
 * Enregistre « je n'ai pas couru » pour une semaine, **par personne** : la
 * réponse suit la personne d'un téléphone à l'autre.
 *
 * `ignoreDuplicates` : répondre deux fois ne réécrit pas `declared_at`, et la
 * première réponse reste la date de référence. En base, un trigger ignore même
 * la réponse si une sortie est déjà déclarée pour cette semaine : on ne peut
 * pas avoir couru et déclaré ne pas avoir couru.
 */
export async function skipWeeklyRun(params: {
  weekKey: string
  userNumber: number
}): Promise<void> {
  const { error } = await supabase.from('weekly_run_skips').upsert(
    {
      week_key: params.weekKey,
      user_number: params.userNumber,
    },
    { onConflict: 'week_key,user_number', ignoreDuplicates: true }
  )

  if (error) throw error
}

// ===== MESSAGES (fil de discussion) =====

/**
 * Colonnes utiles : `body` peut faire 500 caractères, rien d'autre à charger.
 *
 * Les réactions arrivent dans la même requête (relation imbriquée) : une
 * seconde requête par message serait un N+1 à chaque polling de 5 s. Seules
 * les deux colonnes affichées sont demandées, pas `created_at`.
 */
const MESSAGE_COLUMNS =
  'id,user_number,body,created_at,reply_to_id,reply_to_body,reply_to_user_number,pinned_at,message_reactions(user_number,reaction)'

/** Ligne brute renvoyée par PostgREST : la relation porte le nom de la table. */
type MessageRow = Omit<Message, 'reactions'> & {
  message_reactions?: MessageReaction[] | null
}

/**
 * Messages de la fenêtre courante, du plus ancien au plus récent.
 *
 * `since` vient de `retentionCutoff()` : la même borne sert à la lecture et à
 * la purge, elles ne peuvent pas diverger. `limit` protège d'un fil anormal ;
 * 500 messages couvrent largement 30 jours pour un groupe de cette taille.
 */
export async function getRecentMessages(
  since: string,
  limit = 500
): Promise<Message[]> {
  const { data, error } = await supabase
    .from('messages')
    .select(MESSAGE_COLUMNS)
    .gte('created_at', since)
    .order('created_at', { ascending: true })
    .limit(limit)

  if (error) throw error

  return ((data || []) as MessageRow[]).map((row) => {
    const { message_reactions, ...message } = row
    return { ...message, reactions: message_reactions ?? [] }
  })
}

/**
 * Compte léger pour la pastille de non-lus : aucun corps de message chargé.
 *
 * `excludeUserNumber` retire les messages de la personne elle-même : écrire
 * ne doit jamais allumer sa propre pastille, même avec un décalage d'horloge
 * entre l'appareil et le serveur.
 */
export async function countMessagesSince(
  since: string,
  excludeUserNumber?: number | null
): Promise<number> {
  let query = supabase
    .from('messages')
    .select('id', { count: 'exact', head: true })
    .gt('created_at', since)

  if (excludeUserNumber != null) {
    query = query.neq('user_number', excludeUserNumber)
  }

  const { count, error } = await query

  if (error) throw error
  return count ?? 0
}

/**
 * Envoie un message et renvoie la ligne créée (avec son `id` et son
 * `created_at` serveur, qui font foi).
 *
 * `replyTo` recopie le texte et l'auteur de l'original dans la ligne : la
 * citation reste lisible même quand l'original est purgé au bout de 30 jours.
 * Le lien `reply_to_id` est absent pour un message optimiste (pas encore
 * d'identifiant serveur).
 */
export async function sendMessage(params: {
  userNumber: number
  body: string
  replyTo?: ReplyTarget | null
}): Promise<Message> {
  const body = normalizeMessageBody(params.body)
  const replyTo = params.replyTo ?? null

  const { data, error } = await supabase
    .from('messages')
    .insert({
      user_number: params.userNumber,
      body,
      reply_to_id: replyTo?.id ?? null,
      reply_to_body: replyTo?.body ?? null,
      reply_to_user_number: replyTo?.userNumber ?? null,
    })
    .select(MESSAGE_COLUMNS)
    .single()

  if (error) throw error
  return data as Message
}

/** Suppression : l'interface ne la propose qu'à l'auteur du message. */
export async function deleteMessage(id: string): Promise<void> {
  const { error } = await supabase.from('messages').delete().eq('id', id)

  if (error) throw error
}

/**
 * Épingle un message, ou retire l'épingle avec `null`.
 *
 * Passe par la fonction `pin_message` : `messages` n'a **aucune politique
 * UPDATE** (un message ne s'édite pas), et la fonction `SECURITY DEFINER` ne
 * modifie que `pinned_at`, en une seule transaction. L'index partiel garantit
 * qu'il n'y a jamais deux épingles.
 */
export async function pinMessage(id: string | null): Promise<void> {
  const { error } = await supabase.rpc('pin_message', { p_message_id: id })

  if (error) throw error
}

/**
 * Enregistre la réaction d'une personne, ou remplace la sienne.
 *
 * L'upsert sur `(message_id, user_number)` laisse la base appliquer la règle
 * « une seule réaction par personne » : pas besoin de lire avant d'écrire,
 * et deux appuis rapides ne peuvent pas créer deux lignes.
 */
export async function setMessageReaction(params: {
  messageId: string
  userNumber: number
  reaction: ReactionKey
}): Promise<void> {
  const { error } = await supabase.from('message_reactions').upsert(
    {
      message_id: params.messageId,
      user_number: params.userNumber,
      reaction: params.reaction,
    },
    { onConflict: 'message_id,user_number' }
  )

  if (error) throw error
}

/** Retire la réaction d'une personne. Sans effet s'il n'y en a plus. */
export async function removeMessageReaction(params: {
  messageId: string
  userNumber: number
}): Promise<void> {
  const { error } = await supabase
    .from('message_reactions')
    .delete()
    .eq('message_id', params.messageId)
    .eq('user_number', params.userNumber)

  if (error) throw error
}

/**
 * Purge les messages sortis de la fenêtre de rétention.
 *
 * Appelée par le client au chargement du chat : il n'y a ni cron ni fonction
 * planifiée dans ce projet. Si personne n'ouvre le chat, rien n'est purgé —
 * sans conséquence, la lecture filtre de toute façon par la même borne.
 */
export async function purgeOldMessages(cutoff: string): Promise<void> {
  const { error } = await supabase
    .from('messages')
    .delete()
    .lt('created_at', cutoff)

  if (error) throw error
}

// ===== NOTIFICATIONS =====

/**
 * Enregistre (ou met à jour) l'abonnement push de cet appareil.
 *
 * L'endpoint est unique : se réabonner sur le même téléphone remplace la
 * ligne au lieu d'en empiler une seconde. Le trigger `touch_updated_at`
 * s'occupe de `updated_at`.
 */
export async function savePushSubscription(
  userNumber: number,
  record: PushSubscriptionRecord
): Promise<void> {
  const { error } = await supabase.from('push_subscriptions').upsert(
    {
      user_number: userNumber,
      endpoint: record.endpoint,
      p256dh: record.p256dh,
      auth: record.auth,
    },
    { onConflict: 'endpoint' }
  )

  if (error) throw error
}

/** Retire un abonnement (déconnexion, appareil qui révoque la permission). */
export async function deletePushSubscription(endpoint: string): Promise<void> {
  const { error } = await supabase
    .from('push_subscriptions')
    .delete()
    .eq('endpoint', endpoint)

  if (error) throw error
}

/**
 * Préférences de notification d'une personne.
 *
 * Une ligne absente vaut « tout activé » : on n'oblige personne à ouvrir
 * l'écran avant de pouvoir recevoir quoi que ce soit, et l'abonnement push
 * reste le vrai consentement.
 */
export async function getNotificationPreferences(
  userNumber: number
): Promise<NotificationPreferences> {
  const { data, error } = await supabase
    .from('notification_preferences')
    .select('messages,run_reminder')
    .eq('user_number', userNumber)
    .maybeSingle()

  if (error) throw error

  const row = data as { messages?: boolean; run_reminder?: boolean } | null
  return {
    messages: row?.messages ?? true,
    runReminder: row?.run_reminder ?? true,
  }
}

/** Enregistre les préférences (création de la ligne au premier réglage). */
export async function saveNotificationPreferences(
  userNumber: number,
  preferences: NotificationPreferences
): Promise<void> {
  const { error } = await supabase.from('notification_preferences').upsert(
    {
      user_number: userNumber,
      messages: preferences.messages,
      run_reminder: preferences.runReminder,
    },
    { onConflict: 'user_number' }
  )

  if (error) throw error
}
