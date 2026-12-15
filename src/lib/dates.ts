/**
 * Formatage de dates avec `Intl`, sans dépendance externe.
 *
 * `date-fns` ne servait que pour cinq opérations : trois formats et deux
 * comparaisons de jours. Les garder ici évite d'embarquer une bibliothèque
 * entière dans le bundle pour quelques lignes.
 *
 * Toutes les fonctions utilisent le fuseau **local du navigateur**, comme le
 * faisait `date-fns` : on affiche l'heure de la personne, pas celle du serveur.
 */

const DAY_LABEL = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
})

const SHORT_DATE = new Intl.DateTimeFormat('fr-FR', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
})

const TIME = new Intl.DateTimeFormat('fr-FR', {
  hour: '2-digit',
  minute: '2-digit',
})

/** Clé locale `AAAA-MM-JJ`, stable pour les clés React et le regroupement. */
export function localDayKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

/** Même jour local, quelles que soient les heures. */
export function isSameLocalDay(a: Date, b: Date): boolean {
  return localDayKey(a) === localDayKey(b)
}

/** La veille à la même heure ; `setDate` gère les fins de mois et l'heure d'été. */
export function previousDay(date: Date): Date {
  const copy = new Date(date)
  copy.setDate(copy.getDate() - 1)
  return copy
}

/** « Mercredi 28 octobre » — majuscule initiale, comme les libellés du chat. */
export function formatDayLabel(date: Date): string {
  const label = DAY_LABEL.format(date)
  return label.charAt(0).toUpperCase() + label.slice(1)
}

/** « 09:05 » — heure sur 24 h. */
export function formatTime(date: Date): string {
  return TIME.format(date)
}

/** « 01 oct. 2026 » — date courte de création d'un parcours. */
export function formatShortDate(date: Date): string {
  return SHORT_DATE.format(date)
}
