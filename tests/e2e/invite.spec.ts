/**
 * invite.spec.ts
 * Fluxo: mestre convida jogador → valida UI do convite enviado
 *
 * Nota: o teste de *aceitar* o convite requer uma segunda conta
 * (TEST_PLAYER_EMAIL). Se não definido, apenas o fluxo do mestre é testado.
 */
import { test, expect } from '@playwright/test'

const PLAYER_EMAIL = process.env.TEST_PLAYER_EMAIL || 'jogador@example.com'

test.describe('Convites', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('heading', { name: 'Minhas mesas' })).toBeVisible()
  })

  test('mestre envia convite por email', async ({ page }) => {
    // Abre a primeira mesa como mestre
    await page.locator('[data-camp-card]').first().click()
    await expect(page.getByText(/jogadores|players/i)).toBeVisible()

    // Clica em "Convidar"
    await page.getByRole('button', { name: /convidar/i }).click()
    await expect(page.getByRole('dialog')).toBeVisible()

    // Preenche o email
    await page.getByPlaceholder(/email/i).fill(PLAYER_EMAIL)
    await page.getByRole('button', { name: /enviar|convidar/i }).click()

    // Toast de sucesso
    await expect(page.getByText(/convite enviado/i)).toBeVisible({ timeout: 8_000 })
  })

  test('convite aparece listado na mesa', async ({ page }) => {
    // Abre a primeira mesa
    await page.locator('[data-camp-card]').first().click()

    // Verifica que o convite pendente aparece
    await expect(page.getByText(/pendente|aguardando/i)).toBeVisible({ timeout: 5_000 })
  })
})
