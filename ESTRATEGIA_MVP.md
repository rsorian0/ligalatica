# Estratégia de Implementação do MVP — Ligalatica

> **Versão:** 1.6 · **Data:** Junho 2026 · **Status:** ✅ Fases 1–4B+++ concluídas · 4C pendente
>
> **Histórico:**
> - v1.0 — Estratégia inicial: Supabase + Vercel, schema, roadmap, custos, migração
> - v1.1 — Cache offline (React Query + IndexedDB), Storage RLS, lookup de email, Supabase CLI, Resend SMTP, thumbnails, modularização
> - v1.2 — Três ambientes (local/staging/prod), cache key conventions, size policy no Storage, `user_id` em convites, onboarding, `pg_stat_statements`, dual-write fallback, Service Worker base, E2E em staging, Política de Privacidade
> - v1.3 — Status real atualizado: Fases 1–3 totalmente implementadas; Fase 4A (Web Push) concluída; modularização completa (35+ arquivos); Playwright E2E configurado; IA removida do roadmap (não viável no MVP)
> - v1.4 — Fase 4B (Exportação PDF) concluída com fix de download em todos os browsers e iOS; auditoria e correção de 6 bugs visuais/crash; sistema de notificações completo (5 tipos novos); sistema de email auditado e expandido (send-invite-accepted); Supabase como única fonte de verdade (cache localStorage eliminado)
> - v1.5 — Auditoria DB↔App (3 bugs em RPCs corrigidos via migration); Auth Hook intercepta todos os emails de auth via Edge Function `send-auth-email` (Resend + template Ligalatica); modal de redefinição de senha no app; Database Webhook `send-welcome` configurado; BIMI (Yahoo/Apple Mail); confirmação de email ativada; avatar bug fix
> - v1.6 — Auditoria de segurança das RPCs (fix ownership em `add_notification_for_user`); `patch_campanha` RPC com optimistic locking (token `updated_at`); players/episodes extraídos do JSONB para tabelas relacionais (`camp_players`, `camp_episodes`) com dual-write; CI/CD GitHub Actions com Playwright E2E contra staging; App.jsx decomposto em `useAuth`, `useNotifications`, `useCampSync`; React Query Persister ativado; fontes auto-hospedadas (Courier Prime + Silkscreen WOFF2); SW com stale-while-revalidate para Supabase GET; migração progressiva de avatares base64 → Storage; templates de email customizados no Dashboard

---

## 1. Resumo Executivo

### Estado atual (Junho 2026)

O Ligalatica está em produção no Vercel com banco Supabase real. A arquitetura de componentes é completamente modularizada, testada por CI automático contra staging, e resiliente offline.

| Fase | Status | Entregou |
|------|--------|----------|
| 0 — Estabilização | ✅ Concluída | Bugs críticos corrigidos, UX validada |
| 1 — Backend mínimo | ✅ Concluída | Auth Magic Link, campanhas/fichas no banco, dual-write |
| 2 — Multiplayer | ✅ Concluída | Convites por email, notificações realtime, fichas sync |
| 3 — Arquivos + SW + Testes | ✅ Concluída | Upload S3, Service Worker, Vitest, modularização |
| 4A — Web Push | ✅ Concluída | VAPID, Edge Function, sininho in-app + notif nativa |
| 4B — Exportação PDF | ✅ Concluída | Ficha YZE e Vaesen em PDF; cross-browser + iOS Safari |
| 4B+ — Auditoria e correções | ✅ Concluída | 6 bugs visuais/crash; email completo (5 fluxos); safe-area mobile |
| 4B++ — Hardening DB + Email | ✅ Concluída | 3 bugs RPC; Auth Hook; modal reset senha; BIMI; webhook boas-vindas |
| 4B+++ — Arquitetura + Segurança + Offline | ✅ Concluída | Tabelas relacionais, optimistic lock, hooks customizados, CI, fontes, SW offline |
| 4C — Polish | 🔜 Próximo | PWA install prompt, landing page, onboarding wizard |
| 4D — Backup | 🔜 Pendente | pg_dump semanal via cron → S3 |

**Stack em uso: Supabase + Vercel + React 18 (SPA modular) + GitHub Actions CI.**

---

## 2. Arquitetura Proposta

### 2.1 Visão Geral

```
┌─────────────────────────────────────────────────────────┐
│                     USUÁRIO (Browser)                    │
│                                                         │
│  React SPA (Vite)  ←──── Vercel CDN (Edge Network)     │
│  ├── useState (UI local)                                │
│  ├── useAuth / useNotifications / useCampSync (hooks)   │
│  ├── React Query + localStorage persister               │
│  ├── Service Worker (precache + stale-while-revalidate) │
│  │   └── Supabase GET → stale-while-revalidate (60s)   │
│  └── @supabase/supabase-js (dados remotos)              │
└─────────────────┬───────────────────────────────────────┘
                  │  HTTPS / WebSocket
┌─────────────────▼───────────────────────────────────────┐
│                     SUPABASE (BaaS)                      │
│                                                         │
│  ┌──────────┐  ┌──────────────┐  ┌───────────────────┐  │
│  │  Auth    │  │  PostgREST   │  │ Realtime (WS)     │  │
│  │  + Resend│  │  (REST auto) │  │ • campanhas       │  │
│  └──────────┘  └──────┬───────┘  │ • notificações    │  │
│                        │          └───────────────────┘  │
│  ┌─────────────────────▼──────────────────────────────┐  │
│  │  PostgreSQL 15 (sa-east-1 / São Paulo)             │  │
│  │  • pg_stat_statements (monitoramento de queries)   │  │
│  │  campanhas · fichas · camp_players · camp_episodes │  │
│  │  invites · notifications · push_subscriptions      │  │
│  │  profiles · arquivos                               │  │
│  └────────────────────────────────────────────────────┘  │
│                                                          │
│  ┌────────────────────────────────────────────────────┐  │
│  │  Storage                                           │  │
│  │  • bucket 'arquivos-mesa' (privado, RLS)           │  │
│  │  • bucket 'avatares' (público, path: userId/campId)│  │
│  └────────────────────────────────────────────────────┘  │
│                                                          │
│  ┌────────────────────────────────────────────────────┐  │
│  │  Edge Functions                                    │  │
│  │  • send-auth-email (Auth Hook: recovery/signup/    │  │
│  │    magic link via Resend + template Ligalatica)    │  │
│  │  • send-invite · send-invite-accepted              │  │
│  │  • send-welcome (disparo: Database Webhook)        │  │
│  │  • push-notify (Web Push VAPID)                    │  │
│  │  • perf-alert (webhook → Discord quando query>200ms│  │
│  └────────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────┘

CI/CD:
  GitHub Actions → unit tests (Vitest) + E2E (Playwright) contra staging
  Vercel → deploy automático em push para main
```

### 2.2 Justificativa das Escolhas

| Camada | Escolha | Por quê |
|--------|---------|---------|
| **Frontend** | React SPA (manter) | Zero migração; Next.js não agrega para app 100% autenticado. |
| **Cache / Sync** | React Query + localStorage persister | Offline resilience; IndexedDB pode ser adicionado trocando o persister. |
| **Offline API** | SW stale-while-revalidate (60s) | Supabase GET responses cacheadas — usuário vê dados imediatamente mesmo sem rede. |
| **Backend** | Supabase | PostgreSQL + Auth + Storage + Realtime + RLS em um produto. |
| **Email** | Supabase Auth + Resend | Remove limite de 3 magic links/min; 3 000 emails/mês grátis. |
| **Storage** | Supabase Storage | 1 GB grátis, RLS integrada, avatares de personagem em bucket público. |
| **Migrations** | Supabase CLI | Schema versionado no Git, três ambientes sincronizados. |
| **CI** | GitHub Actions + Playwright contra staging | Garante que cada push em `main` não quebra fluxos críticos. |
| **Hospedagem** | Vercel | Deploy automático, CDN global, preview por PR. |

### 2.3 O que não usar no MVP

- **Next.js** — sem SEO crítico; adiciona complexidade sem ganho.
- **GraphQL** — PostgREST cobre todos os casos de uso.
- **Redis** — React Query + SW stale-while-revalidate substitui o cache.
- **IA (Claude API / GPT)** — removido do roadmap; latência e custo não justificam no MVP. Pode ser revisitado em v2 se houver demanda real dos usuários.

---

## 3. Modelagem de Dados

### 3.1 Princípio

Estrutura relacional para o que é comum (IDs, relações, status, XP) + JSONB para o que varia por sistema (atributos, perícias, talentos). Todas as tabelas têm `on delete cascade` em relações dependentes — nenhum dado órfão após excluir campanha.

Players e episódios de cada campanha vivem em tabelas próprias (`camp_players`, `camp_episodes`) e são espelhados via dual-write nas RPCs existentes — o JSONB fica como fallback de leitura.

### 3.2 Schema PostgreSQL (tabelas principais)

```sql
-- ─── USUÁRIOS ───────────────────────────────────────────────────────────────
create table public.profiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  name       text not null,
  avatar_id  text,           -- índice de avatar SVG embutido (0-N)
  email      text,
  updated_at timestamptz default now()
);

-- ─── CAMPANHAS ──────────────────────────────────────────────────────────────
create table public.campanhas (
  id         bigserial primary key,
  owner_id   uuid not null references auth.users(id) on delete cascade,
  local_id   text not null,   -- ID local do app (para sync)
  title      text not null,
  sistema    text not null,
  status     text not null default 'ativa',
  data       jsonb not null default '{}',  -- campos variáveis por sistema
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  unique (local_id, owner_id)
);

-- ─── PLAYERS DE CAMPANHA (extraídos do JSONB em v1.6) ───────────────────────
create table public.camp_players (
  id           bigserial primary key,
  campanha_id  bigint not null references public.campanhas(id) on delete cascade,
  email        text not null,
  player_name  text not null default '',
  char_name    text not null default '',
  role         text not null default '',
  status       text not null default 'convidado',
  xp           int  not null default 0,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (campanha_id, email)
);

-- ─── EPISÓDIOS DE CAMPANHA (extraídos do JSONB em v1.6) ─────────────────────
create table public.camp_episodes (
  id           bigserial primary key,
  campanha_id  bigint not null references public.campanhas(id) on delete cascade,
  n            int   not null,
  title        text  not null default '',
  session_date text  not null default '',
  status       text  not null default 'encerrado',
  summary      text  not null default '',
  mood         jsonb not null default '[]',
  cenas        jsonb not null default '[]',
  arquivos     jsonb not null default '[]',
  xp_granted   jsonb not null default '{}',
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (campanha_id, n)
);

-- ─── FICHAS / PERSONAGENS ───────────────────────────────────────────────────
create table public.fichas (
  id             bigserial primary key,
  local_camp_id  text not null,
  owner_id       uuid not null references auth.users(id) on delete cascade,
  char_name      text not null,
  player_email   text not null default '',
  is_npc         boolean not null default false,
  data           jsonb not null default '{}',
  created_at     timestamptz default now(),
  updated_at     timestamptz default now()
);

-- ─── CONVITES ───────────────────────────────────────────────────────────────
create table public.invites (
  id           bigserial primary key,
  campanha_id  bigint not null references public.campanhas(id) on delete cascade,
  invitee_email text not null,
  inviter_email text not null default '',
  camp_title   text not null default '',
  status       text not null default 'pendente',  -- pendente | aceito | cancelado
  token        text unique,
  created_at   timestamptz default now(),
  updated_at   timestamptz default now()
);

-- ─── NOTIFICAÇÕES ───────────────────────────────────────────────────────────
create table public.notifications (
  id         bigserial primary key,
  user_id    uuid not null references auth.users(id) on delete cascade,
  type       text not null,
  message    text not null,
  camp_title text,
  camp_id    bigint,
  char_name  text,
  url        text,
  read       boolean not null default false,
  created_at timestamptz default now()
);

-- ─── PUSH SUBSCRIPTIONS ─────────────────────────────────────────────────────
create table public.push_subscriptions (
  id         bigserial primary key,
  user_id    uuid not null references auth.users(id) on delete cascade,
  endpoint   text not null,
  p256dh     text not null,
  auth       text not null,
  created_at timestamptz default now(),
  unique (user_id, endpoint)
);

-- ─── ARQUIVOS ───────────────────────────────────────────────────────────────
create table public.arquivos (
  id           bigserial primary key,
  campanha_id  bigint not null references public.campanhas(id) on delete cascade,
  episode_n    int,
  name         text not null,
  size         bigint,
  ftype        text,
  storage_path text not null,
  created_at   timestamptz default now()
);
```

### 3.3 RPCs Security Definer (principais)

Todas as RPCs que cruzam ownership usam `security definer` + `set search_path = public` para prevenir search_path injection e executar com privilégios controlados:

| RPC | Propósito |
|-----|-----------|
| `patch_campanha(id, patch, expected_updated_at)` | Merge atômico de JSONB com optimistic lock (token `updated_at`) — rejeita com `T0001` se outro cliente modificou antes |
| `upsert_camp_episode(campanha_id, n, ...)` | Cria ou atualiza episódio em `camp_episodes` |
| `delete_camp_episode(campanha_id, n)` | Remove episódio |
| `update_camp_player_xp(campanha_id, email, xp)` | Atualiza XP do jogador em `camp_players` |
| `join_camp_as_player(campanha_id, player_name)` | Aceita convite e insere em `camp_players` (dual-write) |
| `update_player_in_camp(campanha_id, char_name, status)` | Atualiza status do jogador (dual-write) |
| `remove_player_from_camp(campanha_id, email)` | Remove jogador + cancela convite + deleta notificação |
| `liberar_ficha_as_master(campanha_id, char_name)` | Mestre libera ficha (atualiza `camp_players.status`) |
| `add_notification_for_user(email, type, message, camp_id, ...)` | Insere notificação cross-user com verificação de ownership |
| `upsert_ficha(local_camp_id, owner_id, char_name, data)` | UPDATE→INSERT resiliente para fichas |
| `update_ficha_as_master(campanha_id, char_name, data)` | Mestre edita ficha de jogador |

### 3.4 Row Level Security (RLS)

RLS ativada em todas as tabelas. Políticas seguem o padrão:
- `campanhas`: mestre gerencia as suas; jogador vê as que tem invite aceito
- `camp_players` / `camp_episodes`: mestre gerencia; jogador lê
- `fichas`: owner lê/escreve a sua; mestre lê todas da campanha via RPC
- `notifications`: cada usuário vê apenas as suas
- `invites`: mestre gerencia; convidado lê as dele

### 3.5 Storage

| Bucket | Visibilidade | Caminho | RLS |
|--------|-------------|---------|-----|
| `arquivos-mesa` | Privado | `{campId}/{uuid}-{nome}` | Membros da campanha leem; mestre faz upload (max 10 MB) |
| `avatares` | Público | `{userId}/{campId}.jpg` | Escrita apenas pelo próprio usuário |

---

## 4. Roadmap Detalhado

### Fase 0 — Estabilização do mockup (✅ concluída)

Todos os bugs críticos foram corrigidos: `max:4` para atributos não-chave (C1), `carryMax` de `.max` não `.cur` (C2), merge em `saveNpc` (C3), remapeio de skills por identidade (M4), `_skillLeft` desconta recursos (M5), campos NPC em português (B4), XP persistente em Celebração (A4), editor completo VAESEN (A2), sistema obrigatório no wizard (M2).

---

### Fase 1 — Backend mínimo: Auth + CRUD + Cache (✅ concluída)

Auth Magic Link, campanhas/fichas no banco, dual-write localStorage↔Supabase. Três ambientes com Supabase CLI.

---

### Fase 2 — Funcionalidades multiplayer (✅ concluída)

Convites por email, notificações realtime via Supabase Realtime, fichas sync cross-device.

---

### Fase 3 — Arquivos + Service Worker + Testes + Polish (✅ concluída)

Upload de arquivos para Supabase Storage, Service Worker com precaching, Vitest unitários, Playwright E2E, modularização em 35+ arquivos.

---

### Fase 4A — Web Push (✅ concluída)

VAPID keys, Edge Function `push-notify`, tabela `push_subscriptions`, sininho in-app + notificação nativa quando app fechado.

---

### Fase 4B — Exportação PDF (✅ concluída)

`FichaPDF.jsx` (YZE) e `FichaVaesenPDF.jsx` com download correto em Firefox, Safari e iOS. Três bugs de blob URL corrigidos.

---

### Fase 4B+ — Auditoria Visual e de Email (✅ concluída)

6 bugs visuais/crash corrigidos. 5 fluxos de email cobertos. Mobile safe-area (iPhone home bar).

---

### Fase 4B++ — Hardening DB + Auth Emails (✅ concluída)

3 bugs em RPCs corrigidos (migration). Auth Hook `send-auth-email` via Resend. Modal reset senha. BIMI. Database Webhook `send-welcome`. Confirmação de email ativada.

---

### Fase 4B+++ — Arquitetura Frontend + Segurança + Offline (✅ concluída)

#### Auditoria de segurança das RPCs

Revisão de todas as RPCs `security definer`. Fix crítico em `add_notification_for_user`:

```sql
-- Antes: qualquer usuário autenticado podia enviar notificação para qualquer outro
-- Depois: verifica que o caller é mestre ou jogador com convite na campanha
if not exists (
  select 1 from campanhas where id = p_camp_id and owner_id = auth.uid()
) and not exists (
  select 1 from invites
  where campanha_id = p_camp_id and invitee_email = auth.jwt() ->> 'email'
    and status in ('aceito', 'pendente')
) then
  raise exception 'Sem permissão para enviar notificação nesta campanha';
end if;
```

#### patch_campanha com optimistic locking

Substitui o full-replace do JSONB por merge atômico com token de concorrência:

```sql
create or replace function patch_campanha(
  p_campanha_id         bigint,
  p_patch               jsonb,
  p_expected_updated_at timestamptz default null
) returns timestamptz ...
```

- Retorna o novo `updated_at` — cliente salva como próximo token
- Rejeita com `errcode = 'T0001'` se outro cliente modificou enquanto isso
- Frontend: `useCampSync` armazena token em `syncStateRef` e passa no próximo patch

#### Tabelas relacionais camp_players e camp_episodes

Players e episódios extraídos do JSONB `campanhas.data` para tabelas próprias:

- Migração `20260624000003`: cria tabelas, migra dados históricos, atualiza RPCs para dual-write
- `fetchAllCampanhas` usa `select('*, camp_players(*), camp_episodes(*)')` via PostgREST nested select
- Fallback resiliente: se tabelas ainda não existem em staging, cai em `select('*')` automaticamente

#### CI/CD — GitHub Actions + Playwright contra staging

```yaml
# .github/workflows/ci.yml
jobs:
  unit:
    run: npm test  # Vitest

  e2e:
    env:
      VITE_SUPABASE_URL: ${{ secrets.STAGING_SUPABASE_URL }}
      VITE_SUPABASE_ANON_KEY: ${{ secrets.STAGING_SUPABASE_ANON_KEY }}
    steps:
      - run: npx playwright test --project=setup --project=chromium
```

Staging Supabase separado de produção. Migrações precisam ser aplicadas em ambos os projetos.

#### App.jsx decomposto em hooks customizados

O monolito `App.jsx` (~1300 linhas) foi refatorado extraindo três hooks:

```
src/hooks/
├── useAuth.js         — ciclo de vida da sessão (getSession, onAuthStateChange, push init, invite token)
├── useNotifications.js — estado de notificações, RT channel, SW handler, syncNotifs
└── useCampSync.js     — debounce 3s, upsert/patch, optimistic lock via syncStateRef
```

Ordem de chamada em `App.jsx`:
```jsx
const { notifications, syncNotifs, ... } = useNotifications(user);  // recebe user
const { syncStateRef } = useCampSync({ camps, userId, onNewCamp });
useAuth({ setUser, setCamps, syncNotifs, ... });  // não owna estado
```

#### React Query Persister ativado

```js
// src/lib/queryClient.js
export const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 2*60*1000, gcTime: 10*60*1000, refetchOnWindowFocus: false } }
})
export const persister = createSyncStoragePersister({
  storage: window.localStorage, key: 'ligalatica-query-cache', throttleTime: 1000
})
```

```jsx
// src/main.jsx
<PersistQueryClientProvider client={queryClient} persistOptions={{ persister }}>
  <App />
</PersistQueryClientProvider>
```

Qualquer `useQuery` futuro é persistido automaticamente entre sessões.

#### Fontes auto-hospedadas

```bash
node scripts/download-fonts.js
# Baixa 6 arquivos WOFF2 do Google Fonts CDN → public/fonts/
# Gera public/fonts/fonts.css com @font-face + font-display: swap
```

```html
<!-- index.html — sem dependência de CDN externo -->
<link rel="preload" href="/fonts/courier-prime-400.woff2" as="font" crossorigin />
<link rel="preload" href="/fonts/silkscreen-400.woff2" as="font" crossorigin />
<link rel="stylesheet" href="/fonts/fonts.css" />
```

Fontes entram no `PRECACHE` do Service Worker — disponíveis offline.

#### Service Worker — stale-while-revalidate para Supabase GET

```js
// public/sw.js — CACHE_VERSION = 6
// Supabase /rest/v1/ GET: stale-while-revalidate (60s TTL)
// Supabase /auth/v1/, /storage/v1/, /functions/v1/: network-only (sem cache)
// Fontes em /fonts/: cache-first (no PRECACHE)
// Assets Vite /assets/: cache-first (imutáveis por hash)
// index.html: network-first (evita servir bundle desatualizado)
```

Garante que o app mostra dados imediatamente mesmo offline. Supabase RT subscriptions cuidam da consistência quando online.

#### Migração progressiva de avatares base64 → Storage

```js
// src/lib/avatares.js
export async function migrateBase64Avatar(base64, userId, campId) {
  const blob = await fetch(base64).then(r => r.blob())
  return uploadCharAvatar(blob, userId, campId)  // → { publicUrl, storagePath }
}
```

```jsx
// src/components/screens/Ficha.jsx
useEffect(() => {
  if (!char?.avatar?.startsWith('data:image')) return
  if (!user?.id || !camp?._supabaseId || migrationDoneRef.current) return
  migrationDoneRef.current = true
  migrateBase64Avatar(char.avatar, user.id, camp._supabaseId)
    .then(({ publicUrl, storagePath }) => updChar(p => ({ ...p, avatar: publicUrl, avatarPath: storagePath })))
    .catch(() => { migrationDoneRef.current = false })
}, [char?.avatar, user?.id, camp?._supabaseId])
```

Migração acontece na primeira vez que a ficha é aberta. Zero-downtime, sem script manual.

#### Templates de email customizados

Configurados no Supabase Dashboard → Auth → Email Templates:
- **Confirm signup** → template Ligalatica com CTA dourado + `{{ .Email }}` + `{{ .ConfirmationURL }}`
- **Reset Password** → mesma estrutura + alerta de segurança vermelho
- **Magic Link** → variante "Seu link de acesso — Ligalatica"

Database Webhook `send-welcome-on-signup` configurado (único webhook ativo — duplicata antiga removida).

---

### Fase 4C — Polish 🔜 Próximo

- `favicon.ico` e ícones PWA (`192×192`, `512×512`)
- PWA install prompt nativo (evento `beforeinstallprompt`)
- Landing page pública (sem login) com proposta de valor
- Onboarding wizard para usuário novo (sem campanhas)

### Fase 4D — Backup 🔜 Pendente

- `pg_dump` semanal via `pg_cron` → S3 ou Google Drive
- Retenção: 4 semanas rotativas
- Alerta no Discord em caso de falha

---

## 5. Estrutura do Frontend

```
src/
├── App.jsx                        ← state + routing + RT handlers (~1128 linhas)
├── main.jsx                       ← PersistQueryClientProvider + SW register
├── constants/
│   ├── theme.js                   ← C, S, px, BF, VC, toNum
│   ├── vaesen.js                  ← VAESEN_ATTRS, VAESEN_SKILLS, WIZ0, CHAR0
│   ├── scenes.js                  ← SCENES, MOOD_ICON, CAT_ICON
│   └── sistemas.js                ← SISTEMA_META, MESA_CATS, SISTEMAS
├── hooks/
│   ├── useAuth.js                 ← sessão Supabase, push init, invite token
│   ├── useNotifications.js        ← estado, RT channel, SW handler, sync
│   └── useCampSync.js             ← debounce 3s, upsert/patch, optimistic lock
├── components/
│   ├── ui/                        ← Toast, Logo, PixelArt, Ico, Pips, Buttons, InlineField, Overlay, NavBtn, ErrorBoundary
│   ├── notifications/             ← NotificationsPanel
│   ├── modals/                    ← ConviteModal, NpcModal, QuickEditModal, EditCampModal, EditEpisodeModal, AvatarPickerModal, ResetPasswordModal
│   ├── wizards/                   ← WizardModal, FichaWizardYZE, FichaWizardVaesen, EpisodioWizard
│   └── screens/                   ← Login, Mesas, Mesa, Ficha, Diario, Vinculos, Arquivos, NotasJogador, NotasMestre, Celebracao, ContaSettings
├── lib/
│   ├── supabase.js                ← cliente + hasSb flag
│   ├── queryClient.js             ← QueryClient + localStorage persister
│   ├── campanhas.js               ← CRUD + nested select + fallback resiliente
│   ├── fichas.js                  ← RPCs security definer
│   ├── avatares.js                ← uploadCharAvatar + migrateBase64Avatar
│   ├── arquivos.js                ← upload/download Supabase Storage
│   ├── push.js                    ← Web Push VAPID
│   └── notifications.js           ← notificações persistentes
├── utils/
│   ├── normalizeCamps.js
│   ├── charCalc.js
│   └── vaesen.js
└── assets/
    └── FichaPDF.jsx + FichaVaesenPDF.jsx

public/
├── sw.js                          ← SW v6 (stale-while-revalidate + precache)
├── fonts/                         ← WOFF2 auto-hospedados + fonts.css
│   ├── courier-prime-400.woff2
│   ├── courier-prime-700.woff2
│   ├── silkscreen-400.woff2
│   └── fonts.css
├── logo.svg · logo1.svg · logo2.svg · logo3.svg
└── favicon.svg

scripts/
└── download-fonts.js              ← baixa/atualiza WOFF2 do Google Fonts CDN

supabase/
├── migrations/                    ← 28 migrations versionadas no Git
├── functions/                     ← 7 Edge Functions (Deno)
│   ├── _shared/emailTemplate.ts
│   ├── send-auth-email/
│   ├── send-invite/
│   ├── send-invite-accepted/
│   ├── send-welcome/
│   ├── push-notify/
│   └── perf-alert/
└── email-templates/               ← HTML customizado (confirmação + reset senha)
```

---

## 6. Estimativa de Custos

### 6.1 Infraestrutura mensal

| Serviço | 10 MAU | 50 MAU | 200 MAU | 1 000 MAU |
|---------|--------|--------|---------|-----------|
| Supabase Free | $0 | $0 | — | — |
| Supabase Pro | — | — | $25 | $25 |
| Vercel Hobby | $0 | $0 | $0 | — |
| Vercel Pro | — | — | — | $20 |
| Resend Free (3k/mês) | $0 | $0 | $0 | — |
| Resend Starter (50k/mês) | — | — | — | $20 |
| Domínio | $1.25 | $1.25 | $1.25 | $1.25 |
| **Total** | **$1.25** | **$1.25** | **$26.25** | **$66.25** |

### 6.2 Plano de saída do Supabase (se custo escalar acima de US$ 200/mês)

| Componente | Alternativa |
|------------|-------------|
| Banco | Neon (PostgreSQL serverless) ou AWS RDS |
| Storage | AWS S3 + CloudFront |
| Auth | Manter Supabase Auth separado ou migrar para Clerk |
| Realtime | Ably ou Pusher |

---

## 7. Segurança e Conformidade

### 7.1 Autenticação e Autorização

- JWT gerenciado pelo Supabase: expira em 1h, renovado via refresh token automaticamente.
- RLS como última linha de defesa: queries não autorizadas são rejeitadas no banco.
- Constraints PostgreSQL validam dados independentemente do frontend.
- Funções `security definer` com `revoke/grant` explícito e `set search_path = public`.

### 7.2 Prevenção de ataques

| Vetor | Proteção |
|-------|----------|
| XSS | React escapa strings por padrão; sem `dangerouslySetInnerHTML`. |
| CSRF | Não aplicável para SPA com JWT (sem cookies de sessão). |
| SQL Injection | PostgREST usa queries parametrizadas. |
| Acesso indevido | RLS no banco + Storage RLS + `auth.uid()` em todas as políticas. |
| Upload malicioso | Validação de MIME + tamanho no frontend E no Storage policy. |
| Força bruta | Supabase Auth: rate limit de 5 tentativas/min por IP. |
| Search path injection | `set search_path = public` em toda função `security definer`. |
| Notificação cross-user | `add_notification_for_user` verifica ownership da campanha antes de inserir. |
| Race condition de escrita | `patch_campanha` usa optimistic lock com token `updated_at` (erro `T0001` em conflito). |

### 7.3 Conformidade com LGPD

1. **Base legal:** Consentimento explícito no cadastro.
2. **Minimização:** apenas email, nome e dados de jogo.
3. **Direito ao esquecimento:** "Excluir minha conta" com cascade delete.
4. **DPA:** Supabase, Resend e Vercel oferecem Data Processing Agreement.
5. **Região:** `sa-east-1` (São Paulo) — dados em território nacional.
6. **Incidentes:** notificar usuários em até 72h em caso de breach (exigência LGPD).

### 7.4 Backups

- Supabase Free: backups diários, 7 dias de retenção.
- Supabase Pro: Point-in-Time Recovery (7 dias).
- Extra planejado: `pg_dump` semanal via cron → Google Drive / S3 (Fase 4D).

---

## 8. Testes e CI

### 8.1 Unitários (Vitest)

```bash
npm test          # roda uma vez
npm run test:watch  # modo watch
```

Cobertura: `normalizeCamps`, `charCalc` (XP, carryMax, buildAttrs), `charCalc.vaesen`.

### 8.2 E2E (Playwright)

```bash
npm run test:e2e             # todos os specs (Chromium)
npm run test:e2e:smoke       # smoke tests
npm run test:e2e:ui          # modo visual interativo
```

| Spec | Cobre |
|------|-------|
| `auth.setup.ts` | Login global via magic link (service role key) |
| `smoke.spec.ts` | Todas as telas abrem sem erro JS |
| `mesas.spec.ts` | Criar, editar, excluir mesa |
| `invite.spec.ts` | Enviar convite por email |
| `ficha-yze.spec.ts` | Wizard ficha YZE |
| `ficha-vaesen.spec.ts` | Wizard ficha Vaesen |
| `episodio.spec.ts` | Registrar episódio + diário |

### 8.3 CI (GitHub Actions)

Push em `main` → unit tests (Vitest) + E2E (Playwright contra staging Supabase). Artefatos de falha (screenshots, traces) guardados por 7 dias.

**Atenção:** migrações novas precisam ser aplicadas tanto em produção quanto em staging (`supabase link --project-ref <staging-ref> && supabase db push`). O SW tem fallback gracioso para tabelas ausentes, mas o CI passa com mais qualidade quando staging está em paridade com prod.

---

## 9. Recomendações Finais

### Prioridade das melhorias por impacto

| Melhoria | Impacto | Status |
|----------|---------|--------|
| React Query + cache local | ⭐⭐⭐ Alto — resiliência offline | ✅ Fase 1 |
| Três ambientes CLI | ⭐⭐⭐ Alto — manutenibilidade | ✅ Fase 1 |
| Convites reais + notificações realtime | ⭐⭐⭐ Alto — multiplayer | ✅ Fase 2 |
| Storage RLS + upload arquivos | ⭐⭐⭐ Alto — segurança + feature | ✅ Fase 3 |
| Web Push end-to-end | ⭐⭐ Médio — engajamento | ✅ Fase 4A |
| Notificações persistentes cross-device | ⭐⭐ Médio — engajamento | ✅ Fase 4A |
| Playwright E2E + CI | ⭐⭐ Médio — qualidade | ✅ Fase 3/4B+++ |
| Exportação PDF (YZE + Vaesen) | ⭐⭐⭐ Alto — retenção | ✅ Fase 4B |
| Auditoria visual/crash (6 bugs) | ⭐⭐⭐ Alto — estabilidade | ✅ Fase 4B+ |
| Sistema de email completo (5 fluxos) | ⭐⭐ Médio — comunicação | ✅ Fase 4B+ |
| Auditoria DB↔App (3 bugs RPC) | ⭐⭐⭐ Alto — integridade de dados | ✅ Fase 4B++ |
| Auth Hook + send-auth-email | ⭐⭐⭐ Alto — branding + confiança | ✅ Fase 4B++ |
| **Auditoria de segurança RPCs** | ⭐⭐⭐ Alto — segurança | ✅ **Fase 4B+++** |
| **patch_campanha + optimistic lock** | ⭐⭐⭐ Alto — integridade concorrente | ✅ **Fase 4B+++** |
| **Tabelas relacionais (players/episodes)** | ⭐⭐ Médio — escalabilidade DB | ✅ **Fase 4B+++** |
| **Hooks customizados (App.jsx)** | ⭐⭐ Médio — manutenibilidade | ✅ **Fase 4B+++** |
| **React Query Persister ativado** | ⭐⭐ Médio — cache persistido | ✅ **Fase 4B+++** |
| **Fontes auto-hospedadas** | ⭐⭐ Médio — sem dependência CDN | ✅ **Fase 4B+++** |
| **SW stale-while-revalidate** | ⭐⭐⭐ Alto — offline real | ✅ **Fase 4B+++** |
| **Migração progressiva avatares** | ⭐⭐ Médio — limpeza de dados legados | ✅ **Fase 4B+++** |
| Polish / PWA install / landing | ⭐⭐ Médio — aquisição | 🔜 **4C (próximo)** |
| Onboarding wizard | ⭐⭐ Médio — retenção | 🔜 4C |
| Backup automatizado | ⭐⭐ Médio — segurança operacional | 🔜 4D |

### Frase-resumo para o time

> "O backend está no ar, os dados persistem com integridade (optimistic locking + 6 bugs de RPC corrigidos em auditorias), os convites funcionam, as notificações chegam em tempo real e em push, fichas podem ser exportadas em PDF em qualquer device — incluindo iOS — e todos os emails transacionais chegam com o template visual da Ligalatica via Resend. O app funciona offline graças ao stale-while-revalidate do SW e ao React Query Persister. O código está modularizado em 35+ arquivos, com três hooks customizados separando responsabilidades, e cada push em `main` é validado por CI automático contra staging. O que resta é acabamento: instalar o app como PWA, criar uma landing page para novos usuários e garantir que o primeiro visitante entenda o produto em 30 segundos."

---

*Documento v1.6 — atualizado em 24 de junho de 2026.*
*Reflete o estado real da implementação após conclusão das Fases 1–4B+++ (tabelas relacionais, optimistic lock, auditoria de segurança, hooks customizados, CI, fontes auto-hospedadas, SW offline, migração de avatares). Revisitar a cada sprint.*
