import { WHATS_NEW_VERSION } from '../config/whatsNew'

/**
 * Mémorisation **par appareil** : une nouveauté lue sur le téléphone ne doit
 * pas disparaître sur l'ordinateur, et l'inverse n'a pas de sens. Aucune
 * migration, aucune donnée personnelle.
 *
 * Une valeur absente (première visite) est traitée comme non lue : la première
 * pastille annonce le lot en cours. Une valeur illisible ou un stockage
 * indisponible ne bloque jamais l'accueil.
 */
const STORAGE_KEY = 'happyrunners:whatsnew:v1'

export function hasUnreadNews(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) !== WHATS_NEW_VERSION
  } catch {
    return false
  }
}

export function markNewsRead(): void {
  try {
    localStorage.setItem(STORAGE_KEY, WHATS_NEW_VERSION)
  } catch {
    // Stockage plein ou désactivé : la pastille restera, sans casser l'accueil.
  }
}
