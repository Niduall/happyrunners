import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { loginAsTestUser } from './helpers'

/**
 * Audit d'accessibilité des écrans principaux avec axe-core.
 *
 * `eslint-plugin-jsx-a11y` n'accepte pas encore ESLint 10 (peer < 10), et un
 * lint statique ne voit ni les contrastes calculés ni l'arbre rendu. Axe
 * analyse ici les vraies pages, sur la base de test.
 *
 * Ajouter une page à cette liste quand un nouvel écran principal arrive.
 * Lancer `npm run test:e2e` (les scénarios écrivent uniquement dans la base
 * de test).
 */
const PAGES = [
  { name: 'accueil', path: '/', heading: 'HappyRunners' },
  { name: 'historique', path: '/historique', heading: 'Historique' },
  { name: 'ligue', path: '/ligue', heading: 'Ligue' },
  { name: 'messages', path: '/messages', heading: 'Messages' },
]

for (const { name, path, heading } of PAGES) {
  test(`accessibilité — ${name}`, async ({ page }) => {
    await loginAsTestUser(page)
    if (path !== '/') await page.goto(path)
    await expect(
      page.getByRole('heading', { level: 1, name: heading })
    ).toBeVisible()

    // Les boutons de présence animent leur changement de couleur pendant
    // 150 ms : une mesure au milieu de la transition donne un contraste
    // trompeur. On fige animations et transitions avant l'analyse, puis on
    // laisse l'état des présences (chargé après le premier rendu) s'appliquer.
    await page.addStyleTag({
      content:
        '*, *::before, *::after { transition: none !important; animation: none !important; }',
    })
    await page.waitForTimeout(300)

    const results = await new AxeBuilder({ page }).analyze()
    expect(results.violations).toEqual([])
  })
}
