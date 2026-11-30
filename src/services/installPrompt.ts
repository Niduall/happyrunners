/**
 * Installation de la PWA depuis le navigateur.
 *
 * Android/Chrome et les navigateurs Chromium sur ordinateur émettent
 * `beforeinstallprompt` quand l'app est installable. L'événement ne peut être
 * déclenché qu'une fois, et il peut arriver **avant** le montage de React :
 * on le garde donc au niveau du module, pas dans un composant.
 *
 * iPhone Safari n'expose rien d'équivalent : la carte explique les étapes
 * « Partager → Sur l'écran d'accueil ».
 */

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

let deferred: BeforeInstallPromptEvent | null = null
let installed = false
let listening = false
const listeners = new Set<() => void>()

function notify() {
  for (const listener of listeners) listener()
}

function startListening() {
  if (listening || typeof window === 'undefined') return
  listening = true

  window.addEventListener('beforeinstallprompt', (event) => {
    // Sans `preventDefault`, Chrome affiche sa propre bannière et l'événement
    // ne peut plus être rejoué depuis notre bouton.
    event.preventDefault()
    deferred = event as BeforeInstallPromptEvent
    notify()
  })

  window.addEventListener('appinstalled', () => {
    deferred = null
    installed = true
    notify()
  })
}

startListening()

export function canPromptInstall(): boolean {
  return deferred !== null
}

export function wasInstalled(): boolean {
  return installed
}

export function subscribeInstallPrompt(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/**
 * Ouvre la boîte d'installation native.
 *
 * `unavailable` : le navigateur n'a pas fourni d'événement (déjà installée,
 * critères non remplis, navigateur non compatible). L'appelant retombe alors
 * sur les instructions ou sur l'activation des notifications.
 */
export async function promptInstall(): Promise<
  'accepted' | 'dismissed' | 'unavailable'
> {
  const event = deferred
  if (!event) return 'unavailable'

  // L'événement est à usage unique : on le retire avant d'ouvrir la boîte.
  deferred = null
  notify()

  await event.prompt()
  const { outcome } = await event.userChoice
  if (outcome === 'accepted') {
    installed = true
    notify()
  }
  return outcome
}

/** Réservé aux tests : remet le module dans son état initial. */
export function resetInstallPromptForTests(): void {
  deferred = null
  installed = false
  notify()
}
