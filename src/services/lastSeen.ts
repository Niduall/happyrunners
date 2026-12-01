/**
 * Trace de passage, une fois par jour et par appareil.
 *
 * L'accueil masque les profils sans signe de vie depuis 4 semaines. Il faut
 * donc écrire `user_profiles.last_seen_at` à l'ouverture, mais pas à chaque
 * polling ni à chaque rendu : un repère local (jour calendaire) suffit.
 *
 * Un repère manquant ou illisible fait écrire : mieux vaut une requête de
 * trop qu'une personne active qui disparaît du tableau.
 */

const KEY = 'happyrunners:last-seen'

/** Jour local, pas UTC : « aujourd'hui » doit être celui de la personne. */
function dayKey(now: Date): string {
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${month}-${day}`
}

export function shouldRecordVisit(
  userNumber: number,
  now: Date = new Date()
): boolean {
  try {
    return localStorage.getItem(`${KEY}:${userNumber}`) !== dayKey(now)
  } catch {
    return true
  }
}

/**
 * À appeler seulement après une écriture réussie : un échec (hors ligne) ne
 * doit pas faire croire que la visite est enregistrée.
 */
export function recordVisit(
  userNumber: number,
  now: Date = new Date()
): void {
  try {
    localStorage.setItem(`${KEY}:${userNumber}`, dayKey(now))
  } catch {
    // Sans stockage, on réécrira à la prochaine ouverture : acceptable.
  }
}
