/**
 * GIF dans les messages.
 *
 * Un GIF est un message dont le corps est l'URL du fichier : rien de plus à
 * stocker en base, et il suit la même purge de 30 jours que le texte. Les
 * URLs acceptées sont volontairement limitées au fournisseur : une image
 * affichée depuis n'importe quel hôte ferait fuiter l'adresse IP de chaque
 * lecteur vers un serveur inconnu.
 *
 * KLIPY remplace Tenor, dont l'API s'est arrêtée le 30 juin 2026. La clé est
 * publique (elle voyage dans l'URL de l'API, donc dans le bundle) : elle doit
 * être définie dans Vercel (`VITE_KLIPY_API_KEY`). Sans clé, le bouton GIF
 * reste masqué plutôt que d'ouvrir un sélecteur cassé.
 */

export const GIF_API_BASE = 'https://api.klipy.com/api/v1'

/** Hôtes des fichiers servis par KLIPY (GIF et WebP animés). */
export const GIF_FILE_HOSTS = [
  'static.klipy.com',
  'static1.klipy.com',
  'static2.klipy.com',
  'static.klipy.co',
]

/** Même limite que `messages.body` : une URL de GIF y tient largement. */
export const MAX_GIF_URL_LENGTH = 500

/** Nombre de GIFs par écran. Trois colonnes × huit rangées. */
export const GIF_PAGE_SIZE = 24

/** Évite une requête à chaque frappe, sans rendre la recherche pâteuse. */
export const GIF_SEARCH_DEBOUNCE_MS = 350

export interface GifResult {
  id: string
  /** Description fournie par KLIPY, utilisée comme libellé accessible. */
  title: string
  /** Fichier léger et animé, affiché dans la grille et dans le message. */
  url: string
}

/** Clé de l'API, lue au moment de l'appel (utile aux tests). */
export function gifApiKey(): string {
  return (import.meta.env.VITE_KLIPY_API_KEY ?? '').trim()
}

/** Sans clé, on n'affiche pas le bouton : pas de sélecteur en erreur. */
export function isGifPickerEnabled(): boolean {
  return gifApiKey().length > 0
}

/**
 * Vrai si le corps du message est exactement une URL de GIF KLIPY.
 *
 * Un texte qui contient une URL reste du texte : seuls les messages dont le
 * corps entier est l'URL sont rendus en image.
 */
export function isGifUrl(value: string): boolean {
  const body = value.trim()
  if (body.length === 0 || body.length > MAX_GIF_URL_LENGTH) return false

  try {
    const url = new URL(body)
    if (url.protocol !== 'https:') return false
    if (!GIF_FILE_HOSTS.includes(url.hostname)) return false
    return /\.(gif|webp)$/i.test(url.pathname)
  } catch {
    return false
  }
}

/** Aperçu lisible d'un message, pour une citation ou une épingle. */
export function messagePreview(body: string): string {
  return isGifUrl(body) ? 'GIF' : body
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function readString(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null
}

/** Choisit le plus petit format animé disponible, pour ne pas charger 4 Mo. */
function pickFileUrl(file: unknown): string | null {
  if (!isRecord(file)) return null

  for (const size of ['sm', 'xs', 'md']) {
    const format = file[size]
    if (!isRecord(format)) continue

    for (const extension of ['webp', 'gif']) {
      const media = format[extension]
      if (!isRecord(media)) continue
      const url = readString(media.url)
      if (url && isGifUrl(url)) return url
    }
  }

  return null
}

/** Transforme la réponse de KLIPY en résultats sûrs à afficher. */
export function parseGifResponse(payload: unknown): GifResult[] {
  if (!isRecord(payload) || !isRecord(payload.data)) return []

  const rows = payload.data.data
  if (!Array.isArray(rows)) return []

  const results: GifResult[] = []
  for (const row of rows) {
    if (!isRecord(row)) continue
    const url = pickFileUrl(row.file)
    if (!url) continue

    const id = String(row.id ?? url)
    const title = readString(row.title) ?? 'GIF'
    results.push({ id, title, url })
  }

  return results
}

/**
 * Recherche des GIFs, ou les tendances quand la requête est vide.
 *
 * `signal` permet d'annuler la requête précédente quand la personne continue
 * à taper : sans ça, une réponse lente peut écraser une recherche plus
 * récente.
 */
export async function searchGifs(
  query: string,
  signal?: AbortSignal
): Promise<GifResult[]> {
  const key = gifApiKey()
  if (!key) throw new Error('Recherche de GIF non configurée')

  const trimmed = query.trim()
  const endpoint = trimmed ? 'gifs/search' : 'gifs/trending'
  const params = new URLSearchParams({
    page: '1',
    per_page: String(GIF_PAGE_SIZE),
    locale: 'fr',
    content_filter: 'high',
  })
  if (trimmed) params.set('q', trimmed)

  const response = await fetch(
    `${GIF_API_BASE}/${encodeURIComponent(key)}/${endpoint}?${params.toString()}`,
    { signal }
  )

  if (!response.ok) {
    throw new Error(`Recherche de GIF indisponible (${response.status})`)
  }

  return parseGifResponse(await response.json())
}
