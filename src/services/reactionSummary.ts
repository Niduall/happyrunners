import type { MessageReaction, ReactionKey } from '../types/supabase'
import { reactionByKey, reactionOrder } from './reactions'

/**
 * Résumé des réactions d'un message, pour l'affichage sous la bulle.
 *
 * Vit à part de `messages.ts` : le compteur de non-lus importe `messages.ts`
 * depuis l'en-tête, et il n'a pas besoin du catalogue. Sans ce découpage, les
 * 136 emoji partaient dans le bundle principal, chargé par tout le monde.
 */

export interface ReactionSummary {
  key: ReactionKey
  emoji: string
  label: string
  count: number
  /** La personne connectée a choisi cette réaction. */
  mine: boolean
  /** Qui a choisi cet emoji, par `user_number` croissant (liste stable). */
  userNumbers: number[]
}

/**
 * Une entrée par emoji utilisé, la plus nombreuse d'abord, puis dans l'ordre
 * du catalogue à égalité.
 *
 * Les auteurs sont triés par `user_number` : l'ordre renvoyé par la base n'est
 * pas garanti, et un tri stable évite que la liste « qui a réagi » change
 * d'ordre à chaque polling.
 *
 * Une clé absente du catalogue (autre version du client) est ignorée : on ne
 * sait pas l'afficher, l'inventer serait pire.
 */
export function summarizeReactions(
  reactions: readonly MessageReaction[] | undefined,
  me: number | null
): ReactionSummary[] {
  const counts = new Map<
    ReactionKey,
    { count: number; mine: boolean; userNumbers: number[] }
  >()

  for (const reaction of reactions ?? []) {
    const current = counts.get(reaction.reaction) ?? {
      count: 0,
      mine: false,
      userNumbers: [],
    }
    current.count += 1
    if (me !== null && reaction.user_number === me) current.mine = true
    current.userNumbers.push(reaction.user_number)
    counts.set(reaction.reaction, current)
  }

  return [...counts.entries()]
    .flatMap(([key, entry]) => {
      const meta = reactionByKey(key)
      if (!meta) return []
      return [{
        key: meta.key,
        emoji: meta.emoji,
        label: meta.label,
        count: entry.count,
        mine: entry.mine,
        userNumbers: [...entry.userNumbers].sort((a, b) => a - b),
      }]
    })
    .sort(
      (a, b) =>
        b.count - a.count || reactionOrder(a.key) - reactionOrder(b.key)
    )
}
