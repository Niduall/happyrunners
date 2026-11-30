/**
 * Rythme des rappels pour activer les notifications.
 *
 * La carte ne doit pas harceler : « Plus tard » la masque une semaine, et
 * trois refus l'arrêtent définitivement. Une installation de la PWA rouvre
 * droit à **un** rappel, celui qui propose d'activer les notifications.
 *
 * Tout vit en `localStorage`, par appareil : c'est un confort d'interface,
 * pas une donnée de compte. Un stockage illisible retombe sur l'état par
 * défaut plutôt que de casser l'accueil.
 */

const STORAGE_KEY = 'happyrunners:push-adoption:v1'
const DAY_MS = 24 * 60 * 60 * 1000

export const ADOPTION_SNOOZE_DAYS = 7
export const ADOPTION_MAX_DISMISSALS = 3

export interface PushAdoptionState {
  /** Nombre de « Plus tard » depuis la dernière installation. */
  dismissals: number
  /** Instant (ms) avant lequel la carte reste cachée. */
  snoozedUntil: number | null
  /** L'installation a-t-elle déjà rouvert le droit à un rappel ? */
  installed: boolean
}

const EMPTY_STATE: PushAdoptionState = {
  dismissals: 0,
  snoozedUntil: null,
  installed: false,
}

function clampDismissals(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return 0
  return Math.min(Math.floor(value), ADOPTION_MAX_DISMISSALS)
}

export function readPushAdoption(): PushAdoptionState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return EMPTY_STATE
    const parsed = JSON.parse(raw) as Partial<PushAdoptionState>
    return {
      dismissals: clampDismissals(parsed.dismissals),
      snoozedUntil:
        typeof parsed.snoozedUntil === 'number' &&
        Number.isFinite(parsed.snoozedUntil)
          ? parsed.snoozedUntil
          : null,
      installed: parsed.installed === true,
    }
  } catch {
    return EMPTY_STATE
  }
}

function writePushAdoption(state: PushAdoptionState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Quota plein ou navigation privée : la carte se comportera comme si
    // elle n'avait jamais été masquée. Ce n'est pas bloquant.
  }
}

/**
 * Signale que l'app tourne installée. La première fois, cela remet les
 * compteurs à zéro pour laisser passer la carte « Activer les notifications ».
 */
export function registerPushInstallation(installed: boolean): PushAdoptionState {
  const state = readPushAdoption()
  if (!installed || state.installed) return state

  const next: PushAdoptionState = {
    dismissals: 0,
    snoozedUntil: null,
    installed: true,
  }
  writePushAdoption(next)
  return next
}

export function shouldShowPushAdoption(
  state: PushAdoptionState,
  now: number = Date.now()
): boolean {
  if (state.dismissals >= ADOPTION_MAX_DISMISSALS) return false
  if (state.snoozedUntil !== null && now < state.snoozedUntil) return false
  return true
}

/** « Plus tard » : masque la carte une semaine et compte un refus. */
export function snoozePushAdoption(
  now: number = Date.now()
): PushAdoptionState {
  const state = readPushAdoption()
  const next: PushAdoptionState = {
    ...state,
    dismissals: state.dismissals + 1,
    snoozedUntil: now + ADOPTION_SNOOZE_DAYS * DAY_MS,
  }
  writePushAdoption(next)
  return next
}

/** Réservé aux tests. */
export function resetPushAdoptionForTests(): void {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Rien à nettoyer si le stockage est indisponible.
  }
}
