/**
 * ficha-yze.spec.ts
 * Fluxo: jogador cria ficha YZE numa mesa existente
 */
import { test, expect } from '@playwright/test'

test.describe('Ficha YZE', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('heading', { name: 'Minhas mesas' })).toBeVisible()
  })

  test('cria ficha YZE do zero', async ({ page }) => {
    // Entra numa mesa do sistema YZE
    const yzeCard = page.locator('[data-camp-card][data-sistema="yze"]').first()
    const cardCount = await yzeCard.count()
    if (cardCount === 0) {
      test.skip()
      return
    }
    await yzeCard.click()

    // Inicia criação de ficha
    await page.getByRole('button', { name: /criar ficha|nova ficha/i }).click()
    await expect(page.getByText(/personagem|ficha/i)).toBeVisible()

    // Step 1 — Nome e Papel
    await page.getByPlaceholder(/nome do personagem/i).fill('Gareth E2E')
    await page.getByPlaceholder(/papel|função/i).fill('Guerreiro')
    await page.getByRole('button', { name: /próximo/i }).click()

    // Step 2 — Conceito
    await page.getByPlaceholder(/conceito/i).fill('Guerreiro exilado que busca redenção')
    await page.getByRole('button', { name: /próximo/i }).click()

    // Step 3 — Especialidade (clica na primeira opção)
    const firstSpec = page.locator('[data-specialty]').first()
    if (await firstSpec.count() > 0) await firstSpec.click()
    await page.getByRole('button', { name: /próximo/i }).click()

    // Step 4 — Revisão e criação
    await expect(page.getByText('Gareth E2E')).toBeVisible()
    await page.getByRole('button', { name: /criar personagem|finalizar/i }).click()

    // Ficha deve aparecer
    await expect(page.getByText('Gareth E2E')).toBeVisible({ timeout: 8_000 })
  })

  test('exibe atributos e skills na ficha', async ({ page }) => {
    // Navega para a ficha de um personagem existente
    const fichaBtn = page.locator('[data-player-card]').first()
    if (await fichaBtn.count() === 0) {
      test.skip()
      return
    }
    await fichaBtn.click()

    // Verifica que atributos e skills estão visíveis
    await expect(page.getByText(/força|agilidade|perspicácia|empatia/i)).toBeVisible()
    await expect(page.locator('[data-skill-row]').first()).toBeVisible()
  })
})
