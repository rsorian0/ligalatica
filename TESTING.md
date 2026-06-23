# Guia de Testes — Ligalatica

> **Versão:** 2.0 · **Data:** Junho 2026
>
> Cobre: testes unitários (Vitest), E2E (Playwright), Edge Functions, fluxo de email, PDF e checklist manual pré-release.

---

## 1. Testes Unitários (Vitest)

Testam funções puras isoladas — sem rede, sem banco.

```bash
npm test           # roda uma vez
npx vitest         # watch mode
npx vitest --coverage  # cobertura de código
```

### Arquivos: `src/utils/__tests__/`

| Arquivo | O que testa |
|---------|-------------|
| `normalizeCamps.test.js` | Defaults YZE e Vaesen, preservação de `recursos=0`, campos ausentes |
| `charCalc.test.js` | `calcCarryMax`, `buildAttrs`, budget de XP, limites de atributos |

### O que adicionar a seguir

```
src/utils/__tests__/
  xpCalc.test.js        — distribuição de XP por personagem em episódio
  inviteFlow.test.js    — normalização de status de convite
  emailTemplate.test.js — geração de HTML sem links quebrados
```

---

## 2. Testes E2E (Playwright)

Testam fluxos reais no browser contra o banco de dados real (staging).

### Setup inicial (uma vez)

```bash
# 1. Instalar Playwright
npm install --save-dev @playwright/test @supabase/supabase-js dotenv

# 2. Instalar browsers
npx playwright install chromium firefox

# 3. Criar arquivo de variáveis de teste
cp .env.test.local.example .env.test.local
# Editar .env.test.local com seus valores reais
```

### Variáveis necessárias (`.env.test.local`)

| Variável | Onde obter |
|---|---|
| `TEST_USER_EMAIL` | Qualquer email criado no Supabase Auth (mestre) |
| `TEST_PLAYER_EMAIL` | Um segundo email para testar convites (jogador) |
| `SUPABASE_SERVICE_ROLE_KEY` | Dashboard → Settings → API → service_role key |
| `PLAYWRIGHT_BASE_URL` | `http://localhost:5173` (dev) ou URL do Vercel |
| `VITE_SUPABASE_URL` | Dashboard → Settings → API |
| `VITE_SUPABASE_ANON_KEY` | Dashboard → Settings → API |

### Rodar os testes

```bash
# Todos os testes (sobe o dev server automaticamente)
npx playwright test

# Apenas smoke tests (mais rápido)
npx playwright test smoke

# Uma suite específica
npx playwright test mesas
npx playwright test invite
npx playwright test ficha-yze
npx playwright test ficha-vaesen
npx playwright test episodio
npx playwright test pdf
npx playwright test auth-flow

# Com UI interativa (ótimo para debug)
npx playwright test --ui

# Ver relatório HTML
npx playwright show-report
```

### Estrutura dos testes

```
tests/e2e/
  auth.setup.ts         — login global (roda 1× antes de tudo)
  smoke.spec.ts         — verifica que telas carregam sem erro JS
  mesas.spec.ts         — criar, editar, excluir mesa
  invite.spec.ts        — convidar jogador, aceitar convite
  ficha-yze.spec.ts     — criar ficha YZE, preencher atributos, aprovar
  ficha-vaesen.spec.ts  — criar ficha Vaesen, arquétipo, recursos
  episodio.spec.ts      — registrar episódio + diário + distribuir XP
  pdf.spec.ts           — exportar PDF YZE e Vaesen (download detectado)
  auth-flow.spec.ts     — recuperação de senha, modal de reset
playwright/.auth/
  user.json             — sessão salva (gerada pelo auth.setup, ignorada pelo git)
```

### Seletores `data-*` usados nos testes

| Atributo | Elemento |
|---|---|
| `data-camp-card` | Card de mesa na lista |
| `data-camp-title` | Título dentro do card |
| `data-camp-card[data-sistema="yze"]` | Card de mesa YZE |
| `data-camp-card[data-sistema="vaesen"]` | Card de mesa Vaesen |
| `data-kebab` | Botão de menu kebab (⋯) |
| `data-player-card` | Card de jogador/ficha na mesa |
| `data-skill-row` | Linha de skill na ficha |
| `data-episode-row` | Linha de episódio no diário |
| `data-mood` | Botão de mood no wizard de episódio |
| `data-specialty` | Opção de especialidade no wizard de ficha |
| `data-archetype` | Opção de arquétipo no wizard Vaesen |
| `data-category` | Opção de categoria no wizard de mesa |
| `data-notif-item` | Item de notificação no painel |
| `data-reset-pw-modal` | Modal de redefinição de senha |
| `data-export-pdf` | Botão de exportar PDF |

### Como adicionar nos componentes

```jsx
// Mesas.jsx
<div data-camp-card data-sistema={camp.sistema} ...>
  <span data-camp-title>{camp.title}</span>
  <button data-kebab ...>⋯</button>
</div>

// NotificationsPanel.jsx
<div data-notif-item data-type={notif.type} ...>

// ResetPasswordModal.jsx
<div data-reset-pw-modal ...>
```

---

## 3. Testando Edge Functions

### Localmente (sem deploy)

```bash
# Sobe todas as funções localmente
supabase functions serve

# Testar send-auth-email manualmente
curl -X POST http://localhost:54321/functions/v1/send-auth-email \
  -H "Content-Type: application/json" \
  -d '{
    "user": { "email": "seu@email.com" },
    "email_data": {
      "token_hash": "fake_token_123",
      "email_action_type": "recovery",
      "site_url": "https://ohqdiznhdxxlwsexkzig.supabase.co"
    }
  }'

# Testar send-welcome manualmente
curl -X POST http://localhost:54321/functions/v1/send-welcome \
  -H "Content-Type: application/json" \
  -d '{ "record": { "email": "seu@email.com" } }'

# Testar send-invite manualmente
curl -X POST http://localhost:54321/functions/v1/send-invite \
  -H "Content-Type: application/json" \
  -d '{
    "camp_title": "Campanha Teste",
    "invitee_email": "jogador@email.com",
    "inviter_name": "Mestre Teste"
  }'
```

### Verificando entregas no Resend

1. Acesse [resend.com](https://resend.com) → **Emails**
2. Filtre por `to:seu@email.com`
3. Clique no email → **Preview** para verificar o HTML

### Logs de Edge Functions em produção

```
Supabase Dashboard → Edge Functions → [nome da função] → Logs
```

Útil para debugar erros de entrega, payloads malformados ou timeouts.

---

## 4. Testando o Fluxo de Email Completo

### 4.1 Recuperação de senha

1. Acesse `ligalatica.com.br` → "Esqueci a senha"
2. Digite o email → "Enviar e-mail de recuperação"
3. Verifique a caixa de entrada — template Ligalatica deve chegar (não Supabase genérico)
4. Clique em "Redefinir senha →"
5. O app deve abrir com o **modal de nova senha** (não entrar direto)
6. Preencha a nova senha → "Salvar senha →"
7. Toast "Senha atualizada com sucesso!" deve aparecer
8. Login com a nova senha deve funcionar

**O que pode dar errado:**
- 401 na Edge Function → verificar se deploy foi feito com `--no-verify-jwt`
- Redirect para `supabase.co/www.ligalatica.com.br` → Site URL incorreto em Authentication → URL Configuration
- Modal não aparece → `PASSWORD_RECOVERY` não tratado em `onAuthStateChange`

### 4.2 Confirmação de email (novo cadastro)

1. Crie uma conta nova com email que você controla
2. Email de confirmação deve chegar com template Ligalatica
3. Clique no link → deve redirecionar para `ligalatica.com.br` e logar automaticamente
4. Email de **boas-vindas** deve chegar logo em seguida (webhook `send_welcome`)

### 4.3 Convite para mesa

1. Mestre cria mesa → clica em "Convidar jogador"
2. Digita email de alguém **sem conta** no Ligalatica
3. Email de convite deve chegar com template Ligalatica
4. Destinatário cria conta → convite aparece no sininho 🔔 automaticamente
5. Destinatário aceita → mestre recebe email "convite aceito" + notificação in-app

---

## 5. Testando Exportação de PDF

### Via browser (manual)

1. Abra uma mesa com ficha aprovada
2. Clique na ficha do jogador → botão "Exportar PDF"
3. Deve baixar `[nome-personagem].pdf` sem abrir nova aba (exceto iOS)
4. No iOS Safari: deve abrir PDF em nova aba (comportamento esperado)

### Nos testes E2E (Playwright)

```typescript
// tests/e2e/pdf.spec.ts
test('exportar PDF YZE', async ({ page }) => {
  // Navegar até ficha aprovada
  await page.goto('/');
  // ... navegar até a ficha ...

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.click('[data-export-pdf]'),
  ]);

  expect(download.suggestedFilename()).toMatch(/\.pdf$/);
  const path = await download.path();
  expect(path).toBeTruthy();
});
```

---

## 6. Checklist Manual — Pré-Release

Executar antes de qualquer deploy em produção.

### Auth & Conta

- [ ] Criar conta nova → email de confirmação chega com template Ligalatica
- [ ] Confirmar email → acesso ao app
- [ ] Email de boas-vindas chega após confirmação
- [ ] Recuperar senha → email chega com template → botão redireciona corretamente
- [ ] Modal de nova senha aparece ao clicar no link de recuperação
- [ ] Login com nova senha funciona
- [ ] Logout funciona
- [ ] Selecionar avatar → persiste após recarregar

### Mesas (Mestre)

- [ ] Criar mesa YZE com atributos customizados
- [ ] Criar mesa Vaesen
- [ ] Editar título e descrição da mesa
- [ ] Excluir mesa (com confirmação)
- [ ] Convidar jogador por email (com conta)
- [ ] Convidar jogador por email (sem conta) → email chega
- [ ] Cancelar convite

### Fichas & Personagens

- [ ] Jogador cria ficha YZE → status "aguardando"
- [ ] Mestre aprova ficha → status "liberada"
- [ ] Jogador edita ficha (atributos, perícias, equipamento)
- [ ] Mestre edita ficha do jogador
- [ ] Exportar PDF YZE → download correto
- [ ] Criar ficha Vaesen (arquétipo, condição, recursos)
- [ ] Exportar PDF Vaesen
- [ ] Criar NPC com ficha → aparece separado dos jogadores

### Episódios & XP

- [ ] Registrar episódio com cenas e humor
- [ ] Distribuir XP por personagem
- [ ] XP aparece na ficha do personagem
- [ ] Diário atualiza com resumo do episódio
- [ ] Editar episódio existente

### Notificações

- [ ] Notificação de convite aparece no sininho 🔔
- [ ] Aceitar convite → notificação some + mestre recebe "convite aceito"
- [ ] Recusar convite → notificação some
- [ ] Notificação de ficha aprovada aparece para o jogador
- [ ] Marcar todas como lidas funciona
- [ ] Notificações persistem entre sessões/dispositivos

### Mobile (iOS Safari + Android Chrome)

- [ ] Todas as telas abrem sem scroll horizontal
- [ ] Tab bar não bloqueia conteúdo (safe-area)
- [ ] PDF abre em nova aba no iOS (comportamento esperado)
- [ ] Push notification aparece com app fechado

---

## 7. CI/CD (GitHub Actions)

Para rodar em CI, crie `.github/workflows/e2e.yml`:

```yaml
name: E2E Tests
on: [push, pull_request]
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 20 }
      - run: npm ci
      - run: npx playwright install --with-deps chromium
      - run: npx playwright test --project=chromium
        env:
          PLAYWRIGHT_BASE_URL: ${{ secrets.VERCEL_PREVIEW_URL }}
          TEST_USER_EMAIL: ${{ secrets.TEST_USER_EMAIL }}
          TEST_PLAYER_EMAIL: ${{ secrets.TEST_PLAYER_EMAIL }}
          SUPABASE_SERVICE_ROLE_KEY: ${{ secrets.SUPABASE_SERVICE_ROLE_KEY }}
          VITE_SUPABASE_URL: ${{ secrets.VITE_SUPABASE_URL }}
          VITE_SUPABASE_ANON_KEY: ${{ secrets.VITE_SUPABASE_ANON_KEY }}
```

---

*Documento v2.0 — atualizado em 22 de junho de 2026.*
*Cobre: Vitest, Playwright E2E, Edge Functions, fluxo de email completo (5 tipos), PDF export, checklist manual pré-release.*
