import { describe, it, expect } from 'vitest'
import {
  QUICK_REACTION_KEYS,
  REACTION_CATALOG,
  REACTION_CATEGORIES,
  REACTION_EMOJI,
  REACTION_LABELS,
  isKnownReaction,
  reactionByKey,
  reactionOrder,
  reactionsInCategory,
  searchReactions,
} from './reactions'

describe('catalogue de réactions', () => {
  it('garde des clés uniques, au format accepté par la base', () => {
    const keys = REACTION_CATALOG.map((entry) => entry.key)

    expect(new Set(keys).size).toBe(keys.length)
    for (const key of keys) {
      expect(key).toMatch(/^[a-z][a-z0-9_]{0,23}$/)
    }
  })

  it('garde les cinq réactions historiques dans la palette rapide', () => {
    expect([...QUICK_REACTION_KEYS]).toEqual([
      'like',
      'love',
      'laugh',
      'run',
      'fire',
    ])
    for (const key of QUICK_REACTION_KEYS) {
      expect(isKnownReaction(key)).toBe(true)
    }
  })

  it('donne un emoji et un libellé à chaque clé', () => {
    for (const entry of REACTION_CATALOG) {
      expect(REACTION_EMOJI[entry.key]).toBe(entry.emoji)
      expect(REACTION_LABELS[entry.key]).toBe(entry.label)
      expect(entry.label.length).toBeGreaterThan(0)
    }
  })

  it('garde un catalogue large, sans doublon visible', () => {
    // Un libellé ou un emoji en double donnerait deux boutons identiques dans
    // le sélecteur, impossibles à distinguer au lecteur d'écran.
    //
    // La borne haute n'est pas décorative : au-delà de 500, c'est une palette
    // complète Unicode, avec les coûts de libellés, de rendu et de maintenance
    // qu'on a choisi d'éviter.
    expect(REACTION_CATALOG.length).toBeGreaterThanOrEqual(300)
    expect(REACTION_CATALOG.length).toBeLessThanOrEqual(500)

    const labels = REACTION_CATALOG.map((entry) => entry.label)
    const emojis = REACTION_CATALOG.map((entry) => entry.emoji)
    expect(new Set(labels).size).toBe(labels.length)
    expect(new Set(emojis).size).toBe(emojis.length)
  })

  it('remplit chaque catégorie', () => {
    expect(REACTION_CATEGORIES.map((entry) => entry.id)).toEqual([
      'visage',
      'coeur',
      'geste',
      'course',
      'nourriture',
      'nature',
      'objet',
      'fete',
    ])
    for (const category of REACTION_CATEGORIES) {
      expect(reactionsInCategory(category.id).length).toBeGreaterThanOrEqual(20)
    }
  })

  it('ne connaît pas une clé absente du catalogue', () => {
    expect(isKnownReaction('like')).toBe(true)
    expect(isKnownReaction('emoji_du_futur')).toBe(false)
    expect(reactionByKey('emoji_du_futur')).toBeUndefined()
  })
})

describe('recherche de réactions', () => {
  it('renvoie tout le catalogue sans requête', () => {
    expect(searchReactions('')).toHaveLength(REACTION_CATALOG.length)
    expect(searchReactions('   ')).toHaveLength(REACTION_CATALOG.length)
  })

  it('ignore les accents et la casse', () => {
    const keys = searchReactions('COEUR').map((entry) => entry.key)

    expect(keys).toContain('broken_heart')
    expect(keys).toContain('heart_hands')
  })

  it('cherche dans les mots-clés, pas seulement le libellé', () => {
    expect(searchReactions('velo').map((entry) => entry.key)).toContain('bike')
    expect(searchReactions('mdr').map((entry) => entry.key)).toContain('laugh')
  })

  it('cherche aussi par clé', () => {
    expect(searchReactions('tada').map((entry) => entry.key)).toEqual(['tada'])
  })

  it('couvre les huit catégories', () => {
    expect(searchReactions('pizza').map((entry) => entry.key)).toContain('pizza')
    expect(searchReactions('chien').map((entry) => entry.key)).toContain('dog')
    expect(searchReactions('voiture').map((entry) => entry.key)).toContain('car')
    expect(searchReactions('drapeau').map((entry) => entry.key)).toContain('flag_fr')
    expect(searchReactions('musique').map((entry) => entry.key)).toContain('music')
  })

  it('ne renvoie rien pour une requête inconnue', () => {
    expect(searchReactions('zzzzz')).toEqual([])
  })
})

describe('ordre du catalogue', () => {
  it('situe les clés connues avant une clé inconnue', () => {
    expect(reactionOrder('smile')).toBeLessThan(reactionOrder('bell'))
    expect(reactionOrder('emoji_du_futur')).toBe(Number.MAX_SAFE_INTEGER)
  })
})
