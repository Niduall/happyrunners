import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useVisualViewport } from './useVisualViewport'

type FakeViewport = {
  height: number
  offsetTop: number
  addEventListener: ReturnType<typeof vi.fn>
  removeEventListener: ReturnType<typeof vi.fn>
}

function installViewport(height: number, offsetTop = 0) {
  const listeners = new Map<string, Set<() => void>>()
  const viewport: FakeViewport = {
    height,
    offsetTop,
    addEventListener: vi.fn((type: string, listener: () => void) => {
      if (!listeners.has(type)) listeners.set(type, new Set())
      listeners.get(type)?.add(listener)
    }),
    removeEventListener: vi.fn((type: string, listener: () => void) => {
      listeners.get(type)?.delete(listener)
    }),
  }

  Object.defineProperty(window, 'visualViewport', {
    configurable: true,
    value: viewport,
  })

  return {
    viewport,
    emit(type: string) {
      for (const listener of listeners.get(type) ?? []) listener()
    },
  }
}

beforeEach(() => {
  Object.defineProperty(window, 'visualViewport', {
    configurable: true,
    value: undefined,
  })
})

afterEach(() => {
  Object.defineProperty(window, 'visualViewport', {
    configurable: true,
    value: undefined,
  })
})

describe('useVisualViewport — zone visible et clavier', () => {
  it('vaut null sans l’API', () => {
    const { result } = renderHook(() => useVisualViewport())

    expect(result.current).toBeNull()
  })

  it('suit la hauteur et le décalage quand le clavier s’ouvre', () => {
    const { viewport, emit } = installViewport(812)
    const { result } = renderHook(() => useVisualViewport())

    expect(result.current).toEqual({ height: 812, offsetTop: 0 })

    viewport.height = 430
    act(() => emit('resize'))
    expect(result.current).toEqual({ height: 430, offsetTop: 0 })

    // iOS décale la zone visible pour amener le champ au-dessus du clavier.
    viewport.offsetTop = 120
    act(() => emit('scroll'))
    expect(result.current).toEqual({ height: 430, offsetTop: 120 })
  })

  it('ne re-rend pas si rien n’a changé', () => {
    const { emit } = installViewport(812)
    const { result } = renderHook(() => useVisualViewport())
    const first = result.current

    act(() => emit('resize'))

    expect(result.current).toBe(first)
  })

  it('retire ses écouteurs au démontage', () => {
    const { viewport } = installViewport(812)
    const { unmount } = renderHook(() => useVisualViewport())

    unmount()

    expect(viewport.removeEventListener).toHaveBeenCalledWith(
      'resize',
      expect.any(Function)
    )
    expect(viewport.removeEventListener).toHaveBeenCalledWith(
      'scroll',
      expect.any(Function)
    )
  })
})
