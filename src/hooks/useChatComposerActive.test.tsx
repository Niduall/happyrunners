import { describe, it, expect, beforeEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useChatComposerActive } from './useChatComposerActive'
import { setChatComposerActive } from '../services/chatComposerActivity'

beforeEach(() => {
  setChatComposerActive(false)
})

describe('useChatComposerActive — lecture dans React', () => {
  it('suit l’état partagé', () => {
    const { result } = renderHook(() => useChatComposerActive())

    expect(result.current).toBe(false)

    act(() => setChatComposerActive(true))
    expect(result.current).toBe(true)

    act(() => setChatComposerActive(false))
    expect(result.current).toBe(false)
  })
})
