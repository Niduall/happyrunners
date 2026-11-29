import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import source from '../../public/push-handler.js?raw'

interface NotificationLike {
  close: () => void
  data?: { url?: string }
}

interface NotificationClickEvent {
  notification: NotificationLike
  waitUntil: (promise: Promise<unknown>) => void
}

type Listener = (event: NotificationClickEvent) => void

interface WindowClientLike {
  url: string
  focus: () => Promise<void>
  postMessage?: (message: unknown) => void
  navigate?: (url: string) => Promise<unknown>
}

/**
 * Exécute `public/push-handler.js` avec un faux `self` de service worker.
 * Le fichier n'est pas un module : il s'enregistre au chargement.
 */
function loadPushHandler(windows: WindowClientLike[] = []) {
  const listeners: Record<string, Listener> = {}
  const notifications: NotificationLike[] = [
    { close: vi.fn() },
    { close: vi.fn() },
  ]
  const registration = {
    getNotifications: vi.fn().mockResolvedValue(notifications),
    showNotification: vi.fn(),
  }
  const clients = {
    matchAll: vi.fn().mockResolvedValue(windows),
    openWindow: vi.fn().mockResolvedValue(undefined),
  }
  const self = {
    addEventListener: (type: string, listener: Listener) => {
      listeners[type] = listener
    },
    location: { origin: 'https://happyrunners.test' },
    registration,
    clients,
  }

  new Function('self', source)(self)
  return { listeners, notifications, registration }
}

/**
 * Déclenche le clic et retourne les promesses de `waitUntil` (fermeture et
 * navigation sont indépendantes).
 */
function fireClick(listener: Listener, notification: NotificationLike) {
  const works: Promise<unknown>[] = []
  listener({
    notification,
    waitUntil: (promise) => works.push(promise),
  })
  return works
}

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('push-handler — clic sur une notification', () => {
  it('ferme toutes les notifications de l’app, pas seulement celle cliquée', async () => {
    const { listeners, notifications, registration } = loadPushHandler()

    const clicked: NotificationLike = {
      close: vi.fn(),
      data: { url: '/messages' },
    }
    const works = fireClick(listeners.notificationclick, clicked)

    await vi.advanceTimersByTimeAsync(2500)
    await Promise.all(works)

    expect(clicked.close).toHaveBeenCalled()
    expect(registration.getNotifications).toHaveBeenCalled()
    for (const notification of notifications) {
      expect(notification.close).toHaveBeenCalled()
    }
  })

  it('réessaie quand la première lecture est vide (iPhone)', async () => {
    const { listeners, notifications, registration } = loadPushHandler()
    registration.getNotifications
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])
      .mockResolvedValue(notifications)

    const works = fireClick(listeners.notificationclick, {
      close: vi.fn(),
      data: { url: '/' },
    })

    await vi.advanceTimersByTimeAsync(2500)
    await Promise.all(works)

    expect(registration.getNotifications).toHaveBeenCalledTimes(3)
    for (const notification of notifications) {
      expect(notification.close).toHaveBeenCalled()
    }
  })

  it('demande aussi à la page ouverte de fermer le lot', async () => {
    const page: WindowClientLike = {
      url: 'https://happyrunners.test/messages',
      focus: vi.fn().mockResolvedValue(undefined),
      postMessage: vi.fn(),
      navigate: vi.fn().mockResolvedValue(undefined),
    }
    const { listeners } = loadPushHandler([page])

    const works = fireClick(listeners.notificationclick, {
      close: vi.fn(),
      data: { url: '/messages' },
    })

    await vi.advanceTimersByTimeAsync(2500)
    await Promise.all(works)

    expect(page.postMessage).toHaveBeenCalledWith({
      type: 'notifications-clicked',
    })
  })
})