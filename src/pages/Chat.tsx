import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, Pin, X } from 'lucide-react'
import { useAuth } from '../hooks/useAuth'
import { useMessages } from '../hooks/useMessages'
import { useProfiles } from '../hooks/useProfiles'
import { useChatComposerActive } from '../hooks/useChatComposerActive'
import { useVisualViewport } from '../hooks/useVisualViewport'
import { groupMessagesByDay, type ReplyTarget } from '../services/messages'
import { messagePreview } from '../services/gifs'
import { cn } from '../lib/utils'
import { Button } from '../components/ui/Button'
import { ChatMessageBubble } from '../components/ChatMessageBubble'
import { ChatComposer } from '../components/ChatComposer'

/** Deux messages du même auteur à moins de 5 min forment un groupe visuel. */
const GROUP_WINDOW_MS = 5 * 60 * 1000

/** Distance au bas en dessous de laquelle on suit les nouveaux messages. */
const FOLLOW_THRESHOLD_PX = 120

export function Chat() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const me = user?.id ?? null

  const { messages, pinned, loading, error, send, retry, remove, react, pin, unpin, markAllRead } =
    useMessages(me)
  const { profiles } = useProfiles(true)
  const composing = useChatComposerActive()
  const viewport = useVisualViewport()

  const names = useMemo(() => {
    // Deux personnes peuvent partager un prénom (le groupe a deux Julie) :
    // on ajoute alors l'initiale du nom, sinon les bulles sont indiscernables.
    const firstNames = new Map<string, number>()
    for (const profile of profiles) {
      firstNames.set(profile.first_name, (firstNames.get(profile.first_name) ?? 0) + 1)
    }

    return new Map(
      profiles.map((profile) => {
        const duplicate = (firstNames.get(profile.first_name) ?? 0) > 1
        const label = duplicate
          ? `${profile.first_name} ${profile.last_name.slice(0, 1).toUpperCase()}.`
          : profile.first_name
        return [profile.user_number, label]
      })
    )
  }, [profiles])

  const days = useMemo(() => groupMessagesByDay(messages), [messages])

  const listRef = useRef<HTMLDivElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)
  const [hasNew, setHasNew] = useState(false)
  const [replyTo, setReplyTo] = useState<ReplyTarget | null>(null)
  const initialScrollRef = useRef(true)
  const previousCountRef = useRef(0)
  /** Le fil était-il collé au bas avant le changement de hauteur ? */
  const atBottomRef = useRef(true)

  const scrollToBottom = useCallback(() => {
    const element = listRef.current
    if (!element) return
    element.scrollTop = element.scrollHeight
    atBottomRef.current = true
    setHasNew(false)
  }, [])

  /** Depuis le bandeau d'épingle : amener le message au centre du fil. */
  const scrollToMessage = useCallback((id: string) => {
    document
      .getElementById(`message-${id}`)
      ?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }, [])

  useLayoutEffect(() => {
    if (loading) return
    const element = listRef.current
    if (!element) return

    // Premier affichage : on arrive en bas du fil, comme dans un chat.
    if (initialScrollRef.current) {
      element.scrollTop = element.scrollHeight
      initialScrollRef.current = false
      previousCountRef.current = messages.length
      return
    }

    if (messages.length > previousCountRef.current) {
      const nearBottom =
        element.scrollHeight - element.scrollTop - element.clientHeight <
        FOLLOW_THRESHOLD_PX
      const last = messages[messages.length - 1]

      // On ne saute pas à l'écran si la personne lisait plus haut, sauf si
      // c'est elle qui vient d'envoyer.
      if (nearBottom || last?.user_number === me) scrollToBottom()
      else setHasNew(true)
    }

    previousCountRef.current = messages.length
  }, [messages, me, loading, scrollToBottom])

  // Le clavier réduit la hauteur visible : le fil gardait son ancien décalage
  // et le dernier message passait sous le composeur. On le recale au bas dès
  // qu'on écrit (ou si on y était déjà quand la fenêtre change de taille).
  useLayoutEffect(() => {
    if (loading) return
    if (composing || atBottomRef.current) scrollToBottom()
  }, [composing, viewport?.height, viewport?.offsetTop, loading, scrollToBottom])

  // Les GIF sont chargés à la demande : leur hauteur n'est connue qu'après le
  // premier rendu. Sans ce garde-fou, le fil se calait sur un bas calculé
  // avant l'image et le dernier message restait sous l'écran. On ne recolle au
  // bas que si la personne y était déjà : quelqu'un qui lit plus haut garde sa
  // position quand une image finit de charger.
  useEffect(() => {
    const element = listRef.current
    const content = contentRef.current
    if (!element || !content || typeof ResizeObserver === 'undefined') return

    const observer = new ResizeObserver(() => {
      if (atBottomRef.current) element.scrollTop = element.scrollHeight
    })
    observer.observe(content)
    return () => observer.disconnect()
  }, [])

  // Le chat ouvert vaut lecture : la pastille de l'accueil doit s'éteindre.
  useEffect(() => {
    if (!loading) markAllRead()
  }, [messages.length, loading, markAllRead])

  const handleSend = useCallback(
    async (body: string) => {
      const ok = await send(body, replyTo)
      // La cible est consommée dans tous les cas : si l'envoi échoue, le
      // message reste dans le fil avec « Réessayer », qui conserve la
      // citation. Garder le bandeau ferait croire qu'il n'est pas parti.
      setReplyTo(null)
      return ok
    },
    [send, replyTo]
  )

  // Le chat est plein écran : le document ne doit pas défiler derrière lui.
  // Seul le fil défile. `overflow: hidden` est retiré au démontage.
  useEffect(() => {
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
    }
  }, [])

  return (
    <div
      className={cn(
        // Fixé : sur iOS, le clavier réduit la zone visible sans changer
        // `100dvh`. La position et la hauteur viennent de `visualViewport` :
        // `offsetTop` compense le décalage que Safari applique au document,
        // sinon le chat sortait de l'écran.
        'fixed inset-x-0 flex flex-col bg-gray-50',
        // Sans `visualViewport` (navigateur ancien), on garde `h-dvh`.
        viewport === null && 'top-0 h-dvh',
        // La place de la barre basse n'est réservée que lorsqu'elle est là :
        // pendant la saisie, le composeur doit coller au clavier.
        !composing && 'pb-[calc(3.5rem+env(safe-area-inset-bottom))]'
      )}
      style={
        viewport === null
          ? undefined
          : { top: `${viewport.offsetTop}px`, height: `${viewport.height}px` }
      }
    >
      <header className="shrink-0 border-b border-gray-200 bg-white">
        <div className="mx-auto flex max-w-3xl items-center gap-2 px-4 py-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate('/')}
            aria-label="Retour à l'accueil"
            className="shrink-0 px-2 sm:px-3"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline ml-1">Accueil</span>
          </Button>

          <h1 className="min-w-0 flex-1 truncate text-lg font-bold text-primary">
            Messages
          </h1>

          <span className="shrink-0 text-xs text-gray-500">30 derniers jours</span>
        </div>
      </header>

      {/* Tout le contenu hors en-tête vit dans `main` : sans landmark, axe
          signale le composeur comme du contenu flottant. */}
      <main className="flex min-h-0 flex-1 flex-col">
        {error && (
          <p
            role="alert"
            className="shrink-0 border-b border-error/20 bg-error/5 px-4 py-2 text-center text-sm text-error"
          >
            {error}
          </p>
        )}

        {pinned && (
          <div className="shrink-0 border-b border-accent/20 bg-accent-light">
            <div className="mx-auto flex max-w-3xl items-start gap-2 px-4 py-2">
              <Pin className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
              <button
                type="button"
                onClick={() => scrollToMessage(pinned.id)}
                className="min-w-0 flex-1 rounded-lg text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                aria-label="Aller au message épinglé"
              >
                <span className="block text-xs font-medium text-accent">
                  Message épinglé · {names.get(pinned.user_number) ?? 'Quelqu’un'}
                </span>
                <span className="block truncate text-sm text-gray-700">
                  {messagePreview(pinned.body)}
                </span>
              </button>
              <button
                type="button"
                onClick={() => void unpin()}
                aria-label="Retirer l’épingle"
                title="Retirer l’épingle"
                className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg text-gray-500 transition-colors hover:bg-accent/10 hover:text-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        <div
          ref={listRef}
          role="log"
          aria-live="polite"
          aria-label="Messages du groupe"
          className="flex-1 overflow-y-auto"
          onScroll={() => {
            const element = listRef.current
            if (!element) return
            atBottomRef.current =
              element.scrollHeight - element.scrollTop - element.clientHeight <
              FOLLOW_THRESHOLD_PX
          }}
        >
          <div
            ref={contentRef}
            className="mx-auto max-w-3xl space-y-3 px-4 py-4"
          >
            {loading && messages.length === 0 && (
              <div className="flex justify-center py-12">
                <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-primary" />
              </div>
            )}

            {!loading && messages.length === 0 && (
              <p className="py-16 text-center text-sm text-gray-500">
                Aucun message pour l’instant.
                <br />
                Lance la conversation.
              </p>
            )}

            {days.map((day) => (
              <section key={day.key} aria-label={day.label}>
                <div className="my-4 flex items-center gap-3">
                  <div className="h-px flex-1 bg-gray-200" aria-hidden="true" />
                  <span className="text-xs text-gray-500">{day.label}</span>
                  <div className="h-px flex-1 bg-gray-200" aria-hidden="true" />
                </div>

                <div className="space-y-2">
                  {day.messages.map((message, index) => {
                    const previous = day.messages[index - 1]
                    const grouped = Boolean(
                      previous &&
                        previous.user_number === message.user_number &&
                        Date.parse(message.created_at) -
                          Date.parse(previous.created_at) <
                          GROUP_WINDOW_MS
                    )

                    return (
                      <div key={message.id} id={`message-${message.id}`}>
                        <ChatMessageBubble
                          message={message}
                          isMine={message.user_number === me}
                          authorName={names.get(message.user_number) ?? 'Quelqu’un'}
                          grouped={grouped}
                          me={me}
                          names={names}
                          onDelete={() => void remove(message.id)}
                          onRetry={() => void retry(message.id)}
                          onReact={(reaction) => void react(message.id, reaction)}
                          onPin={() =>
                            void (message.pinned_at ? unpin() : pin(message.id))
                          }
                          onReply={() =>
                            setReplyTo({
                              // Un message pas encore enregistré n'a pas
                              // d'identifiant serveur : la citation garde le
                              // texte, sans lien.
                              id: message.status ? null : message.id,
                              body: message.body,
                              userNumber: message.user_number,
                            })
                          }
                        />
                      </div>
                    )
                  })}
                </div>
              </section>
            ))}
          </div>
        </div>

        {hasNew && !composing && (
          <button
            type="button"
            onClick={scrollToBottom}
            className="fixed bottom-24 left-1/2 z-20 min-h-11 -translate-x-1/2 rounded-full bg-primary px-4 py-2 text-sm font-medium text-white shadow-lg"
          >
            Nouveau message
          </button>
        )}

        <div className="shrink-0 border-t border-gray-200 bg-white">
          <div className="mx-auto max-w-3xl px-4 py-3">
            <ChatComposer
              canWrite={Boolean(user)}
              onSend={handleSend}
              onIdentify={() => navigate('/')}
              replyTo={replyTo}
              replyToName={
                replyTo
                  ? names.get(replyTo.userNumber) ?? 'quelqu’un'
                  : undefined
              }
              onCancelReply={() => setReplyTo(null)}
            />
          </div>
        </div>
      </main>
    </div>
  )
}
