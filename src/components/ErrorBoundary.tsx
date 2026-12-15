import { Component, type ErrorInfo, type ReactNode } from 'react'
import { isChunkLoadError, reloadOnceForChunkError } from '../lib/chunkReload'
import { Button } from './ui/Button'

interface ErrorBoundaryProps {
  children: ReactNode
  /** Rechargement injectable : jsdom n'implémente pas la navigation. */
  reload?: () => void
  /** Stockage injectable : les tests n'ont pas de session réelle. */
  storage?: Pick<Storage, 'getItem' | 'setItem'>
  /** Horloge injectable pour tester la fenêtre anti-boucle. */
  now?: () => number
}

interface ErrorBoundaryState {
  error: Error | null
  /** Une reprise est tentée : ne rien afficher plutôt qu'un écran fugace. */
  reloading: boolean
}

/**
 * Dernier filet de l'application : sans lui, une erreur de rendu laisse un
 * écran blanc sans explication ni moyen d'en sortir.
 *
 * Deux cas sont distingués :
 * - **chunk manquant** (déploiement pendant qu'un onglet est ouvert) : un
 *   rechargement unique répare ; s'il n'a pas suffi, l'écran d'erreur
 *   s'affiche pour ne pas boucler ;
 * - **toute autre erreur** : l'écran d'erreur, avec un bouton de
 *   rechargement et un retour à l'accueil.
 *
 * Un `ErrorBoundary` ne rattrape que les erreurs de rendu : celles des
 * gestionnaires d'événements ou des promesses restent à traiter sur place.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null, reloading: false }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    // Décidé en phase de rendu : l'écran d'erreur ne clignote pas avant le
    // rechargement d'un chunk manquant.
    return { error, reloading: isChunkLoadError(error) }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Erreur inattendue :', error, info.componentStack)

    if (!this.state.reloading) return

    const { reload, storage, now } = this.props
    const started = reloadOnceForChunkError({
      storage: storage ?? window.sessionStorage,
      reload: reload ?? (() => window.location.reload()),
      now: now?.(),
    })

    // Le rechargement n'a pas été possible : montrer l'écran d'erreur plutôt
    // que de laisser la page vide.
    if (!started) this.setState({ reloading: false })
  }

  private handleReload = () => {
    const { reload } = this.props
    if (reload) reload()
    else window.location.reload()
  }

  private handleHome = () => {
    window.location.assign('/')
  }

  render() {
    const { error, reloading } = this.state

    if (!error) return this.props.children

    // Un rechargement est en cours : la navigation va remplacer la page.
    if (reloading) return null

    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-gray-50 px-6 py-10 text-center">
        <div role="alert" className="max-w-md space-y-3">
          <h1 className="text-xl font-semibold text-gray-900">
            L’application n’a pas pu s’afficher
          </h1>
          <p className="text-sm text-gray-600">
            Une erreur inattendue a interrompu la page. Tes données ne sont pas
            perdues : recharge pour reprendre là où tu en étais.
          </p>
        </div>
        <div className="flex flex-wrap justify-center gap-3">
          <Button onClick={this.handleReload}>Recharger la page</Button>
          <Button variant="ghost" onClick={this.handleHome}>
            Retour à l’accueil
          </Button>
        </div>
      </main>
    )
  }
}
