# PROJECT_CONTEXT_FOR_AI_REVIEW.md
> Gerado para revisão arquitetural por IA. Não é documentação de onboarding humano.

---

# 1. VISÃO GERAL EXECUTIVA

Ligalatica é uma aplicação web PWA de gerenciamento de campanhas de RPG de mesa, resolvendo o problema de coordenação assíncrona entre mestres e jogadores: criação de fichas de personagem, registro de sessões/episódios, controle de XP, convites por email, upload de arquivos e notificações em tempo real. Os usuários finais são dois perfis distintos — **Mestre** (owner da campanha, acesso total) e **Jogador** (acesso restrito à própria ficha e às informações públicas da mesa). O produto está em **MVP com usuários reais em produção** (`ligalatica.com.br`), operando com Supabase como BaaS e suportando dois sistemas de RPG: YZE SRD (genérico configurável) e VAESEN RPG (regras fixas). A arquitetura foi migrada de um monolito single-file para módulos em etapas incrementais; vestígios de decisões de design do single-file ainda existem em `App.jsx`.

---

# 2. PILHA TECNOLÓGICA COMPLETA

## Frontend
| Camada | Tecnologia | Versão |
|---|---|---|
| UI Framework | React | 18.3.1 |
| Build | Vite + @vitejs/plugin-react | 5.4.2 |
| Linguagem | JavaScript (ESM, sem TypeScript) | ES2022+ |
| Estilo | CSS-in-JS inline (zero arquivo .css externo) | — |
| Fontes | Google Fonts: Courier Prime + Silkscreen | CDN |
| Ícones | LIG_ART (pixel art JSX SVG custom, 161 entradas) + lucide-react fallback | 1.18.0 |
| PDF | @react-pdf/renderer | 4.3.0 |
| Routing | SPA manual via `useState("screen")` — **sem react-router** | — |
| Query/Cache | @tanstack/react-query + persist-client | 5.101.0 |
| Offline | Service Worker (public/sw.js) — Network-First SPA, Cache-First assets | manual |

## Backend (BaaS)
| Camada | Tecnologia |
|---|---|
| Auth | Supabase Auth (Magic Link + Password) |
| Database | PostgreSQL via Supabase (PostgREST REST API) |
| Realtime | Supabase Realtime (Postgres Changes) |
| Storage | Supabase Storage (2 buckets: `avatares`, `arquivos-mesa`) |
| Edge Functions | Deno (7 funções): push-notify, send-invite, send-invite-accepted, send-welcome, send-auth-email, perf-alert, _shared |
| Email transacional | Resend (via Edge Functions) |
| Web Push | VAPID + push_subscriptions table + Edge Function push-notify |

## Infra / Pacotes
| Item | Detalhe |
|---|---|
| Package manager | npm (package-lock.json) |
| Testes unitários | Vitest 4.1.9 |
| Testes E2E | Playwright 1.61.0 |
| CI | GitHub Actions (.github/workflows/ci.yml) |
| Deploy | Vercel (inferido — sem Docker/config explícita no repo) |
| Variáveis de ambiente | `.env.local` (Vite) |

---

# 3. ARQUITETURA DE ALTO NÍVEL

## Padrão
**SPA Monolítica com BaaS** — não há servidor próprio. Toda lógica de negócio reside no frontend (React) ou em RPCs/Edge Functions do Supabase. O padrão de estado é **prop drilling centralizado**: `App.jsx` é o único componente com estado global; todos os filhos recebem dados e callbacks via props.

```
Usuário (Browser)
  │
  ├── Service Worker (sw.js)
  │     ├── Cache-First: /logo*.svg, JS/CSS com hash Vite
  │     ├── Network-First: index.html / SPA navigation
  │     └── Network-Only: *.supabase.co/*
  │
  └── React SPA (Vite bundle)
        │
        └── App.jsx  ─── estado global (useState × 15 variáveis)
              │
              ├── src/lib/supabase.js ── createClient (ou null em modo demo)
              │
              ├── src/lib/campanhas.js ── CRUD campanhas (PostgREST)
              ├── src/lib/fichas.js    ── CRUD fichas + RPCs security-definer
              ├── src/lib/arquivos.js  ── upload/download Storage
              ├── src/lib/push.js      ── Web Push + Edge Function push-notify
              ├── src/lib/notifications.js ── CRUD notifications (PostgREST)
              │
              └── Supabase (SaaS)
                    ├── Auth          → Magic Link / Password
                    ├── PostgREST     → campanhas, fichas, invites, notifications...
                    ├── Realtime      → campanhas INSERT/UPDATE (Mestre + Jogador)
                    ├── Storage       → avatares / arquivos-mesa
                    └── Edge Functions (Deno)
                          ├── send-invite          → Resend email (convite)
                          ├── send-invite-accepted → Resend email (aceite)
                          ├── send-welcome         → Resend email (boas-vindas)
                          ├── send-auth-email      → Resend email (recuperação senha)
                          ├── push-notify          → Web Push VAPID
                          └── perf-alert           → alerta de performance (pg_stat)
```

## Modo Demo
Se `VITE_SUPABASE_URL` ou `VITE_SUPABASE_ANON_KEY` forem vazias, `sb = null` e `hasSb = false`. Toda chamada às libs verifica `if (!sb) return []` antes de executar. O app opera 100% em localStorage com seeds de campanha pré-carregados (IDs 1 e 2, nunca sincronizados).

---

# 4. ESTRUTURA DE DIRETÓRIOS DETALHADA

```
ligalatica/
├── public/
│   ├── sw.js                  # Service Worker manual (não gerado por Workbox)
│   ├── favicon.svg / logo*.svg # Assets imutáveis pré-cacheados pelo SW
│   └── bimi.svg               # Logo para email BIMI
│
├── src/
│   ├── App.jsx                # Orquestrador único: todo estado global, auth, realtime, routing
│   ├── main.jsx               # Entry point React — monta <App/> + ErrorBoundary
│   │
│   ├── lib/                   # Camada de acesso a dados (Supabase SDK)
│   │   ├── supabase.js        # createClient com graceful-null se env faltam
│   │   ├── campanhas.js       # CRUD campanhas + serialização campToRow/rowToCamp + mergeCamps
│   │   ├── fichas.js          # CRUD fichas + convites + RPCs security-definer
│   │   ├── arquivos.js        # Upload/download/delete Storage (bucket arquivos-mesa)
│   │   ├── avatares.js        # Upload de avatar JPEG (bucket avatares)
│   │   ├── push.js            # Subscrição VAPID + sendPush via Edge Function
│   │   └── notifications.js   # CRUD notifications via RPC add_notification_for_user
│   │
│   ├── utils/
│   │   ├── normalizeCamps.js  # Aplica defaults a camps vindos de localStorage ou Supabase
│   │   ├── charCalc.js        # Cálculos de ficha: carryMax, buildAttrs, XP usado
│   │   └── __tests__/         # Vitest: normalizeCamps.test.js, charCalc.test.js
│   │
│   ├── constants/
│   │   ├── theme.js           # Paleta de cores (C), estilos reutilizáveis (S), fontes (BF)
│   │   ├── sistemas.js        # Metadados dos sistemas de RPG (YZE, VAESEN) + categorias de mesa
│   │   ├── scenes.js          # Mood icons, categorias de cenas, cenários disponíveis
│   │   └── vaesen.js          # Constantes do sistema VAESEN: atributos, skills, arquétipos, WIZ0/CHAR0
│   │
│   ├── hooks/
│   │   └── useMobile.js       # Detecta viewport mobile via matchMedia (breakpoint 768px)
│   │
│   └── components/
│       ├── ui/                # Átomos reutilizáveis sem estado de negócio
│       │   ├── PixelArt.jsx   # LIG_ART (161 pixel art SVG JSX) + ICON_MAP (69 Lucide) + Ico dispatcher
│       │   ├── Ico.jsx        # <Ico k="key" sz={N}/> — busca LIG_ART primeiro, ICON_MAP como fallback
│       │   ├── Buttons.jsx    # EditBtn, DelBtn, KebabMenu (menu ⋯ com confirm/danger)
│       │   ├── Toast.jsx      # showToast(msg, type) imperativo + <ToastContainer/>
│       │   ├── NavBtn.jsx     # Botão de navegação lateral com estado ativo
│       │   ├── Pips.jsx       # StatusBadge (convidado/rascunho/liberada)
│       │   ├── Overlay.jsx    # Fundo escuro de modais
│       │   ├── InlineField.jsx # Campo de texto inline editável
│       │   ├── Logo.jsx       # Componente de logo
│       │   └── ErrorBoundary.jsx # React Error Boundary global
│       │
│       ├── screens/           # Telas completas — recebem props de App.jsx
│       │   ├── Login.jsx      # Magic Link + senha + recuperação de senha
│       │   ├── Mesas.jsx      # Grid de campanhas com seções Mestre/Jogador/Outras
│       │   ├── Mesa.jsx       # Header da mesa + lista de personagens + episódios + NPCs
│       │   ├── Ficha.jsx      # Ficha do personagem (YZE e VAESEN), modo view/edit/upgrade
│       │   ├── Diario.jsx     # Diário de campanha — episódios com cenas e anotações
│       │   ├── Vinculos.jsx   # Grafo de relações + conquistas de campanha
│       │   ├── Arquivos.jsx   # Upload e download de arquivos de sessão
│       │   ├── NotasMestre.jsx # Notas privadas do mestre
│       │   ├── NotasJogador.jsx # Notas privadas do jogador
│       │   ├── Sobre.jsx      # "Sobre a mesa": mundo, regras da casa, avisos, links
│       │   ├── Celebracao.jsx # Tela pós-sessão: distribuição de XP e evolução
│       │   └── ContaSettings.jsx # Configurações de conta: avatar, nome, dados locais
│       │
│       ├── modals/            # Modais de formulário
│       │   ├── EditCampModal.jsx    # Edição de campanha existente
│       │   ├── ConviteModal.jsx     # Formulário de convite por email
│       │   ├── NpcModal.jsx         # Criação/edição de NPC simples
│       │   ├── EditEpisodeModal.jsx # Edição de episódio registrado
│       │   ├── QuickEditModal.jsx   # Edição rápida inline de campo
│       │   ├── AvatarPickerModal.jsx # Seletor de avatar pré-definido ou upload
│       │   └── ResetPasswordModal.jsx # Modal de redefinição de senha
│       │
│       ├── wizards/           # Fluxos multi-step de criação
│       │   ├── WizardModal.jsx       # Wizard de nova campanha (passo a passo)
│       │   ├── FichaWizardYZE.jsx    # Criação de ficha YZE (atributos, skills, histórico)
│       │   ├── FichaWizardVaesen.jsx # Criação de ficha VAESEN (arquétipo, atributos fixos)
│       │   └── EpisodioWizard.jsx    # Registro de sessão (mood, cenas, XP, arquivos)
│       │
│       ├── notifications/
│       │   └── NotificationsPanel.jsx # Painel lateral de notificações com ações
│       │
│       └── pdf/
│           ├── FichaPDF.jsx       # Template PDF ficha YZE (@react-pdf/renderer)
│           └── FichaVaesenPDF.jsx # Template PDF ficha VAESEN
│
├── supabase/
│   ├── migrations/            # 21 arquivos SQL incrementais (schema + RPCs + RLS)
│   └── functions/             # 7 Edge Functions Deno
│
├── tests/
│   └── e2e/                   # Playwright: auth.setup.ts + specs (mesas, convite, ficha, ep)
│
└── public/sw.js               # Service Worker (fora de src — servido diretamente)
```

---

# 5. MODELO DE DADOS & ESTADO

## Estado Global (App.jsx — useState)

| Variável | Tipo | Descrição |
|---|---|---|
| `user` | `{id, email, name, avatar}` | Usuário logado; persiste em `localStorage.ligalatica_user` |
| `screen` | `string` | Rota atual: `"login"`, `"mesas"`, `"mesa"`, `"ficha"`, `"diario"`, `"vinculos"`, `"arquivos"`, `"notas"`, `"notasjogador"`, `"sobre"`, `"conta"`, `"celebracao"` |
| `camps` | `Camp[]` | Todas as campanhas; persiste em `localStorage.ligalatica_camps` |
| `camp` | `Camp \| null` | Campanha ativa no momento |
| `char` | `Player \| null` | Personagem ativo (jogador selecionado / ficha aberta) |
| `role` | `"mestre" \| "jogador"` | **Derivado** (não é estado) — calculado de `camp.owner_id === user.id` |
| `modal` | `string \| null` | Modal ativo: `"editCamp"`, `"convite"`, `"npcFicha"`, `"ficha"`, etc. |
| `upgrade` | `object \| null` | Dados de evolução de personagem pós-sessão |
| `notifications` | `Notif[]` | Persiste em `localStorage.ligalatica_notifs` (somente locais com id >= 1000 sobrevivem ao reload) |

## Entidade Camp (armazenada como JSONB em Supabase)

A tabela `campanhas` armazena campos estruturados (`local_id`, `title`, `sistema`, `status`, `owner_id`) e todo o restante em `data JSONB`.

```
Camp {
  id: number               // local ID (número sequencial gerado no cliente)
  _supabaseId: uuid        // FK para campanhas.id (preenchido após primeiro sync)
  owner_id: uuid           // auth.users.id do mestre
  ownerEmail: string       // fallback para camps pré-sync (sem owner_id ainda)
  title: string
  sistema: "yze" | "vaesen"
  status: "ativa" | "encerrada"
  preset: string           // cenário/mundo descrito no wizard
  desc: string             // descrição curta (max 300 chars)
  sobre: {
    mundo: string
    regras: string
    avisos: string
    links: {label: string, url: string}[]
  }
  players: Player[]
  npcs: NPC[]
  episodes: Episode[]
  journal: JournalEntry[]
  invites: Invite[]
  skills: string[]         // lista de nomes de perícias configuradas pelo mestre (YZE)
  skillAttrs: {[skillName]: attrKey}
  timeline: TimelineEntry[]
  playerNotes: {[email]: string}
  xpDistributedForEp: number | null
}
```

## Entidade Player (JSONB em `fichas.data`)

```
Player {
  char: string             // nome do personagem
  email: string            // email do jogador
  name: string             // nome real do jogador
  role: string             // arquétipo/classe
  status: "convidado" | "rascunho" | "liberada" | "npc"
  xp: number
  attributes: {k: string, cur: number, max: number, key: boolean}[]
  skills: {n: string, lvl: number, marcada?: boolean, arch?: boolean}[]
  gear: {n: string, b?: string, q?: number}[]
  vinculos: {who: string, tipo: string, desc: string}[]
  avatar: string | null    // URL pública (Storage) ou base64 legado
  // [NECESSITA ESCLARECIMENTO] migração de base64 → Storage pendente (task #122)
  _fichaId: uuid           // FK fichas.id
  _fichaOwnerId: uuid      // owner_id da ficha no banco (para RPCs do mestre)

  // Campos exclusivos VAESEN:
  condicoesFisicas: boolean[4]
  condicoesMentais: boolean[4]
  souvenir: {desc: string, usadoNestaSessao: boolean}
  recursos: number
  capital: number
  defeitos: string[]
  revelacoes: string[]
  carryMax: number
}
```

## Tabelas Supabase (principais)

| Tabela | PK | FKs notáveis | Observações |
|---|---|---|---|
| `campanhas` | `id uuid` | `owner_id → auth.users` | `data JSONB` contém 90% do modelo |
| `fichas` | `id uuid` | `local_camp_id text` | **Sem FK para campanhas** — usa local_id como string; fichas órfãs possíveis |
| `invites` | `id uuid` | `campanha_id → campanhas`, `inviter_id → auth.users` | `token uuid` para aceite por link |
| `notifications` | `id uuid` | `user_id → auth.users` | RLS: somente o dono lê; INSERT via RPC security-definer |
| `push_subscriptions` | `id uuid` | `user_id → auth.users` | Unique em `(user_id, endpoint)` |
| `arquivos` | `id uuid` | — | `local_camp_id text`; sem FK para campanhas |
| `profiles` | `id uuid` | `id → auth.users` | `name`, `email`, `avatar_url` |

## RPCs Security-Definer

Existem porque o modelo de permissões (mestre é owner de campanhas; jogador é owner de fichas) gera cross-ownership em operações legítimas que o RLS padrão bloqueia.

| RPC | Motivo |
|---|---|
| `upsert_ficha` | Jogador não tem UPDATE em fichas de terceiros |
| `update_ficha_as_master` | Mestre não tem UPDATE em fichas do jogador |
| `liberar_ficha_as_master` | Mestre aprova ficha que pertence ao jogador |
| `join_camp_as_player` | Jogador escreve em campanha que não é dele |
| `update_player_in_camp` | Idem — atualiza campo `data.players` |
| `remove_player_from_camp` | Owner remove jogador + limpa dados relacionados atomicamente |
| `cancel_invite` | Owner cancela convite com cleanup de notificação |
| `add_notification_for_user` | INSERT cross-user (notif para outro user_id) |

---

# 6. FLUXOS DE PONTA A PONTA (End-to-End)

## 6.1 — Mestre convida jogador

```
1. [Mesa.jsx] Mestre clica "Convidar jogador" → setModal("convite")
2. [ConviteModal.jsx] Preenche email e confirma
3. [App.jsx] handleConvite():
   a. createInvite(campanhaId, ...) → INSERT invites → retorna token uuid
   b. fetch() → Edge Function send-invite → Resend envia email com link ?invite=<token>
   c. updCamp: adiciona {email, status:"convidado"} em camp.players
   d. upsertCampanha() → Supabase JSONB atualizado
   e. addNotifToDb({forEmail: email, type:"convite"}) via RPC
4. [Jogador] Clica no link → app detecta ?invite=<token>
5. [App.jsx] processInviteToken():
   a. acceptInviteByToken(token) → UPDATE invites SET status='aceito'
   b. joinCampAsPlayer(campanhaId) via RPC → atualiza data.players
   c. Camp mesclado no estado local
   d. sendPush(mestre) → Edge Function → VAPID
   e. addNotifToDb({forEmail: mestreEmail, type:"convite_aceito"})
```
**Tabelas:** `invites`, `campanhas` (via RPC), `notifications`

## 6.2 — Jogador cria ficha (YZE)

```
1. [Mesa.jsx] "+ Criar minha ficha" → setModal("ficha")
2. [FichaWizardYZE.jsx] Fluxo multi-step:
   - Nome + arquétipo → atributos (buildAttrs, budget de pontos)
   - Perícias (skillAttrs do mestre) → equipamento, vínculo, orgulho, fraqueza
3. [App.jsx] submitFicha(data):
   a. Monta Player com calcCarryMax(attrs)
   b. updCamp: insere player com status="rascunho"
   c. upsertCampanha() → Realtime dispara para mestre
   d. upsertFicha(player, localCampId, userId) via RPC
   e. updatePlayerInCamp(campanhaId, charName, "rascunho") via RPC
   f. sendPush(mestre) + addNotifToDb
4. [Mestre — Realtime] Recebe UPDATE → mergePlayers() → UI atualiza
5. [Mestre] "Liberar ficha" → liberarFichaAsMaster(campanhaId, charName)
   → RPC: fichas.data.status = "liberada"
   → sendPush(jogador) + addNotifToDb
```
**Tabelas:** `fichas`, `campanhas` (via RPC), `notifications`

## 6.3 — Mestre registra sessão

```
1. [Mesa.jsx] "Registrar sessão" → setEpWizard(true)
2. [EpisodioWizard.jsx] Título, número, data, mood, cenas, XP por jogador
   - Arquivos opcionais: uploadArquivo() → Storage + INSERT arquivos
3. [App.jsx] handleSaveEpisode(epData):
   a. updCamp: adiciona episode + distribui XP em players
   b. upsertCampanha() → Supabase
   c. Para cada jogador: sendPush() + addNotifToDb(type:"ep_registrado")
4. [Celebracao.jsx] Tela pós-sessão com opção de evoluir personagem
5. [Evolução] confirmUpgrade():
   a. updChar → novos atributos/skills
   b. upsertFicha() → Supabase
   c. updatePlayerInCamp() → Realtime para mestre
```
**Tabelas:** `campanhas`, `arquivos`, `notifications`, `fichas`

---

# 7. DEPENDÊNCIAS EXTERNAS E INTEGRAÇÕES

| Serviço | Dados trafegados | Tratamento de falha |
|---|---|---|
| **Supabase Auth** | email, magic link token, session JWT | `onAuthStateChange`; sem retry automático |
| **Supabase PostgREST** | Camp JSONB, fichas, invites, notifications, arquivos | `if (error) throw error` na maioria; alguns usam `console.warn + return []` |
| **Supabase Realtime** | `campanhas` INSERT/UPDATE | Reconexão automática do SDK; sem circuit breaker explícito |
| **Supabase Storage** | Blobs JPEG (avatares ≤ sem limite declarado), arquivos ≤ 10 MB | `if (error) throw error`; delete silencia erros |
| **Resend** (via Edge Functions) | HTML de email + destinatário | Sem retry na Edge Function; falha silenciosa no frontend |
| **VAPID / Web Push** | `{title, body, url, type}` | `sendPush()` captura exceções e silencia — nunca quebra o fluxo |
| **Google Fonts** | Courier Prime, Silkscreen (CDN) | Sem fallback offline — SW não cacheia fontes externas [NECESSITA ESCLARECIMENTO] |

---

# 8. CONFIGURAÇÃO, AMBIENTE E DEPLOY

## Inicialização local

```bash
npm install
cp .env.example .env.local   # preencher VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY
npm run dev                   # http://localhost:5173
# Sem Supabase: app roda em modo demo (localStorage-only, seeds ID 1 e 2)
```

## Variáveis de ambiente

| Chave | Controla |
|---|---|
| `VITE_SUPABASE_URL` | Endpoint do projeto Supabase (PostgREST, Auth, Storage, Realtime) |
| `VITE_SUPABASE_ANON_KEY` | Chave pública anon — usada no cliente browser |
| `VITE_VAPID_PUBLIC_KEY` | Chave pública VAPID para subscrição Web Push |
| `VITE_ENV` | `"local"` / `"staging"` / `"prod"` — declarado mas **não condiciona comportamento crítico** [NECESSITA ESCLARECIMENTO] |
| `SUPABASE_SERVICE_ROLE_KEY` | Apenas em Edge Functions e CI (nunca exposta ao browser) |
| `RESEND_API_KEY` | Apenas em Edge Functions — envio de email |
| `VAPID_PRIVATE_KEY` | Apenas em Edge Function push-notify |
| `PLAYWRIGHT_BASE_URL` | Override da URL base para testes E2E |
| `SUPABASE_ACCESS_TOKEN` | CI/CD — deploy de Edge Functions via CLI |

## Deploy

Sem `Dockerfile` ou `vercel.json` explícitos no repo. A presença de `vite build` + SPA pura sugere **Vercel ou Netlify**. Migrations Supabase são aplicadas manualmente via `supabase db push` ou SQL direto no Dashboard. **Não há pipeline de migrations automatizado no CI.**

---

# 9. PONTOS CRÍTICOS, DÍVIDA TÉCNICA E LIMITAÇÕES ATUAIS

### D1 — App.jsx como God Component (crítico)
`App.jsx` tem 1.304 linhas, 15+ `useState`, 8+ `useEffect` encadeados e contém funções de negócio (`submitFicha`, `handleConvite`, `confirmUpgrade`, `clearLocalData`) misturadas com lógica de render e routing SPA. Não há `useMemo`/`useCallback` nas funções passadas como props — cada render recria todos os callbacks.

### D2 — Estado de campanha em JSONB monolítico (risco de race condition)
Toda a campanha (players, episódios, NPCs, diário, convites, sobre) é serializada em uma única coluna `data JSONB`. Qualquer atualização exige upsert do objeto completo. Updates concorrentes (mestre e jogador escrevendo simultaneamente) resultam em last-write-wins silencioso. Não há versionamento otimista (`updated_at` check) nem lock.

### D3 — Sem FK entre fichas/arquivos e campanhas
`fichas.local_camp_id` e `arquivos.local_camp_id` são `TEXT`, não FKs para `campanhas.id`. Deleção de campanha não causa cascade — fichas e arquivos órfãos persistem no banco indefinidamente.

### D4 — Avatares base64 em localStorage (task #122 pendente)
Avatares criados antes da integração com Storage são strings base64 dentro do JSONB da campanha, inflando o payload de sync e podendo exceder limites de localStorage (~5 MB).

### D5 — CACHE_VERSION do Service Worker é manual
`const CACHE_VERSION = 5` em `public/sw.js` requer incremento manual a cada deploy. Esquecer causa stale cache indefinido nos clientes.

### D6 — Sem otimismo de UI com rollback
`updCamp` atualiza o estado local imediatamente (otimista), mas `upsertCampanha` pode falhar silenciosamente em alguns caminhos. Não há rollback de estado em caso de erro de rede.

### D7 — Sem paginação
`fetchArquivos`, `fetchFichas`, `fetchCampanhas` trazem todos os registros sem `limit`. Em campanhas longas, isso pode gerar queries pesadas. Exceção: `fetchNotifs` tem `limit(50)`.

### D8 — Regras de XP e sistema hardcoded
Valores de XP por sessão, custo de evolução de atributos e skills estão hardcoded nos wizards. Não são configuráveis por campanha.

### D9 — Google Fonts sem fallback offline
O Service Worker não cacheia `fonts.googleapis.com` nem `fonts.gstatic.com`. Em modo offline, Courier Prime e Silkscreen não carregam, quebrando a identidade visual.

### D10 — Push sem garantia de entrega
`sendPush()` silencia exceções. Não há fila de retry, confirmação de recebimento ou detecção de subscrição expirada. Notificações perdidas não têm rastro.

### D11 — React Query configurado mas uso incerto
`@tanstack/react-query-persist-client` está listado como dependência mas não há evidência de `QueryClientProvider` ou `useQuery` no código do app. [NECESSITA ESCLARECIMENTO: o persister está ativo? Onde é inicializado?]

### D12 — Sem TypeScript
O projeto é JavaScript puro. Contratos de dados entre camadas (ex: `Camp`, `Player`, `Episode`) são implícitos — não há types/interfaces que garantam consistência entre `normalizeCamps`, `campToRow/rowToCamp` e os componentes.

---

# 10. COBERTURA DE TESTES

## Unitários (Vitest)
| Arquivo | O que testa |
|---|---|
| `utils/__tests__/normalizeCamps.test.js` | Defaults de camp, normalização de players YZE e VAESEN, skills (~129 linhas) |
| `utils/__tests__/charCalc.test.js` | `calcCarryMax`, `buildAttrs`, `calcAttrXpUsed`, `calcSkillXpUsed` |

**Cobertura estimada: ~5%** — apenas utilitários puros. Zero cobertura de `App.jsx`, `lib/`, componentes React e Edge Functions.

## E2E (Playwright)
Cobertura declarada nos specs:
- Auth setup global (Supabase session via admin API)
- Criação de campanha
- Fluxo de convite (invite → aceite)
- Criação de ficha
- Registro de episódio

**Não cobertos:**
- Realtime sync (requer dois browsers simultâneos)
- Web Push
- Upload de arquivos
- Export PDF
- Modo demo (localStorage-only)
- Evolução de personagem pós-sessão
- Remoção de jogador
- Telas: Vinculos, Sobre, ContaSettings, Celebracao

---

# 11. INSTRUÇÕES ESPECÍFICAS PARA A IA REVISORA

## Foco da Análise

**Pergunta 1 — Decomposição do God Component**
`App.jsx` concentra auth, state, routing, realtime e lógica de negócio em 1.304 linhas com 15+ `useState`. Como decompô-lo em hooks customizados (`useAuth`, `useCampaigns`, `useRealtime`, `useNotifications`) sem quebrar o contrato de prop-drilling atual? Qual é a ordem segura de extração considerando que `camp`, `char` e `role` são derivados interdependentes que vários `useEffect` consomem?

**Pergunta 2 — Race conditions no JSONB monolítico**
Mestre e jogador podem atualizar `campanhas.data` simultaneamente (mestre registra XP enquanto jogador salva ficha). A última escrita vence silenciosamente. Qual estratégia de merge otimista — ex: campo `updated_at` + check antes do upsert, ou JSONB merge com `||` operator do PostgreSQL via RPC — poderia ser implementada sem migrar para tabelas relacionais separadas? Qual o custo de implementação vs. o risco atual?

**Pergunta 3 — Escalabilidade do modelo de dados**
Para 10.000 usuários simultâneos: (a) a coluna `data JSONB` de campanhas com arrays de players/episodes/npcs se torna gargalo de I/O? (b) Quais campos deveriam ser extraídos para tabelas próprias com maior urgência? (c) As RPCs security-definer têm overhead significativo vs. políticas RLS diretas em escala?

**Pergunta 4 — Segurança no modelo de roles**
O papel `role` (mestre/jogador) é determinado no cliente comparando `camp.owner_id === user.id`. Um usuário que manipule o localStorage pode se auto-promover localmente. As RPCs security-definer revalidam o ownership via `auth.uid()` no PostgreSQL? Existe superfície de ataque nas funções `update_ficha_as_master` e `liberar_ficha_as_master` que aceitam `p_campanha_id` como parâmetro livre — um jogador malicioso poderia passar o ID de campanha de outro mestre?

**Pergunta 5 — Offline e cache**
O Service Worker usa Network-First para HTML (correto) mas não cacheia Google Fonts. `@tanstack/react-query-persist-client` está instalado mas aparentemente não inicializado no código visível. Qual seria a estratégia mínima para que o app exiba campanhas e fichas em cache offline? O `localStorage` como único store de dados offline é suficiente ou IndexedDB seria necessário para os volumes de dados esperados?
