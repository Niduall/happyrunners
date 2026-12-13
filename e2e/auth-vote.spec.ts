import { expect, test } from '@playwright/test'
import { loginAsTestUser } from './helpers'

test('connexion, présence et vote pour un parcours', async ({ page }) => {
  await loginAsTestUser(page)

  const going = page.getByRole('button', { name: 'Je viens' })
  const attendanceSaved = page.waitForResponse(
    (response) =>
      response.url().includes('/rest/v1/attendances') &&
      response.request().method() === 'POST'
  )
  await going.click()
  await expect(going).toHaveAttribute('aria-pressed', 'true')
  // La présence est optimiste : le vote exige une ligne `attendances` en base.
  // Attendre l'accusé du serveur évite de voter pendant l'écriture.
  expect((await attendanceSaved).ok()).toBeTruthy()

  // La ligne de parcours entière est le bouton de vote : son nom accessible
  // contient la distance (« … km »). Les boutons de tracé sont écartés par
  // leur aria-label « Voir le tracé ».
  const vote = page.getByRole('button', { name: /km/ }).first()
  await expect(vote).toBeVisible()

  // Repart d'un état propre si un run précédent a laissé un vote.
  if ((await vote.getAttribute('aria-pressed')) === 'true') {
    await vote.click()
    await expect(vote).toHaveAttribute('aria-pressed', 'false')
  }

  await vote.click()
  await expect(vote).toHaveAttribute('aria-pressed', 'true')
  await expect(vote).toContainText('1 personne')
})

test.afterEach(async ({ page }) => {
  // « Pas cette semaine » retire aussi le vote (trigger en base) : le compte
  // de test ne laisse aucune présence « going » derrière lui.
  const skip = page.getByRole('button', { name: 'Pas cette semaine' })
  if (await skip.isVisible().catch(() => false)) {
    await skip.click()
    await expect(skip).toHaveAttribute('aria-pressed', 'true')
  }
})
