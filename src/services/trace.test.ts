import { describe, it, expect } from 'vitest'
import { MAX_TRACE_POINTS, parseTrace, simplifyTrace } from './trace'
import type { GPXPoint } from '../types/supabase'

/** ~11 m entre deux points (0,0001° de latitude). */
const STEP = 0.0001

/** Un tracé droit de `count` points, vers le nord. */
function straight(count: number, step = STEP): GPXPoint[] {
  return Array.from({ length: count }, (_, index) => ({
    lat: 48.6 + index * step,
    lng: 6.1,
  }))
}

function distanceMeters(a: GPXPoint, b: GPXPoint): number {
  const toRad = (degrees: number) => (degrees * Math.PI) / 180
  const dLat = toRad(b.lat - a.lat)
  const dLng = toRad(b.lng - a.lng)
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * 6_371_000 * Math.asin(Math.sqrt(h))
}

describe('simplifyTrace — réduction du tracé', () => {
  it('garde le premier et le dernier point', () => {
    const points = straight(10)

    const trace = simplifyTrace(points)

    expect(trace[0]).toEqual({ lat: 48.6, lng: 6.1 })
    expect(trace[trace.length - 1]).toEqual(points[points.length - 1])
  })

  it('écarte les points trop proches', () => {
    const trace = simplifyTrace(straight(20))

    // Un point tous les 15 m : avec des points à ~11 m, on en garde un sur
    // deux, sans jamais descendre sous l'intervalle.
    expect(trace.length).toBeLessThan(20)
    expect(trace.length).toBeGreaterThan(2)
    for (let index = 1; index < trace.length - 1; index += 1) {
      expect(distanceMeters(trace[index - 1], trace[index])).toBeGreaterThanOrEqual(
        14
      )
    }
  })

  it('borne un tracé très long', () => {
    const trace = simplifyTrace(straight(5000))

    expect(trace.length).toBeLessThanOrEqual(MAX_TRACE_POINTS)
    expect(trace[0]).toEqual({ lat: 48.6, lng: 6.1 })
    expect(trace[trace.length - 1]).toEqual(straight(5000).at(-1))
  })

  it('arrondit les coordonnées à ~1 m', () => {
    const trace = simplifyTrace([
      { lat: 48.123456789, lng: 6.987654321 },
      { lat: 48.123999999, lng: 6.988000001 },
    ])

    expect(trace).toEqual([
      { lat: 48.12346, lng: 6.98765 },
      { lat: 48.124, lng: 6.988 },
    ])
  })

  it('ignore les points invalides', () => {
    const trace = simplifyTrace([
      { lat: 48.6, lng: 6.1 },
      { lat: Number.NaN, lng: 6.1 },
      { lat: 91, lng: 6.1 },
      { lat: 48.7, lng: 6.2 },
    ])

    expect(trace).toEqual([
      { lat: 48.6, lng: 6.1 },
      { lat: 48.7, lng: 6.2 },
    ])
  })

  it('renvoie un tracé vide quand il ne dessine rien', () => {
    expect(simplifyTrace([])).toEqual([])
    expect(simplifyTrace([{ lat: 48.6, lng: 6.1 }])).toEqual([])
    expect(
      simplifyTrace([
        { lat: 48.6, lng: 6.1 },
        { lat: 48.6, lng: 6.1 },
      ])
    ).toEqual([])
  })
})

describe('parseTrace — relecture depuis la base', () => {
  it('relit des points valides et ignore le reste', () => {
    expect(
      parseTrace([
        { lat: 48.6, lng: 6.1 },
        { lat: '48.7', lng: 6.2 },
        null,
        { lat: 48.8 },
      ])
    ).toEqual([{ lat: 48.6, lng: 6.1 }])
  })

  it('renvoie un tableau vide pour une valeur inattendue', () => {
    expect(parseTrace(null)).toEqual([])
    expect(parseTrace('[]')).toEqual([])
    expect(parseTrace({})).toEqual([])
  })
})
