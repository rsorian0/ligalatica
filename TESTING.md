# Guia de Testes — Ligalatica

## 1. Testes Unitários (Vitest)

Testam funções puras isoladas: `normalizeCamps`, `charCalc`, constantes.

```bash
npm test
# ou em watch mode:
npx vitest
```

Arquivos: `src/utils/__tests__/`

---

## 2. Testes E2E (Playwright)

Testam fluxos reais no browser: login, criar mesa, convidar jogador, criar ficha, registrar episódio.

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
| `TEST_USER_EMAIL` | Qualquer email criado no Supabase Auth |
| `TEST_PLAYER_EMAIL` | Um segundo email para testar convites |
| `SUPABASE_SERVICE_ROLE_KEY` | Dashboard → Settings → API → service_role key |
| `PLAYWRIGHT_BASE_URL` | `http://localhost:5173` (dev) ou URL do Vercel |

### Rodar os testes

```bash
# Todos os testes (sobe o dev server automaticamente)
npx playwright test

# Apenas smoke tests (mais rápido)
npx playwright test smoke

# Apenas uma suite
npx playwright test mesas
npx playwright test invite
npx playwright test ficha-yze
npx playwright test ficha-vaesen
npx playwright test episodio

# Com UI interativa (ótimo para debug)
npx playwright test --ui

# Ver relatório HTML
npx playwright show-report
```

### Estrutura dos testes

```
tests/e2e/
  auth.setup.ts       — login global (roda 1x antes de tudo)
  smoke.spec.ts       — verifica que telas carregam sem erro JS
  mesas.spec.ts       — criar, editar, excluir mesa
  invite.spec.ts      — convidar jogador
  ficha-yze.spec.ts   — criar ficha YZE
  ficha-vaesen.spec.ts— criar ficha Vaesen
  episodio.spec.ts    — registrar episódio + diário
playwright/.auth/
  user.json           — sessão salva (gerada pelo auth.setup, ignorada pelo git)
```

---

## 3. Seletores data-* usados nos testes

Os specs usam atributos `data-*` para localizar elementos de forma estável.
Adicione esses atributos nos componentes conforme necessário:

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

### Como adicionar nos componentes:

```jsx
// Mesas.jsx
<div data-camp-card data-sistema={camp.sistema} ...>
  <span data-camp-title>{camp.title}</span>
  <button data-kebab ...>⋯</button>
</div>
```

---

## 4. CI/CD (GitHub Actions)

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
          SUPABASE_SERVICE_ROLE_KEY: ${{ secrets.SUPABASE_SERVICE_ROLE_KEY }}
          VITE_SUPABASE_URL: ${{ secrets.VITE_SUPABASE_URL }}
          VITE_SUPABASE_ANON_KEY: ${{ secrets.VITE_SUPABASE_ANON_KEY }}
```
