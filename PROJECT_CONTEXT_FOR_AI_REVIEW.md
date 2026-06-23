# PROJECT_CONTEXT_FOR_AI_REVIEW.md
> Gerado em: 23 de junho de 2026 · Versão do projeto: v1.5 (MVP em produção)
> **Destinatário:** IA Analista de Arquitetura. Este documento é input técnico — não é tutorial.

---

## 1. VISÃO GERAL EXECUTIVA

Ligalatica é uma plataforma web SPA para gerenciamento de campanhas de RPG de mesa, resolvendo o problema de coordenação entre Mestre (Game Master) e Jogadores em sistemas Year Zero Engine (YZE) e Vaesen. Os usuários finais são grupos de 2–6 pessoas; o Mestre gerencia campanhas e aprova fichas de personagem, os Jogadores criam e evoluem seus personagens. O projeto está em produção ativa (MVP v1.5) com usuários reais, deploy contínuo via Vercel/GitHub, banco Supabase em plano Free. A arquitetura foi originalmente um monólito de arquivo único (~5.000 LOC em `ligalatica-v3.jsx`) e foi modularizada gradualmente sem reescrita total — há resíduos desta decisão em todo o codebase.

---

## 2. PILHA TECNOLÓGICA COMPLETA

### Frontend
| Item | Versão / Detalhe |
|------|-----------------|
| Linguagem | JavaScript (ES2022+, sem TypeScript) |
| Framework UI | React 18 (Hooks, sem class components) |
| Build tool | Vite 5 |
| Estilização | CSS-in-JS inline (objetos de estilo via constantes em `theme.js`) — sem Tailwind, sem CSS Modules |
| PDF Export | `@react-pdf/renderer` |
| Estado global | `useState` + `useEffect` em `App.jsx` (sem Redux/Zustand/Context API formal) |
| Gerenciador de pacotes | npm |

### Backend / BaaS
| Item | Detalhe |
|------|---------|
| BaaS | Supabase (PostgreSQL 15, RLS, Realtime via WebSocket, Storage) |
| Auth | Supabase Auth (Magic Link + Email/Senha; sem OAuth social) |
| Edge Functions | Deno (runtime Supabase) — 3 funções: `send-auth-email`, `send-welcome`, `send-invite` |
| Email delivery | Resend API |
| Push notifications | Web Push API + VAPID keys (servidor de push = Edge Function `push-notify`) |

### Infra / Deploy
| Item | Detalhe |
|------|---------|
| Hosting | Vercel (deploy automático em push para `main`) |
| CDN / Assets | Vercel Edge Network |
| Service Worker | Custom (`public/sw.js`, Cache v5), estratégia Network-First para HTML, Cache-First para assets hash |
| Banco | Supabase Free (compartilhado, sem dedicated instance) |
| CI/CD | Nenhum pipeline formal — merge direto em `main` = deploy |

---

## 3. ARQUITETURA DE ALTO NÍVEL

```
┌─────────────────────────────────────────────────────────────────┐
│                        CLIENTE (Browser)                        │
│                                                                 │
│  React SPA (App.jsx orquestra tudo)                             │
│  ├── Estado global: useState em App.jsx (camps, char, notifs)   │
│  ├── Supabase JS Client (auth + DB queries + realtime)          │
│  └── Service Worker (cache offline + push handler)              │
└────────────────┬───────────────────────────┬────────────────────┘
                 │ HTTPS/WSS                 │ HTTPS
                 ▼                           ▼
┌───────────────────────────┐   ┌────────────────────────────────┐
│     Supabase Platform     │   │         Vercel CDN             │
│                           │   │  (serve build estático)        │
│  ┌─────────────────────┐  │   └────────────────────────────────┘
│  │  PostgreSQL 15      │  │
│  │  (RLS habilitado)   │  │   ┌────────────────────────────────┐
│  │                     │  │   │       Resend API               │
│  │  Tabelas principais:│  │   │  (entrega de emails)           │
│  │  campanhas          │  │   └────────────┬───────────────────┘
│  │  fichas             │  │                │
│  │  invites            │  │   ┌────────────▼───────────────────┐
│  │  notifications      │  │   │  Supabase Edge Functions (Deno)│
│  │  profiles           │  │   │  ├── send-auth-email           │
│  │  push_subscriptions │  │   │  │   (Auth Hook — intercepta   │
│  └─────────────────────┘  │   │  │    emails do Supabase Auth) │
│                           │   │  ├── send-welcome              │
│  ┌─────────────────────┐  │   │  │   (trigger: DB Webhook)     │
│  │  Supabase Realtime  │  │   │  ├── send-invite               │
│  │  (postgres_changes) │  │   │  │   (chamada direta do app)   │
│  │  Channels:          │  │   │  └── push-notify               │
│  │  notifs-{uid}       │  │   │      (Web Push VAPID)          │
│  │  camps-{uid}        │  │   └────────────────────────────────┘
│  │  fichas:{campId}    │  │
│  │  campanhas:{campId} │  │
│  └─────────────────────┘  │
│                           │
│  ┌─────────────────────┐  │
│  │  Supabase Storage   │  │
│  │  (bucket: arquivos) │  │
│  └─────────────────────┘  │
└───────────────────────────┘
```

**Padrão arquitetural:** SPA monolítica com BaaS. Não segue Clean Architecture, MVC ou Hexagonal formalmente. `App.jsx` concentra estado, lógica de negócio, orquestração de chamadas e roteamento de telas via `useState('screen')` — sem React Router. Segurança de dados implementada via PostgreSQL RLS (Row Level Security), não na camada de aplicação.

---

## 4. ESTRUTURA DE DIRETÓRIOS DETALHADA

```
Ligalatica/
├── public/
│   ├── sw.js                    # Service Worker customizado (cache + push)
│   ├── logos/                   # Assets estáticos (Logo 1, 2, 3 — PNG)
│   └── icons/                   # Ícones PWA (192x192, 512x512)
├── src/
│   ├── App.jsx                  # Orquestrador: estado global, auth, roteamento, realtime
│   ├── constants/
│   │   ├── theme.js             # Tokens de cor (C.*), estilos base (S.*), fontes
│   │   ├── scenes.js            # Mapas de cenas e ícones de categoria
│   │   ├── sistemas.js          # Metadados de sistemas de RPG (YZE, Vaesen)
│   │   └── vaesen.js            # Listas específicas do sistema Vaesen
│   ├── hooks/
│   │   └── useMobile.js         # Hook: detecta viewport mobile (<768px)
│   ├── lib/
│   │   ├── supabase.js          # Instância singleton do Supabase Client
│   │   ├── campanhas.js         # CRUD de campanhas (fetchAllCampanhas, upsertCampanha, etc)
│   │   ├── fichas.js            # CRUD de fichas + fluxo de convites (createInvite, acceptInviteByToken, etc)
│   │   ├── arquivos.js          # Upload/download Supabase Storage
│   │   ├── notifications.js     # CRUD de notificações no banco
│   │   └── push.js              # Subscrição Web Push + envio via Edge Function
│   ├── utils/
│   │   ├── normalizeCamps.js    # Normaliza dados de campanhas (aplica defaults por sistema)
│   │   └── __tests__/
│   │       ├── normalizeCamps.test.js
│   │       └── charCalc.test.js
│   └── components/
│       ├── ui/                  # Átomos reutilizáveis (Ico, Toast, Overlay, Pips, Buttons, PixelArt)
│       ├── modals/              # Modais: EditCampModal, ResetPasswordModal, QuickEditModal
│       ├── screens/             # Telas completas (Mesas, Mesa, Ficha, Diario, Arquivos, Login, etc)
│       └── wizards/             # Fluxos multi-step (WizardModal, FichaWizardYZE, FichaWizardVaesen, EpisodioWizard)
├── supabase/
│   ├── functions/               # Edge Functions Deno
│   │   ├── send-auth-email/     # Auth Hook — email de recuperação/confirmação
│   │   ├── send-welcome/        # Email de boas-vindas pós-cadastro
│   │   ├── send-invite/         # Email de convite para mesa
│   │   ├── push-notify/         # Web Push via VAPID
│   │   └── _shared/
│   │       └── emailTemplate.ts # Template HTML compartilhado entre todas as funções de email
│   └── migrations/              # 20 migrations SQL sequenciais (20260618 → 20260622)
├── tests/e2e/                   # Specs Playwright (auth.setup, smoke, mesas, invite, ficha, episodio)
├── TESTING.md                   # Guia de testes (v2.0)
├── ESTRATEGIA_MVP.md            # Roadmap e decisões de produto (v1.5)
└── PROJECT_CONTEXT_FOR_AI_REVIEW.md
```

**Responsabilidades por pasta:**

- `src/App.jsx` — Deus-objeto do projeto. Contém: onAuthStateChange, syncCamps, syncNotifs, realtime subscriptions, e ~50 handlers de eventos de UI. É o principal candidato a refatoração.
- `src/lib/` — Camada de acesso a dados. Funções puras (sem estado) que chamam Supabase. Boa separação de responsabilidade, mas sem tratamento de erro padronizado.
- `src/components/screens/` — Componentes de tela recebem props do App.jsx. Sem estado próprio significativo além de UI local. Acoplamento alto via prop-drilling de 10–15 props por tela.
- `supabase/migrations/` — Fonte de verdade do schema. Sem ferramenta de migration down/rollback. Migrations são append-only.
- `supabase/functions/` — Stateless, sem dependências externas além do Resend. Todas deployadas com `--no-verify-jwt` (obrigatório para Auth Hook e webhooks).

---

## 5. MODELO DE DADOS & ESTADO

### Tabelas PostgreSQL principais

**`campanhas`**
```
id            bigserial PK
local_id      text UNIQUE (Date.now() gerado no cliente — PONTO CRÍTICO)
owner_id      uuid FK → profiles.id
title         text
sistema       text ('yze' | 'vaesen')
status        text ('ativa' | 'encerrada')
data          jsonb  -- bloco livre: players[], episodes[], journal[], customFields[], etc
created_at    timestamptz
updated_at    timestamptz
```
> ⚠️ Toda a lógica de negócio da campanha (jogadores, episódios, diário) vive em `data jsonb`. Não há normalização. Consultas em subestruturas de `data` não têm índices GIN.

**`fichas`**
```
id                    bigserial PK
campanha_id           bigint FK → campanhas.id  (coluna ANTIGA — legado)
local_camp_id         text NOT NULL              (coluna NOVA — usada pelo app)
owner_id              uuid FK → profiles.id
char_name             text
player_email          text
is_npc                boolean
data                  jsonb  -- todos os atributos, perícias, equipamentos, XP
created_at / updated_at timestamptz
UNIQUE (local_camp_id, owner_id, char_name)
```
> ⚠️ `campanha_id` (FK bigint) e `local_camp_id` (text) coexistem. O app usa `local_camp_id`; `campanha_id` é legado de migration inicial. A função `fn_jogador_tem_ficha` usava `campanha_id + player_id` e foi dropada na migration 20260622000004 por causar bug de visibilidade.

**`invites`**
```
id             bigserial PK
campanha_id    bigint FK → campanhas.id
local_camp_id  text
camp_title     text
inviter_id     uuid FK → profiles.id
inviter_email  text
invitee_email  text
token          text UNIQUE (hex 32 bytes)
status         text ('pendente' | 'aceito' | 'recusado' | 'cancelado')
created_at / updated_at timestamptz
UNIQUE (campanha_id, invitee_email)
```

**`notifications`**
```
id          bigserial PK
user_id     uuid FK → profiles.id
type        text ('convite' | 'convite_aceito' | 'ficha_aprovada' | 'ficha_submetida')
message     text
camp_id     bigint
camp_title  text
char_name   text
url         text  -- token de convite ou URL de ação
read        boolean
created_at  timestamptz
```

**`profiles`**
```
id         uuid PK FK → auth.users.id
email      text UNIQUE
name       text
avatar_id  int  -- índice de avatar pré-definido do USUÁRIO (não confundir com char.avatar)
```
> ⚠️ `avatar_id` referencia avatares do perfil do usuário (pixel art). `fichas.data.avatar` é base64 JPEG do personagem. São dois sistemas de avatar distintos.

**`push_subscriptions`**, **`npc_fichas`**, **`convites`** (legado), **`arquivos`** — tabelas auxiliares.

### Estado Global (App.jsx — useState)

```javascript
// Entidades principais
camps: Camp[]          // campanhas do usuário (dono + jogador com invite aceito)
camp: Camp | null      // campanha ativa
char: Character | null // personagem ativo
user: User | null      // { id, email, name, avatarId }
notifications: Notif[] // painel de notificações

// UI
screen: string         // 'login' | 'mesas' | 'mesa' | 'ficha' | 'diario' | 'arquivos' | ...
modal: string | null   // modal aberto
upgrade: UpgradeState  // estado do wizard de evolução de XP
resetPw: boolean       // modal de reset de senha
```

> Não há Context API nem biblioteca de estado. Todos os setters descem como props (`updCamp`, `updChar`, etc). Atualização de `camps` usa `setCamps(prev => ...)` com imutabilidade manual — sem Immer.

---

## 6. FLUXOS DE PONTA A PONTA

### Fluxo 1: Criar e convidar para uma mesa

1. Mestre clica "Nova Mesa" → `WizardModal` coleta título, sistema, categoria
2. `upsertCampanha(camp, user.id)` → `INSERT INTO campanhas` → retorna `_supabaseId`
3. `setCamps(prev => normalizeCamps([...prev, newCamp]))` — atualização otimista local
4. Mestre abre a mesa → clica "Convidar Jogador" → digita email
5. `createInvite(campId, email)` → `INSERT INTO invites (status='pendente')`
6. Edge Function `send-invite` chamada diretamente com `fetch()` → Resend → email HTML ao jogador
7. `addNotifToDb(maestroId, 'convite', ...)` — notificação não criada para o mestre aqui; criada para o jogador via RPC `insert_notification_for_user` (security definer, bypassa RLS cross-user)

### Fluxo 2: Jogador aceita convite

1. Jogador recebe email → clica CTA → acessa `ligalatica.com.br?invite=TOKEN`
   - **OU** vê notificação no sininho → clica "Aceitar"
2. `acceptInviteByToken(token)`:
   - `UPDATE invites SET status='aceito' WHERE token=?`
   - `SELECT * FROM campanhas WHERE id=invite.campanha_id` (RLS agora permite — invite aceito)
   - Retorna `{ invite, camp }`
3. `joinCampAsPlayer(campanha_id, playerName)` → RPC `join_camp_as_player` (security definer):
   - Valida invite status in ('aceito', 'pendente')
   - Append player object em `campanhas.data.players`
   - `UPDATE invites SET status='aceito', updated_at=now()`
4. Realtime channel `camps-{mesterId}` detecta UPDATE em campanhas → mestre vê jogador aparecer
5. Notificação 'convite_aceito' criada para o mestre via RPC
6. `setCamps(prev => normalizeCamps([...prev, newCamp]))` — jogador vê a mesa localmente

### Fluxo 3: Mestre aprova ficha do jogador

1. Jogador cria ficha via `FichaWizardYZE` ou `FichaWizardVaesen`
2. `upsertFicha(fichaData)` → RPC `upsert_ficha` (security definer):
   - `INSERT INTO fichas ... ON CONFLICT DO UPDATE`
   - `UPDATE campanhas SET data.players[email].status = 'rascunho'`
3. Notificação 'ficha_submetida' enviada ao mestre
4. Mestre abre ficha → clica "Aprovar" → `liberarFichaAsMaster(campId, charName)`:
   - RPC `liberar_ficha_as_master`:
     - `UPDATE fichas SET data.status = 'liberada'`
     - `UPDATE campanhas SET data.players[charName].status = 'liberada'`
5. Realtime `fichas:{campId}` e `campanhas:{campId}` trigam no jogador → UI atualiza sem reload
6. Notificação 'ficha_aprovada' enviada ao jogador com `campId` para navegação direta

---

## 7. DEPENDÊNCIAS EXTERNAS E INTEGRAÇÕES

| Serviço | Uso | Dados trafegados | Tratamento de falha |
|---------|-----|-----------------|---------------------|
| **Supabase Auth** | Login Magic Link + Email/Senha; Auth Hook para email customizado | Email, password hash (Supabase gerencia), token_hash | Nenhum retry explícito no cliente |
| **Supabase DB** | Fonte de verdade de todos os dados | Todas as entidades do domínio | `try/catch` com `console.warn` — sem retry, sem circuit breaker |
| **Supabase Realtime** | Push de mudanças em tempo real (campanhas, fichas, notificações) | Payloads de rows atualizadas | Reconexão automática do SDK; sem handler de disconnect explícito |
| **Supabase Storage** | Upload de arquivos de episódio (imagens, docs) | Arquivo binário; `storage_path` salvo em `campanhas.data` | Erro logado; sem retry |
| **Resend** | Envio de emails transacionais | Email do destinatário, HTML do template, assunto | Retorna HTTP 5xx para o Supabase Auth Hook (fallback para email padrão do Supabase); sem retry nas Edge Functions |
| **Web Push API** | Notificações push nativas no browser | Payload JSON com mensagem e URL | `catch` silencioso — se o push falha, notificação persiste só no banco |
| **Vercel** | Hosting e deploy contínuo | Build estático (HTML/JS/CSS) | N/A |

> Não há SDK de pagamento, analytics, feature flags ou logging estruturado (ex: Sentry, Datadog).

---

## 8. CONFIGURAÇÃO, AMBIENTE E DEPLOY

### Setup local

```bash
git clone https://github.com/rsorian0/ligalatica
cd ligalatica
npm install
cp .env.local.example .env.local  # preencher variáveis
npm run dev                        # Vite dev server em localhost:5173

# Edge Functions (requer Supabase CLI + Docker)
supabase functions serve

# Migrations
supabase db push
```

### Variáveis de ambiente (`.env.local`)

| Variável | Controla |
|----------|---------|
| `VITE_SUPABASE_URL` | URL do projeto Supabase (ex: `https://xyz.supabase.co`) |
| `VITE_SUPABASE_ANON_KEY` | Chave pública para Supabase Client no browser |
| `VITE_VAPID_PUBLIC_KEY` | Chave pública VAPID para Web Push subscription |

### Variáveis de ambiente (Supabase Edge Functions — Dashboard)

| Variável | Controla |
|----------|---------|
| `RESEND_API_KEY` | Autenticação na API do Resend |
| `SUPABASE_URL` | URL do projeto (disponível automaticamente nas Edge Functions) |
| `SUPABASE_SERVICE_ROLE_KEY` | Chave de serviço (Database Webhook Authorization header) |
| `VAPID_PRIVATE_KEY` | Chave privada VAPID para assinar pushes |

### Deploy

- Push para `main` → Vercel detecta e executa `npm run build` (Vite) → deploy automático (~1–2 min)
- Migrations: manuais via `supabase db push` ou SQL Editor no Dashboard
- Edge Functions: manuais via `supabase functions deploy <nome> --no-verify-jwt`
- **Não há staging environment** — todo push vai direto para produção

---

## 9. PONTOS CRÍTICOS, DÍVIDA TÉCNICA E LIMITAÇÕES ATUAIS

### Críticos (risco de dado / segurança)

1. **`local_id` gerado no cliente via `Date.now()`**: Identificador primário de campanhas é um timestamp JavaScript. Colisões são improváveis mas possíveis em criação simultânea. Não é UUID. Usado como FK textual em `fichas.local_camp_id` e em filtros de realtime.

2. **Dados de campanha inteiramente em JSONB (`campanhas.data`)**: `players[]`, `episodes[]`, `journal[]` são arrays dentro de um campo livre. Não há validação de schema na escrita (qualquer objeto malformado é aceito). Não há índices GIN neste campo — queries em subelementos fazem seq scan.

3. **Dois sistemas de avatar desconexos**: `profiles.avatar_id` (int, referencia sprite pré-definido) e `fichas.data.avatar` (base64 JPEG ~150–250KB). O avatar da ficha está dentro do JSONB da ficha, não em Storage. Fichas com foto consomem significativamente mais espaço no banco.

4. **App.jsx com ~600–800 LOC de handlers misturados**: Autenticação, sincronização, realtime, lógica de negócio (XP, convites, aprovação de ficha) e navegação coexistem no mesmo componente. Testabilidade próxima de zero.

5. **Schema de fichas com coluna dupla legada**: `fichas.campanha_id` (bigint, legado) e `fichas.local_camp_id` (text, atual). A função `fn_jogador_tem_ficha` que causou o bug de visibilidade de campanha com invite pendente foi dropada em vez de corrigida.

6. **Sem validação de entrada no frontend**: Campos de texto aceitam qualquer string. Sem sanitização de XSS para conteúdo renderizado (notas do mestre, diário, aparência do personagem) — conteúdo é renderizado como texto, não como HTML, então risco é baixo mas não auditado.

### Performance

7. **Sem paginação em nenhuma query**: `fetchAllCampanhas()` retorna todas as campanhas do usuário. `fetchFichas()` retorna todas as fichas da campanha. Escalará mal acima de ~50 campanhas/usuário ou ~20 fichas/campanha.

8. **Base64 JPEG no banco**: Fotos de ficha (800x800, ~150–250KB em base64 ≈ ~200–330KB de texto) armazenadas em `fichas.data.avatar` dentro de JSONB. Uma campanha com 5 jogadores com fotos adiciona ~1.5MB ao payload de sincronização.

9. **Prop drilling de 10–15 props por tela**: Toda tela recebe handlers do App.jsx. Mudanças na assinatura de uma função exigem alteração em múltiplos pontos.

### Dívida técnica

10. **Sem ambiente de staging**: Deploys vão direto para produção. Sem feature flags.

11. **Migrations sem rollback**: `supabase db push` é irreversível — não há `down migrations`. Erros em produção requerem migration manual de correção.

12. **Edge Functions sem testes automatizados**: Nenhuma cobertura de teste para funções de email ou push.

13. **Service Worker versão manual**: `CACHE_VERSION` em `sw.js` precisa ser incrementado manualmente a cada deploy para invalidar cache. Já causou problema de versão stale em produção.

14. **[NECESSITA ESCLARECIMENTO]** `convites` (tabela inicial do schema) vs `invites` (tabela do sistema atual): há duas tabelas de convite no schema — `convites` (legado, com campo `accepted boolean`) e `invites` (atual, com campo `status text`). O app usa apenas `invites`. A tabela `convites` pode ser legado não utilizado ou ter alguma função desconhecida.

15. **[NECESSITA ESCLARECIMENTO]** `npc_fichas` separado de `fichas`: NPCs têm tabela própria (`npc_fichas`) com `owner_id` = mestre, mas também fichas regulares com `is_npc = true`. Há duplicação de conceito.

---

## 10. COBERTURA DE TESTES

### Ferramentas

| Ferramenta | Uso |
|-----------|-----|
| Vitest | Testes unitários (funções puras) |
| Playwright | Testes E2E (browser real contra Supabase de staging — atualmente aponta para produção) |

### Cobertura estimada

| Camada | Cobertura | O que é testado |
|--------|-----------|----------------|
| Unitário (Vitest) | ~5% do total | `normalizeCamps.js`, `charCalc` — funções puras de cálculo |
| E2E (Playwright) | Specs criados, **não rodando em CI** | Login, criação de mesa, convite, ficha YZE/Vaesen, episódio |
| Edge Functions | 0% | Nenhum teste automatizado |
| RLS / Migrations | 0% | Sem testes de policy SQL |
| Componentes React | 0% | Sem React Testing Library ou similar |

### O que NÃO é testado

- Toda a lógica em `App.jsx` (handlers, sincronização, realtime)
- Fluxo de recuperação de senha (Auth Hook)
- Upload de arquivos (Storage)
- Web Push (subscrição + envio)
- Comportamento offline (Service Worker)
- RLS policies (isolamento entre usuários)

---

## 11. INSTRUÇÕES ESPECÍFICAS PARA A IA REVISORA

### Foco da Análise

**Pergunta 1 — Modelagem de dados:**
O campo `campanhas.data` (JSONB livre) armazena arrays de jogadores, episódios e diário sem schema. Isso elimina a possibilidade de queries eficientes, integridade referencial e RLS granular por episódio. Qual seria o custo/benefício de normalizar estas entidades em tabelas próprias (`players`, `episodes`, `journal_entries`) considerando que o app já usa Supabase Realtime que se baseia em `postgres_changes` por tabela? Existe uma estratégia de migração incremental sem downtime para os dados existentes?

**Pergunta 2 — Arquitetura de estado:**
`App.jsx` é um deus-objeto com ~800 LOC, concentrando auth, realtime, estado global e lógica de negócio. Qual padrão recomendaria para extrair este estado sem introduzir complexidade excessiva em um projeto de 1 desenvolvedor? (Context API + useReducer? Zustand? Jotai?) Considere que não há TypeScript e que o acoplamento atual via prop-drilling já é um problema.

**Pergunta 3 — Segurança de RLS e `local_id`:**
O identificador primário de campanhas no cliente é `Date.now()` (timestamp). Este valor é usado como `local_id` (text) e como filtro em subscriptions realtime (`local_id=eq.${camp.id}`). Um usuário malicioso poderia manipular este valor para colidir com a campanha de outro usuário? As policies RLS atuais (`owner_id = auth.uid()`) protegem contra esta colisão ou há uma janela de exploração no upsert?

**Pergunta 4 — Performance com crescimento de dados:**
Com o modelo atual (fichas com avatar base64 em JSONB, campanhas com todos os dados em `data`), qual seria o comportamento esperado para um usuário com 20 campanhas, cada uma com 5 jogadores com foto (800x800 JPEG)? Qual o payload aproximado em bytes por `fetchAllCampanhas()`? Quais são as 3 mudanças de maior impacto para reduzir este payload sem reescrita total?

**Pergunta 5 — Estratégia de testes com arquitetura atual:**
Dado que `App.jsx` mistura I/O (Supabase, fetch), estado e renderização, qual abordagem pragmática de testes permitiria cobrir os fluxos críticos (aceite de convite, aprovação de ficha, distribuição de XP) sem um refactor prévio completo? Considere mock de módulos Vitest + MSW vs. expansão dos specs Playwright existentes.
