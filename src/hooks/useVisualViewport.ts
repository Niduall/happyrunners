import { useEffect, useState } from 'react'

/**
 * Zone réellement visible de la page, clavier mobile compris.
 *
 * `100dvh` ne suit pas le clavier virtuel. `visualViewport` donne la hauteur
 * visible (`height`) et, sur iOS, le décalage appliqué par le navigateur pour
 * amener le champ actif au-dessus du clavier (`offsetTop`). Un élément `fixed`
 * reste, lui, ancré au document : sans compenser `offsetTop`, le chat sortait
 * de l'écran dès que le clavier s'ouvrait.
 *
 * Renvoie `null` quand l'API n'existe pas : l'appelant garde alors `h-dvh`.
 */
export interface VisualViewportBox {
  height: number
  offsetTop: number
}

function read(): VisualViewportBox | null {
  if (typeof window === 'undefined' || !window.visualViewport) return null

  return {
    height: Math.round(window.visualViewport.height),
    offsetTop: Math.round(window.visualViewport.offsetTop),
  }
}

export function useVisualViewport(): VisualViewportBox | null {
  const [box, setBox] = useState<VisualViewportBox | null>(read)

  useEffect(() => {
    const viewport = window.visualViewport
    if (!viewport) return

    // Ne pas re-rendre sans changement : `scroll` peut tirer plusieurs fois
    // par image pendant l'ouverture du clavier.
    const update = () =>
      setBox((previous) => {
        const next = read()
        if (
          previous &&
          next &&
          previous.height === next.height &&
          previous.offsetTop === next.offsetTop
        ) {
          return previous
        }
        return next
      })

    update()
    viewport.addEventListener('resize', update)
    viewport.addEventListener('scroll', update)
    return () => {
      viewport.removeEventListener('resize', update)
      viewport.removeEventListener('scroll', update)
    }
  }, [])

  return box
}
