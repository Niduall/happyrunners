/**
 * Audit de performance perçue, en conditions mobiles.
 *
 * Mesure ce que voit une personne, pas la taille du bundle : LCP, CLS et
 * TBT (temps de blocage du fil principal) sur un profil « Slow 4G » avec un
 * processeur bridé ×4, cache vidé.
 *
 * Prérequis — construire avec la base de **test** et servir le résultat :
 *
 *   npx vite build --mode test
 *   npx vite preview --mode test --port 4174
 *   npm run perf
 *
 * Le script se connecte au compte « Test E2E » de la base de test, comme les
 * scénarios Playwright : ne jamais lancer ce script contre la prod.
 *
 * Trois scénarios :
 * 1. première visite, déconnecté (écran de connexion) ;
 * 2. accueil connecté, rechargé à froid (cache vidé) ;
 * 3. historique ouvert directement (chunk de route à froid).
 */
import { chromium } from 'playwright-core'

const BASE = process.argv[2] ?? 'http://localhost:4174'

/** Slow 4G : 1,6 Mbit/s descendant, 150 ms d'aller-retour. */
const SLOW_4G = {
  offline: false,
  latency: 150,
  downloadThroughput: (1.6 * 1024 * 1024) / 8,
  uploadThroughput: (750 * 1024) / 8,
}

const PERF_SCRIPT = () => {
  window.__perf = { lcp: 0, cls: 0, tbt: 0 }
  try {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        window.__perf.lcp = Math.max(window.__perf.lcp, entry.startTime)
      }
    }).observe({ type: 'largest-contentful-paint', buffered: true })
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (!entry.hadRecentInput) window.__perf.cls += entry.value
      }
    }).observe({ type: 'layout-shift', buffered: true })
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        window.__perf.tbt += Math.max(0, entry.duration - 50)
      }
    }).observe({ type: 'longtask', buffered: true })
  } catch {
    // Observateurs indisponibles : les valeurs restent à zéro.
  }
}

const browser = await chromium.launch({ channel: 'chrome', headless: true })

async function makePage() {
  const context = await browser.newContext({
    serviceWorkers: 'block',
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
  })
  const page = await context.newPage()
  await page.addInitScript(PERF_SCRIPT)
  return { context, page }
}

/** Réseau et processeur bridés, cache HTTP vidé. */
async function throttle(page) {
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Network.enable')
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true })
  await cdp.send('Network.emulateNetworkConditions', SLOW_4G)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
}

async function measure(page, label) {
  // Laisser les décalages tardifs arriver : sinon on mesure une page en cours.
  await page.waitForTimeout(3000)
  const data = await page.evaluate(() => {
    const navigation = performance.getEntriesByType('navigation')[0]
    const resources = performance.getEntriesByType('resource')
    const sum = (filter) =>
      resources
        .filter(filter)
        .reduce((total, entry) => total + (entry.transferSize || 0), 0)

    return {
      lcpMs: Math.round(window.__perf.lcp),
      cls: Number(window.__perf.cls.toFixed(3)),
      tbtMs: Math.round(window.__perf.tbt),
      fcpMs: Math.round(
        performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? 0
      ),
      jsKo: Math.round(
        sum((entry) => entry.initiatorType === 'script' || /\.js(\?|$)/.test(entry.name)) /
          1024
      ),
      requests: resources.length,
      slowest: resources
        .map((entry) => ({
          name: entry.name.replace(location.origin, ''),
          ms: Math.round(entry.duration),
        }))
        .sort((a, b) => b.ms - a.ms)
        .slice(0, 3),
    }
  })

  console.log(
    `${label}: LCP ${data.lcpMs} ms | CLS ${data.cls} | TBT ${data.tbtMs} ms | ` +
      `JS ${data.jsKo} Ko gzip | ${data.requests} requêtes`
  )
  return data
}

// 1. Première visite : stockage et cache vides.
{
  const { context, page } = await makePage()
  await throttle(page)
  await page.goto(BASE + '/', { waitUntil: 'load' })
  await measure(page, 'accueil déconnecté')
  await context.close()
}

// 2. Accueil connecté : connexion non bridée, puis rechargement bridé.
{
  const { context, page } = await makePage()
  await page.goto(BASE + '/')
  await page.getByLabel('Prénom', { exact: true }).fill('Test')
  await page.getByLabel('Nom', { exact: true }).fill('E2E')
  await page.getByRole('button', { name: 'Continuer' }).click()
  const skipPin = page.getByRole('button', { name: 'Passer sans PIN' })
  if (await skipPin.isVisible().catch(() => false)) await skipPin.click()
  await page.getByRole('button', { name: 'Je viens' }).waitFor()

  await throttle(page)
  await page.reload({ waitUntil: 'load' })
  await measure(page, 'accueil connecté')

  await page.goto(BASE + '/historique', { waitUntil: 'load' })
  await measure(page, 'historique à froid')
  await context.close()
}

await browser.close()
