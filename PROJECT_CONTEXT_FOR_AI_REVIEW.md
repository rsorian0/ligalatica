# PROJECT_CONTEXT_FOR_AI_REVIEW.md
> Versão: 2.0 · Junho 2026 · Propósito: input primário para análise arquitetural por IA revisora.
> Não é documentação de onboarding humano. Foca em fatos, contratos de dados e pontos de atenção.

---

# 1. VISÃO GERAL EXECUTIVA

**Ligalatica** é uma SPA web para gestão de campanhas de RPG de mesa, resolvendo coordenação assíncrona entre dois perfis: **Mestre** (cria e administra a campanha, controla XP, episódios, NPCs e aprovações) e **Jogador** (preenche ficha de personagem, recebe notificações, acessa histórico de sessões). O produto está em **produção ativa** (`ligalatica.com.br`, Vercel + Supabase), com usuários reais, suportando dois sistemas de regras: YZE SRD (configurável pelo mestre) e VAESEN RPG (atributos e skills fixos). A arquitetura foi migrada de um monolito single-file para módulos em múltiplas iterações incrementais; os vestígios dessa migração — especialmente em `App.jsx` — são o principal ponto de dívida técnica.

---

# 2. PILHA TECNOLÓGICA COMPLETA

## Frontend
| Camada | Tecnologia | Versão |
|---|---|---|
| UI Framework | React | 18.3.1 |
| Build | Vite + @vitejs/plugin-react | 5.4.2 |
| Linguagem | JavaScript ESM (sem TypeScript) | ES2022+ |
| Estilo | CSS-in-JS inline (sem arquivo .css externo; sem Tailwind) | — |
| PDF | @react-pdf/renderer | 4.3.0 |
| Ícones | LIG_ART (pixel art SVG JSX, 161 entradas) + lucide-react fallback | 1.18.0 |
| Routing | SPA manual via `useState("screen")` — sem react-router | — |
| Cache / Query | @tanstack/react-query | 5.101.0 |
| Persister | @tanstack/query-sync-storage-persister (localStorage) | 5.101.0 |
| Offline | Service Worker manual (`public/sw.js`) — sem Workbox | CACHE_VERSION=6 |
| Fontes | Courier Prime + Silkscreen WOFF2 auto-hospedados em `/public/fonts/` | — |
| Package manager | npm | — |

## Backend (BaaS — sem servidor de aplicação próprio)
| Camada | Tecnologia | Notas |
|---|---|---|
| Auth | Supabase Auth | Magic Link + Email/Senha. Auth Hook → `send-auth-email` intercepta todos os emails |
| Database | PostgreSQL 15 (Supabase, sa-east-1) | Acesso via PostgREST REST API |
| Realtime | Supabase Realtime (WebSocket, postgres_changes) | Subscriptions em `campanhas` e `notifications` |
| Storage | Supabase Storage | 2 buckets: `arquivos-mesa` (privado, RLS) e `avatares` (público) |
| Edge Functions | Deno (Supabase) | 6 funções ativas + `_shared/emailTemplate.ts` |
| Email | Resend | SMTP Auth + API direta nas Edge Functions |
| Web Push | VAPID (W3C) | Tabela `push_subscriptions` + Edge Function `push-notify` |

## Infra / CI
| Item | Detalhe |
|---|---|
| Hospedagem | Vercel (deploy automático em push para `main`) |
| CI | GitHub Actions (`.github/workflows/ci.yml`): Vitest + Playwright E2E contra Supabase staging |
| Ambientes | local (Supabase Docker) / staging (`nwivjyvbejovvvfdlyil`) / prod (`ohqdiznhdxxlwsexkzig`) |
| Migrations | Supabase CLI — 28 arquivos SQL em `supabase/migrations/` |
| Testes unit | Vitest 4.1.9 |
| Testes E2E | Playwright 1.61.0 — apenas Chromium em CI |

---

# 3. ARQUITETURA DE ALTO NÍVEL

## Padrão arquitetural
**SPA React com BFF-less BaaS.** Não existe servidor de aplicação próprio. Toda lógica de negócio reside em: (a) RPCs PostgreSQL `security definer`, (b) Edge Functions Deno, ou (c) componentes React. O padrão de estado é **prop drilling centralizado**: `App.jsx` é o único componente com estado global; todos os filhos recebem dados e callbacks via props.

## Diagrama de fluxo

```
Browser
│
├── Service Worker (public/sw.js — CACHE_VERSION 6)
│     ├── Precache (install): /fonts/*, /logo*.svg
│     ├── Cache-First: /assets/* (hash Vite — imutáveis por definição)
│     ├── Network-First: /index.html + SPA navigation
│     ├── Stale-While-Revalidate (60s TTL): *.supabase.co/rest/v1/*  ← offline read
│     └── Network-Only: /auth/v1/, /storage/v1/, /functions/v1/
│
└── React SPA (Vite bundle)
      │
      ├── main.jsx
      │     └── PersistQueryClientProvider (queryClient + localStorage persister)
      │           └── App.jsx  ── estado global (useState × ~12 variáveis)
      │
      ├── src/hooks/
      │     ├── useAuth.js           → sb.auth.getSession + onAuthStateChange + processInviteToken
      │     ├── useNotifications.js  → estado notifs + RT channel + SW message handler
      │     └── useCampSync.js       → debounce 3s → patchCampanha (patch) ou upsertCampanha (upsert)
      │
      └── src/lib/ (abstração Supabase SDK)
            ├── supabase.js          → createClient ou null (modo demo)
            ├── campanhas.js         → CRUD + serialização + mergeCamps
            ├── fichas.js            → CRUD fichas + convites + RPCs jogador/mestre
            ├── avatares.js          → uploadCharAvatar + migrateBase64Avatar (lazy migration)
            ├── arquivos.js          → Storage bucket arquivos-mesa
            ├── push.js              → subscribePush + sendPush (Edge Function)
            └── notifications.js     → fetchNotifs + addNotifToDb + markAllNotifsRead

Supabase (sa-east-1)
│
├── Auth → JWT RS256 + Magic Link + Email/Password
│         Auth Hook → send-auth-email (Edge Function → Resend)
├── PostgREST → campanhas (+ nested camp_players, camp_episodes)
│               fichas, invites, notifications, push_subscriptions, arquivos, profiles
├── Realtime → postgres_changes em campanhas + notifications (por user_id)
├── Storage
│     ├── arquivos-mesa (privado): RLS por campanha_id no path
│     └── avatares (público): RLS por user_id no path; sem listing
├── Edge Functions (Deno)
│     ├── send-auth-email      → Auth Hook: recovery/signup/magiclink → Resend
│     ├── send-invite          → email de convite com link ?invite=TOKEN
│     ├── send-invite-accepted → email para mestre quando jogador aceita
│     ├── send-welcome         → email pós-cadastro (disparo: Database Webhook auth.users INSERT)
│     ├── push-notify          → Web Push VAPID para subscriptions ativas
│     └── perf-alert           → monitor pg_stat_statements → Discord
└── Database Webhooks
      └── auth.users INSERT → send-welcome

Vercel CDN → serve build Vite; SPA catch-all /* → index.html
GitHub Actions CI → Vitest (unit) + Playwright E2E (Chromium, staging)
```

## Modo demo
Se `VITE_SUPABASE_URL` ou `VITE_SUPABASE_ANON_KEY` estiverem ausentes, `sb = null` e `hasSb = false`. Toda função em `src/lib/` verifica `if (!sb) return []` antes de qualquer chamada. O app opera 100% em localStorage com seeds (IDs 1 e 2 — nunca sincronizados).

---

# 4. ESTRUTURA DE DIRETÓRIOS DETALHADA

```
Ligalatica/
│
├── public/
│   ├── sw.js                  # SW manual v6: precache + stale-while-revalidate + push handler
│   ├── fonts/                 # WOFF2 auto-hospedados: Courier Prime (4 variações) + Silkscreen (2)
│   │   └── fonts.css          # @font-face gerado por scripts/download-fonts.js
│   └── logo*.svg / favicon.svg
│
├── src/
│   ├── main.jsx               # Entry point: PersistQueryClientProvider + SW register + <App/>
│   ├── App.jsx                # Orquestrador: estado global, routing SPA, handlers de negócio (~1128 linhas)
│   │
│   ├── hooks/                 # Hooks que encapsulam efeitos colaterais; não ownam estado crítico
│   │   ├── useAuth.js         # Ciclo de vida Supabase Auth; recebe setters de App.jsx como params
│   │   ├── useNotifications.js # Estado de notifs + RT channel + SW message handler + localStorage sync
│   │   ├── useCampSync.js     # Debounce 3s; upsert vs patch por _supabaseId; optimistic lock via syncStateRef
│   │   └── useMobile.js       # matchMedia(max-width:768px) — detecta viewport mobile
│   │
│   ├── lib/                   # Camada de acesso a dados (Supabase SDK); nunca importa componentes React
│   │   ├── supabase.js        # createClient com graceful-null; exporta sb + hasSb
│   │   ├── queryClient.js     # QueryClient (staleTime:2min, gcTime:10min) + createSyncStoragePersister
│   │   ├── campanhas.js       # fetchCampanhas, fetchAllCampanhas, upsertCampanha, patchCampanha,
│   │   │                      # upsertEpisode, deleteEpisode, updatePlayerXp, deleteCampanha, mergeCamps
│   │   ├── fichas.js          # upsertFicha, fetchFichas, deleteFicha, liberarFichaAsMaster,
│   │   │                      # updateFichaAsMaster, cancelInvite, removePlayerFromCamp,
│   │   │                      # createInvite, fetchMyInvites, acceptInviteByToken,
│   │   │                      # joinCampAsPlayer, updatePlayerInCamp, fetchPendingInvitesByEmail
│   │   ├── avatares.js        # uploadCharAvatar(blob, userId, campId) → Storage avatares/{uid}/{cid}.jpg
│   │   │                      # migrateBase64Avatar(base64, userId, campId) → lazy migration on ficha open
│   │   ├── arquivos.js        # uploadArquivo, fetchArquivos, getSignedUrl, deleteArquivo (bucket arquivos-mesa)
│   │   ├── push.js            # subscribePush(userId), sendPush(userId, {title,body,url,type})
│   │   └── notifications.js   # fetchNotifs(uid), addNotifToDb, markAllNotifsRead, deleteReadNotifs
│   │
│   ├── constants/
│   │   ├── theme.js           # C (cores), S (estilos), BF (font Silkscreen), VC (font Courier Prime), px
│   │   ├── vaesen.js          # VAESEN_ATTRS, VAESEN_SKILLS, VAESEN_SKILL_ATTRS, VAESEN_ARCHS, WIZ0, CHAR0
│   │   ├── scenes.js          # SCENES (tipos de cena), MOOD_ICON, CAT_ICON, PRESETS (cenários)
│   │   └── sistemas.js        # SISTEMA_META, MESA_CATS, SISTEMAS — metadados dos dois sistemas de RPG
│   │
│   ├── utils/
│   │   ├── normalizeCamps.js  # Aplica defaults após fetch; normaliza skills por sistema; O(n×m) em cada render
│   │   ├── charCalc.js        # calcCarryMax, buildAttrs, calcAttrXpUsed, calcSkillXpUsed
│   │   ├── vaesen.js          # calcVaesenConditions, getDefaultArch, normalizeVaesenPlayer
│   │   └── __tests__/         # Vitest: charCalc.test.js + normalizeCamps.test.js + charCalc.vaesen.test.js
│   │
│   └── components/
│       ├── ui/                # Átomos sem estado de negócio
│       │   ├── PixelArt.jsx   # LIG_ART (161 pixel art SVGs) + ICON_MAP (69 Lucide) + Ico dispatcher
│       │   ├── Ico.jsx        # <Ico k="key" sz={N}/> — busca LIG_ART, fallback ICON_MAP
│       │   ├── Buttons.jsx    # EditBtn, DelBtn, KebabMenu
│       │   ├── Toast.jsx      # showToast(msg, type) imperativo + <ToastContainer/>
│       │   ├── NavBtn.jsx     # Botão de navegação lateral com estado ativo
│       │   ├── Pips.jsx       # StatusBadge (convidado/rascunho/liberada)
│       │   ├── Overlay.jsx    # Fundo escuro de modais
│       │   ├── InlineField.jsx # Campo de texto inline editável com debounce
│       │   ├── Logo.jsx       # Componente de logo SVG
│       │   └── ErrorBoundary.jsx # React Error Boundary global
│       │
│       ├── screens/           # Telas completas; recebem props de App.jsx
│       │   ├── Login.jsx          # Magic Link + senha + link de recuperação
│       │   ├── Mesas.jsx          # Grid de campanhas (Mestre / Jogador / Outras)
│       │   ├── Mesa.jsx           # Header da mesa + lista de personagens + episódios + NPCs
│       │   ├── Ficha.jsx          # Ficha do personagem (YZE e VAESEN); view/edit/upgrade
│       │   │                      # Lazy migration de avatar base64 → Storage no mount
│       │   ├── Diario.jsx         # Episódios com cenas e anotações; salva no unmount
│       │   ├── Vinculos.jsx       # Relações entre personagens + conquistas de campanha
│       │   ├── Arquivos.jsx       # Upload e download de arquivos de sessão
│       │   ├── NotasMestre.jsx    # Notas privadas do mestre por personagem
│       │   ├── NotasJogador.jsx   # Notas privadas do jogador
│       │   ├── Sobre.jsx          # Mundo, regras da casa, avisos, links da campanha
│       │   ├── Celebracao.jsx     # Tela pós-sessão: XP distribuído + opção de evolução
│       │   └── ContaSettings.jsx  # Avatar, nome, dados locais, logout
│       │
│       ├── modals/            # Formulários em sobreposição
│       │   ├── ConviteModal.jsx      # Convidar jogador por email
│       │   ├── EditCampModal.jsx     # Editar configurações da campanha
│       │   ├── EditEpisodeModal.jsx  # Editar episódio registrado
│       │   ├── NpcModal.jsx          # Criar/editar NPC simples
│       │   ├── QuickEditModal.jsx    # Edição rápida de campo inline
│       │   ├── AvatarPickerModal.jsx # Seletor de avatar pré-definido ou upload de imagem
│       │   └── ResetPasswordModal.jsx # Intercepta evento PASSWORD_RECOVERY antes de exibir o app
│       │
│       ├── wizards/           # Fluxos multi-step de criação
│       │   ├── WizardModal.jsx       # Nova campanha (sistema, preset, atributos, skills)
│       │   ├── FichaWizardYZE.jsx    # Ficha YZE (atributos, skills, gear, vínculos, história)
│       │   ├── FichaWizardVaesen.jsx # Ficha VAESEN (arquétipo, atributos fixos, souvenir, vínculos)
│       │   └── EpisodioWizard.jsx    # Registro de sessão (mood, cenas, XP, arquivos)
│       │
│       ├── notifications/
│       │   └── NotificationsPanel.jsx # Painel lateral de notifs com ações (aceitar/recusar convite, navegar)
│       │
│       └── pdf/
│           ├── FichaPDF.jsx           # Template PDF ficha YZE (@react-pdf/renderer)
│           └── FichaVaesenPDF.jsx     # Template PDF ficha VAESEN
│
├── supabase/
│   ├── migrations/            # 28 arquivos SQL (nome: YYYYMMDDNNNNNN_descricao.sql)
│   ├── functions/             # 6 Edge Functions Deno + _shared/
│   └── email-templates/       # HTML de referência para templates configurados no Dashboard
│
├── tests/
│   └── e2e/                   # auth.setup.ts + specs: smoke, mesas, invite, ficha-yze, ficha-vaesen, episodio
│
├── scripts/
│   └── download-fonts.js      # Baixa WOFF2 do Google CDN + gera public/fonts/fonts.css
│
└── .github/
    └── workflows/ci.yml       # Job 1: Vitest; Job 2: Playwright E2E (Chromium, staging Supabase)
```

---

# 5. MODELO DE DADOS & ESTADO

## 5.1 Estado Global (App.jsx — useState)

Não há Redux, Zustand ou Context API. O React Query está configurado com persister ativo (`PersistQueryClientProvider` em `main.jsx`), mas nenhum componente usa `useQuery` ou `useMutation` — o cache do React Query está vazio. O estado real são os `useState` abaixo.

| Variável | Tipo | Fonte de verdade | Persistência |
|---|---|---|---|
| `user` | `{id, email, name, avatarId}` | Supabase Auth session | `localStorage.ligalatica_user` (cold start) |
| `screen` | `string` | Navegação interna | Não persiste entre sessões |
| `camps` | `Camp[]` | Supabase campanhas + camp_players + camp_episodes | `localStorage.ligalatica_camps` |
| `camp` | `Camp \| null` | Subconjunto de `camps` (selecionado) | Não persiste |
| `char` | `Player \| null` | Subconjunto de `camp.players` (selecionado) | Não persiste |
| `modal` | `string \| null` | Controle de modal ativo | Não persiste |
| `notifications` | `Notif[]` | Supabase notifications + RT channel | `localStorage.ligalatica_notifs` |
| `resetPw` | `boolean` | Evento `PASSWORD_RECOVERY` do Supabase | Não persiste |

**[NECESSITA ESCLARECIMENTO]** — `camp` é uma cópia ou referência ao objeto dentro de `camps`? Handlers como `updCamp` fazem `setCamps(prev => prev.map(...))` e `setCamp(prev => ({...prev, ...changes}))` separadamente. Entre os dois sets, pode haver frame onde `camp` e `camps[i]` divergem.

## 5.2 Contrato de Camp (objeto local — não é a row do banco diretamente)

```typescript
// Não há definição de tipo formal no código — este contrato é inferido
interface Camp {
  id: number                   // local_id: número sequencial gerado no cliente
  title: string
  sistema: 'yze' | 'vaesen'
  status: 'ativa' | 'encerrada'
  owner_id?: string            // UUID do mestre (Supabase auth.users.id)
  ownerEmail?: string          // fallback para camps pré-sync (legado)
  _supabaseId?: number         // PK da row em campanhas (preenchido após primeiro upsert)
  _supabaseUpdatedAt?: string  // token para optimistic lock (patch_campanha)
  players: Player[]            // espelhado de camp_players via rowToPlayer
  episodes: Episode[]          // espelhado de camp_episodes via rowToEpisode; ordenado por n
  invites: Invite[]            // [NECESSITA ESCLARECIMENTO] não tem tabela relacional — vem do JSONB
  skills: string[]             // nomes de skills da campanha (configuradas pelo mestre, YZE)
  attrs: string[]              // nomes de atributos (YZE)
  attrBudget: number
  skillBudget: number
  skillAttrs: Record<skillName, attrKey>  // mapeamento skill → atributo (Vaesen)
  sobre: { mundo: string, regras: string, avisos: string, links: {label,url}[] }
  journal: Record<episodioN, string>
  playerNotes: Record<charName, string>
  xpDistributedForEp?: string  // título do último ep com XP distribuído (anti-double-award)
  config?: object
  // após rowToCamp: campos adicionais do JSONB são spread direto no objeto
}
```

## 5.3 Contrato de Player (JSONB em fichas.data)

```typescript
interface Player {
  char: string               // nome do personagem
  email: string              // email do jogador
  name: string               // nome real do jogador
  role: string               // arquétipo/classe
  status: 'convidado' | 'rascunho' | 'liberada' | 'npc'
  xp: number
  avatar?: string            // URL pública (Supabase Storage) — base64 legado migrado lazily
  avatarPath?: string        // storage path para delete futuro
  attributes: {k: string, cur: number, max: number, key: boolean}[]
  skills: {n: string, lvl: number, marcada?: boolean, arch?: boolean}[]
  gear: {n: string, b?: string, q?: number}[]
  vinculos: {who: string, tipo: string, desc: string}[]
  talents: {n: string, desc: string}[]
  bio?: string; orgulho?: string; fraqueza?: string; sonho?: string; segredo?: string
  broken: boolean; prideUsed: boolean; willpower: number
  armor?: object; carryUsed: number; carryMax: number
  _fichaId?: number          // PK fichas.id (metadata para RPCs do mestre)
  _fichaOwnerId?: string     // owner_id da ficha (para update_ficha_as_master)

  // Campos exclusivos VAESEN:
  condicoesFisicas: boolean[]  // [false,false,false,false]
  condicoesMentais: boolean[]
  souvenir: {desc: string, usadoNestaSessao: boolean}
  recursos: number; capital: number
  defeitos: string[]; revelacoes: string[]
}
```

## 5.4 Tabelas PostgreSQL

| Tabela | PK | FKs | Índices | Observações |
|---|---|---|---|---|
| `campanhas` | `id bigserial` | `owner_id → auth.users` | `(local_id, owner_id) UNIQUE` | `data JSONB`: campos livres; camp_players/episodes têm precedência na leitura |
| `camp_players` | `id bigserial` | `campanha_id → campanhas` | `(campanha_id, email) UNIQUE` | Extraída do JSONB em `20260624000003`; lida via nested select `*, camp_players(*)` |
| `camp_episodes` | `id bigserial` | `campanha_id → campanhas` | `(campanha_id, n) UNIQUE` | Extraída do JSONB na mesma migration; ordenada por `n` no `rowToCamp` |
| `fichas` | `id bigserial` | `owner_id → auth.users` | `(local_camp_id, char_name, owner_id)` | `local_camp_id TEXT` — sem FK para campanhas (fichas órfãs possíveis) |
| `invites` | `id bigserial` | `campanha_id → campanhas`, `inviter_id → auth.users` | `(campanha_id, invitee_email) UNIQUE` | `token UUID` sem TTL; `status: pendente\|aceito\|cancelado` |
| `notifications` | `id bigserial` | `user_id → auth.users` | `user_id` | RT subscription por `user_id=eq.{id}`; INSERT via RPC |
| `push_subscriptions` | `id bigserial` | `user_id → auth.users` | `(user_id, endpoint) UNIQUE` | `endpoint, p256dh, auth` do browser Web Push |
| `arquivos` | `id bigserial` | (nenhuma FK formal) | `campanha_id` | `local_camp_id TEXT` — sem FK para campanhas |
| `profiles` | `id uuid` (= auth.users.id) | `id → auth.users` | — | `name TEXT, avatar_id TEXT, email TEXT` |

## 5.5 RPCs Security Definer

Existem porque o modelo de permissões (mestre = owner de campanhas; jogador = owner de fichas) gera cross-ownership em operações legítimas bloqueadas pelo RLS padrão. Todas têm `set search_path = public`.

| RPC | Propósito | Rejeita se |
|---|---|---|
| `patch_campanha(id, patch, expected_updated_at)` | Merge JSONB atômico | `updated_at ≠ expected` → errcode `T0001` |
| `upsert_camp_episode(campanha_id, n, ...)` | Cria/atualiza episódio em `camp_episodes` | Caller não é owner da campanha |
| `delete_camp_episode(campanha_id, n)` | Remove episódio | Caller não é owner |
| `update_camp_player_xp(campanha_id, email, xp)` | Atualiza XP em `camp_players` | Caller não é owner |
| `upsert_ficha(local_camp_id, owner_id, char_name, ...)` | UPDATE→INSERT resiliente para fichas | Sem autenticação |
| `liberar_ficha_as_master(campanha_id, char_name)` | Mestre aprova ficha | Caller não é owner da campanha |
| `update_ficha_as_master(campanha_id, char_name, data)` | Mestre edita ficha de jogador | Caller não é owner da campanha |
| `join_camp_as_player(campanha_id, player_name)` | Entra na campanha como jogador | Sem convite pendente/aceito |
| `update_player_in_camp(campanha_id, char_name, status)` | Jogador atualiza próprio status | Caller sem ficha na campanha |
| `remove_player_from_camp(campanha_id, email)` | Remove jogador + cancela invite + deleta notif | Caller não é owner |
| `add_notification_for_user(email, type, ...)` | INSERT cross-user com verificação de ownership | Caller não é mestre nem jogador da campanha |
| `cancel_invite(campanha_id, invitee_email)` | Cancela convite | Caller não é owner |

---

# 6. FLUXOS DE PONTA A PONTA (End-to-End)

## Fluxo 1 — Mestre convida jogador para a mesa

```
[Mesa.jsx] Mestre clica "Convidar" → ConviteModal
[App.jsx / handleConvite()]
  1. createInvite(campanhaId, localCampId, campTitle, inviterUserId, inviteeEmail, inviterEmail)
     → INSERT invites (status='pendente') → retorna token UUID
  2. fetch → Edge Function send-invite → Resend → email com link ?invite=TOKEN
  3. Se jogador já tem conta (getUserIdByEmail):
       addNotifToDb via RPC add_notification_for_user
       → INSERT notifications (for user_id do jogador, type='convite')
       → RT entrega via postgres_changes:INSERT:notifications
  4. updCamp: adiciona {email, status:'convidado'} em camp.players (optimistic)

[Jogador] Clica no link → browser abre ligalatica.com.br?invite=TOKEN
[useAuth.processInviteToken()]
  5. acceptInviteByToken(token) → UPDATE invites SET status='aceito' → retorna invite + camp row
  6. joinCampAsPlayer(campanhaId, playerName)
     → RPC: INSERT camp_players + atualiza campanhas.updated_at
  7. setCamps: adiciona newCamp ao estado local
  8. sb.functions.invoke('send-invite-accepted') → Resend → email para o mestre
  9. addNotifToDb → INSERT notifications para o mestre (type='convite_aceito')

Tabelas alteradas: invites, camp_players, campanhas.updated_at, notifications (×2)
```

## Fluxo 2 — Mestre registra episódio e distribui XP

```
[Mesa.jsx] "Registrar sessão" → EpisodioWizard
[EpisodioWizard.jsx] Passos: mood → cenas → arquivos (upload) → XP por jogador

[App.jsx / handleSaveEpisode()]
  1. updCamp: adiciona ep em camp.episodes (optimistic)
  2. Para cada arquivo: uploadArquivo → Storage arquivos-mesa/{campId}/{uuid}-{name}
  3. useCampSync (debounce 3s) → upsertEpisode(camp._supabaseId, ep)
     → RPC upsert_camp_episode → INSERT/UPDATE camp_episodes
  4. Para XP: updatePlayerXp(camp._supabaseId, email, newXp)
     → RPC update_camp_player_xp → UPDATE camp_players.xp
  5. Para cada jogador: sendPush + addNotifToDb (type='ep_registrado')

[Jogadores online] RT subscription em campanhas detecta updated_at mudado
  → normalizeCamps + setCamps (sem passar por rowToCamp — lê JSONB diretamente)
  [NECESSITA ESCLARECIMENTO] camp_episodes não é re-lido no RT handler

Tabelas alteradas: camp_episodes, camp_players, campanhas.updated_at,
                   storage.objects (arquivos), arquivos, notifications
```

## Fluxo 3 — Jogador edita ficha e migra avatar base64

```
[Ficha.jsx] mount com char.avatar.startsWith('data:image')
  → useEffect: migrateBase64Avatar(avatar, user.id, camp._supabaseId)
     → fetch(base64) → blob → uploadCharAvatar → Storage avatares/{userId}/{campId}.jpg
     → updChar({ avatar: publicUrl, avatarPath: storagePath })
     → (debounce 2s) → upsertFicha → fichas.data.avatar = publicUrl
     → (debounce 2s) → updatePlayerInCamp → camp_players.char_name + status

[Jogador] Edita atributo (ex: Força 2→3)
  → updChar(p => ({ ...p, attributes: [...] }))
  → Ficha.jsx debounce 2s → upsertFicha(char, campId, userId)
     → RPC: UPDATE fichas SET data=... WHERE owner_id=? AND char_name=?
             ON CONFLICT → INSERT
  → updatePlayerInCamp(camp._supabaseId, char.char, char.status)
     → RPC → UPDATE camp_players

[Mestre — RT] postgres_changes:UPDATE:campanhas → mergePlayers → UI atualiza

Tabelas alteradas: fichas, camp_players, campanhas.updated_at, storage.objects (se avatar)
```

---

# 7. DEPENDÊNCIAS EXTERNAS E INTEGRAÇÕES

| Serviço | Dados trafegados | Tratamento de falha |
|---|---|---|
| **Supabase Auth** | JWT RS256, email, magic link token, refresh token | `hasSb` flag; app roda em modo demo se sem credenciais |
| **Supabase PostgREST** | JSON de campanhas, fichas, invites, notifications | Maioria: `if (error) throw error`; fallback nested select se tabelas relacionais ausentes |
| **Supabase Realtime** | `postgres_changes` payload (full row `campanhas`, row `notifications`) | Reconexão automática pelo SDK; sem circuit breaker explícito |
| **Supabase Storage** | Blobs JPEG (avatares), arquivos ≤10 MB (arquivos-mesa) | Upload falha → toast de erro; deleteAvatar silencia erros |
| **Resend** | HTML emails, destinatário, assunto | Edge Functions não têm retry; falha silenciosa no frontend |
| **VAPID / Web Push** | `{title, body, url, type}` JSON | sendPush() captura e silencia exceções — nunca quebra o fluxo |
| **Google Fonts CDN** | **[BUG ATIVO]** App.jsx injeta `@import url('fonts.googleapis.com/...')` inline (linhas 56-73). `index.html` também carrega `/fonts/fonts.css` (auto-hospedado). Duas fontes carregam em paralelo — CDN externo geralmente vence a corrida. | SW não cacheia CDN externo; offline → fonte de fallback do sistema |

---

# 8. CONFIGURAÇÃO, AMBIENTE E DEPLOY

## Inicialização local

```bash
git clone https://github.com/rsorian0/ligalatica && cd ligalatica
npm install
node scripts/download-fonts.js       # baixa WOFF2 + gera public/fonts/fonts.css (uma vez)
cp .env.example .env.local           # preencher as variáveis abaixo
npm run dev                           # http://localhost:5173
# Sem env vars: app roda em modo demo (localStorage-only, seeds IDs 1 e 2)

# Supabase local (opcional):
supabase start && supabase db push
```

## Variáveis de ambiente

| Chave | Camada | Controla |
|---|---|---|
| `VITE_SUPABASE_URL` | Frontend (bundle público) | Endpoint do projeto Supabase |
| `VITE_SUPABASE_ANON_KEY` | Frontend (bundle público) | Chave anon — exposta no bundle |
| `VITE_VAPID_PUBLIC_KEY` | Frontend (bundle público) | Chave pública VAPID para subscrição push |
| `RESEND_API_KEY` | Edge Functions (server-side) | API key Resend; nunca exposta ao browser |
| `VAPID_PRIVATE_KEY` | Edge Functions (server-side) | Chave privada VAPID |
| `APP_URL` | Edge Functions (server-side) | URL base para links nos emails |
| `SUPABASE_SERVICE_ROLE_KEY` | CI + Edge Functions admin | Acesso admin; nunca no frontend |
| `STAGING_SUPABASE_URL` | GitHub Actions secrets | URL do Supabase de staging |
| `STAGING_SUPABASE_ANON_KEY` | GitHub Actions secrets | Anon key staging |
| `STAGING_SUPABASE_SERVICE_ROLE_KEY` | GitHub Actions secrets | Service role staging |
| `STAGING_VAPID_PUBLIC_KEY` | GitHub Actions secrets | VAPID público staging |
| `TEST_USER_EMAIL` | GitHub Actions secrets | Email do usuário de teste nos E2E |

## Deploy

- **Produção:** push para `main` → Vercel build automático. **Migrações SQL não são automatizadas em produção** — devem ser aplicadas manualmente via `supabase link --project-ref ohqdiznhdxxlwsexkzig && supabase db push`.
- **Staging CI:** Playwright roda em CI contra staging (`nwivjyvbejovvvfdlyil`). Migrações de staging também são manuais — parity com prod não é garantida automaticamente.
- **Edge Functions:** `supabase functions deploy <nome>` (manual).
- **SW invalidação:** `CACHE_VERSION` em `public/sw.js` deve ser incrementado manualmente a cada deploy. Não há automação.

---

# 9. PONTOS CRÍTICOS, DÍVIDA TÉCNICA E LIMITAÇÕES ATUAIS

### D1 — App.jsx: prop drilling e God Component (crítico)

`App.jsx` tem ~1128 linhas com ~12 `useState`, múltiplos `useEffect` e todos os handlers de negócio (`updCamp`, `updChar`, `handleConvite`, `acceptInvite`, `removePlayer`, `handleSaveEpisode`, `confirmUpgrade`, `clearLocalData`). Três hooks foram extraídos (`useAuth`, `useNotifications`, `useCampSync`), mas eles não ownam estado — recebem setters como parâmetros. Não há `useCallback` ou `useMemo` nos callbacks passados para filhos — cada render de `App.jsx` recria todos os handlers.

### D2 — React Query configurado mas não utilizado

`PersistQueryClientProvider` está ativo em `main.jsx` e o persister escreve em `localStorage.ligalatica-query-cache`. Mas nenhum `useQuery` ou `useMutation` existe no código. O cache do React Query está vazio — todo o estado de dados está em `useState`. A infra foi preparada mas a migração não começou.

### D3 — Dual-source de truth entre JSONB e tabelas relacionais

`camp_players` e `camp_episodes` foram extraídas do JSONB em `20260624000003`. `rowToCamp` dá precedência às tabelas relacionais (`row.camp_players || row.data.players`). Mas o handler de Realtime em `App.jsx` recebe o payload da row `campanhas` e faz merge direto via `mergePlayers` sem passar por `rowToCamp`. Resultado: após um update de Realtime, `camp.players` pode refletir o JSONB legado, não as tabelas relacionais.

### D4 — Invites.token sem TTL

`token UUID` é gerado pelo Supabase no INSERT de `invites`. Não há campo `expires_at` nem job de limpeza. Um link de convite vazado é válido indefinidamente até ser aceito ou cancelado pelo mestre.

### D5 — Sem FK entre fichas/arquivos e campanhas

`fichas.local_camp_id` e `arquivos.local_camp_id` são `TEXT`. Não são FKs para `campanhas`. Deleção de campanha não causa CASCADE em fichas e arquivos — dados órfãos acumulam no banco.

### D6 — Google Fonts duplicado (bug ativo)

`App.jsx` linhas 56-73 injeta `@import url('fonts.googleapis.com/...')` dinamicamente. `index.html` carrega `fonts.css` com fontes auto-hospedadas. Ambos definem `@font-face` para Courier Prime e Silkscreen. O CDN externo geralmente vence — as fontes locais ficam ociosas.

### D7 — SW CACHE_VERSION manual

`const CACHE_VERSION = 6` em `public/sw.js`. Esquecer de incrementar em deploy causa stale cache indefinido nos clientes — app serve JS/CSS antigo enquanto API responde com dados novos.

### D8 — optimistic lock token em memória

`syncStateRef` em `useCampSync` armazena o token `updatedAt` por campanha. O token não sobrevive a refresh de página. Após reload, o próximo `patchCampanha` manda `expected_updated_at=null` — sem lock, equivalente a last-write-wins.

### D9 — Sem paginação

`fetchAllCampanhas`, `fetchFichas`, `fetchArquivos` não têm `limit`. `fetchNotifs` tem `limit(50)`. Para mestres com campanhas antigas e muitos episódios, o payload de `camp_episodes(*)` pode ser grande.

### D10 — normalizeCamps O(n×m) em cada update

`setCamps(prev => normalizeCamps([...]))` é chamado em todo update de camps, incluindo cada evento de Realtime. `normalizeCamps` itera sobre cada camp × cada player × cada skill. Para listas grandes, isso é CPU-bound síncrono no thread principal.

### D11 — Sem validação de schema em fichas.data

`fichas.data JSONB` aceita qualquer payload. A RPC `upsert_ficha` não valida estrutura — um cliente malicioso pode inserir campos arbitrários. Não há `CHECK` constraint no PostgreSQL nem validação na RPC.

### D12 — Sem TypeScript

Contratos de dados entre `campanhas.js` (`rowToCamp`), `normalizeCamps`, componentes e RPCs são implícitos. Nenhum type/interface formal. Regressões de schema passam invisíveis até o runtime.

### D13 — Sem rate limiting nas Edge Functions

`send-invite` pode ser chamada repetidamente pelo mestre sem throttle. Não há proteção contra abuse de Resend via frontend.

---

# 10. COBERTURA DE TESTES

## Unitários (Vitest 4.1.9)

| Arquivo | Cobertura |
|---|---|
| `utils/__tests__/charCalc.test.js` | `calcCarryMax`, `buildAttrs`, `calcAttrXpUsed`, `calcSkillXpUsed` |
| `utils/__tests__/normalizeCamps.test.js` | Defaults YZE e VAESEN; normalização de skills; `recursos=0` preservado |
| `utils/__tests__/charCalc.vaesen.test.js` | Condições VAESEN, calcEvolucao |

**Cobertura estimada: ~5% do código total.** Zero cobertura de `App.jsx`, `src/lib/*`, hooks, componentes React e Edge Functions.

## E2E (Playwright 1.61.0)

| Spec | Cobre |
|---|---|
| `auth.setup.ts` | Login global via Supabase service role (bypass Magic Link) |
| `smoke.spec.ts` | Todas as telas renderizam sem erro JS |
| `mesas.spec.ts` | Criar, editar, excluir mesa |
| `invite.spec.ts` | Enviar convite por email (criação do convite, não o aceite) |
| `ficha-yze.spec.ts` | Wizard de criação de ficha YZE |
| `ficha-vaesen.spec.ts` | Wizard de criação de ficha VAESEN |
| `episodio.spec.ts` | Registrar episódio + diário |

**Browsers em CI:** apenas Chromium. Firefox e mobile executam apenas localmente.

**Não coberto por testes automatizados:**
- Aceite de convite por link (requer dois usuários ou session switching)
- Supabase Realtime sync entre dois clientes
- Web Push (requer permission prompt real)
- Upload de arquivo e assinatura de URL
- Exportação PDF (requer @react-pdf render)
- Migração de avatar base64 → Storage
- Modo offline (SW stale-while-revalidate)
- Telas: Vinculos, Sobre, ContaSettings, Celebracao, NotasMestre, NotasJogador
- Fluxo de reset de senha (PASSWORD_RECOVERY event)
- RPCs de segurança (ownership check em add_notification_for_user, patch_campanha com conflito)

---

# 11. INSTRUÇÕES ESPECÍFICAS PARA A IA REVISORA

## Foco da Análise

**Pergunta 1 — Migração para React Query sem big-bang rewrite**

A infra do React Query (`PersistQueryClientProvider`, `queryClient`, `persister`) existe e funciona, mas nenhum `useQuery` está em uso. O estado real está em `useState` em `App.jsx`. Qual é a sequência mínima e segura para migrar `camps` para `useQuery(['campanhas', userId])`? Especificamente: como conciliar o modelo de React Query (cache invalidado por key) com o modelo atual (Realtime que entrega payloads parciais que precisam ser merged com `mergePlayers`)? Existe risco de dupla fetch ao combinar `onAuthStateChange` com `useQuery` auto-refetch?

**Pergunta 2 — Integridade entre JSONB e tabelas relacionais após Realtime**

O handler de Realtime em `App.jsx` recebe o payload da row `campanhas` e faz merge via `mergePlayers` diretamente, sem passar por `rowToCamp`. Isso significa que `camp.players` no cliente pode refletir o JSONB (antigo, potencialmente stale) em vez de `camp_players` (relacional, autoritativo). Qual é a correção mais segura: (a) re-fetch de `camp_players` no handler de Realtime quando detectar mudança de `updated_at`? (b) Configurar Realtime para disparar apenas em `camp_players` e `camp_episodes` diretamente? (c) Mover toda a serialização para o backend (view PostgreSQL ou RPC)?

**Pergunta 3 — Escalabilidade do `normalizeCamps` síncrono no thread principal**

`normalizeCamps` é O(n × m × s) onde n = campanhas, m = players por campanha, s = skills. É chamada em cada `setCamps`, incluindo cada evento de Realtime. Para um mestre com 10 campanhas, 6 players cada e 20 skills: ~1200 iterações por evento de Realtime. Qual seria o impacto real de mover `normalizeCamps` para um Web Worker? Seria mais simples memoizar com `useMemo` por `camps` identity, considerando que `setCamps` sempre cria novo array?

**Pergunta 4 — Segurança: token sem TTL e fichas sem schema**

Dois vetores de risco concretos: (a) `invites.token` UUID sem `expires_at` — um link vazado é válido para sempre. A correção mais simples seria `expires_at = NOW() + INTERVAL '72 hours'` com check na RPC `acceptInviteByToken`. Isso é suficiente ou deveria invalidar o token após uso (status 'aceito' como gate)? (b) `fichas.data JSONB` aceita qualquer payload via `upsert_ficha`. Um `CHECK (data ? 'char' AND jsonb_typeof(data->'attributes') = 'array')` no PostgreSQL seria suficiente, ou a validação deveria ser na RPC com `IF NOT (p_data ? 'char') THEN RAISE`?

**Pergunta 5 — Bug de fontes duplicadas: risco e correção segura**

`App.jsx` linhas 56-73 injeta `@import url('https://fonts.googleapis.com/...')`. `index.html` carrega `fonts.css` auto-hospedado. Remover o bloco de injeção em `App.jsx` é a correção óbvia, mas: (a) há risco de que componentes que já foram renderizados uma vez com a fonte do CDN percam o fallback se a fonte local ainda não carregou? (b) O SW precacheia `fonts.css` e os WOFF2 no `install` event — isso garante que as fontes estão disponíveis antes do primeiro render, mesmo em cold start offline? (c) Como validar que a remoção não causa FOUT (Flash of Unstyled Text) perceptível na primeira carga?
