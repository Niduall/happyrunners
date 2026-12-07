import type { GPXPoint } from '../types/supabase'

/**
 * Nombre maximal de points conservés pour une sortie.
 *
 * La borne vit aussi en base (`weekly_runs_points_valid`). Un tracé de 10 km
 * échantillonné tous les 15 m fait ~670 points, soit ~20 Ko : assez pour lire
 * la forme d'une sortie sur une carte de 240 px, sans transporter le fichier
 * GPX entier.
 */
export const MAX_TRACE_POINTS = 2000

/** Un point tous les 15 m : au-delà, la carte ne gagne plus rien. */
const MIN_SPACING_M = 15

const EARTH_RADIUS_M = 6_371_000

function toRad(degrees: number): number {
  return (degrees * Math.PI) / 180
}

function distanceMeters(a: GPXPoint, b: GPXPoint): number {
  const dLat = toRad(b.lat - a.lat)
  const dLng = toRad(b.lng - a.lng)
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h))
}

/** 5 décimales ≈ 1 m : suffisant pour une carte, plus court en base. */
function roundCoordinate(value: number): number {
  return Math.round(value * 1e5) / 1e5
}

function isUsablePoint(point: GPXPoint): boolean {
  return (
    Number.isFinite(point.lat) &&
    Number.isFinite(point.lng) &&
    point.lat >= -90 &&
    point.lat <= 90 &&
    point.lng >= -180 &&
    point.lng <= 180
  )
}

function samePoint(a: GPXPoint, b: GPXPoint): boolean {
  return a.lat === b.lat && a.lng === b.lng
}

/** Garde un point tous les `spacingM`, plus le premier et le dernier. */
function decimate(points: GPXPoint[], spacingM: number): GPXPoint[] {
  const kept: GPXPoint[] = [points[0]]

  for (let index = 1; index < points.length - 1; index += 1) {
    const last = kept[kept.length - 1]
    if (distanceMeters(last, points[index]) >= spacingM) {
      kept.push(points[index])
    }
  }

  const last = points[points.length - 1]
  if (!samePoint(kept[kept.length - 1], last)) kept.push(last)

  return kept
}

/**
 * Réduit un tracé GPX à ce qui se lit sur une carte.
 *
 * - Les points invalides et les doublons consécutifs sont écartés.
 * - Un point est gardé tous les 15 m ; si le résultat dépasse encore la borne,
 *   l'espacement double jusqu'à tenir. Le premier et le dernier point restent
 *   toujours, pour que la boucle ne se referme pas sur elle-même par erreur.
 * - Un tracé de moins de deux points distincts ne vaut pas la peine d'être
 *   stocké : il ne dessine rien.
 */
export function simplifyTrace(points: GPXPoint[]): GPXPoint[] {
  const cleaned: GPXPoint[] = []

  for (const point of points) {
    if (!isUsablePoint(point)) continue
    const rounded = {
      lat: roundCoordinate(point.lat),
      lng: roundCoordinate(point.lng),
    }
    const previous = cleaned[cleaned.length - 1]
    if (previous && samePoint(previous, rounded)) continue
    cleaned.push(rounded)
  }

  if (cleaned.length < 2) return []

  let spacing = MIN_SPACING_M
  let kept = decimate(cleaned, spacing)

  while (kept.length > MAX_TRACE_POINTS) {
    spacing *= 2
    kept = decimate(cleaned, spacing)
  }

  return kept
}

/**
 * Relit un tracé venu de la base ou du réseau. Une valeur illisible renvoie
 * `[]` plutôt que de faire échouer toute la carte.
 */
export function parseTrace(value: unknown): GPXPoint[] {
  if (!Array.isArray(value)) return []

  const points: GPXPoint[] = []
  for (const entry of value) {
    if (typeof entry !== 'object' || entry === null) continue
    const { lat, lng } = entry as { lat?: unknown; lng?: unknown }
    if (typeof lat !== 'number' || typeof lng !== 'number') continue
    if (!isUsablePoint({ lat, lng })) continue
    points.push({ lat, lng })
  }

  return points
}
