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

  // Navega para o magic link → Supabase processa o #access_token e salva a sessão
  await page.goto(magicLink)

  // Estratégia resistente à race condition pós-RA-3 (bundle maior = useEffect mais lento):
  //   1. Espera a sessão aparecer no localStorage (Supabase salva antes de disparar eventos)
  //   2. Recarrega a página com URL limpa (sem #hash) → getSession() encontra a sessão
  //      no storage de forma síncrona, sem depender de SIGNED_IN vs INITIAL_SESSION timing.
  await page.waitForFunction(() => {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (key && key.startsWith('sb-') && key.endsWith('-auth-token')) {
        try {
          const val = JSON.parse(localStorage.getItem(key) || '{}')
          return !!(val as { access_token?: string }).access_token
        } catch { return false }
      }
    }
    return false
  }, { timeout: 12_000 })

  // IMPORTANTE: page.reload() recarregaria a URL atual (http://localhost:5173/#access_token=xxx)
  // o que faz o Supabase tentar reusar o token (já consumido) → falha → não chama
  // _recoverAndRefresh() → getSession() retorna null. Usamos page.goto(baseUrl) para
  // navegar para a URL limpa sem hash → _initialize() chama _recoverAndRefresh() →
  // lê a sessão do localStorage → getSession() retorna sessão → handleLogin → setScreen('mesas')
  await page.goto(baseUrl)

  // Aguarda a tela de mesas aparecer (indica login bem-sucedido)
  // Usa .first() para evitar strict mode violation (texto aparece em heading + nav)
  await expect(page.getByText('Minhas Mesas').first()).toBeVisible({ timeout: 20_000 })

  // Seed: garante que existe ao menos uma campanha para o usuário de teste.
  // ownerEmail no data field é necessário para o app classificar como mestre (exibe kebab).
  // Usa maybeSingle() para encontrar o seed existente e atualizar ownerEmail se ausente
  // (runs anteriores podem ter criado o seed sem ownerEmail).
  const { data: userList } = await admin.auth.admin.listUsers()
  const testUser = userList?.users?.find((u: { email: string }) => u.email === testEmail)
  if (testUser?.id) {
    const { data: existing } = await admin
      .from('campanhas')
      .select('id, data')
      .eq('owner_id', testUser.id)
      .eq('local_id', 'ci-seed-camp')
      .maybeSingle()

    if (!existing) {
      // Seed ainda não existe — cria com ownerEmail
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
          timeline: [],
          ownerEmail: testEmail,
        },
      })
      console.log('✓ Campanha YZE de seed criada')
    } else if (!existing.data?.ownerEmail) {
      // Seed existe mas falta ownerEmail (criado em run anterior) — corrige
      await admin
        .from('campanhas')
        .update({ data: { ...existing.data, ownerEmail: testEmail } })
        .eq('id', existing.id)
      console.log('✓ Campanha YZE de seed atualizada com ownerEmail')
    } else {
      console.log('✓ Campanha YZE de seed já tem ownerEmail')
    }

    // Seed VAESEN — garante que existe uma campanha Vaesen para os testes de ficha
    const { data: existingVaesen } = await admin
      .from('campanhas')
      .select('id, data')
      .eq('owner_id', testUser.id)
      .eq('local_id', 'ci-seed-vaesen')
      .maybeSingle()

    if (!existingVaesen) {
      await admin.from('campanhas').insert({
        owner_id: testUser.id,
        local_id: 'ci-seed-vaesen',
        title: 'Mesa Vaesen CI (seed)',
        sistema: 'vaesen',
        status: 'ativa',
        data: {
          players: [],
          journal: [],
          episodes: [],
          invites: [],
          categories: [],
          timeline: [],
          ownerEmail: testEmail,
        },
      })
      console.log('✓ Campanha Vaesen de seed criada')
    } else if (!existingVaesen.data?.ownerEmail) {
      await admin
        .from('campanhas')
        .update({ data: { ...existingVaesen.data, ownerEmail: testEmail } })
        .eq('id', existingVaesen.id)
      console.log('✓ Campanha Vaesen de seed atualizada com ownerEmail')
    } else {
      console.log('✓ Campanha Vaesen de seed já tem ownerEmail')
    }
  }

  // Recarrega a página para que o app sincronize a campanha do Supabase
  // e a armazene no localStorage. Assim o storageState carregado nos testes
  // já contém a campanha — sem depender do syncCamps assíncrono.
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Minhas mesas' })).toBeVisible({ timeout: 10_000 })
  // Aguarda AMBAS as campanhas de seed aparecerem antes de salvar o storageState.
  // Confirma que ownerEmail foi sincronizado do Supabase e que o mestre é reconhecido.
  await page.locator('[data-camp-card][data-sistema="yze"]').first().waitFor({ state: 'visible', timeout: 15_000 })
  await page.locator('[data-camp-card][data-sistema="vaesen"]').first().waitFor({ state: 'visible', timeout: 15_000 })
  await page.locator('[data-kebab]').first().waitFor({ state: 'visible', timeout: 10_000 })
  console.log('✓ Campanha visível como mestre (data-kebab presente)')
  // Aguarda localStorage ter as DUAS campanhas antes de capturar o storageState.
  // length > 0 seria satisfeito pela YZE sozinha — length >= 2 garante que ambas estão sincronizadas.
  await page.waitForFunction(
    () => {
      try {
        // A chave agora é ligalatica_camps_<userId> — procura qualquer chave com esse prefixo
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i)
          if (key && key.startsWith('ligalatica_camps_')) {
            return JSON.parse(localStorage.getItem(key) || '[]').length >= 2
          }
        }
        return false
      } catch { return false }
    },
    { timeout: 8_000 }
  )
  console.log('✓ localStorage com camps')

  // Salva o estado da sessão (cookies + localStorage com tokens Supabase)
  await page.context().storageState({ path: AUTH_FILE })

  console.log(`✓ Sessão salva para ${testEmail}`)
})
