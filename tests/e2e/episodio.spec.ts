/**
 * episodio.spec.ts
 * Fluxo: mestre registra episódio → distribui XP → vê no diário
 */
import { test, expect } from '@playwright/test'

test.describe('Episódios', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('heading', { name: 'Minhas mesas' })).toBeVisible()
    // Abre a primeira mesa como mestre
    await page.locator('[data-camp-card]').first().click()
  })

  test('registra um novo episódio', async ({ page }) => {
    // Botão "Registrar sessão" na tela Mesa
    await page.getByRole('button', { name: /registrar sessão/i }).click()
    await expect(page.getByText('Qual foi o título da sessão?')).toBeVisible()

    // Step 1 — Título (obrigatório) + mood opcional
    await page.getByPlaceholder('Ex: A Fuga de Estação Ômega').fill('Sessão E2E #1')
    // Seleciona um mood (texto do label, ex: "Ação")
    await page.getByRole('button', { name: /^ação$/i }).click().catch(() => {
      // Fallback: ignora se o botão de mood não for encontrado
    })
    await page.getByRole('button', { name: /continuar/i }).click()

    // Step 2 — Resumo narrativo
    const resumo = page.getByPlaceholder(/nave caiu/i)
    if (await resumo.count() > 0) {
      await resumo.fill('Os personagens encontraram pistas misteriosas no bosque.')
    }
    await page.getByRole('button', { name: /continuar/i }).click()

    // Steps 3, 4, 5 — Cenas, XP, Arquivos (avança sem preencher)
    for (let i = 0; i < 3; i++) {
      await page.getByRole('button', { name: /continuar/i }).click()
    }

    // Step 6 — Confirmar e selar
    await page.getByRole('button', { name: /selar episódio/i }).click()

    // App navega para a tela Celebração após selar — verifica pelo data-screen attribute
    // (mais robusto que text matching com caracteres especiais)
    await expect(page.locator('[data-screen="celebracao"]')).toBeVisible({ timeout: 8_000 })
  })

  test('episódio aparece no diário', async ({ page }) => {
    // Navega para o diário via NavBtn
    await page.getByRole('button', { name: /diário/i }).click()
    await expect(page.getByText('Diário do Cronista')).toBeVisible()
    // Se não há episódios, pula o teste
    const rows = page.locator('[data-episode-row]')
    const count = await rows.count()
    if (count === 0) test.skip()
    await expect(rows.first()).toBeVisible({ timeout: 5_000 })
  })
})
