import { useSyncExternalStore } from 'react'
import {
  getChatComposerActive,
  subscribeChatComposerActivity,
} from '../services/chatComposerActivity'

/**
 * Vrai tant que la personne écrit dans le chat (ou cherche un GIF).
 *
 * La barre de navigation basse se masque alors, et le chat se cale sur la
 * hauteur visible pour laisser le composeur juste au-dessus du clavier.
 */
export function useChatComposerActive(): boolean {
  return useSyncExternalStore(
    subscribeChatComposerActivity,
    getChatComposerActive,
    getChatComposerActive
  )
}
