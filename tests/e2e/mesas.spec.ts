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
    await expect(page.getByText('Nova campanha')).toBeVisible()

    // Step 1 — Título + Sistema VAESEN (só 2 passos — mais rápido em CI)
    await page.getByPlaceholder('Ex: Sombras de Coriolis').fill(MESA_TITLE)
    await page.getByText('VAESEN RPG').click()
    await page.getByRole('button', { name: /continuar/i }).click()

    // Step 2 — Revisar e criar
    await page.getByRole('button', { name: /criar campanha/i }).click()

    // Mesa deve aparecer na lista (getByText pode bater em múltiplos nós aninhados — usa first)
    await expect(page.getByText(MESA_TITLE).first()).toBeVisible({ timeout: 8_000 })
  })

  test('edita o título de uma mesa existente', async ({ page }) => {
    // Clica no kebab da primeira mesa
    const firstCard = page.locator('[data-camp-card]').first()
    await firstCard.locator('[data-kebab]').click()
    const editBtn = page.getByRole('button', { name: /editar/i })
    await editBtn.waitFor({ state: 'visible' })
    await editBtn.click()

    // Modal EditCamp — primeiro input é o título (sem placeholder, pré-preenchido)
    const input = page.locator('input[type="text"], input:not([type])').first()
    await input.clear()
    await input.fill('Mesa Editada E2E')
    await page.getByRole('button', { name: /salvar/i }).click()

    await expect(page.getByText('Mesa Editada E2E').first()).toBeVisible({ timeout: 5_000 })
  })

  test('exclui uma mesa com confirmação', async ({ page }) => {
    const cards = page.locator('[data-camp-card]')
    const count = await cards.count()
    if (count === 0) test.skip()

    const last = cards.last()
    const title = await last.locator('[data-camp-title]').textContent()

    await last.locator('[data-kebab]').click()
    // force:true: o KebabMenu re-renderiza ao clicar em "Excluir" (substitui botão por div de confirmação),
    // causando detachment do DOM antes do Playwright completar a checagem de estabilidade.
    // force:true dispara o click sem esperar estabilidade, antes da re-renderização.
    await page.getByRole('button', { name: /excluir/i }).click({ force: true })

    // Confirmação inline no KebabMenu
    await page.getByRole('button', { name: /sim/i }).click()

    // Mesa não deve mais aparecer
    if (title) await expect(page.getByText(title)).not.toBeVisible({ timeout: 5_000 })
  })
})
