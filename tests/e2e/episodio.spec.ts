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
    await page.getByRole('button', { name: /novo episódio|registrar episódio/i }).click()
    await expect(page.getByText(/título do episódio/i)).toBeVisible()

    // Preenche título
    await page.getByPlaceholder(/título/i).fill('Sessão E2E #1')

    // Seleciona mood (clica no primeiro)
    await page.locator('[data-mood]').first().click()

    await page.getByRole('button', { name: /próximo/i }).click()

    // Preenche resumo
    const resumo = page.getByPlaceholder(/resumo|o que aconteceu/i)
    if (await resumo.count() > 0) {
      await resumo.fill('Os personagens encontraram pistas misteriosas no bosque.')
    }
    await page.getByRole('button', { name: /próximo/i }).click()

    // Distribui XP (step final)
    await page.getByRole('button', { name: /registrar|finalizar|concluir/i }).click()

    // Episódio aparece no diário ou na lista da mesa
    await expect(page.getByText('Sessão E2E #1')).toBeVisible({ timeout: 8_000 })
  })

  test('episódio aparece no diário', async ({ page }) => {
    // Navega para o diário
    await page.getByRole('button', { name: /diário/i }).click()
    await expect(page.getByText(/diário|episódios/i)).toBeVisible()
    // Verifica que há ao menos um episódio listado
    await expect(page.locator('[data-episode-row]').first()).toBeVisible({ timeout: 5_000 })
  })
})
