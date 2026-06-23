/**
 * ficha-vaesen.spec.ts
 * Fluxo: jogador cria ficha Vaesen (atributos, skills, arquétipo, condições)
 */
import { test, expect } from '@playwright/test'

test.describe('Ficha Vaesen', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('heading', { name: 'Minhas mesas' })).toBeVisible()
  })

  test('cria ficha Vaesen', async ({ page }) => {
    const vaesenCard = page.locator('[data-camp-card][data-sistema="vaesen"]').first()
    if (await vaesenCard.count() === 0) {
      test.skip()
      return
    }
    await vaesenCard.click()

    await page.getByRole('button', { name: /criar ficha|nova ficha/i }).click()
    await expect(page.getByText(/vaesen|arquétipo/i)).toBeVisible()

    // Step 1 — Nome e Idade
    await page.getByPlaceholder(/nome/i).fill('Ingrid E2E')
    // Seleciona arquétipo (primeiro disponível)
    await page.locator('[data-archetype]').first().click()
    await page.getByRole('button', { name: /próximo/i }).click()

    // Step 2 — Atributos
    await expect(page.getByText(/físico|precisão|lógica|empatia/i)).toBeVisible()
    await page.getByRole('button', { name: /próximo/i }).click()

    // Steps restantes
    for (let i = 0; i < 4; i++) {
      await page.getByRole('button', { name: /próximo/i }).click().catch(() => {})
    }

    await page.getByRole('button', { name: /criar|finalizar/i }).click()
    await expect(page.getByText('Ingrid E2E')).toBeVisible({ timeout: 8_000 })
  })

  test('exibe condições físicas e mentais na ficha Vaesen', async ({ page }) => {
    const vaesenCard = page.locator('[data-camp-card][data-sistema="vaesen"]').first()
    if (await vaesenCard.count() === 0) { test.skip(); return }
    await vaesenCard.click()

    const fichaBtn = page.locator('[data-player-card]').first()
    if (await fichaBtn.count() === 0) { test.skip(); return }
    await fichaBtn.click()

    await expect(page.getByText(/condições físicas|físico/i)).toBeVisible()
    await expect(page.getByText(/condições mentais|mental/i)).toBeVisible()
  })
})
