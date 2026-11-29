/**
 * Nettoyage des notifications restées dans le centre, côté page.
 *
 * Le service worker ferme déjà tout le lot quand `notificationclick` arrive
 * (`public/push-handler.js`). Sur iPhone, ce n'est pas garanti : WebKit ne
 * délivre pas toujours l'événement (bug 268797) et `getNotifications()` y a
 * longtemps renvoyé une liste vide (bug 258922). Résultat : le clic ramenait
 * l'app au premier plan en laissant les autres notifications dans le centre.
 *
 * La page, elle, est toujours exécutée quand l'app s'ouvre ou revient au
 * premier plan. On refait donc le nettoyage ici. **Ouvrir l'app vaut lecture
 * du lot** : c'est la règle déjà appliquée par le gestionnaire du worker.
 */

/** Message envoyé par `push-handler.js` quand une notification est cliquée. */
export const NOTIFICATIONS_CLICKED = 'notifications-clicked'

export interface NotificationCleanupOptions {
  /** Conteneur injectable : les tests n'ont pas de vrai service worker. */
  container?: ServiceWorkerContainer
  document?: Document
  window?: Window
  /**
   * Délais de réessai après un retour au premier plan. iOS met un instant à
   * réexposer les notifications restantes : une seule tentative immédiate
   * arrive trop tôt et ne voit rien.
   */
  retryDelaysMs?: number[]
  /** Balayage périodique tant que la page est visible (0 = désactivé). */
  intervalMs?: number
}

/** Deux réessais couvrent le délai d'iOS sans laisser la page attendre. */
const DEFAULT_RETRY_DELAYS_MS = [1000, 3000]

/**
 * Filet de sécurité si `visibilitychange` n'arrive pas (constaté sur iPhone
 * quand l'app est réveillée par une notification) : au pire, le lot est fermé
 * dans les quinze secondes.
 */
const DEFAULT_INTERVAL_MS = 15_000

/** Ferme toutes les notifications de l'app. Retourne le nombre fermé. */
export async function closeAppNotifications(
  container?: ServiceWorkerContainer
): Promise<number> {
  const sw =
    container ??
    (typeof navigator !== 'undefined' ? navigator.serviceWorker : undefined)
  if (!sw || typeof sw.getRegistration !== 'function') return 0

  try {
    const registration = await sw.getRegistration()
    if (!registration || typeof registration.getNotifications !== 'function') {
      return 0
    }

    const notifications = await registration.getNotifications()
    for (const notification of notifications) {
      try {
        notification.close()
      } catch {
        // Déjà fermée par le système : rien à faire.
      }
    }
    return notifications.length
  } catch {
    // Permission retirée, worker en cours de mise à jour : sans conséquence.
    return 0
  }
}

/**
 * Ferme le lot à l'ouverture de l'app, au retour au premier plan et quand le
 * service worker signale un clic (app déjà visible, donc sans
 * `visibilitychange`). Retourne une fonction d'arrêt, utile aux tests.
 */
export function startNotificationCleanup(
  options: NotificationCleanupOptions = {}
): () => void {
  const container =
    options.container ??
    (typeof navigator !== 'undefined' ? navigator.serviceWorker : undefined)
  const doc =
    options.document ?? (typeof document !== 'undefined' ? document : undefined)
  const win = options.window ?? (typeof window !== 'undefined' ? window : undefined)
  if (!container || !doc) return () => {}

  const retryDelays = options.retryDelaysMs ?? DEFAULT_RETRY_DELAYS_MS
  const intervalMs = options.intervalMs ?? DEFAULT_INTERVAL_MS
  const timeouts = new Set<number>()

  const clear = () => {
    void closeAppNotifications(container)
  }

  const clearIfVisible = () => {
    if (doc.visibilityState === 'visible') clear()
  }

  /**
   * Tentative immédiate puis réessais : au moment exact du retour au premier
   * plan, iOS peut encore renvoyer une liste vide.
   */
  const clearSoon = () => {
    clearIfVisible()
    for (const delay of retryDelays) {
      const id = win?.setTimeout(clearIfVisible, delay)
      if (id !== undefined) timeouts.add(id)
    }
  }

  const onVisibilityChange = () => {
    if (doc.visibilityState === 'visible') clearSoon()
  }

  const onMessage = (event: MessageEvent) => {
    if (event.data?.type === NOTIFICATIONS_CLICKED) clearSoon()
  }

  // Démarrage à froid depuis une notification : la page est déjà visible,
  // aucun `visibilitychange` n'arrivera.
  clearSoon()

  doc.addEventListener('visibilitychange', onVisibilityChange)
  // Restauration depuis le cache de navigation (bfcache) et retour de focus.
  win?.addEventListener('pageshow', clearSoon)
  win?.addEventListener('focus', clearSoon)
  container.addEventListener('message', onMessage)

  const interval =
    intervalMs > 0 && win
      ? win.setInterval(() => {
          if (doc.visibilityState === 'visible') clear()
        }, intervalMs)
      : undefined

  return () => {
    for (const id of timeouts) win?.clearTimeout(id)
    timeouts.clear()
    if (interval !== undefined) win?.clearInterval(interval)
    doc.removeEventListener('visibilitychange', onVisibilityChange)
    win?.removeEventListener('pageshow', clearSoon)
    win?.removeEventListener('focus', clearSoon)
    container.removeEventListener('message', onMessage)
  }
}
