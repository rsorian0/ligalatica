/**
 * ficha-vaesen.spec.ts
 * Fluxo: mestre cria NPC Vaesen (com seleção de arquétipo) e visualiza ficha
 */
import { test, expect } from '@playwright/test'

test.describe('Ficha Vaesen', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('heading', { name: 'Minhas mesas' })).toBeVisible()
  })

  test('mestre cria NPC Vaesen com arquétipo e ficha abre automaticamente', async ({ page }) => {
    const vaesenCard = page.locator('[data-camp-card][data-sistema="vaesen"]').first()
    if (await vaesenCard.count() === 0) { test.skip(); return }
    await vaesenCard.click()

    await page.getByRole('button', { name: /adicionar npc/i }).click()
    // .first() evita strict mode violation quando múltiplos elementos contêm "vaesen"/"arquétipo"
    await expect(page.getByText(/vaesen|arquétipo/i).first()).toBeVisible()

    // Step 1 — Nome + seleciona arquétipo (primeiro da lista: "Andarilho")
    await page.getByPlaceholder(/nome/i).fill('Ingrid E2E')
    // exact:true evita strict mode violation com elementos pai que também contêm "Andarilho"
    await page.getByText('Andarilho', { exact: true }).click()
    await page.getByRole('button', { name: /continuar/i }).click()

    // Step 2 — traços de personalidade (opcional)
    await page.getByRole('button', { name: /continuar/i }).click()
    // Step 3 — distribuição de atributos (opcional)
    await page.getByRole('button', { name: /continuar/i }).click()
    // Step 4 — distribuição de perícias (opcional)
    await page.getByRole('button', { name: /continuar/i }).click()
    // Step 5 — talento (OBRIGATÓRIO: canNext() bloqueia sem _talento)
    // Clica no primeiro talento do arquétipo "Andarilho"
    await page.getByText('Caminho dos Segredos', { exact: true }).click()
    await page.getByRole('button', { name: /continuar/i }).click()
    // Step 6 — vínculos (opcional)
    await page.getByRole('button', { name: /continuar/i }).click()

    // Step 7 — Revisão: cria NPC (navega automaticamente para a ficha)
    await page.getByRole('button', { name: /criar npc/i }).click()

    // App navega para a tela Ficha após criar o NPC
    // .first() — o nome aparece em múltiplos elementos (<span>, <h2>) na tela Ficha
    await expect(page.getByText('Ingrid E2E').first()).toBeVisible({ timeout: 8_000 })
  })

  test('ficha Vaesen exibe condições físicas e mentais', async ({ page }) => {
    const vaesenCard = page.locator('[data-camp-card][data-sistema="vaesen"]').first()
    if (await vaesenCard.count() === 0) { test.skip(); return }
    await vaesenCard.click()

    const npcCard = page.locator('[data-npc-card]').first()
    if (await npcCard.count() === 0) { test.skip(); return }
    await npcCard.click()

    await expect(page.getByText(/condições físicas|físico/i)).toBeVisible()
    await expect(page.getByText(/condições mentais|mental/i)).toBeVisible()
  })
})
