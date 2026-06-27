# PROJECT_CONTEXT_FOR_AI_REVIEW.md
**Versão:** 3.5 — gerado em 2026-06-27  
**Escopo:** Codebase completo após commit `b779532` (4 migrations SQL G-series/B-series aplicadas + RA-3 useCampActions + G3 removePlayer offline + fix crash `nav is not defined` + E2E auth race condition resolvida + unit tests verdes)  
**Audiência:** IA analista — não desenvolvedores humanos iniciantes

---

# 1. VISÃO GERAL EXECUTIVA

Ligalatica é uma plataforma web de gerenciamento de mesas de RPG de mesa (tabletop), que resolve a fragmentação de fichas, sessões e comunicação entre Mestres (game masters) e Jogadores. O sistema suporta dois sistemas de jogo distintos — Year Zero Engine (YZE) e VAESEN — com fichas de personagem, registro de episódios, distribuição de XP, sistema de convites e notas. Os usuários finais são Mestres (proprietários de campanhas) e Jogadores (convidados); acesso exclusivamente via browser (PWA). Estágio: **produção ativa, MVP avançado**, com ~7 semanas de desenvolvimento incremental. **A partir de e276fb1, o app opera como ferramenta autônoma de mesa:** leitura offline via cache SW (24h TTL), escrita offline via outbox de mutations sincronizadas ao reconectar — sem perda de dados em sessões presenciais sem internet.

---

# 2. PILHA TECNOLÓGICA COMPLETA

## Frontend
| Item | Versão | Papel |
|------|--------|-------|
| React | 18.3.1 | Renderização UI, estado local |
| @tanstack/react-query | 5.101.0 | Cache de servidor, sincronização assíncrona |
| @tanstack/react-query-persist-client | 5.101.0 | Persistência do cache RQ em localStorage |
| @tanstack/query-sync-storage-persister | 5.101.0 | Adapter síncrono para localStorage |
| @react-pdf/renderer | 4.3.0 | Exportação de fichas em PDF no browser |
| lucide-react | 1.18.0 | Ícones SVG |
| Vite | 5.4.2 | Bundler + dev server |

## Backend / BaaS
| Item | Versão | Papel |
|------|--------|-------|
| Supabase (PostgreSQL 15) | — | DB, Auth, RLS, Realtime, Storage, Edge Functions |
| @supabase/supabase-js | 2.108.2 | Client SDK (browser) |
| Supabase Edge Functions | Deno 1.x | Emails transacionais, push notifications |
| Resend | API REST | Envio de emails (convites, welcome, auth) |
| Web Push (VAPID) | — | Push notifications nativas |

## Infra / Tooling
| Item | Versão | Papel |
|------|--------|-------|
| GitHub Actions | — | CI/CD: Vitest unit + Playwright E2E contra staging |
| Vitest | 4.1.9 | Testes unitários |
| Playwright | 1.61.0 | Testes E2E |
| Service Worker (vanilla) | — | Precaching + stale-while-revalidate, TTL 24h, outbox drain via postMessage |
| npm | — | Gerenciador de pacotes |

**Linguagens:** JavaScript (ES2022, ESM), SQL (PostgreSQL), Deno/TypeScript (Edge Functions)  
**Sem TypeScript no frontend** — JSDoc parcial, sem inferência de tipos estáticos.

---

# 3. ARQUITETURA DE ALTO NÍVEL

```
Browser (PWA)
│
├── Service Worker (sw.js) — CACHE_VERSION 7
│   ├── Precache: logos, fontes WOFF2, Vite assets com hash (Cache-First)
│   ├── SPA navigate: Network-First → fallback index.html cacheado
│   ├── Supabase REST GET (/rest/v1/): Stale-While-Revalidate, TTL 24h
│   │   ├── Se fresco (<24h): serve cache imediato + background fetch
│   │   ├── Se expirado: tenta rede → fallback cache stale (offline safe)
│   │   └── Se sem cache: tenta rede → 503 JSON se offline
│   ├── Supabase auth/storage/functions: Network-Only (nunca cachear)
│   └── message listener: INVALIDATE_API_CACHE → caches.delete(API_CACHE_NAME)
│
├── React App (SPA, Client-Side Only)
│   ├── main.jsx
│   │   └── PersistQueryClientProvider (queryClient + localStorage persister)
│   │       └── App.jsx (orquestrador central)
│   │           ├── useQuery(['camps', userId]) → Supabase REST API
│   │           ├── useAuth → sb.auth + queryClient.invalidateQueries
│   │           ├── useCampSync → debounce 3s → enqueue (offline) / patchCampanha (online)
│   │           ├── useNotifications → notifs state + Supabase Realtime
│   │           ├── useOnlineStatus → navigator.onLine + eventos online/offline
│   │           │   └── onReconnect: drainQueue() → invalidateQueries + postMessage SW
│   │           ├── useOfflineQueue → fila localStorage, deduplicação, drainQueue
│   │           └── Supabase Realtime (3 canais)
│   │               ├── camps-{userId}     → UPDATE por owner_id (mestre)
│   │               ├── camp-jogador-{id}  → UPDATE por campanha id (jogador)
│   │               └── fichas:{campId}    → INSERT/UPDATE fichas
│
└── Supabase (BaaS)
    ├── Auth (Magic Link / Email + Password)
    ├── PostgreSQL
    │   ├── campanhas (tabela central)
    │   ├── camp_players (relacional, extrato de campanhas)
    │   ├── camp_episodes (relacional, extrato de campanhas)
    │   ├── fichas (fichas de personagem por campanha)
    │   ├── invites (convites com token UUID + expires_at 72h)
    │   ├── notifications (notificações persistentes por user_id)
    │   ├── profiles (nome + avatar_id por user)
    │   ├── push_subscriptions (VAPID subscriptions)
    │   └── arquivos (metadados de uploads)
    ├── RLS (Row Level Security em todas as tabelas)
    ├── RPCs Security Definer (operações cross-user sem expor ownership)
    ├── Storage (bucket 'avatares' — público por URL)
    └── Edge Functions (Deno)
        ├── send-invite          → email de convite via Resend
        ├── send-invite-accepted → email ao mestre quando convite aceito
        ├── send-welcome         → email pós-cadastro (trigger webhook)
        ├── send-auth-email      → recuperação de senha customizada
        ├── push-notify          → Web Push via VAPID
        └── perf-alert           → monitoramento de queries lentas
```

**Padrão arquitetural:** Single-Page Application com BaaS. Sem servidor próprio. Lógica de negócio distribuída entre: (a) client React, (b) RPCs PostgreSQL security-definer, (c) RLS policies, (d) Edge Functions Deno. Não é Clean Architecture formal — é um modelo pragmático com acoplamento direto entre UI e Supabase SDK.

---

# 4. ESTRUTURA DE DIRETÓRIOS DETALHADA

```
Ligalatica/
├── src/
│   ├── App.jsx                    # Orquestrador de UI (804 linhas pós-RA-3): state, queries, RT, JSX
│   ├── main.jsx                   # Entrypoint: PersistQueryClientProvider + ErrorBoundary
│   │
│   ├── hooks/
│   │   ├── useAuth.js             # Ciclo de vida da sessão Supabase; popula queryClient
│   │   ├── useCampSync.js         # Debounce 3s; enqueue offline / patchCampanha online
│   │   ├── useCampActions.js      # Toda a lógica de negócio extraída do App.jsx (RA-3)
│   │   ├── useNotifications.js    # Estado local + RT subscription + SW handler
│   │   ├── useOnlineStatus.js     # navigator.onLine + eventos; toast + onReconnect callback
│   │   ├── useOfflineQueue.js     # Outbox localStorage: enqueue, drainQueue, pendingCount
│   │   └── useMobile.js           # Breakpoint detector (≤768px)
│   │
│   ├── lib/
│   │   ├── supabase.js            # Singleton do client Supabase; sb=null em modo demo
│   │   ├── queryClient.js         # QueryClient + sync localStorage persister
│   │   ├── campanhas.js           # CRUD campanhas: fetch, upsert, patch, delete, episódios
│   │   ├── fichas.js              # CRUD fichas, convites, joinCamp, acceptInvite
│   │   ├── arquivos.js            # Upload/download/delete em Supabase Storage
│   │   ├── notifications.js       # Fetch/insert/delete notificações no banco
│   │   ├── push.js                # VAPID subscription + sendPush via Edge Function
│   │   └── avatares.js            # Upload de avatar para Storage bucket 'avatares'
│   │
│   ├── utils/
│   │   ├── normalizeCamps.js      # Garante defaults em camps e players (pós-fetch/pós-RT)
│   │   ├── charCalc.js            # Cálculos de fichas (carry, XP cost, etc.)
│   │   └── __tests__/
│   │       ├── charCalc.test.js
│   │       └── normalizeCamps.test.js
│   │
│   ├── constants/
│   │   ├── theme.js               # Paleta de cores (C), estilos inline (S), botões (BF)
│   │   ├── vaesen.js              # Atributos, perícias, SKILL_ATTRS e CHAR0 do VAESEN
│   │   ├── scenes.js              # Enum de cenas/atos para EpisodioWizard
│   │   └── sistemas.js            # Metadados de sistemas de RPG suportados
│   │
│   └── components/
│       ├── screens/               # 11 telas-página (Login, Mesas, Mesa, Ficha, Diario…)
│       ├── modals/                # 8 modais (Convite, NPC, EditCamp, EditEp, Avatar…)
│       ├── wizards/               # 4 wizards multi-step (WizardModal, FichaYZE, FichaVaesen, EpisodioWizard)
│       ├── notifications/         # NotificationsPanel (painel lateral)
│       ├── pdf/                   # FichaPDF.jsx + FichaVaesenPDF.jsx (react-pdf/renderer)
│       └── ui/                    # Átomos: Ico, Logo, NavBtn, Toast, Overlay, Buttons, Pips…
│
├── public/
│   ├── fonts/                     # Courier Prime + Silkscreen WOFF2 self-hosted
│   │   └── fonts.css              # @font-face declarations
│   ├── sw.js                      # Service Worker (precaching + stale-while-revalidate)
│   └── manifest.json              # PWA manifest
│
├── supabase/
│   ├── migrations/                # 37 migrations SQL ordenadas cronologicamente
│   └── functions/                 # 6 Edge Functions Deno
│
├── tests/
│   └── e2e/                       # Specs Playwright (auth, mesas, invite, ficha, episódio)
│
└── .github/workflows/ci.yml       # CI: unit (Vitest) + E2E (Playwright vs staging)
```

---

# 5. MODELO DE DADOS & ESTADO

## Tabelas PostgreSQL

### `campanhas` (tabela central)
```
id            bigserial PK
local_id      text NOT NULL          -- ID gerado no cliente (Date.now() como string)
owner_id      uuid FK→auth.users
title         text
sistema       text                   -- 'yze' | 'vaesen'
status        text                   -- 'ativa' | 'encerrada' | 'pausada'
data          jsonb                  -- campos arbitrários: journal, timeline, sobre, npcs,
                                     -- hooks, invites, skillAttrs, playerNotes, xpDistributedForEp
updated_at    timestamptz            -- token de optimistic lock (usado por patch_campanha RPC)
UNIQUE (local_id, owner_id)
```

**ATENÇÃO — dual-write legado:** `campanhas.data` pode conter `players` e `episodes` como chaves JSONB de versões anteriores. A função `campToRow` em `campanhas.js` **exclui** essas chaves ao fazer upsert (`const { id, title, sistema, status, ownerEmail, players, episodes, ...rest } = camp`), portanto novos writes não persistem players/episodes no JSONB. Mas rows criadas antes da migration `20260624000003` podem ter valores residuais nessas chaves. `rowToCamp` ignora `data.players` e `data.episodes` quando `camp_players` e `camp_episodes` estão presentes — tabelas relacionais têm precedência.

### `camp_players` (extrato relacional de campanhas)
```
id            bigserial PK
campanha_id   bigint FK→campanhas.id CASCADE
email         text
player_name   text
char_name     text
role          text
status        text  -- 'convidado' | 'rascunho' | 'liberada' | 'npc'
              -- CHECK constraint: status IN ('convidado','rascunho','liberada','npc') (G9)
xp            int DEFAULT 0
```

### `camp_episodes` (extrato relacional de campanhas)
```
id            bigserial PK
campanha_id   bigint FK→campanhas.id CASCADE
n             int                    -- número sequencial do episódio
title         text
session_date  text
status        text
summary       text
mood          jsonb                  -- array de strings
cenas         jsonb                  -- array de {title, desc}
arquivos      jsonb                  -- array de {id, name, size, ftype, storage_path}
xp_granted    jsonb                  -- {char_name: xp_amount}
UNIQUE (campanha_id, n)
```

### `fichas`
```
id            bigserial PK
local_camp_id text NOT NULL          -- referência ao camp.id local (sem FK para campanhas)
owner_id      uuid FK→auth.users NOT NULL  -- dono da ficha (jogador, ou mestre para NPCs) (G8)
char_name     text NOT NULL
player_email  text
is_npc        boolean DEFAULT false
data          jsonb                  -- ficha completa: char, attributes[], skills[], gear[], etc.
updated_at    timestamptz
UNIQUE (local_camp_id, owner_id, char_name)
```

### `invites`
```
id            bigserial PK
campanha_id   bigint FK→campanhas.id
local_camp_id text
token         uuid DEFAULT gen_random_uuid() UNIQUE
inviter_id    uuid FK→auth.users
invitee_email text
status        text  -- 'pendente' | 'aceito' | 'recusado' | 'cancelado'
expires_at    timestamptz DEFAULT now()+INTERVAL '72 hours'
UNIQUE (campanha_id, invitee_email)
```

### `notifications`
```
id            bigserial PK
user_id       uuid FK→auth.users    -- destinatário
type          text                   -- 'convite' | 'ficha_criada' | 'ficha_aprovada' | 'ep_registrado' | …
message       text
camp_title    text
camp_id       bigint
url           text                   -- token de convite ou path de navegação
char_name     text
read          boolean DEFAULT false
created_at    timestamptz
```

### Outras tabelas
- `profiles`: `id (FK→auth.users) | name | avatar_id`
- `arquivos`: `id | local_camp_id | owner_id | name | size | ftype | storage_path | created_at`
- `push_subscriptions`: `user_id | endpoint | p256dh | auth_key`

## Estado Global (React Query + useState)

### Cache React Query
```
queryKey: ['camps', userId]
queryFn:  fetchAllCampanhas() → normalizeCamps(rows)
staleTime: 2min | gcTime: 10min | refetchOnWindowFocus: false | refetchOnReconnect: true (default)
placeholderData: localStorage['ligalatica_camps'] (bridge cold-start)
persisted: localStorage key 'ligalatica-query-cache' (throttle 1s)
```

### Offline Queue (localStorage)
```
key: 'ligalatica-offline-queue'
item shape: { id: uuid, type, supabaseId, [patch|ep|email+xp], queuedAt }
tipos suportados:
  'patch_camp'          → { supabaseId, patch: object }              dedup: merge por supabaseId
  'upsert_episode'      → { supabaseId, ep: object }                 dedup: substitui por (supabaseId, ep.n)
  'update_player_xp'   → { supabaseId, email, xp }                  dedup: substitui por (supabaseId, email)
  'update_ficha_master' → { supabaseId, charName, data: object }     dedup: merge data por (supabaseId, charName)
  'upsert_ficha'        → { player: object, localCampId, ownerId }   dedup: merge player por (localCampId, char)
  'remove_camp_player'  → { supabaseId, email }                      dedup: idempotente por (supabaseId, email)
drain: sequencial; conflito T0001 → descarta; erro de rede → mantém na fila
trigger: useOnlineStatus.onReconnect → await drainQueue() → invalidateQueries → postMessage SW
```

### useState relevante em App.jsx
```
user:         { id, email, name, avatarId }     — carregado de profiles + auth.users
screen:       string                             — roteamento client-side ('login'|'mesas'|'mesa'|…)
camp:         Camp | null                        — campanha ativa
char:         Player | null                      — personagem ativo
modal:        string | null                      — modal aberto ('wizard'|'convite'|'ficha'|…)
notifications: Notification[]                   — persistido em localStorage separado
```

## Interfaces Inferidas (TypeScript-style)

```typescript
interface Camp {
  id: number                          // local_id parseado como int
  _supabaseId: number | null          // campanhas.id
  _supabaseUpdatedAt: string | null   // token optimistic lock
  owner_id: string | null             // auth.users.id
  ownerEmail: string | null
  title: string
  sistema: 'yze' | 'vaesen'
  status: string
  players: Player[]                   // fonte: camp_players via rowToCamp
  episodes: Episode[]                 // fonte: camp_episodes via rowToCamp
  invites: Invite[]                   // vive em campanhas.data.invites JSONB (sem tabela relacional)
  journal: JournalEntry[]
  timeline: TimelineEntry[]
  npcs: NPC[]
  sobre: Record<string, unknown>
  attrs: string[]
  skills: string[]
  skillAttrs: Record<string, string>
  playerNotes: Record<string, string>
  xpDistributedForEp: number | null
}

interface Player {
  email: string | null
  name: string
  char: string                        // nome do personagem
  status: 'convidado' | 'rascunho' | 'liberada' | 'npc'
  xp: number
  attributes: Array<{ k: string; cur: number; max: number; key?: boolean }>
  skills: Array<{ n: string; lvl: number; marcada?: boolean; arch?: boolean }>
  // VAESEN-only:
  condicoesFisicas?: [boolean, boolean, boolean, boolean]
  condicoesMentais?: [boolean, boolean, boolean, boolean]
  souvenir?: { desc: string; usadoNestaSessao: boolean }
  recursos?: number
  capital?: number
  defeitos?: string[]
  revelacoes?: string[]
  carryMax?: number
  // Injected por fichas.js ao fazer rowToPlayer:
  _fichaId?: number
  _fichaOwnerId?: string
}
```

---

# 6. FLUXOS DE PONTA A PONTA

## Fluxo 1 — Login via Magic Link

1. `Login.jsx` → `sb.auth.signInWithOtp({ email })` → Supabase envia email  
2. Usuário clica no link → redirect com `#access_token=...` na URL  
3. Supabase SDK detecta o hash → dispara `onAuthStateChange(SIGNED_IN, session)`  
4. `useAuth.handleLogin(session)` → `sb.from('profiles').select().eq('id', userId)` → preenche `name` e `avatarId`  
5. `setUser(u)` → React re-render → `useQuery(['camps', userId])` ativa (`enabled: !!user?.id && hasSb`)  
6. `queryClient.invalidateQueries(['camps', userId])` → dispara `fetchAllCampanhas()` → PostgREST `SELECT *, camp_players(*), camp_episodes(*) FROM campanhas` (RLS filtra por owner_id OU convite aceito)  
7. Resultado → `normalizeCamps(rows)` → cache RQ → App.jsx recebe `camps` via `useQuery`  
8. `syncNotifs(uid, email)` → `fetchNotifs(uid)` → tabela `notifications`  
9. `subscribePush(uid)` (setTimeout 3s) → VAPID subscribe → upsert em `push_subscriptions`

**Tabelas lidas:** `profiles`, `campanhas`, `camp_players`, `camp_episodes`, `notifications`

## Fluxo 2 — Mestre registra episódio e distribui XP

1. `EpisodioWizard` → usuário preenche título, cenas, mood, XP por personagem  
2. Uploads opcionais: `uploadArquivo(file, campId, userId)` → `sb.storage.from('arquivos').upload(path)` → row em `arquivos`  
3. `updCamp(c => ({...c, episodes: [..., ep], players: updatedPlayers}))` → `setCamps` wrapper → `queryClient.setQueryData(['camps', userId], ...)`  
4. **`offlineUpsertEpisode(supabaseId, ep)`** → se offline: `enqueue('upsert_episode', ...)` → se online: RPC `upsert_camp_episode`  
5. Para cada jogador com status='liberada': **`offlineUpdateFichaAsMaster(supabaseId, charName, player)`** → se offline: `enqueue('update_ficha_master', ...)` → se online: RPC `update_ficha_as_master` → UPSERT em `fichas`  
6. **`offlineUpdatePlayerXp(supabaseId, email, newXp)`** → se offline: `enqueue('update_player_xp', ...)` → se online: RPC `update_camp_player_xp`  
7. `useCampSync` detecta mudança no camp → debounce 3s → se offline: `enqueue('patch_camp', ...)` → se online: `patchCampanha`  
8. Realtime event `UPDATE campanhas` chega ao handler do mestre → `fetchCampanhaById(row.id)` (com nested selects) → `queryClient.setQueryData` atualiza cache  
9. `addNotification(...)` para cada jogador → RPC `add_notification_for_user` (security definer) *(falha silenciosamente offline)*  
10. `sendPush(uid, ...)` → fetch para Edge Function `push-notify` → Web Push *(falha silenciosamente offline)*

**Tabelas escritas (online):** `camp_episodes`, `fichas`, `camp_players`, `notifications`, `campanhas.updated_at`  
**Offline:** steps 4, 6 e 7 → `ligalatica-offline-queue` localStorage; aplicados no Fluxo 4.

## Fluxo 4 — Reconexão e drenagem do outbox

1. `window.addEventListener('online')` → `useOnlineStatus.handleOnline()` dispara  
2. `onReconnect()` → `await drainQueue()`:  
   - Para cada item na fila em ordem: `patchCampanha(supabaseId, patch, null)` / `upsertEpisode(...)` / `updatePlayerXp(...)`  
   - Conflito T0001 → item descartado (servidor é source-of-truth)  
   - Erro de rede → item mantido na fila para próxima tentativa  
3. `navigator.serviceWorker.controller.postMessage({ type: 'INVALIDATE_API_CACHE' })` → SW deleta `ligalatica-api-vN`  
4. `queryClient.invalidateQueries(['camps', userId])` + `queryClient.invalidateQueries(['notifs'])`  
5. React Query refetch → `fetchAllCampanhas()` → SW busca da rede (cache foi invalidado) → cache atualizado com dados pós-drain  
6. `showToast('Conexão restaurada', 'success')`  
7. Badge de status: `↑N PEND.` durante o drain → desaparece após `pendingCount === 0`

## Fluxo 3 — Jogador aceita convite e cria ficha

1. Jogador recebe notif tipo 'convite' → `acceptInvite(notif)` no App.jsx  
2. `acceptInviteByToken(notif.url)` → UPDATE `invites SET status='aceito'` com `.eq('status','pendente').gt('expires_at', now())` → retorna `{campanha_id, camp_title, inviter_id, ...}`  
3. `joinCampAsPlayer(campanhaId, playerName)` → RPC `join_camp_as_player` → UPDATE campanhas + camp_players + updated_at  
4. `queryClient.setQueryData(['camps', userId], ...)` → adiciona camp ao cache do jogador imediatamente  
5. RT: mestre recebe `UPDATE campanhas` → `fetchCampanhaById(row.id)` → cache do mestre atualizado com novo player  
6. `addNotification({for: inviter_email, type:'convite_aceito', ...})` → RPC `add_notification_for_user`  
7. Edge Function `send-invite-accepted` → email ao mestre via Resend  
8. App do jogador navega para `mesa` → `setTimeout(() => setModal('ficha'), 50)` → FichaWizard abre  
9. Jogador completa wizard → `submitFicha(data)` → `upsertFicha(player, campId, userId)` → RPC `upsert_ficha` (valida `char` key + `attributes` type, errcode T0003 se inválido)  
10. `updatePlayerInCamp(campanhaId, charName, 'rascunho')` → RPC `update_player_in_camp` → UPDATE camp_players + campanhas.updated_at → RT ao mestre

**Tabelas escritas:** `invites`, `campanhas`, `camp_players`, `fichas`, `notifications`

---

# 7. DEPENDÊNCIAS EXTERNAS E INTEGRAÇÕES

| Serviço | Dados trafegados | Tratamento de falhas |
|---------|-----------------|---------------------|
| **Supabase Auth** | email, JWT tokens, session | SDK auto-refresh; `sb=null` → modo demo local sem Supabase |
| **Supabase PostgREST** | CRUD campanhas, fichas, invites, notifs | `hasSb` guard em cada lib; fallback sem nested selects se tabelas ausentes |
| **Supabase Realtime** | `UPDATE` events de campanhas e fichas | Sem retry explícito; reconexão automática pelo SDK |
| **Supabase Storage** | Avatares (bucket `avatares`), arquivos de episódio | `.catch(e => console.warn)` — silencioso |
| **Resend** | Emails: convite, aceite, welcome, auth recovery | `.catch` silencioso nos fetches das Edge Functions |
| **Web Push (VAPID)** | Payload: `{title, body, url, type}` | `sendPush` faz `.catch` silencioso; sem retry |
| **Google Fonts CDN** | ~~Courier Prime, Silkscreen~~ | **REMOVIDO** em commit 05fabc3 — fontes self-hosted em `public/fonts/` |

**Sem circuit breaker, retry com backoff ou dead letter queue.** Falhas de integrações são capturadas silenciosamente com `console.warn`, exceto `upsertFicha` (erros T0003 são propagados e exibidos via `showToast`).

---

# 8. CONFIGURAÇÃO, AMBIENTE E DEPLOY

## Setup local
```bash
git clone https://github.com/rsorian0/ligalatica.git
cd Ligalatica
npm install
cp .env.example .env   # preencher variáveis abaixo
npm run dev            # Vite dev server em http://localhost:5173
```

## Variáveis de ambiente (`.env`)
| Chave | Controla |
|-------|----------|
| `VITE_SUPABASE_URL` | URL do projeto Supabase (produção ou staging) |
| `VITE_SUPABASE_ANON_KEY` | Chave pública anon do Supabase |
| `VITE_VAPID_PUBLIC_KEY` | Chave pública VAPID para Web Push |

Sem backend próprio — sem `DATABASE_URL`, sem secrets de servidor. `SUPABASE_SERVICE_ROLE_KEY` existe apenas em CI para setup de sessão autenticada nos testes E2E.

## Ambientes
| Ambiente | Projeto Supabase ID | Ativação |
|----------|---------------------|----------|
| Desenvolvimento | `ohqdiznhdxxlwsexkzig` | `.env` local |
| CI/Staging | `nwivjyvbejovvvfdlyil` | GitHub Secrets |

## CI/CD (`.github/workflows/ci.yml`)
- **Trigger:** push ou PR em `main`
- **Job 1 (unit):** `npm ci && npm test` (Vitest)
- **Job 2 (e2e):** `npx playwright install --with-deps && npx playwright test` contra staging Supabase
- **Deploy:** não automatizado no workflow — merge em main → Vercel auto-deploy (inferido)

## Migrations
Aplicadas manualmente via Supabase Dashboard SQL Editor. CLI `supabase db push` retorna 502 (`SUPABASE_DB_PASSWORD` não configurado). 29 arquivos em `supabase/migrations/` ordenados cronologicamente. **Migrations não são idempotentes por convenção** — algumas usam `CREATE OR REPLACE`, outras `ALTER TABLE … IF NOT EXISTS`.

---

# 9. PONTOS CRÍTICOS, DÍVIDA TÉCNICA E LIMITAÇÕES

## D1 — App.jsx God Component *(RESOLVIDO em fdddb68)*
`App.jsx` foi reduzido de ~1100 para 804 linhas via RA-3. Toda a lógica de negócio (`submitFicha`, `distribuirXpGrupo`, `createCamp`, `liberarFicha`, wrappers offline, upgrade, XP, convites) foi extraída para `src/hooks/useCampActions.js`. App.jsx mantém: state declarations, `useQuery`, RT subscriptions, `acceptInvite`/`declineInvite` (dependem de `setNotifications`), e a montagem JSX. `VaesenEditFichaModal` havia sido extraído em 3df1c62. Dependências cruzadas de `camp`, `char`, `user`, `syncStateRef` agora são passadas como parâmetros para `useCampActions`.

## D2 — React Query subutilizado (PARCIALMENTE RESOLVIDO)
`camps` foi migrado para `useQuery` (commit 05fabc3). `notifications`, `fichas`, `arquivos`, `profiles` ainda usam `useState` + fetch manual. Não há `useMutation` — mutations são chamadas diretas às funções de `src/lib/` com atualização manual do cache via `setQueryData`. Sem optimistic updates formais via React Query.

## D3 — `invites` da campanha sem tabela relacional (EM ABERTO, PARCIALMENTE MITIGADO em 3df1c62)
A tabela `invites` existe para controle de tokens e TTL. Mas `camp.invites[]` (array exibido no Mesa.jsx com os convites pendentes) vive em `campanhas.data.invites` (JSONB), atualizado via `updCamp`. Em versões anteriores, `invites` era excluído do `patchData` em `useCampSync`, causando cancelamentos de convite não persistirem após refresh. **Corrigido em 3df1c62**: `invites` agora faz parte do `patchData` (foi removido da lista de exclusão na destructuring de `useCampSync`). Os dois estados ainda podem divergir: o JSONB é a fonte de verdade para exibição; a tabela `invites` é a fonte de verdade para aceite/rejeição. Um convite aceito/expirado na tabela pode persistir visualmente em `campanhas.data.invites` até o próximo `fetchAllCampanhas` (Realtime sobre `campanhas` não detalha o JSONB). Pendente B13: cancelamento de convite offline não está no outbox.

## D4 — Token optimistic lock volátil (in-memory)
`syncStateRef.current[campId].updatedAt` é `useRef` — zerá com F5. O próximo `patchCampanha` envia `p_expected_updated_at: null`, desativando a proteção de concorrência. A RPC `patch_campanha` aceita `null` como "sem verificação" (comportamento intencional como fallback). Risco baixo com poucos usuários simultâneos.

## D5 — Dual-write JSONB + tabelas relacionais (PARCIALMENTE RESOLVIDO)
Após fix #2, handlers Realtime buscam dados autoritativos via `fetchCampanhaById` (com nested selects). `rowToCamp` dá precedência a `camp_players` e `camp_episodes` sobre `campanhas.data`. Porém `patchCampanha` faz merge JSONB de campos livres — se algum cliente antigo ou path de código residual incluir `players`/`episodes` no patch, haverá sobreescrita parcial. A função `campToRow` exclui essas chaves do upsert, mas `patchCampanha` não tem validação equivalente no lado do cliente.

## D6 — `normalizeCamps` O(n × m × s)
Para cada campanha × cada player × cada skill do camp, percorre arrays. 10 camps × 6 players × 30 skills = 1.800 iterações por chamada. Chamado a cada evento Realtime (via `setQueryData`). Aceitável agora; pode ser gargalo com volume 10x.

## D7 — Sem paginação em `fetchAllCampanhas`
Retorna todas as campanhas visíveis ao usuário em uma única query sem `LIMIT`. Com > 50 campanhas por usuário, a payload e o tempo de carregamento crescem linearmente.

## D8 — Sem TypeScript no frontend
Zero tipagem estática. Interfaces de `Camp`, `Player`, `Episode` são inferidas e documentadas apenas neste arquivo. Erros de contrato de dados são descobertos em runtime.

## D9 — `fichas.local_camp_id` sem FK formal para `campanhas`
`fichas.local_camp_id` é `text` (não `bigint FK→campanhas.id`). Fichas órfãs não são removidas por CASCADE quando uma campanha é deletada. `deleteFicha` é chamada explicitamente em `remove_player_from_camp` RPC, mas não há garantia de integridade referencial via constraint.

## D10 — `CACHE_VERSION` em sw.js manual *(PARCIALMENTE MITIGADO em 41b5d5a)*
O Service Worker usa uma string `CACHE_VERSION` hardcoded. Atualizado para 7 no commit 41b5d5a. O vite.config.js tem um plugin `autoVersionSW()` que substitui `CACHE_VERSION` pelo timestamp no build final, portanto deploys via `npm run build` produzem versões únicas. O risco existe apenas se alguém editar `public/sw.js` sem rodar o build.

## D11 — Sem rate limiting nas Edge Functions
Nenhuma das 6 Edge Functions implementa rate limiting. `send-invite` e `push-notify` são vetores de abuso sem controle.

## D12 — `VaesenEditFichaModal` definido inline em App.jsx *(RESOLVIDO em 3df1c62)*
Extraído para `src/components/modals/VaesenEditFichaModal.jsx` e importado normalmente em App.jsx. O problema de re-criação por referência a cada render foi eliminado.

## D13 — `update_ficha_as_master` sem validação de schema
A RPC `upsert_ficha` valida a estrutura de `p_data` (char key + attributes type). A RPC `update_ficha_as_master` não tem validação equivalente — payloads malformados passados pelo mestre não são rejeitados.

## D14 — `fetchMyInvites` sem filtro de `expires_at`
`fetchMyInvites` em `fichas.js` busca convites com `status = 'pendente'` mas sem `.gt('expires_at', now())`. Convites expirados aparecem no painel de notificações até serem removidos manualmente ou até o sync. `acceptInviteByToken` já filtra por `expires_at`, então a aceitação falha, mas a exibição é enganosa.

## D15 — localStorage de camps não isolado por usuário.id *(RESOLVIDO em df2015e)*
Antes de df2015e, o cache local de camps era compartilhado entre usuários que fizessem login no mesmo browser (via `placeholderData` no React Query). Corrigido: chave agora é `ligalatica_camps_${user.id}`.

## D16 — Wizard de ficha não retomável após fechar *(RESOLVIDO em df2015e)*
Se o jogador fechava o wizard sem concluir, o botão "Criar minha ficha" desaparecia. Corrigido: useEffect em App.jsx reabre `setModal("ficha")` sempre que `screen==="mesa" && role==="jogador" && !char?.char`.

## D17 — Trigger `send-welcome` disparava no INSERT, não na confirmação *(RESOLVIDO em df2015e)*
O trigger `on_auth_user_created` (AFTER INSERT em auth.users) enviava email de boas-vindas antes do usuário confirmar o email. Corrigido via migration `20260625000000_fix_welcome_on_confirmation.sql`: trigger movido para AFTER UPDATE com condição `OLD.email_confirmed_at IS NULL AND NEW.email_confirmed_at IS NOT NULL`.

## D18 — Skills com nome vazio persistem na ficha *(RESOLVIDO em df2015e)*
`char.skills` podia conter entradas com `n: ""` (slots vazios). Renderizavam como linhas em branco na tela Ficha e no PDF. Corrigido: `.filter(s => s.n?.trim() && ...)` adicionado tanto em `Ficha.jsx` quanto em `FichaPDF.jsx`.

## D19 — Outbox não cobre `updateFichaAsMaster` offline *(RESOLVIDO em 2155ecf + fdddb68)*
G6: `offlineUpdateFichaAsMaster` wrapper adicionado em `useCampActions`. G7: `offlineUpsertFicha` wrapper. Todos os pontos de chamada em App.jsx foram migrados. `update_ficha_master` e `upsert_ficha` enfileiram no outbox com deduplicação por `(supabaseId, charName)` e `(localCampId, char)` respectivamente. G3: `offlineRemovePlayer` para remoção de jogador. Os 6 tipos de outbox cobrem agora todas as mutations críticas.

## D20 — Fila offline não tem retry com backoff
`drainQueue` aplica itens sequencialmente em uma única passagem. Se um item falha por erro de rede (não conflito), é mantido na fila para a próxima reconexão — mas não há retry automático com backoff enquanto a conexão está instável. Se a rede voltar por alguns segundos e cair novamente no meio do drain, os itens já aplicados com sucesso são removidos, mas os restantes permanecem corretos. Não há risco de duplicata, mas o usuário pode ver `↑N PEND.` persistir por longos períodos em conexões instáveis.

## D21 — `pendingCount` do outbox não é hidratado após F5 em componentes filhos
`useOfflineQueue` usa `useState(() => readQueue().length)` — correto para o componente onde é instanciado (App.jsx). Mas se outro componente instanciar o hook separadamente, terá seu próprio `pendingCount` que pode ficar fora de sync com o localStorage. Atualmente apenas App.jsx instancia o hook, portanto não é um problema ativo. Torna-se relevante se o hook for reutilizado em componentes filhos.

## D22 — Fluxo 3 (aceite de convite) usa `acceptInviteAndJoin` *(RESOLVIDO em commit 4c4177b)*
Antes do commit 4c4177b, `acceptInviteByToken` fazia UPDATE direto em `invites` sem verificar `invitee_email`, permitindo que um atacante com o token aceitasse o convite de outro usuário. Corrigido com RPC `accept_invite_and_join` (SECURITY DEFINER): verifica `auth.jwt() ->> 'email'`, UPDATE atômico com `RETURNING` (elimina race condition), dual-write JSONB + `camp_players` em transação única. Em 3df1c62, o ON CONFLICT para `camp_players` foi alterado de `DO NOTHING` para `DO UPDATE SET player_name = excluded.player_name, status = 'convidado'` — garante que um re-convite atualiza o nome do jogador em vez de ignorar silenciosamente.

## D23 — Realtime pode sobrescrever edits locais dentro da janela de 2s (LIMITAÇÃO CONHECIDA)
Handler de Realtime chama `fetchCampanhaById` + `setQueryData` quando chega um UPDATE. Se o usuário fizer uma edição local que ainda não completou o debounce de 3s do `useCampSync`, o `setQueryData` do Realtime pode sobrescrever a edição na memória antes de ela ser sincronizada. Impacto: baixo — o dado ressurge após o próximo debounce desde que o usuário não tenha navegado. Correção requer "pending edits" buffer ou stale-while-writing gate; não implementado.

## D24 — `cancelInvite` offline não está no outbox (LIMITAÇÃO CONHECIDA)
Se o mestre cancelar um convite offline, `cancelInvite` RPC não é enfileirado no outbox. O `campanhas.data.invites` é atualizado via `updCamp` + `patchData` (invites está em patchData desde 3df1c62, o JSONB persistirá ao reconectar), mas a tabela `invites` não terá `status='cancelado'` até o mestre ficar online. Durante esse intervalo, o jogador convidado pode aceitar o convite pela tabela (token ainda pendente). Correção requer enfileirar `cancel_invite` no outbox com type próprio — próximo passo natural após G3.

## D25 — Rate limit de notificações baseado em destinatário, não sender *(MITIGADO em migration 20260627000004)*
G10: `add_notification_for_user` conta até 50 notifs por (recipient × camp) na última hora. Como `notifications` não armazena sender_id, o limite é conservador (por recipient). Em cenários legítimos de muitos eventos (XP em grupo para 6 jogadores liberados = 6 chamadas), o limite não deve ser atingido. Porém uma contagem por sender exigiria coluna `sender_id` na tabela — não implementado.

## D26 — `const nav` ausente em App.jsx *(RESOLVIDO em cfd90b8)*
Durante a modularização RA-3, a variável `const nav = { screen, camp, char, goTo, setChar }` foi acidentalmente omitida de App.jsx. Todos os `{...nav}` spreads em `NavBtn` referenciavam uma variável inexistente, causando `ReferenceError: nav is not defined` em runtime. Corrigido com uma linha adicionada após a inicialização de `screenMap`. O objeto reúne as props comuns dos NavBtns (screen ativo, camp, char, setChar, goTo) evitando repetição.

## D27 — E2E auth race condition: `page.reload()` recarregava URL com hash *(RESOLVIDO em 3567f0c)*
`auth.setup.ts` usava `page.reload()` após navegar ao magic link. Supabase auth-js `_initialize()` detecta `#access_token=` no hash e chama `_getSessionFromURL()` para trocar o token — que é single-use. Na segunda carga (reload), o token já havia sido consumido, `_getSessionFromURL` falha, e `_recoverAndRefresh()` nunca é chamado. `getSession()` retorna null → `handleLogin` não dispara → tela fica em 'login'. Correção: `page.goto(baseUrl)` (URL limpa sem hash) → `_initialize()` não detecta hash → chama `_recoverAndRefresh()` → lê sessão do localStorage → sessão restaurada.

Fixes relacionados no mesmo ciclo:
- **`useAuth.js` (5d1331b):** trata `INITIAL_SESSION` com sessão não-nula da mesma forma que `SIGNED_IN` — necessário quando bundle maior (pós-RA-3) faz `SIGNED_IN` disparar antes do `useEffect` registrar o listener.
- **`useAuth.js` (b5db27b):** `setScreen` é chamado imediatamente com fallback antes de `loadProfile` — elimina bloqueio quando query ao staging demora.
- **`auth.setup.ts` (a1b0ebe):** `waitForFunction` aguarda sessão aparecer em localStorage antes de navegar para URL limpa — garante que a sessão foi salva antes de `_recoverAndRefresh()` tentar lê-la.

## D28 — Teste `useAuth` desatualizado após setScreen imediato *(RESOLVIDO em b779532)*
`useAuth.test.js` verificava `setUser.mock.calls[0]` (primeira chamada) e esperava `name: 'Usuário Banco'`. Com o novo fluxo, `handleLogin` faz 2 chamadas: (1) fallback imediato com `name: 'Usuário Teste'`, (2) profile do banco em background com `name: 'Usuário Banco'`. O teste foi atualizado para `waitFor(() => calledTimes(2))` e checa a última chamada.

---

# 10. COBERTURA DE TESTES

## Unitários (Vitest)
- **Arquivos:** `src/utils/__tests__/charCalc.test.js`, `src/utils/__tests__/normalizeCamps.test.js`
- **Cobertura estimada:** < 5% do codebase (2 arquivos utilitários)
- **O que cobre:** cálculos de atributos (carry, XP cost), defaults de normalizeCamps por sistema (YZE/VAESEN)
- **O que NÃO cobre:** hooks, libs completas (campanhas.js, fichas.js, notifications.js), componentes React, lógica de App.jsx

## E2E (Playwright)
- **Ambiente:** staging Supabase (`nwivjyvbejovvvfdlyil`) via GitHub Actions
- **O que cobre:** auth (login/logout), criação de mesa, fluxo de convite, criação de ficha, registro de episódio
- **O que NÃO cobre:** modo offline/SW, push notifications, PDF export, edge cases de concorrência, sistema VAESEN, fluxo de XP completo
- **Setup:** usa `SUPABASE_SERVICE_ROLE_KEY` para criar sessão autenticada via Admin API (sem UI de login)

## Gaps críticos sem cobertura
- Hooks customizados (useAuth, useCampSync, useNotifications)
- RPCs PostgreSQL (sem suite de testes de banco)
- Edge Functions (sem testes Deno)
- Componentes React (sem React Testing Library)
- Performance / Lighthouse CI

---

# 11. INSTRUÇÕES PARA A IA REVISORA

## Contexto desta revisão
Este é o codebase após commit `3df1c62`. Histórico de commits relevantes:

**Commit `05fabc3` — fixes arquiteturais:**
- **Fix #1:** `camps` migrado de `useState` para `useQuery(['camps', userId])` com `setQueryData` via wrapper estável (`useRef` + `useCallback`)
- **Fix #2:** Todos os 3 handlers Realtime agora chamam `fetchCampanhaById(row.id)` com nested selects em vez de mergear o payload JSONB bruto (`mergePlayers` foi removido)
- **Fix #4a:** `invites.expires_at TIMESTAMPTZ DEFAULT now()+72h` + `acceptInviteByToken` filtra por `gt('expires_at', now())`
- **Fix #4b:** RPC `upsert_ficha` valida `char` key (obrigatório) e `attributes` type (deve ser array), errcode T0003
- **Fix #5:** Google Fonts CDN removido do App.jsx; fontes self-hosted em `public/fonts/`

**Commit `df2015e` — fixes UX/bug:**
- **D15 resolvido:** localStorage isolado por `user.id` — elimina cross-user camp leakage
- **D16 resolvido:** Wizard de ficha auto-reabre via `useEffect` em App.jsx quando jogador entra sem ficha
- **D17 resolvido:** Trigger `send-welcome` movido de AFTER INSERT para AFTER UPDATE com check `email_confirmed_at`
- **D18 resolvido:** Blank skills filtradas em Ficha.jsx e FichaPDF.jsx
- **UX:** Hero Section de ficha + PDF Header reestruturados

**Commit `4c4177b` — Q3b+Q3c segurança convites + Q4 staleTime:**
- RPC `accept_invite_and_join` (SECURITY DEFINER): verifica `auth.jwt() ->> 'email'`, UPDATE atômico com `RETURNING`, dual-write transacional — elimina identity bypass (Q3b) e race condition (Q3c)
- `staleTime` reduzido de 2min para 30s (Q4)
- `fichas.js`: `acceptInviteAndJoin` substituiu `acceptInviteByToken`; `useAuth.js` e `App.jsx` atualizados

**Commit `41b5d5a` — offline A+C (indicador + SW cache 24h):**
- Novo `useOnlineStatus.js`: `navigator.onLine` + eventos + toast de transição + `onReconnect` callback
- Badge âmbar "OFFLINE" / "OFFLINE • N" / "↑N PEND." em header mobile e sidebar desktop
- SW `CACHE_VERSION` 6→7; `API_CACHE_TTL` 60s→24h
- Fix bug `staleWhileRevalidate`: fallback para cache stale quando expirado e offline (antes retornava `undefined`)
- Listener `message` no SW para `INVALIDATE_API_CACHE` (postMessage do app ao reconectar)
- `onReconnect`: invalida cache SW + React Query `invalidateQueries`

**Commit `e276fb1` — offline B (outbox de mutations):**
- Novo `useOfflineQueue.js`: fila `localStorage`, deduplicação por tipo+chave, `drainQueue` sequencial com tratamento de conflitos T0001
- `useCampSync.js`: `enqueue('patch_camp', ...)` quando offline em vez de tentar API
- `App.jsx`: `offlineUpsertEpisode` + `offlineUpdatePlayerXp` (wrappers que roteiam para outbox/API); `onReconnect` drena fila antes de `invalidateQueries`; 4 chamadas diretas substituídas pelos wrappers

**Commits `4864a4f` + `b29f1f4` + `7ac58e8` + `36d8e21` — diagnóstico e fixes iterativos:**
- T0001 stale token: `useCampSync` agora auto-recupera buscando `fetchCampUpdatedAt` no catch do conflito, em vez de só deletar o token e aguardar backoff. Mesa.jsx encadeia `refreshToken` após `removePlayerFromCamp` e `cancelInvite` para atualizar o token imediatamente pós-ação.
- Cancel invite não persistia: `invites` estava excluído do `patchData` na destructuring de `useCampSync`. Removida da lista de exclusão — `invites` agora flui para o banco normalmente.
- Jogador removido voltava como "convidado": `mergeFichaIntoPlayers` re-adicionava o jogador via ficha remanescente no banco. Corrigido: quando `idx === -1` (email não está em `camp.players`), retorna `c` sem modificação — não re-adiciona.

**Commits `fdddb68` + `169e413` — RA-3 + G-series (migrations `20260627000001–4`):**
- **RA-3:** `useCampActions.js` extraído de App.jsx (~490 linhas de handlers de negócio: `submitFicha`, `distribuirXpGrupo`, `createCamp`, `liberarFicha`, `liberarFichaFor`, `confirmUpgrade`, `addEpisodio`, `updChar`, `removePlayerFromCamp`, `cancelInvite`, todos os wrappers offline). App.jsx reduzido de ~1150 para ~804 linhas.
- **G3:** `offlineRemovePlayer` adicionado ao outbox — `remove_camp_player` agora enfileira quando offline.
- **Migration `20260627000001`:** `remove_player_from_camp` refatorado — recebe `p_player_email` + `p_player_name`, deleta fichas órfãs, cancela convite, remove do JSONB, remove notificação de convite.
- **Migration `20260627000002`:** (vide seção `3df1c62` abaixo — aplicada em produção e staging)
- **Migration `20260627000003`:** G4 (`upsert_camp_episode`, `delete_camp_episode`, `update_camp_player_xp` fazem `UPDATE campanhas SET updated_at = now()` para disparar Realtime); G5 (`join_camp_as_player` requer `status = 'aceito'` — não mais aceita 'pendente'); G8 (`fichas.owner_id SET NOT NULL`); G9 (`camp_players_status_check` CHECK constraint); índice `idx_invites_campanha_email_status`.
- **Migration `20260627000004`:** G10 (rate limit 50 notifs/(recipient×camp)/hora em `add_notification_for_user`); G11 (lazy cleanup 1% das chamadas: lidas>90d + não-lidas>365d); `cleanup_old_notifications` restrita a `service_role`.

**Commits `cfd90b8` + `5d1331b` + `b5db27b` + `a1b0ebe` + `3567f0c` + `b779532` — fixes crash, E2E, tests:**
- **`cfd90b8`:** `const nav = { screen, camp, char, goTo, setChar }` adicionado em App.jsx (D26 — omitido na RA-3).
- **`3567f0c`:** `page.goto(baseUrl)` em vez de `page.reload()` em `auth.setup.ts` (D27 — token single-use).
- **`5d1331b`:** `useAuth` trata `INITIAL_SESSION` com sessão não-nula igual a `SIGNED_IN`.
- **`b5db27b`:** `handleLogin` chama `setScreen` imediatamente com fallback; `loadProfile` roda em background via `.then()`.
- **`a1b0ebe`:** `waitForFunction` em `auth.setup.ts` aguarda sessão em localStorage antes de `page.goto(baseUrl)`.
- **`b779532`:** `useAuth.test.js` aguarda 2ª chamada de `setUser` (profile background) ao verificar `name` (D28).

**Commit `3df1c62` — auditoria completa DB↔App (migration `20260627000002_audit_fixes.sql`):**

*SQL (migration aplicada via `npx supabase db push`):*
- **B1+B15** `liberar_ficha_as_master(bigint, text, text DEFAULT NULL)`: novo param `p_player_email` para identificar ficha por email (evita colisão de char_name); `UPDATE campanhas SET updated_at = now()` ao final para disparar Realtime no canal do jogador. DROP da assinatura antiga `(bigint, text)`.
- **B3** `update_player_in_camp(bigint, text, text, text DEFAULT NULL)`: novo param `p_player_name`; `COALESCE(p_player_name, player_name)` no UPDATE de `camp_players`. DROP da assinatura antiga `(bigint, text, text)`.
- **B4** `accept_invite_and_join`: ON CONFLICT em `camp_players` alterado de `DO NOTHING` para `DO UPDATE SET player_name = excluded.player_name, status = 'convidado'` — re-convite atualiza nome.
- **B10** `remove_player_from_camp`: adicionado `DELETE FROM fichas WHERE local_camp_id = v_local_id AND player_email = p_player_email AND is_npc = false` — elimina fichas órfãs que causavam re-adição via Realtime.

*Frontend:*
- **B5** `fichas.js` `rowToPlayer`: `isNpc: row.is_npc ?? (row.data?.isNpc ?? false)` — usa coluna DB como fonte de verdade para NPCs.
- **B6** `Mesa.jsx`: delete de episódio agora chama `deleteEpisode(camp._supabaseId, episode.n)` do `campanhas.js` (antes só removia do estado local).
- **B9** `App.jsx` `liberarFichaFor`: guard `if(!player.char){showToast(...);return;}` antes de liberar.
- **B11** `App.jsx` `confirmUpgrade`: chama `offlineUpdatePlayerXp` após confirmar upgrade de XP (antes esquecia de sincronizar o novo XP).
- **B14** `App.jsx` Realtime fichas: handler `DELETE` adicionado — remove jogador de `camp.players` quando ficha é deletada no banco.
- **D12** `VaesenEditFichaModal` extraído de App.jsx para `src/components/modals/VaesenEditFichaModal.jsx`.

*Limitações identificadas e mantidas (não corrigidas):*
- **B8** (= D23): race condition Realtime vs edits locais na janela de 2s — risco baixo, sem fix.
- **B13** (= D24): `cancelInvite` não enfileirado no outbox offline — requer refatoração do outbox.

## Perguntas prioritárias para a IA revisora

**Q1 — Estratégia de extração do God Component App.jsx** *(PRÓXIMA PRIORIDADE)*  
`App.jsx` tem ~1150 linhas após todos os fixes da auditoria. `VaesenEditFichaModal` foi extraído (D12 resolvido), mas restam: lógica de negócio (`submitFicha`, `distribuirXpGrupo`, `createCamp`, `liberarFicha`, `liberarFichaFor`, `confirmUpgrade`), handlers de Realtime, gerenciamento de 10+ estados locais, e todo o roteamento. Qual a sequência mínima segura de extrações, dado que `camp`, `char`, `queryClient`, `syncStateRef`, `refreshToken`, `enqueue`, `drainQueue` e `pendingCount` são dependências cruzadas em quase todos os handlers? Candidato natural: extrair `useCampActions` (updCamp, offlineUpsertEpisode, offlineUpdatePlayerXp, distribuirXpGrupo, liberarFicha, updChar, etc.) para remover ~350 linhas de handlers. `enqueue` e `refreshToken` são as únicas deps recentes — passam como argumento ou moram no mesmo hook?

**Q2 — Completar a migração relacional sem big-bang**  
`camp_players` e `camp_episodes` existem como tabelas relacionais. `campToRow` exclui `players` e `episodes` do JSONB. `rowToCamp` dá precedência às tabelas relacionais. Mas `campanhas.data` pode ter valores residuais dessas chaves de versões anteriores, e `patchCampanha` não tem whitelist de chaves proibidas. Qual é o plano de migração progressivo para: (a) limpar os JSONB residuais via migration SQL, (b) garantir que nenhum path de código escreva players/episodes no JSONB novamente, (c) eventualmente remover o fallback em `rowToCamp`?

**Q3 — Segurança: surface de ataque via RPCs e integrações** *(Q3b+Q3c RESOLVIDOS em 4c4177b)*  
(a+b resolvidos) `accept_invite_and_join` verifica `auth.jwt() ->> 'email'` e faz UPDATE atômico via `RETURNING` — token vazado não pode ser aceito por outro usuário, e a race condition de dois accepts simultâneos foi eliminada.  
**Ainda aberto:** (a) `add_notification_for_user` pode ser chamada por qualquer auth user para inserir notificação para qualquer outro user (by design, mas é uma surface de abuso). (b) Bucket `avatares` é público — URLs de avatar são acessíveis sem auth. (c) Edge Functions sem rate limiting — `push-notify` pode ser invocada repetidamente.  
Pendente Q3a: privilege escalation em `join_camp_as_player`.

**Q4 — Consistência eventual: React Query + Realtime + 3 escritores** *(PARCIALMENTE RESOLVIDO em 4c4177b e 3df1c62)*  
O cache `['camps', userId]` é atualizado por: (1) `queryFn` via `fetchAllCampanhas`, (2) handlers Realtime via `fetchCampanhaById` + `setQueryData`, (3) `setCamps` wrapper local. `staleTime` reduzido de 2min para 30s em 4c4177b. **Vetor de e276fb1:** ao reconectar, `drainQueue()` aplica mutations offline → `invalidateQueries` → refetch. **Novo vetor de 3df1c62:** `refreshToken` é chamado após `removePlayerFromCamp` e `cancelInvite` em Mesa.jsx para atualizar o token de lock imediatamente. Se o Realtime chegar entre a ação e o `refreshToken?.()` (janela de ms), o token pode ser sobrescrito duas vezes — inofensivo pois ambos buscam o mesmo `updated_at` fresco. A auto-recuperação do T0001 no catch de `useCampSync` (busca `fetchCampUpdatedAt` e atualiza o token sem cooldown) elimina a regressão onde o primeiro sync pós-ação sempre falhava com T0001.

**Q5 — Escalabilidade do schema para 10x usuários**  
Schema atual: `fetchAllCampanhas` sem paginação, `fichas.local_camp_id` como text sem FK, `notifications` sem TTL ou particionamento, `campanhas.data` JSONB sem índice GIN. Se crescer de ~50 para ~5.000 usuários com ~10 campanhas cada: quais queries se tornam críticas? Quais índices faltam? A RLS baseada em `owner_id` e join com `invites.status` escala com volume? `notifications` acumula indefinidamente — qual é o risco de tabela sem TTL?
