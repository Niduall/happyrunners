/**
 * Saisie active dans le chat.
 *
 * Sur mobile, la barre de navigation basse est fixée au bas de la zone
 * visible : quand le clavier s'ouvre, elle remonte au-dessus de lui et passe
 * devant le composeur. La page du chat masque donc la barre et se cale sur la
 * hauteur visible tant que la saisie (ou le sélecteur de GIF) a le focus.
 *
 * Store de module, comme `offlineStore` : la barre et la page doivent voir le
 * même état au même instant. Le chat le remet à zéro en se démontant.
 */

type Listener = () => void

let active = false
const listeners = new Set<Listener>()

export function getChatComposerActive(): boolean {
  return active
}

export function setChatComposerActive(next: boolean): void {
  if (active === next) return
  active = next
  for (const listener of listeners) listener()
}

export function subscribeChatComposerActivity(listener: Listener): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
