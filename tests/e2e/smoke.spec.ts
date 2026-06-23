/**
 * smoke.spec.ts
 * Smoke tests — verificam que as telas principais carregam sem erro JS
 * Roda em todos os browsers (chromium, firefox, mobile)
 */
import { test, expect } from '@playwright/test'

test.describe('Smoke — telas principais', () => {
  // Coleta erros JS durante o teste
  let jsErrors: string[] = []

  test.beforeEach(async ({ page }) => {
    jsErrors = []
    page.on('pageerror', (err) => jsErrors.push(err.message))
    await page.goto('/')
    await expect(page.getByRole('heading', { name: 'Minhas mesas' })).toBeVisible({ timeout: 10_000 })
  })

  test.afterEach(async () => {
    if (jsErrors.length > 0) {
      throw new Error(`Erros JS na página:\n${jsErrors.join('\n')}`)
    }
  })

  test('tela Mesas carrega sem erros', async ({ page }) => {
    await expect(page.locator('body')).toBeVisible()
  })

  test('tela de uma mesa abre sem erros', async ({ page }) => {
    const card = page.locator('[data-camp-card]').first()
    if (await card.count() === 0) test.skip()
    await card.click()
    await expect(page.locator('body')).toBeVisible()
  })

  test('diário abre sem erros', async ({ page }) => {
    const card = page.locator('[data-camp-card]').first()
    if (await card.count() === 0) test.skip()
    await card.click()
    await page.getByRole('button', { name: /diário/i }).click()
    await expect(page.locator('body')).toBeVisible()
  })

  test('arquivos abre sem erros', async ({ page }) => {
    const card = page.locator('[data-camp-card]').first()
    if (await card.count() === 0) test.skip()
    await card.click()
    await page.getByRole('button', { name: /arquivos/i }).click()
    await expect(page.locator('body')).toBeVisible()
  })

  test('configurações de conta abre sem erros', async ({ page }) => {
    await page.getByRole('button', { name: /conta|configurações|settings/i }).first().click()
    await expect(page.locator('body')).toBeVisible()
  })
})
