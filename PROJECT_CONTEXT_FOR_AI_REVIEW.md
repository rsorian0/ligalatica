# PROJECT_CONTEXT_FOR_AI_REVIEW.md
**Versão:** 3.0 — gerado em 2026-06-24  
**Escopo:** Codebase completo após commit `05fabc3` (fixes arquiteturais da revisão AI)  
**Audiência:** IA analista — não desenvolvedores humanos iniciantes

---

# 1. VISÃO GERAL EXECUTIVA

Ligalatica é uma plataforma web de gerenciamento de mesas de RPG de mesa (tabletop), que resolve a fragmentação de fichas, sessões e comunicação entre Mestres (game masters) e Jogadores. O sistema suporta dois sistemas de jogo distintos — Year Zero Engine (YZE) e VAESEN — com fichas de personagem, registro de episódios, distribuição de XP, sistema de convites e notas. Os usuários finais são Mestres (proprietários de campanhas) e Jogadores (convidados); acesso exclusivamente via browser (PWA). Estágio: **produção ativa, MVP avançado**, com 6 semanas de desenvolvimento incremental — funcional, mas ainda com débitos técnicos de escala e tipagem.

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
| Service Worker (vanilla) | — | Precaching + stale-while-revalidate offline |
| npm | — | Gerenciador de pacotes |

**Linguagens:** JavaScript (ES2022, ESM), SQL (PostgreSQL), Deno/TypeScript (Edge Functions)  
**Sem TypeScript no frontend** — JSDoc parcial, sem inferência de tipos estáticos.

---

# 3. ARQUITETURA DE ALTO NÍVEL

```
Browser (PWA)
│
├── Service Worker (sw.js)
│   ├── Precache: JS/CSS/fontes WOFF2 locais via Vite build manifest
│   └── Runtime: stale-while-revalidate para assets dinâmicos
│
├── React App (SPA, Client-Side Only)
│   ├── main.jsx
│   │   └── PersistQueryClientProvider (queryClient + localStorage persister)
│   │       └── App.jsx (orquestrador central)
│   │           ├── useQuery(['camps', userId]) → Supabase REST API
│   │           ├── useAuth → sb.auth + queryClient.invalidateQueries
│   │           ├── useCampSync → debounce 3s → upsertCampanha / patchCampanha
│   │           ├── useNotifications → notifs state + Supabase Realtime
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
│   ├── App.jsx                    # Orquestrador central: roteamento, estado global, handlers
│   ├── main.jsx                   # Entrypoint: PersistQueryClientProvider + ErrorBoundary
│   │
│   ├── hooks/
│   │   ├── useAuth.js             # Ciclo de vida da sessão Supabase; popula queryClient
│   │   ├── useCampSync.js         # Debounce 3s para persistir campanhas do mestre
│   │   ├── useNotifications.js    # Estado local + RT subscription + SW handler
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
│   ├── migrations/                # 29 migrations SQL ordenadas cronologicamente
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
owner_id      uuid FK→auth.users    -- dono da ficha (jogador, ou mestre para NPCs)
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
staleTime: 2min | gcTime: 10min | refetchOnWindowFocus: false
placeholderData: localStorage['ligalatica_camps'] (bridge cold-start)
persisted: localStorage key 'ligalatica-query-cache' (throttle 1s)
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
4. `upsertEpisode(camp._supabaseId, ep)` → RPC `upsert_camp_episode` → upsert em `camp_episodes`  
5. Para cada jogador com status='liberada': `updateFichaAsMaster(supabaseId, charName, player)` → RPC `update_ficha_as_master` → UPSERT em `fichas`  
6. `updatePlayerXp(supabaseId, email, newXp)` → RPC `update_camp_player_xp` → UPDATE `camp_players.xp`  
7. `useCampSync` detecta mudança no camp → debounce 3s → `patchCampanha` (fields: journal, timeline, npcs, etc. — sem players/episodes)  
8. Realtime event `UPDATE campanhas` chega ao handler do mestre → `fetchCampanhaById(row.id)` (com nested selects) → `queryClient.setQueryData` atualiza cache  
9. `addNotification(...)` para cada jogador → RPC `add_notification_for_user` (security definer)  
10. `sendPush(uid, ...)` → fetch para Edge Function `push-notify` → Web Push

**Tabelas escritas:** `camp_episodes`, `fichas`, `camp_players`, `notifications`, `campanhas.updated_at`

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

## D1 — App.jsx God Component (CRÍTICO)
`App.jsx` tem ~1100 linhas. Contém: lógica de negócio (`submitFicha`, `distribuirXpGrupo`, `createCamp`, `liberarFicha`), handlers de Realtime, um componente React definido inline (`VaesenEditFichaModal`), gerenciamento de 10+ estados locais via `useState`, e todo o roteamento client-side. Qualquer refatoração deve considerar as dependências cruzadas: `camp`, `char`, `user`, `queryClient`, `syncStateRef`, e `setCamps` são referenciados em praticamente todos os handlers.

## D2 — React Query subutilizado (PARCIALMENTE RESOLVIDO)
`camps` foi migrado para `useQuery` (commit 05fabc3). `notifications`, `fichas`, `arquivos`, `profiles` ainda usam `useState` + fetch manual. Não há `useMutation` — mutations são chamadas diretas às funções de `src/lib/` com atualização manual do cache via `setQueryData`. Sem optimistic updates formais via React Query.

## D3 — `invites` da campanha sem tabela relacional (EM ABERTO)
A tabela `invites` existe para controle de tokens e TTL. Mas `camp.invites[]` (array exibido no Mesa.jsx com os convites pendentes) vive em `campanhas.data.invites` (JSONB), atualizado via `updCamp`. Esses dois estados podem divergir — ex.: um convite cancelado na tabela `invites` pode ainda aparecer em `campanhas.data.invites` até o próximo `fetchAllCampanhas`. **Fonte de verdade para exibição:** `campanhas.data.invites` (JSONB). Fonte de verdade para aceite/rejeição: tabela `invites`.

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

## D10 — `CACHE_VERSION` em sw.js manual
O Service Worker usa uma string `CACHE_VERSION` hardcoded que precisa ser incrementada manualmente a cada deploy para invalidar o cache nos clientes. Vite não integra isso automaticamente — risco de clientes rodando assets cacheados desatualizados.

## D11 — Sem rate limiting nas Edge Functions
Nenhuma das 6 Edge Functions implementa rate limiting. `send-invite` e `push-notify` são vetores de abuso sem controle.

## D12 — `VaesenEditFichaModal` definido inline em App.jsx
Componente React definido dentro do corpo da função `App()`. É re-criado a cada render de App (React vai re-montar o componente se a referência mudar). Deve ser extraído para `src/components/modals/VaesenEditFichaModal.jsx`.

## D13 — `update_ficha_as_master` sem validação de schema
A RPC `upsert_ficha` valida a estrutura de `p_data` (char key + attributes type). A RPC `update_ficha_as_master` não tem validação equivalente — payloads malformados passados pelo mestre não são rejeitados.

## D14 — `fetchMyInvites` sem filtro de `expires_at`
`fetchMyInvites` em `fichas.js` busca convites com `status = 'pendente'` mas sem `.gt('expires_at', now())`. Convites expirados aparecem no painel de notificações até serem removidos manualmente ou até o sync. `acceptInviteByToken` já filtra por `expires_at`, então a aceitação falha, mas a exibição é enganosa.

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
Este é o codebase após commit `05fabc3`, que implementou 4 fixes arquiteturais identificados em revisão anterior:
- **Fix #1:** `camps` migrado de `useState` para `useQuery(['camps', userId])` com `setQueryData` via wrapper estável (`useRef` + `useCallback`)
- **Fix #2:** Todos os 3 handlers Realtime agora chamam `fetchCampanhaById(row.id)` com nested selects em vez de mergear o payload JSONB bruto (`mergePlayers` foi removido)
- **Fix #4a:** `invites.expires_at TIMESTAMPTZ DEFAULT now()+72h` + `acceptInviteByToken` filtra por `gt('expires_at', now())`
- **Fix #4b:** RPC `upsert_ficha` valida `char` key (obrigatório) e `attributes` type (deve ser array), errcode T0003
- **Fix #5:** Google Fonts CDN removido do App.jsx; fontes self-hosted em `public/fonts/`

## Perguntas prioritárias para a IA revisora

**Q1 — Estratégia de extração do God Component App.jsx**  
`App.jsx` tem ~1100 linhas com lógica de negócio, state management, Realtime subscriptions e um componente inline. Qual a sequência mínima segura de extrações, dado que `camp`, `char`, `queryClient` e `syncStateRef` são dependências cruzadas em quase todos os handlers? Como estruturar as dependências sem Context API global (que causa re-renders) e sem prop drilling excessivo? Considere que `setCamps` é um wrapper estável via `useRef`/`useCallback` — isso facilita ou complica a extração?

**Q2 — Completar a migração relacional sem big-bang**  
`camp_players` e `camp_episodes` existem como tabelas relacionais. `campToRow` exclui `players` e `episodes` do JSONB. `rowToCamp` dá precedência às tabelas relacionais. Mas `campanhas.data` pode ter valores residuais dessas chaves de versões anteriores, e `patchCampanha` não tem whitelist de chaves proibidas. Qual é o plano de migração progressivo para: (a) limpar os JSONB residuais via migration SQL, (b) garantir que nenhum path de código escreva players/episodes no JSONB novamente, (c) eventualmente remover o fallback em `rowToCamp`?

**Q3 — Segurança: surface de ataque via RPCs e integrações**  
Todas as RPCs usam `SECURITY DEFINER` com `SET search_path = public`. Edge Functions sem rate limiting. Bucket `avatares` público. Analise: (a) há risco de privilege escalation nas RPCs `join_camp_as_player` ou `add_notification_for_user`? (b) um token de convite vazado pode ser aceito por um usuário diferente do `invitee_email`? (c) o filtro `gt('expires_at', now())` em `acceptInviteByToken` é suficiente para prevenir replay attacks ou há janela de race condition?

**Q4 — Consistência eventual: React Query + Realtime + 3 escritores**  
O cache `['camps', userId]` é atualizado por: (1) `queryFn` via `fetchAllCampanhas`, (2) handlers Realtime via `fetchCampanhaById` + `setQueryData`, (3) `setCamps` wrapper local. Com `staleTime: 2min` e `refetchOnWindowFocus: false`, em que cenários o cache fica desatualizado por > 2 minutos em sessões ativas (ex.: dois mestres com acesso admin ao mesmo camp)? O `queryClient.invalidateQueries` chamado no login conflita com uma subscription Realtime já ativa (causa double-fetch)?

**Q5 — Escalabilidade do schema para 10x usuários**  
Schema atual: `fetchAllCampanhas` sem paginação, `fichas.local_camp_id` como text sem FK, `notifications` sem TTL ou particionamento, `campanhas.data` JSONB sem índice GIN. Se crescer de ~50 para ~5.000 usuários com ~10 campanhas cada: quais queries se tornam críticas? Quais índices faltam? A RLS baseada em `owner_id` e join com `invites.status` escala com volume? `notifications` acumula indefinidamente — qual é o risco de tabela sem TTL?
