import { useSyncExternalStore } from 'react'
import {
  canPromptInstall,
  promptInstall,
  subscribeInstallPrompt,
  wasInstalled,
} from '../services/installPrompt'

/**
 * Installation de la PWA, réactive aux événements du navigateur.
 *
 * `canInstall` : une boîte d'installation native est disponible (Android,
 * Chromium sur ordinateur). `installed` : l'événement `appinstalled` a été
 * reçu. Sur iPhone Safari, les deux restent faux : seule la carte
 * d'instructions peut aider.
 */
export function useInstallPrompt() {
  const canInstall = useSyncExternalStore(
    subscribeInstallPrompt,
    canPromptInstall,
    () => false
  )
  const installed = useSyncExternalStore(
    subscribeInstallPrompt,
    wasInstalled,
    () => false
  )

  return { canInstall, installed, promptInstall }
}
