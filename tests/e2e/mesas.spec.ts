/**
 * mesas.spec.ts
 * Fluxo: criar mesa → ver na lista → editar → excluir
 */
import { test, expect } from '@playwright/test'

const MESA_TITLE = `Mesa E2E ${Date.now()}`

test.describe('Mesas', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('heading', { name: 'Minhas mesas' })).toBeVisible()
  })

  test('cria uma nova mesa YZE', async ({ page }) => {
    // Abre o wizard
    await page.getByRole('button', { name: /nova mesa/i }).click()
    await expect(page.getByText('Nova Mesa')).toBeVisible()

    // Step 1 — Título
    await page.getByPlaceholder(/título/i).fill(MESA_TITLE)
    await page.getByRole('button', { name: /próximo/i }).click()

    // Step 2 — Categoria (clica em qualquer uma)
    await page.locator('[data-category]').first().click()
    await page.getByRole('button', { name: /próximo/i }).click()

    // Step 3 — Sistema (YZE padrão)
    await page.getByRole('button', { name: /próximo/i }).click()

    // Step 4 — Dados (pool padrão)
    await page.getByRole('button', { name: /próximo/i }).click()

    // Steps 5-7 — Atributos, Skills, Sistemas opcionais
    for (let i = 0; i < 3; i++) {
      await page.getByRole('button', { name: /próximo/i }).click()
    }

    // Step final — Criar
    await page.getByRole('button', { name: /criar mesa/i }).click()

    // Mesa deve aparecer na lista
    await expect(page.getByText(MESA_TITLE)).toBeVisible({ timeout: 8_000 })
  })

  test('edita o título de uma mesa existente', async ({ page }) => {
    // Clica no kebab da primeira mesa
    const firstCard = page.locator('[data-camp-card]').first()
    await firstCard.locator('[data-kebab]').click()
    await page.getByRole('menuitem', { name: /editar/i }).click()

    // Muda o título
    const input = page.getByLabel(/título/i)
    await input.clear()
    await input.fill('Mesa Editada E2E')
    await page.getByRole('button', { name: /salvar/i }).click()

    await expect(page.getByText('Mesa Editada E2E')).toBeVisible({ timeout: 5_000 })
  })

  test('exclui uma mesa com confirmação', async ({ page }) => {
    // Usa a mesa criada pelo teste anterior (ou a primeira disponível)
    const cards = page.locator('[data-camp-card]')
    const count = await cards.count()
    if (count === 0) test.skip()

    const last = cards.last()
    const title = await last.locator('[data-camp-title]').textContent()

    await last.locator('[data-kebab]').click()
    await page.getByRole('menuitem', { name: /excluir/i }).click()

    // Confirmação via toast ou modal
    await expect(page.getByText(/excluíd/i)).toBeVisible({ timeout: 5_000 })
    // Mesa não deve mais aparecer
    if (title) await expect(page.getByText(title)).not.toBeVisible()
  })
})
