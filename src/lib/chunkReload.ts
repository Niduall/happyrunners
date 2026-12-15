/**
 * Reprise après un déploiement : les pages secondaires sont chargées à la
 * demande, et leurs fichiers portent un nom qui change à chaque build.
 *
 * Un onglet resté ouvert (ou servi depuis le cache du service worker) peut donc
 * demander un chunk que le serveur ne connaît plus. Le navigateur lève alors une
 * erreur d'import dynamique, React démonte la page et il ne reste qu'un écran
 * blanc. Recharger la page résout le cas : le nouvel HTML pointe vers les
 * fichiers actuels.
 *
 * On ne recharge qu'une fois par fenêtre de temps : si le rechargement ne
 * répare rien (serveur en panne, fichier réellement absent), on affiche
 * l'écran d'erreur au lieu de boucler.
 */

const RELOAD_KEY = 'happyrunners:chunk-reload'

/** Une minute : assez pour absorber un déploiement, trop court pour boucler. */
const RELOAD_WINDOW_MS = 60_000

/**
 * Messages des navigateurs pour un import dynamique qui échoue. Chrome,
 * Firefox et Safari n'ont pas la même formulation, et Vite en ajoute une
 * pour ses `modulepreload`.
 */
const CHUNK_ERROR_PATTERNS = [
  /failed to fetch dynamically imported module/i,
  /error loading dynamically imported module/i,
  /importing a module script failed/i,
  /loading chunk \d+ failed/i,
  /loading css chunk \d+ failed/i,
  /unable to preload (css|module)/i,
]

/** Vrai si l'erreur vient d'un fichier chargé à la demande, pas du code. */
export function isChunkLoadError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error ?? '')
  return CHUNK_ERROR_PATTERNS.some((pattern) => pattern.test(message))
}

export interface ChunkReloadOptions {
  /** `sessionStorage` en production ; injectable pour les tests. */
  storage: Pick<Storage, 'getItem' | 'setItem'>
  reload: () => void
  now?: number
  windowMs?: number
}

/**
 * Recharge la page si aucun rechargement n'a eu lieu récemment.
 * Retourne `true` si le rechargement a été déclenché.
 *
 * Si le stockage est indisponible (navigation privée restrictive), on ne
 * recharge pas : mieux vaut un écran d'erreur qu'une boucle impossible à
 * arrêter.
 */
export function reloadOnceForChunkError({
  storage,
  reload,
  now = Date.now(),
  windowMs = RELOAD_WINDOW_MS,
}: ChunkReloadOptions): boolean {
  try {
    const last = storage.getItem(RELOAD_KEY)
    // Clé absente : aucun rechargement récent, même si l'horloge n'est pas
    // celle d'une horloge réelle (tests avec un `now` arbitraire).
    if (last != null) {
      const timestamp = Number(last)
      if (Number.isFinite(timestamp) && now - timestamp < windowMs) return false
    }

    storage.setItem(RELOAD_KEY, String(now))
  } catch {
    return false
  }

  reload()
  return true
}
