import {
  useEffect,
  useRef,
  useState,
  type FocusEvent,
  type FormEvent,
  type KeyboardEvent,
} from 'react'
import { Send, X } from 'lucide-react'
import { Button } from './ui/Button'
import { GifPicker } from './GifPicker'
import { isGifPickerEnabled, messagePreview } from '../services/gifs'
import { setChatComposerActive } from '../services/chatComposerActivity'
import {
  MAX_MESSAGE_LENGTH,
  isValidMessageBody,
  normalizeMessageBody,
  type ReplyTarget,
} from '../services/messages'
import { cn } from '../lib/utils'

interface ChatComposerProps {
  /** Sans identité, on peut lire mais pas écrire. */
  canWrite: boolean
  onSend: (body: string) => Promise<boolean>
  onIdentify: () => void
  /** Message cité, ou `null` quand on écrit sans réponse. */
  replyTo?: ReplyTarget | null
  /** Prénom de l'auteur cité, résolu par la page. */
  replyToName?: string
  onCancelReply?: () => void
}

/**
 * Zone de saisie du chat.
 *
 * `Entrée` envoie, `Maj+Entrée` va à la ligne. Le texte est vidé après envoi,
 * même en cas d'échec : le message reste affiché dans le fil avec un bouton
 * « Réessayer ». Le garder dans la zone créerait un doublon visuel.
 */
export function ChatComposer({
  canWrite,
  onSend,
  onIdentify,
  replyTo = null,
  replyToName,
  onCancelReply,
}: ChatComposerProps) {
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [gifOpen, setGifOpen] = useState(false)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const composerRef = useRef<HTMLDivElement>(null)

  const gifEnabled = isGifPickerEnabled()
  const body = normalizeMessageBody(text)
  const tooLong = body.length > MAX_MESSAGE_LENGTH
  const canSend = canWrite && isValidMessageBody(text) && !sending

  // Hauteur adaptée au contenu, plafonnée à quatre lignes environ.
  useEffect(() => {
    const element = textareaRef.current
    if (!element) return
    element.style.height = 'auto'
    element.style.height = `${Math.min(element.scrollHeight, 96)}px`
  }, [text])

  // Choisir « Répondre » dans la palette doit amener directement à la saisie :
  // sinon il faut un second tap sur le champ.
  useEffect(() => {
    if (replyTo) textareaRef.current?.focus()
  }, [replyTo])

  // La barre de navigation basse se masque tant que la saisie a le focus.
  // Sur mobile, elle est fixée au bas de l'écran et le clavier la faisait
  // remonter par-dessus le composeur, qui restait caché dessous. Le chat se
  // cale alors sur la zone visible (`useVisualViewport`).
  useEffect(() => {
    return () => setChatComposerActive(false)
  }, [])

  const handleFocus = () => setChatComposerActive(true)

  const handleBlur = (event: FocusEvent<HTMLDivElement>) => {
    // Déplacer le focus à l'intérieur (champ de recherche du GIF, par exemple)
    // ne quitte pas la saisie.
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) return
    setChatComposerActive(false)
  }

  // Fermeture du sélecteur de GIF au clic extérieur et par Échap : il flotte
  // au-dessus du fil, un tap sur les messages doit le refermer.
  useEffect(() => {
    if (!gifOpen) return

    const onPointerDown = (event: PointerEvent) => {
      if (!composerRef.current?.contains(event.target as Node)) {
        setGifOpen(false)
      }
    }

    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setGifOpen(false)
      textareaRef.current?.focus()
    }

    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [gifOpen])

  const cancelReply = () => {
    onCancelReply?.()
    textareaRef.current?.focus()
  }

  const submit = async () => {
    if (!canSend) return
    setGifOpen(false)
    setSending(true)
    await onSend(body)
    setSending(false)
    setText('')
    textareaRef.current?.focus()
  }

  // Un GIF part tout de suite, comme dans les messageries : pas d'étape de
  // confirmation. Le brouillon texte éventuel reste dans la zone, il n'est
  // pas avalé par le choix du GIF.
  const sendGif = async (url: string) => {
    if (!canWrite || sending) return
    setGifOpen(false)
    setSending(true)
    try {
      await onSend(url)
    } finally {
      setSending(false)
      textareaRef.current?.focus()
    }
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    void submit()
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    // `isComposing` : ne pas envoyer pendant la composition d'un accent.
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      void submit()
    }
  }

  if (!canWrite) {
    return (
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-gray-500">Choisis ton nom pour écrire.</p>
        <Button variant="outline" size="sm" onClick={onIdentify}>
          Se connecter
        </Button>
      </div>
    )
  }

  return (
    <div ref={composerRef} onFocus={handleFocus} onBlur={handleBlur} className="relative">
      {gifOpen && gifEnabled && (
        <GifPicker
          onSelect={(url) => void sendGif(url)}
          onClose={() => {
            setGifOpen(false)
            textareaRef.current?.focus()
          }}
        />
      )}

      <form onSubmit={handleSubmit} className="flex flex-col gap-2">
        {replyTo && (
          <div
            role="status"
            className="flex items-start gap-2 rounded-lg border-l-2 border-accent bg-accent/5 px-3 py-2"
          >
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-accent">
                Réponse à {replyToName ?? 'quelqu’un'}
              </p>
              <p className="mt-0.5 line-clamp-2 whitespace-pre-wrap break-words text-xs text-gray-600">
                {messagePreview(replyTo.body)}
              </p>
            </div>
            <button
              type="button"
              onClick={cancelReply}
              aria-label="Annuler la réponse"
              className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-gray-500 after:absolute after:-inset-1.5 after:content-[''] hover:bg-gray-100 hover:text-gray-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        <div className="flex items-end gap-2">
          {gifEnabled && (
            <button
              type="button"
              onClick={() => setGifOpen((open) => !open)}
              aria-label="Choisir un GIF"
              aria-haspopup="dialog"
              aria-expanded={gifOpen}
              disabled={sending}
              className="flex h-10 shrink-0 items-center rounded-xl border border-gray-200 bg-white px-2.5 text-xs font-semibold text-gray-600 transition-colors hover:bg-gray-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-50"
            >
              GIF
            </button>
          )}

          <div className="min-w-0 flex-1">
            <label htmlFor="chat-message" className="sr-only">
              Ton message
            </label>
            <textarea
              id="chat-message"
              ref={textareaRef}
              rows={1}
              value={text}
              onChange={(event) => setText(event.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Écris un message…"
              aria-describedby={tooLong ? 'chat-message-compteur' : undefined}
              className="w-full resize-none rounded-xl border border-gray-200 bg-white px-3 py-2 text-base text-gray-900 placeholder:text-gray-500 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 sm:text-sm"
            />
            {(body.length > 400 || tooLong) && (
              <p
                id="chat-message-compteur"
                role={tooLong ? 'alert' : undefined}
                className={cn(
                  'mt-1 text-right text-xs',
                  tooLong ? 'text-error' : 'text-gray-500'
                )}
              >
                {body.length}/{MAX_MESSAGE_LENGTH}
              </p>
            )}
          </div>

          <Button
            type="submit"
            variant="accent"
            size="sm"
            disabled={!canSend}
            aria-label="Envoyer le message"
            className="shrink-0"
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">Envoyer</span>
          </Button>
        </div>
      </form>
    </div>
  )
}
