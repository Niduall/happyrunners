import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

/**
 * Le cas réel d'un déploiement : un onglet demande une page différée dont le
 * fichier n'existe plus côté serveur. Le navigateur lève une erreur d'import,
 * React démonte la page, et sans filet il ne resterait qu'un écran blanc.
 *
 * On coupe le fichier d'une page différée (`Admin` est accessible sans
 * connexion) : l'application doit recharger **une seule fois**, puis afficher
 * l'écran d'erreur au lieu de boucler.
 */
test('un fichier différé manquant recharge une fois puis affiche l’erreur', async ({
  page,
}) => {
  let chunkRequests = 0
  let documents = 0

  await page.route(/\/src\/pages\/Admin\.tsx/, (route) => {
    chunkRequests += 1
    return route.abort()
  })
  page.on('request', (request) => {
    if (request.resourceType() === 'document') documents += 1
  })

  await page.goto('/admin').catch(() => {
    // Le rechargement automatique peut interrompre la navigation initiale.
  })

  const alert = page.getByRole('alert')
  await expect(alert).toBeVisible({ timeout: 20_000 })
  await expect(alert).toContainText('L’application n’a pas pu s’afficher')
  await expect(
    page.getByRole('button', { name: 'Recharger la page' })
  ).toBeVisible()

  // Un essai, puis un rechargement.
  expect(documents).toBeGreaterThanOrEqual(2)
  const loads = documents
  const attempts = chunkRequests

  // La fenêtre anti-boucle empêche toute nouvelle tentative : le nombre de
  // chargements ne doit plus bouger tant que l'écran d'erreur est affiché.
  await page.waitForTimeout(3_000)
  expect(documents).toBe(loads)
  expect(chunkRequests).toBe(attempts)

  // L'écran de secours doit rester lisible et contrasté comme le reste.
  const results = await new AxeBuilder({ page }).analyze()
  expect(results.violations).toEqual([])
})
