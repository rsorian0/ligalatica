/**
 * ficha-yze.spec.ts
 * Fluxo: mestre cria NPC YZE e visualiza a ficha gerada
 */
import { test, expect } from '@playwright/test'

test.describe('Ficha YZE', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('heading', { name: 'Minhas mesas' })).toBeVisible()
  })

  test('mestre cria NPC YZE e ficha abre automaticamente', async ({ page }) => {
    const yzeCard = page.locator('[data-camp-card][data-sistema="yze"]').first()
    if (await yzeCard.count() === 0) { test.skip(); return }
    await yzeCard.click()

    // Botão presente apenas para o mestre
    await page.getByRole('button', { name: /adicionar npc/i }).click()
    await expect(page.getByText(/personagem/i)).toBeVisible()

    // Step 1 — Nome e papel
    await page.getByPlaceholder(/nome do personagem/i).fill('Gareth E2E')
    await page.getByPlaceholder(/arquétipo.*papel|papel.*função/i).fill('Guerreiro')
    await page.getByRole('button', { name: /continuar/i }).click()

    // Step 2 — Motivações (campos opcionais — só avança)
    await page.getByRole('button', { name: /continuar/i }).click()

    // Step 3 — Especialidade (campo opcional — só avança)
    await page.getByRole('button', { name: /continuar/i }).click()

    // Step 4 — Distribuição de atributos/skills (só avança)
    await page.getByRole('button', { name: /continuar/i }).click()

    // Step 5 — Revisão: cria NPC (navega automaticamente para a ficha)
    await page.getByRole('button', { name: /criar npc/i }).click()

    // App navega para a tela Ficha após criar o NPC
    await expect(page.getByText('Gareth E2E')).toBeVisible({ timeout: 8_000 })
  })

  test('ficha YZE exibe atributos e skill rows', async ({ page }) => {
    const yzeCard = page.locator('[data-camp-card][data-sistema="yze"]').first()
    if (await yzeCard.count() === 0) { test.skip(); return }
    await yzeCard.click()

    // Verifica se há NPC com ficha completa na mesa
    const npcCard = page.locator('[data-npc-card]').first()
    if (await npcCard.count() === 0) { test.skip(); return }
    await npcCard.click()

    // Tela Ficha — atributos e perícias
    await expect(page.getByText(/força|agilidade|perspicácia|empatia/i)).toBeVisible()
    await expect(page.locator('[data-skill-row]').first()).toBeVisible()
  })
})
