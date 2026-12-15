import { describe, expect, it, vi } from 'vitest'
import { isChunkLoadError, reloadOnceForChunkError } from './chunkReload'

function memoryStorage() {
  const values = new Map<string, string>()
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value)
    },
  }
}

describe('isChunkLoadError', () => {
  it('reconnaît les messages des navigateurs', () => {
    for (const message of [
      'Failed to fetch dynamically imported module: https://exemple.fr/assets/Chat-abc.js',
      'error loading dynamically imported module',
      'Importing a module script failed.',
      'Loading chunk 12 failed.',
      'Loading CSS chunk 4 failed.',
      'Unable to preload CSS for /assets/index.css',
    ]) {
      expect(isChunkLoadError(new Error(message))).toBe(true)
    }
  })

  it('laisse passer les erreurs ordinaires', () => {
    expect(isChunkLoadError(new Error('NetworkError when attempting to fetch resource.'))).toBe(
      false
    )
    expect(isChunkLoadError(new TypeError('Cannot read properties of null'))).toBe(false)
    expect(isChunkLoadError(null)).toBe(false)
    expect(isChunkLoadError(undefined)).toBe(false)
  })

  it('accepte une valeur non-Error', () => {
    expect(isChunkLoadError('Loading chunk 3 failed.')).toBe(true)
  })
})

describe('reloadOnceForChunkError', () => {
  it('recharge une fois, puis laisse l’écran d’erreur prendre le relais', () => {
    const storage = memoryStorage()
    const reload = vi.fn()

    expect(reloadOnceForChunkError({ storage, reload, now: 1_000 })).toBe(true)
    expect(reload).toHaveBeenCalledTimes(1)

    // Trente secondes plus tard : le rechargement précédent n'a rien réparé.
    expect(reloadOnceForChunkError({ storage, reload, now: 31_000 })).toBe(false)
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('retente après la fenêtre, pour un déploiement ultérieur', () => {
    const storage = memoryStorage()
    const reload = vi.fn()

    expect(reloadOnceForChunkError({ storage, reload, now: 1_000 })).toBe(true)
    expect(reloadOnceForChunkError({ storage, reload, now: 1_000 + 60_000 })).toBe(true)
    expect(reload).toHaveBeenCalledTimes(2)
  })

  it('ne recharge pas si le stockage est indisponible', () => {
    const storage = {
      getItem: () => {
        throw new Error('QuotaExceededError')
      },
      setItem: () => {},
    }
    const reload = vi.fn()

    expect(reloadOnceForChunkError({ storage, reload, now: 1_000 })).toBe(false)
    expect(reload).not.toHaveBeenCalled()
  })
})
