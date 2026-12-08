import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  GIF_PAGE_SIZE,
  isGifPickerEnabled,
  isGifUrl,
  messagePreview,
  parseGifResponse,
  searchGifs,
} from './gifs'

const GIF_URL =
  'https://static.klipy.com/ii/935d7ab9d8c6202580a668421940ec81/14/af/y6iepZM7.gif'
const WEBP_URL =
  'https://static.klipy.co/ii/935d7ab9d8c6202580a668421940ec81/14/af/SE72470w.webp'

function response(payload: unknown, ok = true, status = 200): Response {
  return {
    ok,
    status,
    json: async () => payload,
  } as unknown as Response
}

const PAYLOAD = {
  result: true,
  data: {
    data: [
      {
        id: 1,
        title: 'Hello',
        file: {
          sm: {
            webp: { url: WEBP_URL, width: 220, height: 220 },
            gif: { url: GIF_URL, width: 220, height: 220 },
          },
        },
      },
      {
        id: 2,
        title: 'Sans format léger',
        file: { md: { gif: { url: GIF_URL } } },
      },
      {
        id: 3,
        title: 'Hôte inconnu',
        file: { sm: { gif: { url: 'https://exemple.com/abc.gif' } } },
      },
      { id: 4, title: 'Sans fichier' },
    ],
  },
}

beforeEach(() => {
  vi.stubEnv('VITE_KLIPY_API_KEY', 'cle-de-test')
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

describe('isGifUrl', () => {
  it('accepte les GIF et WebP animés servis par KLIPY', () => {
    expect(isGifUrl(GIF_URL)).toBe(true)
    expect(isGifUrl(WEBP_URL)).toBe(true)
    expect(
      isGifUrl('https://static2.klipy.com/ii/9/8/course.webp')
    ).toBe(true)
    expect(isGifUrl(`  ${GIF_URL}  `)).toBe(true)
  })

  it('refuse un autre hôte, le HTTP et un texte qui contient une URL', () => {
    expect(isGifUrl('https://exemple.com/abc.gif')).toBe(false)
    expect(isGifUrl('http://static.klipy.com/abc.gif')).toBe(false)
    expect(isGifUrl('https://static.klipy.com.evil.com/abc.gif')).toBe(false)
    expect(isGifUrl(`regarde ${GIF_URL}`)).toBe(false)
    expect(isGifUrl('https://static.klipy.com/abc.jpg')).toBe(false)
    expect(isGifUrl('bonjour')).toBe(false)
  })

  it('refuse une URL plus longue que le corps d’un message', () => {
    expect(isGifUrl(`https://static.klipy.com/${'a'.repeat(500)}.gif`)).toBe(
      false
    )
  })
})

describe('messagePreview', () => {
  it('remplace une URL de GIF par « GIF »', () => {
    expect(messagePreview(GIF_URL)).toBe('GIF')
    expect(messagePreview('Bonne course !')).toBe('Bonne course !')
  })
})

describe('parseGifResponse', () => {
  it('garde le format le plus léger et ignore les lignes inutilisables', () => {
    expect(parseGifResponse(PAYLOAD)).toEqual([
      { id: '1', title: 'Hello', url: WEBP_URL },
      { id: '2', title: 'Sans format léger', url: GIF_URL },
    ])
  })

  it('renvoie une liste vide pour une réponse inattendue', () => {
    expect(parseGifResponse(null)).toEqual([])
    expect(parseGifResponse({ data: {} })).toEqual([])
    expect(parseGifResponse({ data: { data: 'non' } })).toEqual([])
  })
})

describe('isGifPickerEnabled', () => {
  it('est actif seulement avec une clé', () => {
    expect(isGifPickerEnabled()).toBe(true)
    vi.stubEnv('VITE_KLIPY_API_KEY', '  ')
    expect(isGifPickerEnabled()).toBe(false)
  })
})

describe('searchGifs', () => {
  it('interroge les tendances quand la requête est vide', async () => {
    const fetchMock = vi.fn().mockResolvedValue(response(PAYLOAD))
    vi.stubGlobal('fetch', fetchMock)

    const results = await searchGifs('   ')

    expect(results).toHaveLength(2)
    const url = String(fetchMock.mock.calls[0][0])
    expect(url).toContain('/cle-de-test/gifs/trending?')
    expect(url).toContain(`per_page=${GIF_PAGE_SIZE}`)
    expect(url).toContain('locale=fr')
    expect(url).toContain('content_filter=high')
    expect(url).not.toContain('q=')
  })

  it('encode la recherche et demande le filtre de contenu', async () => {
    const fetchMock = vi.fn().mockResolvedValue(response(PAYLOAD))
    vi.stubGlobal('fetch', fetchMock)

    await searchGifs('  course à pied  ')

    const url = String(fetchMock.mock.calls[0][0])
    expect(url).toContain('/gifs/search?')
    expect(url).toContain('q=course+%C3%A0+pied')
  })

  it('signale une réponse HTTP en erreur', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(response({}, false, 429))
    )

    await expect(searchGifs('course')).rejects.toThrow(
      'Recherche de GIF indisponible (429)'
    )
  })

  it('refuse d’appeler l’API sans clé', async () => {
    vi.stubEnv('VITE_KLIPY_API_KEY', '')
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)

    await expect(searchGifs('course')).rejects.toThrow(
      'Recherche de GIF non configurée'
    )
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
