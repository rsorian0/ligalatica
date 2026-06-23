/**
 * auth.setup.ts
 *
 * Gera uma sessão Supabase para os testes E2E usando a service role key.
 * Salva o storageState em playwright/.auth/user.json para ser reutilizado
 * por todos os specs sem precisar logar a cada teste.
 *
 * Requer as variáveis de ambiente:
 *   VITE_SUPABASE_URL          — já está em .env.local
 *   VITE_SUPABASE_ANON_KEY     — já está em .env.local
 *   SUPABASE_SERVICE_ROLE_KEY  — adicionar em .env.test.local (nunca commitar!)
 *   TEST_USER_EMAIL            — email do usuário de teste (ex: test@ligalatica.com)
 */
import { test as setup, expect } from '@playwright/test'
import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'
import path from 'path'
import { fileURLToPath } from 'url'

// ESM não tem __dirname
const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '../..')
const AUTH_FILE = path.join(__dirname, '../../playwright/.auth/user.json')

// Carrega envs aqui também — workers Playwright não herdam dotenv do config
dotenv.config({ path: path.join(ROOT, '.env.local'), override: true })
dotenv.config({ path: path.join(ROOT, '.env.test.local'), override: true })

setup('autenticar usuário de teste', async ({ page }) => {
  const supabaseUrl  = process.env.VITE_SUPABASE_URL!
  const serviceKey   = process.env.SUPABASE_SERVICE_ROLE_KEY!
  const testEmail    = process.env.TEST_USER_EMAIL!

  if (!serviceKey || !testEmail) {
    throw new Error(
      'Defina SUPABASE_SERVICE_ROLE_KEY e TEST_USER_EMAIL em .env.test.local'
    )
  }

  // Cliente admin (service role bypassa RLS)
  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })

  // Gera um magic link para o email de teste
  // redirectTo precisa apontar para onde o Vite está rodando (5173 em CI)
  const baseUrl = process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:5173'
  const { data, error } = await admin.auth.admin.generateLink({
    type: 'magiclink',
    email: testEmail,
    options: { redirectTo: baseUrl },
  })

  if (error || !data?.properties?.action_link) {
    throw new Error(`Falha ao gerar magic link: ${error?.message}`)
  }

  const magicLink = data.properties.action_link

  // Navega para o magic link → o app vai processar e criar a sessão
  await page.goto(magicLink)

  // Aguarda a tela de mesas aparecer (indica login bem-sucedido)
  // Usa .first() para evitar strict mode violation (texto aparece em heading + nav)
  await expect(page.getByText('Minhas Mesas').first()).toBeVisible({ timeout: 15_000 })

  // Seed: garante que existe ao menos uma campanha para o usuário de teste.
  // ownerEmail no data field é necessário para o app classificar como mestre (exibe kebab).
  const { data: userList } = await admin.auth.admin.listUsers()
  const testUser = userList?.users?.find((u: { email: string }) => u.email === testEmail)
  if (testUser?.id) {
    const { count } = await admin
      .from('campanhas')
      .select('*', { count: 'exact', head: true })
      .eq('owner_id', testUser.id)
    if (!count) {
      await admin.from('campanhas').insert({
        owner_id: testUser.id,
        local_id: 'ci-seed-camp',
        title: 'Mesa CI (seed)',
        sistema: 'yze',
        status: 'ativa',
        data: {
          players: [],
          journal: [],
          episodes: [],
          invites: [],
          categories: [],
          ownerEmail: testEmail,   // para o app identificar como mestre
        },
      })
      console.log('✓ Campanha de seed criada')
    }
  }

  // Recarrega a página para que o app sincronize a campanha do Supabase
  // e a armazene no localStorage. Assim o storageState carregado nos testes
  // já contém a campanha — sem depender do syncCamps assíncrono.
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Minhas mesas' })).toBeVisible({ timeout: 10_000 })
  // Aguarda a campanha de seed aparecer antes de salvar o storageState
  await page.locator('[data-camp-card]').first().waitFor({ state: 'visible', timeout: 15_000 })
  console.log('✓ Campanha visível na tela')

  // Salva o estado da sessão (cookies + localStorage com tokens Supabase)
  await page.context().storageState({ path: AUTH_FILE })

  console.log(`✓ Sessão salva para ${testEmail}`)
})
