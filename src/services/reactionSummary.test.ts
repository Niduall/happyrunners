import { describe, it, expect } from 'vitest'
import { summarizeReactions } from './reactionSummary'
import type { MessageReaction } from '../types/supabase'

describe('résumé des réactions', () => {
  it('résume les réactions, les plus nombreuses d’abord', () => {
    const reactions: MessageReaction[] = [
      { user_number: 1, reaction: 'fire' },
      { user_number: 2, reaction: 'like' },
      { user_number: 3, reaction: 'like' },
    ]

    expect(summarizeReactions(reactions, 2)).toEqual([
      {
        key: 'like',
        emoji: '👍',
        label: 'J’aime',
        count: 2,
        mine: true,
        userNumbers: [2, 3],
      },
      {
        key: 'fire',
        emoji: '🔥',
        label: 'Bravo',
        count: 1,
        mine: false,
        userNumbers: [1],
      },
    ])
  })

  it('départage à nombre égal par ordre du catalogue', () => {
    const reactions: MessageReaction[] = [
      { user_number: 1, reaction: 'tada' },
      { user_number: 2, reaction: 'smile' },
    ]

    expect(summarizeReactions(reactions, null).map((r) => r.key)).toEqual([
      'smile',
      'tada',
    ])
  })

  it('ignore une clé inconnue du client au lieu de l’inventer', () => {
    const reactions = [
      { user_number: 1, reaction: 'like' },
      { user_number: 2, reaction: 'emoji_du_futur' },
    ] as unknown as MessageReaction[]

    expect(summarizeReactions(reactions, null).map((r) => r.key)).toEqual([
      'like',
    ])
  })

  it('trie les auteurs par numéro pour une liste stable', () => {
    const reactions: MessageReaction[] = [
      { user_number: 9, reaction: 'love' },
      { user_number: 3, reaction: 'love' },
      { user_number: 7, reaction: 'love' },
    ]

    expect(summarizeReactions(reactions, null)[0].userNumbers).toEqual([3, 7, 9])
  })

  it('ne renvoie aucune pastille sans réaction', () => {
    expect(summarizeReactions([], 1)).toEqual([])
    expect(summarizeReactions(undefined, 1)).toEqual([])
  })

  it('ne signale « la mienne » que pour la personne connectée', () => {
    const reactions: MessageReaction[] = [{ user_number: 2, reaction: 'love' }]

    expect(summarizeReactions(reactions, 1)[0].mine).toBe(false)
    expect(summarizeReactions(reactions, 2)[0].mine).toBe(true)
    // Visiteur non identifié : aucune réaction n'est la sienne.
    expect(summarizeReactions(reactions, null)[0].mine).toBe(false)
  })
})
