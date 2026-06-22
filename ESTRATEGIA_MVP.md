# Estratégia de Implementação do MVP — Ligalatica

> **Versão:** 1.5 · **Data:** Junho 2026 · **Status:** ✅ Fases 1–4B+ concluídas · Fase 4C em andamento
>
> **Histórico:**
> - v1.0 — Estratégia inicial: Supabase + Vercel, schema, roadmap, custos, migração
> - v1.1 — Cache offline (React Query + IndexedDB), Storage RLS, lookup de email, Supabase CLI, Resend SMTP, thumbnails, modularização
> - v1.2 — Três ambientes (local/staging/prod), cache key conventions, size policy no Storage, `user_id` em convites, onboarding, `pg_stat_statements`, dual-write fallback, Service Worker base, E2E em staging, Política de Privacidade
> - v1.3 — Status real atualizado: Fases 1–3 totalmente implementadas; Fase 4A (Web Push) concluída; modularização completa (35+ arquivos); Playwright E2E configurado; IA removida do roadmap (não viável no MVP)
> - v1.4 — Fase 4B (Exportação PDF) concluída com fix de download em todos os browsers e iOS; auditoria e correção de 6 bugs visuais/crash; sistema de notificações completo (5 tipos novos); sistema de email auditado e expandido (send-invite-accepted); Supabase como única fonte de verdade (cache localStorage eliminado)
> - v1.5 — Auditoria DB↔App (3 bugs em RPCs corrigidos via migration); Auth Hook intercepta todos os emails de auth via Edge Function `send-auth-email` (Resend + template Ligalatica); modal de redefinição de senha no app; Database Webhook `send-welcome` configurado; BIMI (Yahoo/Apple Mail); confirmação de email ativada; avatar bug fix

---

## 1. Resumo Executivo

### Estado atual (Junho 2026)

O Ligalatica saiu do mockup e está em produção no Vercel com banco Supabase real. Fases 1–4B foram concluídas. A arquitetura de componentes é completamente modularizada. PDF, Web Push e o sistema de email transacional estão operacionais.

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
| 4C — Polish | 🔜 Próximo | PWA install prompt, landing page, onboarding wizard |
| 4D — Backup | 🔜 Pendente | pg_dump semanal via cron → S3 |

**Stack em uso: Supabase + Vercel + React 18 (SPA modular).**

---

## 2. Arquitetura Proposta

### 2.1 Visão Geral

```
┌─────────────────────────────────────────────────────────┐
│                     USUÁRIO (Browser)                    │
│                                                         │
│  React SPA (Vite)  ←──── Vercel CDN (Edge Network)     │
│  ├── useState (UI local)                                │
│  ├── React Query (cache + sync + optimistic updates)    │
│  ├── IndexedDB (persistência de cache offline)          │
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
│  │  campanhas · fichas · episodios · npcs             │  │
│  │  hooks · notificacoes · convites · arquivos        │  │
│  │  notas_mestre                                      │  │
│  └────────────────────────────────────────────────────┘  │
│                                                          │
│  ┌────────────────────────────────────────────────────┐  │
│  │  Storage — bucket privado: arquivos-mesa           │  │
│  │  Path: {campId}/{uuid}-{name}                      │  │
│  │  Image Transform (thumbnails sob demanda)          │  │
│  │  RLS: apenas membros da campanha · max 10 MB       │  │
│  └────────────────────────────────────────────────────┘  │
│                                                          │
│  ┌────────────────────────────────────────────────────┐  │
│  │  Edge Functions                                    │  │
│  │  • get_user_id_by_email (lookup seguro)            │  │
│  │  • send-auth-email (Auth Hook: recovery/signup/    │  │
│  │    magic link via Resend + template Ligalatica)    │  │
│  │  • send-invite (convite para mesa via Resend)      │  │
│  │  • send-welcome (boas-vindas após cadastro)        │  │
│  │  • send-invite-accepted (mestre notificado)        │  │
│  │  • push-notify (Web Push VAPID)                    │  │
│  │  • perf-alert (webhook → Discord quando query>200ms│  │
│  └────────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────┘

AMBIENTES:
  local   → supabase start (Docker local)
  staging → projeto Supabase separado  →  branch Vercel preview
  prod    → projeto Supabase principal →  branch Vercel main
```

### 2.2 Justificativa das Escolhas

| Camada | Escolha | Por quê |
|--------|---------|---------|
| **Frontend** | React SPA (manter) | Zero migração; Next.js não agrega para app 100% autenticado. |
| **Cache / Sync** | React Query + IndexedDB | Offline resilience, optimistic updates, stale-while-revalidate. |
| **Backend** | Supabase | PostgreSQL + Auth + Storage + Realtime + RLS em um produto. |
| **Email** | Supabase Auth + Resend | Remove limite de 3 magic links/min; 3 000 emails/mês grátis. |
| **Storage** | Supabase Storage | 1 GB grátis, RLS integrada, Image Transform para thumbnails. |
| **Migrations** | Supabase CLI | Schema versionado no Git, três ambientes sincronizados. |
| **Hospedagem** | Vercel | Deploy automático, CDN global, preview por PR. |

### 2.3 O que não usar no MVP

- **Next.js** — sem SEO crítico; adiciona complexidade sem ganho.
- **GraphQL** — PostgREST cobre todos os casos de uso.
- **Redis** — React Query + IndexedDB substitui o cache.
- **IA (Claude API / GPT)** — removido do roadmap; latência e custo não justificam no MVP. Pode ser revisitado em v2 se houver demanda real dos usuários.

---

## 3. Modelagem de Dados

### 3.1 Princípio

Estrutura relacional para o que é comum (IDs, relações, status, XP) + JSONB para o que varia por sistema (atributos, perícias, talentos). Todas as tabelas têm `on delete cascade` em relações dependentes — nenhum dado órfão após excluir campanha.

### 3.2 Schema PostgreSQL

```sql
-- ─── USUÁRIOS ───────────────────────────────────────────────────────────────
create table public.profiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  name       text not null,
  avatar_id  text,
  updated_at timestamptz default now()
);

-- ─── CAMPANHAS ──────────────────────────────────────────────────────────────
create table public.campanhas (
  id                      bigint generated always as identity primary key,
  owner_id                uuid not null references auth.users(id) on delete cascade,
  title                   text not null,
  desc                    text,
  sistema                 text not null check (sistema in ('yze','vaesen')),
  category                text,
  config                  jsonb not null default '{}',
  -- ex YZE:    {"attrs":["Força"],"skills":[...],"attrBudget":14,"skillBudget":10}
  -- ex VAESEN: {}
  xp_distributed_for_ep  text,   -- título do último episódio com XP distribuído (bug A4)
  created_at              timestamptz default now(),
  updated_at              timestamptz default now()
);

-- ─── FICHAS / PERSONAGENS ───────────────────────────────────────────────────
create table public.fichas (
  id              bigint generated always as identity primary key,
  campanha_id     bigint not null references public.campanhas(id) on delete cascade,
  user_id         uuid references auth.users(id) on delete set null,
  is_npc          boolean not null default false,
  char_name       text not null,
  status          text not null default 'rascunho'
                  check (status in ('rascunho','aguardando','liberada','npc')),
  xp              int not null default 0,
  sistema         text not null check (sistema in ('yze','vaesen')),
  -- campos narrativos comuns
  aparencia       text,
  bio             text,
  conceito        text,
  orgulho         text,
  fraqueza        text,
  sonho           text,
  segredo         text,
  -- campos VAESEN
  arquetipo       text,
  faixa_etaria    text,
  motivacao       text,
  trauma          text,
  segredo_sombrio text,
  recursos        int default 1,
  -- dados estruturados em JSONB
  attributes      jsonb not null default '[]',
  -- [{"k":"Força","cur":3,"max":5,"key":true}, ...]
  skills          jsonb not null default '[]',
  -- [{"n":"Combate","lvl":2,"arch":false,"marcada":false}, ...]
  talents         jsonb not null default '[]',
  gear            jsonb not null default '[]',
  vinculos        jsonb not null default '[]',
  souvenir        jsonb,
  -- estado de combate
  broken          boolean default false,
  pride_used      boolean default false,
  willpower       int default 0,
  carry_used      int default 0,
  carry_max       int default 8,
  armor           jsonb,
  created_at      timestamptz default now(),
  updated_at      timestamptz default now()
);

-- ─── CONVITES ───────────────────────────────────────────────────────────────
-- v1.2: adicionado user_id para evitar lookup repetido após cadastro
create table public.convites (
  id          bigint generated always as identity primary key,
  campanha_id bigint not null references public.campanhas(id) on delete cascade,
  email       text not null,
  user_id     uuid references auth.users(id) on delete set null,
  -- preenchido quando o convidado já tem conta, ou quando se cadastra
  accepted    boolean not null default false,
  sent_at     timestamptz default now(),
  accepted_at timestamptz,
  unique (campanha_id, email)
);

-- Trigger: preencher user_id quando novo usuário se cadastra com email convidado
create or replace function public.match_pending_invites()
returns trigger language plpgsql security definer as $$
begin
  update public.convites
  set user_id = new.id
  where email = new.email and user_id is null;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.match_pending_invites();

-- ─── EPISÓDIOS ──────────────────────────────────────────────────────────────
create table public.episodios (
  id          bigint generated always as identity primary key,
  campanha_id bigint not null references public.campanhas(id) on delete cascade,
  n           int not null,
  title       text not null,
  summary     text,
  when_played text,
  status      text default 'encerrado',
  xp          jsonb not null default '{}',
  -- {"Aldric":3, "Vera":2}
  cenas       jsonb not null default '[]',
  created_at  timestamptz default now(),
  unique (campanha_id, n)
);

-- ─── NPCs ───────────────────────────────────────────────────────────────────
create table public.npcs (
  id          bigint generated always as identity primary key,
  campanha_id bigint not null references public.campanhas(id) on delete cascade,
  nome        text not null,
  aparencia   text,
  motivacao   text,
  relacao     text,
  ficha_id    bigint references public.fichas(id) on delete set null,
  created_at  timestamptz default now()
);

-- ─── HOOKS / GANCHOS ────────────────────────────────────────────────────────
create table public.hooks (
  id          bigint generated always as identity primary key,
  campanha_id bigint not null references public.campanhas(id) on delete cascade,
  title       text not null,
  desc        text,
  status      text default 'latente'
              check (status in ('latente','ativo','resolvido')),
  created_at  timestamptz default now()
);

-- ─── NOTIFICAÇÕES ───────────────────────────────────────────────────────────
create table public.notificacoes (
  id          bigint generated always as identity primary key,
  for_user_id uuid not null references auth.users(id) on delete cascade,
  type        text not null,
  campanha_id bigint references public.campanhas(id) on delete cascade,
  char_name   text,
  message     text not null,
  read        boolean not null default false,
  created_at  timestamptz default now()
);

-- ─── ARQUIVOS ───────────────────────────────────────────────────────────────
create table public.arquivos (
  id           bigint generated always as identity primary key,
  campanha_id  bigint not null references public.campanhas(id) on delete cascade,
  episodio_id  bigint references public.episodios(id) on delete set null,
  uploader_id  uuid references auth.users(id) on delete set null,
  name         text not null,
  size         bigint,
  ftype        text,
  storage_path text not null,
  -- convenção: "{campanha_id}/{uuid}-{nome_original}"
  uploaded_at  timestamptz default now()
);

-- ─── NOTAS DO MESTRE ────────────────────────────────────────────────────────
create table public.notas_mestre (
  campanha_id bigint not null references public.campanhas(id) on delete cascade,
  char_name   text not null,
  content     text,
  updated_at  timestamptz default now(),
  primary key (campanha_id, char_name)
);

-- ─── MONITORAMENTO DE PERFORMANCE ───────────────────────────────────────────
create extension if not exists pg_stat_statements;
-- Supabase Dashboard → Database → Query Performance mostrará queries lentas.
-- Configurar alerta via Supabase Webhook → Edge Function → Discord/Slack
-- para queries acima de 200ms em produção.
```

### 3.3 Função SQL — Lookup seguro de email para convites

```sql
create or replace function public.get_user_id_by_email(p_email text)
returns uuid
language plpgsql
security definer
set search_path = public   -- previne search_path injection
as $$
declare
  v_user_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Não autorizado';
  end if;
  select id into v_user_id
  from auth.users
  where email = lower(p_email);
  return v_user_id;  -- null se usuário ainda não tem conta
end;
$$;

revoke execute on function public.get_user_id_by_email from public;
grant  execute on function public.get_user_id_by_email to authenticated;
```

### 3.4 Row Level Security (RLS)

```sql
-- Habilitar em todas as tabelas
alter table public.campanhas    enable row level security;
alter table public.fichas       enable row level security;
alter table public.convites     enable row level security;
alter table public.episodios    enable row level security;
alter table public.npcs         enable row level security;
alter table public.hooks        enable row level security;
alter table public.notificacoes enable row level security;
alter table public.arquivos     enable row level security;
alter table public.notas_mestre enable row level security;

-- campanhas: mestre gerencia as suas; jogadores veem as que participam
create policy "mestre gerencia campanha"
  on public.campanhas for all
  using (owner_id = auth.uid());

create policy "jogador vê campanha participante"
  on public.campanhas for select
  using (exists (
    select 1 from public.fichas f
    where f.campanha_id = campanhas.id
      and f.user_id = auth.uid()
      and f.status = 'liberada'
  ));

-- fichas: mestre vê todas; jogador vê a sua
create policy "mestre vê fichas da campanha"
  on public.fichas for all
  using (exists (
    select 1 from public.campanhas c
    where c.id = fichas.campanha_id and c.owner_id = auth.uid()
  ));

create policy "jogador gerencia sua ficha"
  on public.fichas for all
  using (user_id = auth.uid());

-- notificações: cada usuário vê apenas as suas
create policy "usuário vê suas notificações"
  on public.notificacoes for all
  using (for_user_id = auth.uid());

-- episódios: mestre gerencia; jogadores leem
create policy "acesso a episodios"
  on public.episodios for all
  using (exists (
    select 1 from public.campanhas c
    where c.id = episodios.campanha_id
      and (c.owner_id = auth.uid() or exists (
        select 1 from public.fichas f
        where f.campanha_id = c.id
          and f.user_id = auth.uid()
          and f.status = 'liberada'
      ))
  ));

-- npcs, hooks, notas_mestre: apenas o mestre
create policy "mestre gerencia npcs"  on public.npcs
  for all using (exists (
    select 1 from public.campanhas c where c.id = npcs.campanha_id and c.owner_id = auth.uid()
  ));
create policy "mestre gerencia hooks" on public.hooks
  for all using (exists (
    select 1 from public.campanhas c where c.id = hooks.campanha_id and c.owner_id = auth.uid()
  ));
create policy "mestre gerencia notas" on public.notas_mestre
  for all using (exists (
    select 1 from public.campanhas c where c.id = notas_mestre.campanha_id and c.owner_id = auth.uid()
  ));

-- arquivos: mestre gerencia; jogadores leem
create policy "membros leem arquivos"
  on public.arquivos for select
  using (exists (
    select 1 from public.campanhas c
    where c.id = arquivos.campanha_id
      and (c.owner_id = auth.uid() or exists (
        select 1 from public.fichas f
        where f.campanha_id = c.id and f.user_id = auth.uid() and f.status = 'liberada'
      ))
  ));
create policy "mestre gerencia arquivos"
  on public.arquivos for all
  using (exists (
    select 1 from public.campanhas c where c.id = arquivos.campanha_id and c.owner_id = auth.uid()
  ));
```

### 3.5 Storage RLS + Política de Tamanho

```sql
-- Bucket privado
insert into storage.buckets (id, name, public)
values ('arquivos-mesa', 'arquivos-mesa', false);

-- Leitura: membros da campanha (path: "{campanha_id}/...")
create policy "membros leem arquivos da campanha"
  on storage.objects for select
  using (
    bucket_id = 'arquivos-mesa'
    and auth.uid() is not null
    and (
      exists (
        select 1 from public.campanhas c
        where c.id = (split_part(name, '/', 1))::bigint
          and c.owner_id = auth.uid()
      )
      or exists (
        select 1 from public.fichas f
        where f.campanha_id = (split_part(name, '/', 1))::bigint
          and f.user_id = auth.uid()
          and f.status = 'liberada'
      )
    )
  );

-- Upload: apenas mestre + limite de 10 MB (defense in depth)
create policy "mestre faz upload — max 10MB"
  on storage.objects for insert
  with check (
    bucket_id = 'arquivos-mesa'
    and (metadata->>'size')::bigint < 10485760
    and exists (
      select 1 from public.campanhas c
      where c.id = (split_part(name, '/', 1))::bigint
        and c.owner_id = auth.uid()
    )
  );

-- Deleção: apenas mestre
create policy "mestre deleta arquivos"
  on storage.objects for delete
  using (
    bucket_id = 'arquivos-mesa'
    and exists (
      select 1 from public.campanhas c
      where c.id = (split_part(name, '/', 1))::bigint
        and c.owner_id = auth.uid()
    )
  );
```

**Thumbnails via Image Transform:**
```js
const thumbUrl = sb.storage.from('arquivos-mesa').getPublicUrl(path, {
  transform: { width: 200, height: 200, resize: 'contain' }
}).data.publicUrl
```

### 3.6 Índices

```sql
create index on public.fichas (campanha_id);
create index on public.fichas (user_id);
create index on public.episodios (campanha_id);
create index on public.notificacoes (for_user_id, read);
create index on public.arquivos (campanha_id);
create index on public.convites (email, accepted);
create index on public.npcs (campanha_id);
```

---

## 4. Roadmap Detalhado

### Fase 0 — Estabilização do mockup (✅ concluída)

Todos os bugs críticos foram corrigidos: `max:4` para atributos não-chave (C1), `carryMax` de `.max` não `.cur` (C2), merge em `saveNpc` (C3), remapeio de skills por identidade (M4), `_skillLeft` desconta recursos (M5), campos NPC em português (B4), XP persistente em Celebração (A4), editor completo VAESEN (A2), sistema obrigatório no wizard (M2).

---

### Fase 1 — Backend mínimo: Auth + CRUD + Cache (semanas 1–3)

**Entrega:** conta real, campanha persistida, ficha no banco, app resiliente em redes instáveis.

#### 1a. Três ambientes com Supabase CLI

```bash
npm install -g supabase

# Inicializar no repositório
supabase init

# Ambiente local (Docker — zero custo, zero rede)
supabase start
# → URL: http://localhost:54321  API key: anon/service_role locais

# Criar migration inicial
supabase migration new initial_schema
# Editar: supabase/migrations/TIMESTAMP_initial_schema.sql (schema da Seção 3.2)

# Aplicar local
supabase db push

# Linkar e aplicar em staging
supabase link --project-ref <staging-ref>
supabase db push --linked

# Linkar e aplicar em prod
supabase link --project-ref <prod-ref>
supabase db push --linked
```

Estrutura de branches no Git:
```
main       → deploy em prod    (Vercel + Supabase prod)
staging    → deploy em staging (Vercel preview + Supabase staging)
feature/*  → apenas local
```

Pipeline CI (GitHub Actions):
```yaml
# .github/workflows/deploy.yml
on:
  push:
    branches: [main, staging]
jobs:
  migrate:
    runs-on: ubuntu-latest
    steps:
      - uses: supabase/setup-cli@v1
      - run: supabase db push --linked
        env:
          SUPABASE_ACCESS_TOKEN: ${{ secrets.SUPABASE_TOKEN }}
          SUPABASE_DB_PASSWORD: ${{ secrets.DB_PASSWORD }}
```

#### 1b. Resend como SMTP

```
Supabase Dashboard → Authentication → Email Settings → Custom SMTP
Host: smtp.resend.com · Port: 465
Username: resend · Password: re_xxxx (API key do Resend)
Sender: noreply@ligalatica.app
```

Remove o limite de 3 magic links/minuto. Template de email personalizado com logo e CTA.

#### 1c. Instalar dependências

```bash
npm install @supabase/supabase-js @tanstack/react-query @tanstack/react-query-persist-client idb-keyval
```

`src/lib/supabase.js`:
```js
import { createClient } from '@supabase/supabase-js'
export const sb = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY
)
```

`src/lib/queryClient.js`:
```js
import { QueryClient } from '@tanstack/react-query'
import { createAsyncStoragePersister } from '@tanstack/react-query-persist-client'
import { get, set, del } from 'idb-keyval'

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5,   // 5 min antes de re-fetch em background
      gcTime:    1000 * 60 * 60,   // 1h em cache (sobrevive a reloads via IndexedDB)
    },
  },
})

// Cache persistido em IndexedDB — funciona offline e entre reloads
export const persister = createAsyncStoragePersister({
  storage: { getItem: get, setItem: set, removeItem: del },
})
```

#### 1d. Convenção de cache keys (React Query)

```js
// Padrão: ['entidade', { filtros }]
// Consistência elimina invalidações acidentais ou faltantes.

// campanhas do usuário
queryKey: ['campanhas', userId]

// fichas de uma campanha, com filtro de status opcional
queryKey: ['fichas', { campanhaId, status }]
// fichas de um jogador específico
queryKey: ['fichas', { campanhaId, userId }]

// episódios
queryKey: ['episodios', campanhaId]

// notificações (com contagem de não-lidas derivada por select)
queryKey: ['notificacoes', userId]

// arquivos de uma campanha
queryKey: ['arquivos', campanhaId]

// NPCs e hooks do mestre
queryKey: ['npcs',  campanhaId]
queryKey: ['hooks', campanhaId]
```

Para listas com potencial de crescer (episódios, arquivos), já usar `useInfiniteQuery`:
```js
const { data, fetchNextPage } = useInfiniteQuery({
  queryKey: ['episodios', campanhaId],
  queryFn: ({ pageParam = 0 }) =>
    sb.from('episodios')
      .select('*')
      .eq('campanha_id', campanhaId)
      .order('n', { ascending: false })
      .range(pageParam, pageParam + 9),   // 10 por página
  getNextPageParam: (last, all) =>
    last.length === 10 ? all.length * 10 : undefined,
})
```

#### 1e. Substituir Login por Magic Link

```jsx
async function handleLogin(e) {
  e.preventDefault()
  const { error } = await sb.auth.signInWithOtp({ email })
  if (error) { setErr(error.message); return }
  setOk('Verifique seu e-mail — o link expira em 1 hora.')
}

// Listener global
useEffect(() => {
  const { data: { subscription } } = sb.auth.onAuthStateChange((event, session) => {
    setUser(session?.user ?? null)
    if (event === 'SIGNED_IN') {
      goTo('mesas')
      maybeImportLocalStorage(session.user)
      maybeShowOnboarding(session.user)
    }
    if (event === 'SIGNED_OUT') goTo('login')
  })
  return () => subscription.unsubscribe()
}, [])
```

#### 1f. Dual-write localStorage (fallback para as primeiras 2 semanas)

Durante o período de estabilização do Supabase, manter escrita em paralelo. Se o Supabase falhar, o dado não se perde.

```js
const updateCamp = async (id, updates) => {
  // 1. Tentativa Supabase
  const { error } = await sb.from('campanhas').update(updates).eq('id', id)

  if (error) {
    // 2. Fallback local com indicador visual
    const local = JSON.parse(localStorage.getItem('ligalatica_camps') || '[]')
    const updated = local.map(c => c.id === id ? { ...c, ...updates, _pendingSync: true } : c)
    localStorage.setItem('ligalatica_camps', JSON.stringify(updated))
    showToast('Salvo localmente — será sincronizado quando a conexão voltar', 'warning')
  } else {
    // 3. Sucesso: invalidar cache
    queryClient.invalidateQueries(['campanhas'])
  }
}

// Ao voltar online: re-tentar pendentes
window.addEventListener('online', async () => {
  const local = JSON.parse(localStorage.getItem('ligalatica_camps') || '[]')
  const pending = local.filter(c => c._pendingSync)
  for (const camp of pending) {
    await sb.from('campanhas').upsert(camp)
    // remover _pendingSync após sucesso
  }
})
```

Remover a lógica de dual-write após 2 semanas de estabilidade comprovada.

#### 1g. Onboarding de primeiro uso

```js
const maybeShowOnboarding = async (user) => {
  const { data } = await sb.from('campanhas').select('id').eq('owner_id', user.id).limit(1)
  const hasLocalData = !!localStorage.getItem('ligalatica_camps')

  if (data?.length === 0 && !hasLocalData) {
    // Usuário novo sem nenhum dado: abrir wizard diretamente
    setModal('wizard')
    // Mostrar campanhas de demonstração em background (SEED)
    setShowDemo(true)
  }
}
```

**Tela de primeiro acesso:**
1. Wizard de criação de campanha abre automaticamente.
2. Em segundo plano, as campanhas SEED aparecem como "Exemplos" em modo leitura.
3. Tooltip: "Explore os exemplos ou crie sua própria campanha agora."

#### 1h. Migração de dados do localStorage

```js
async function maybeImportLocalStorage(user) {
  const raw = localStorage.getItem('ligalatica_camps')
  if (!raw) return

  const myCamps = JSON.parse(raw).filter(c => c.ownerEmail === user.email)
  if (myCamps.length === 0) return

  setPendingMigration(myCamps)  // abre modal de confirmação
}

async function importCamps(camps) {
  for (const camp of camps) {
    const { data: newCamp } = await sb.from('campanhas').insert({
      owner_id: user.id,
      title: camp.title,
      sistema: camp.sistema,
      config: {
        attrs: camp.attrs, skills: camp.skills,
        attrBudget: camp.attrBudget, skillBudget: camp.skillBudget,
      },
    }).select().single()

    for (const player of (camp.players || [])) {
      await sb.from('fichas').insert({
        campanha_id: newCamp.id,
        char_name: player.char,
        sistema: camp.sistema,
        status: player.status,
        xp: player.xp || 0,
        attributes: player.attributes || [],
        skills: player.skills || [],
      })
    }
  }
  localStorage.removeItem('ligalatica_camps')
  showToast('Dados importados com sucesso!')
  queryClient.invalidateQueries(['campanhas'])
}
```

**Esforço estimado:** 2 devs × 3 semanas = ~120h

---

### Fase 2 — Funcionalidades multiplayer (semanas 4–6)

**Entrega:** convites reais, notificações ao vivo, jogadores e mestres compartilham dados.

#### 2a. Convites (com user_id resolvido pelo trigger)

```js
const submitConvite = async (email) => {
  // Buscar user_id (pode ser null se usuário não tem conta)
  const { data: userId } = await sb.rpc('get_user_id_by_email', { p_email: email })

  // Inserir convite (trigger preenche user_id automaticamente se/quando conta criada)
  await sb.from('convites').insert({ campanha_id: camp.id, email, user_id: userId })

  if (userId) {
    // Usuário tem conta: notificação in-app imediata
    await sb.from('notificacoes').insert({
      for_user_id: userId,
      type: 'convite',
      campanha_id: camp.id,
      message: `Você foi convidado para "${camp.title}".`
    })
  } else {
    // Usuário sem conta: email de convite via Edge Function + Resend
    await sb.functions.invoke('send-invite-email', {
      body: { email, campTitle: camp.title, campId: camp.id }
    })
  }
  showToast('Convite enviado', 'info')
}
```

#### 2b. Notificações realtime

```js
useEffect(() => {
  if (!user) return
  const channel = sb.channel(`notifs-${user.id}`)
    .on('postgres_changes', {
      event: 'INSERT',
      schema: 'public',
      table: 'notificacoes',
      filter: `for_user_id=eq.${user.id}`
    }, () => queryClient.invalidateQueries(['notificacoes', user.id]))
    .subscribe()
  return () => sb.removeChannel(channel)
}, [user])
```

#### 2c. Realtime de fichas (mestre vê criações ao vivo)

```js
const channel = sb.channel(`fichas-${camp.id}`)
  .on('postgres_changes', {
    event: '*', schema: 'public', table: 'fichas',
    filter: `campanha_id=eq.${camp.id}`
  }, () => queryClient.invalidateQueries(['fichas', { campanhaId: camp.id }]))
  .subscribe()
```

**Esforço estimado:** 2 devs × 3 semanas = ~120h

---

### Fase 3 — Arquivos + Service Worker base + Testes + Polish (semanas 7–9)

**Entrega:** uploads permanentes (bug M1 resolvido), Service Worker básico, suite de testes, app monitorado.

#### 3a. Upload de arquivos

```js
const handleUpload = async (files) => {
  for (const file of Array.from(files)) {
    // Validação no frontend (defense in depth — Storage policy também valida)
    if (file.size > 10 * 1024 * 1024) {
      showToast('Arquivo muito grande (máx 10 MB)', 'warning'); continue
    }

    const path = `${camp.id}/${crypto.randomUUID()}-${file.name}`
    const { data, error } = await sb.storage.from('arquivos-mesa').upload(path, file)
    if (error) { showToast('Erro no upload', 'error'); continue }

    await sb.from('arquivos').insert({
      campanha_id: camp.id,
      name: file.name, size: file.size, ftype: file.type,
      storage_path: data.path,
    })
  }
  queryClient.invalidateQueries(['arquivos', camp.id])
}

// URL assinada para acesso (válida 1h — bucket privado)
const getFileUrl = async (path) => {
  const { data } = await sb.storage.from('arquivos-mesa').createSignedUrl(path, 3600)
  return data?.signedUrl
}
```

#### 3b. Service Worker base (preparação para Fase 4)

```js
// public/sw.js — precaching de assets estáticos
const CACHE = 'ligalatica-v1'
const PRECACHE = ['/', '/index.html', '/logo1.svg', '/logo2.svg', '/logo3.svg']

self.addEventListener('install', e =>
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(PRECACHE)))
)

self.addEventListener('fetch', e => {
  // Cache-First para assets estáticos; Network-First para API
  if (e.request.url.includes('/rest/v1/') || e.request.url.includes('/auth/')) return
  e.respondWith(
    caches.match(e.request).then(cached => cached || fetch(e.request))
  )
})
```

```js
// src/main.jsx — registrar SW
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js')
}
```

Quando a Fase 4 chegar, o SW já estará ativo e pronto para receber push payloads via VAPID.

#### 3c. Testes ✅ Concluído

**Unitários (Vitest)** — `src/utils/__tests__/`:
- `charCalc.test.js` — `calcCarryMax`, `buildAttrs`, XP budget
- `normalizeCamps.test.js` — defaults YZE e Vaesen, preservação de `recursos=0`

```bash
npm test          # Vitest (roda localmente)
npm run test:watch  # modo watch
```

**E2E (Playwright)** — `tests/e2e/`:

| Spec | Cobre |
|------|-------|
| `auth.setup.ts` | Login global via magic link (service role key) |
| `smoke.spec.ts` | Todas as telas abrem sem erro JS |
| `mesas.spec.ts` | Criar, editar, excluir mesa |
| `invite.spec.ts` | Enviar convite por email |
| `ficha-yze.spec.ts` | Wizard ficha YZE |
| `ficha-vaesen.spec.ts` | Wizard ficha Vaesen |
| `episodio.spec.ts` | Registrar episódio + diário |

```bash
npm run test:e2e           # todos os specs
npm run test:e2e:smoke     # smoke tests (mais rápido)
npm run test:e2e:ui        # modo visual interativo
```

Requer `.env.test.local` com `TEST_USER_EMAIL` e `SUPABASE_SERVICE_ROLE_KEY`. Ver `TESTING.md`.

#### 3d. Monitoramento de performance de queries

```sql
-- Ativar (já na migration inicial)
create extension if not exists pg_stat_statements;
```

```js
// Edge Function: perf-alert — disparada por pg_cron a cada hora
// Supabase Dashboard → Database → Extensions → pg_cron

select cron.schedule(
  'perf-alert-hourly',
  '0 * * * *',  -- todo início de hora
  $$
  select net.http_post(
    url := 'https://<ref>.functions.supabase.co/perf-alert',
    body := (
      select json_build_object('slow_queries',
        (select json_agg(q) from (
          select query, mean_exec_time, calls
          from pg_stat_statements
          where mean_exec_time > 200  -- ms
          order by mean_exec_time desc
          limit 5
        ) q)
      )
    )::text
  );
  $$
);
```

A Edge Function `perf-alert` posta no canal Discord/Slack da equipe quando encontra queries lentas.

#### 3e. Modularização do frontend ✅ Concluído

O monolito de ~5 000 linhas foi dividido em 35+ arquivos. Build: `✓ 1841 modules transformed`.

```
src/
├── App.jsx                        ← state + routing (~915 linhas)
├── constants/
│   ├── theme.js                   ← C, S, px, BF, VC, toNum
│   ├── vaesen.js                  ← VAESEN_ATTRS, VAESEN_SKILLS, WIZ0, CHAR0
│   ├── scenes.js                  ← SCENES, MOOD_ICON, CAT_ICON
│   └── sistemas.js                ← SISTEMA_META, MESA_CATS, SISTEMAS
├── hooks/
│   └── useMobile.js
├── components/
│   ├── ui/                        ← Toast, Logo, PixelArt, Ico, Pips, Buttons, InlineField, Overlay, NavBtn
│   ├── notifications/             ← NotificationsPanel
│   ├── modals/                    ← ConviteModal, NpcModal, QuickEditModal, EditCampModal, EditEpisodeModal, AvatarPickerModal
│   ├── wizards/                   ← WizardModal, FichaWizardYZE, FichaWizardVaesen, EpisodioWizard
│   └── screens/                   ← Login, Mesas, Mesa, Ficha, Diario, Vinculos, Arquivos, NotasJogador, NotasMestre, Celebracao, ContaSettings
├── lib/
│   ├── supabase.js
│   ├── campanhas.js
│   ├── fichas.js
│   ├── arquivos.js
│   ├── push.js                    ← Web Push (Fase 4A)
│   └── notifications.js           ← notificações persistentes (Fase 4A)
└── utils/
    ├── normalizeCamps.js
    ├── charCalc.js
    └── vaesen.js
```

**Esforço estimado:** 2 devs × 3 semanas = ~120h

---

### Fase 4 — Funcionalidades avançadas (em andamento)

#### 4A — Web Push ✅ Concluído

- VAPID keys geradas e configuradas no Supabase + `.env.local`
- Tabela `push_subscriptions` com RLS
- Edge Function `push-notify` (Deno + `npm:web-push@3.6.7`)
- SW atualizado: app aberto → `postMessage` para sininho; app fechado → notificação nativa do SO
- Notificações persistentes na tabela `notifications` + Realtime sync cross-device
- Push disparado em: convite recebido (`convite`), convite aceito (`convite_aceito`), episódio registrado (`ep_registrado`)

#### 4B — Exportação PDF ✅ Concluído

Templates PDF completos para as duas regras do sistema:

- **FichaPDF.jsx** — Ficha YZE: atributos, perícias com pips, equipamento, especialidades, campos narrativos, armadura, estado de combate
- **FichaVaesenPDF.jsx** — Ficha Vaesen: arquétipo, atributos de condição (Mente/Corpo), perícias de arquétipo, souvenir, vínculos, trauma, segredo sombrio, recursos

Três bugs críticos de download corrigidos:

1. `a.click()` sem `document.body.appendChild` → falha silenciosa no Firefox/Safari → corrigido com attach/detach no DOM
2. `URL.revokeObjectURL(url)` síncrono após `a.click()` → URL revogada antes de o browser iniciar o download → corrigido com `setTimeout(..., 1000)`
3. iOS Safari não suporta o atributo `download` em blob: URLs → corrigido com detecção `isIOS` e `window.open(url, '_blank')` como fallback

`isVaesen` agora usa `camp.sistema` como fallback para fichas criadas antes do campo `sistema` ser adicionado:
```js
const isVaesen = char?.sistema === "vaesen" || camp?.sistema === "vaesen"
const charWithCamp = { ...char, camp: camp?.title, sistema: char?.sistema || camp?.sistema }
```

#### 4B+ — Auditoria Visual e de Email ✅ Concluído

**Bugs visuais/crash corrigidos (6 total):**

| Arquivo | Bug | Fix |
|---------|-----|-----|
| `Celebracao.jsx` | `Logo` e `BF` usados sem import → crash no runtime | Adicionados imports de `theme.js` e `Logo` |
| `Diario.jsx` | `InlineField` usado sem import → crash ao mestre abrir diário | Adicionado import de `InlineField` |
| `Mesas.jsx` | Estado vazio duplo: seção "Você como Mestre" + cartão tracejado apareciam juntos com `camps.length===0` | Ternário `camps.length===0` separa os dois estados |
| `App.jsx` (sidebar) | Logout no rodapé da sidebar deixava apenas ~28px para o nome → mostrava "ROD_" | Logout removido da sidebar (disponível em Configurações); nome tem ~76px |
| `App.jsx` (mobile) | `paddingBottom:56` escondia conteúdo atrás da tab bar em iPhones com home indicator | `paddingBottom:"calc(56px + env(safe-area-inset-bottom))"` |
| `App.jsx` (convites) | Aceitar convite não notificava o mestre por email | Integrado `send-invite-accepted` no `acceptInvite` |

**Sistema de email — auditoria e expansão:**

5 fluxos de email cobertos (era 4 — faltava "convite aceito"):

| Email | Disparo | Para | Arquivo |
|-------|---------|------|---------|
| Confirmação de conta | Cadastro (Supabase Auth) | Novo usuário | Auth Hook → `send-auth-email` |
| Recuperação de senha | Reset password | Usuário | Auth Hook → `send-auth-email` |
| Boas-vindas | Webhook `auth.users INSERT` | Novo usuário | `functions/send-welcome/` |
| Convite para mesa | Mestre convida jogador sem conta | Jogador | `functions/send-invite/` |
| **Convite aceito** *(novo)* | Jogador aceita convite | **Mestre** | `functions/send-invite-accepted/` |

Inconsistência de padding nos templates HTML corrigida: `14px 18px` → `16px 20px` (agora igual ao `emailTemplate.ts` compartilhado).

#### 4B++ — Hardening DB + Auth Emails ✅ Concluído

**Auditoria DB↔App — 3 bugs em RPCs corrigidos (migration `20260622000003`):**

| RPC | Bug | Fix |
|-----|-----|-----|
| `update_ficha_as_master` | UPDATE-only: se ficha não existia (jogador sem ficha), XP era perdido silenciosamente | Adicionado fallback INSERT com `ON CONFLICT DO UPDATE` |
| `remove_player_from_camp` | Regressão em migration anterior removeu o bloco de deleção de notificação de convite | Restaurado `DELETE FROM notifications WHERE user_id = v_player_uid AND type = 'convite'` |
| `join_camp_as_player` | `updated_at` não era atualizado ao aceitar convite | Adicionado `updated_at = now()` no UPDATE de invites |

**Edge Function `send-auth-email` — Auth Hook para todos os emails de autenticação:**

Substituiu o envio padrão do Supabase (genérico) por emails com o template visual da Ligalatica via Resend. Cobre três tipos:

- `recovery` → "Redefinir senha" com CTA dourado + aviso de segurança
- `signup` / `email_change` → "Confirme seu email"
- `magiclink` → "Seu link de acesso"

Configurado como **HTTPS Auth Hook** em Authentication → Auth Hooks (plano gratuito). Deploy com `--no-verify-jwt` (requests internos do Supabase não carregam JWT de usuário).

**`ResetPasswordModal` — modal de redefinição no app:**

Ao clicar no link de recuperação, o Supabase dispara o evento `PASSWORD_RECOVERY` em `onAuthStateChange`. O app agora intercepta esse evento e abre `ResetPasswordModal` antes de dar acesso ao app — o usuário define a nova senha antes de ver qualquer tela.

**Outros itens:**

- **Avatar bug fix:** `TypeError: .catch is not a function` ao selecionar avatar — query builders do Supabase não têm `.catch()` diretamente; corrigido com `.then(()=>{}).catch(()=>{})`
- **BIMI (Yahoo Mail + Apple Mail):** DNS `_dmarc` e `default._bimi` configurados; `bimi.svg` SVG Tiny PS compliant no bucket público. Gmail requer VMC pago (~$1500/ano) — não implementado.
- **Site URL do Supabase:** corrigido de `www.ligalatica.com.br` (sem scheme) para `https://www.ligalatica.com.br` — causava redirect inválido no link de recovery.
- **Database Webhook `send_welcome`:** configurado em Integrations → Webhooks → `auth.users INSERT` → `send-welcome` Edge Function. Novo usuário recebe email de boas-vindas com os 4 primeiros passos.
- **Confirmação de email:** ativada em Authentication → Providers → Email. Usuário novo precisa confirmar o email antes de acessar o app.

#### 4C — Polish 🔜 Próximo

- `favicon.ico` e ícones PWA (`192×192`, `512×512`)
- PWA install prompt nativo (evento `beforeinstallprompt`)
- Landing page pública (sem login) com proposta de valor
- Onboarding wizard para usuário novo (sem campanhas)

#### 4D — Backup 🔜 Pendente

- `pg_dump` semanal via `pg_cron` → S3 ou Google Drive
- Retenção: 4 semanas rotativas
- Alerta no Discord em caso de falha

---

## 5. Estimativa de Custos

### 5.1 Infraestrutura mensal

| Serviço | 10 MAU | 50 MAU | 200 MAU | 1 000 MAU |
|---------|--------|--------|---------|-----------|
| Supabase Free | $0 | $0 | — | — |
| Supabase Pro | — | — | $25 | $25 |
| Supabase Storage add-on | $0 | $0 | $0 | ~$2 |
| Vercel Hobby | $0 | $0 | $0 | — |
| Vercel Pro | — | — | — | $20 |
| Resend Free (3k/mês) | $0 | $0 | $0 | — |
| Resend Starter (50k/mês) | — | — | — | $20 |
| Sentry Free | $0 | $0 | $0 | $0 |
| Domínio | $1.25 | $1.25 | $1.25 | $1.25 |
| **Total** | **$1.25** | **$1.25** | **$26.25** | **$68.25** |

> **Nota para 1 000 MAU:** com magic links de login + convites, facilmente ultrapassa 3k emails/mês. O Resend Starter ($20/mês, 50k emails) cobre essa escala com folga.

### 5.2 Plano de saída do Supabase (se custo escalar acima de US$ 200/mês)

O Supabase usa PostgreSQL padrão — zero vendor lock-in.

| Componente | Alternativa |
|------------|-------------|
| Banco | Neon (PostgreSQL serverless) ou AWS RDS |
| Storage | AWS S3 + CloudFront |
| Auth | Manter Supabase Auth (pode ser separado) ou migrar para Clerk |
| Realtime | Ably ou Pusher |

---

## 6. Ferramentas e Serviços

| Categoria | Ferramenta | Custo |
|-----------|------------|-------|
| Frontend | React + Vite (atual) | Grátis |
| Cache / Sync | React Query + IndexedDB | Grátis |
| Backend | Supabase | $0–25/mês |
| Email | Resend | Grátis |
| Hospedagem | Vercel | Grátis |
| Migrations | Supabase CLI | Grátis |
| Erros | Sentry | Grátis |
| Performance | Supabase Dashboard + Vercel Analytics | Grátis |
| Alertas | pg_cron + Edge Function → Discord | Grátis |
| CI/CD | GitHub Actions + Vercel | Grátis |
| Testes unitários | Vitest | Grátis |
| Testes E2E | Playwright (contra staging) | Grátis |
| SW base | Service Worker (Web API nativa) | Grátis |
| Domínio | Namecheap / Registro.br | ~$15/ano |

**Total mensal nos primeiros 6 meses: US$ 1,25** (apenas o domínio).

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

### 7.3 Conformidade com LGPD

1. **Base legal:** Consentimento explícito no cadastro.
2. **Minimização:** apenas email, nome e dados de jogo.
3. **Direito ao esquecimento:** "Excluir minha conta" com cascade delete.
4. **DPA:** Supabase, Resend e Vercel oferecem Data Processing Agreement.
5. **Região:** `sa-east-1` (São Paulo) — dados em território nacional.
6. **Incidentes:** notificar usuários em até 72h em caso de breach (exigência LGPD).
7. **Política de Privacidade** (em português, seções obrigatórias):
   - O que é coletado (email, nome, dados de jogo — sem dados sensíveis)
   - Como é usado (exclusivamente para o funcionamento do Ligalatica)
   - Compartilhamento com terceiros (Supabase, Resend, Vercel — todos com DPA)
   - Direitos do titular: acesso, correção, portabilidade, exclusão
   - Retenção: dados inativos por 2 anos são anonimizados
   - Contato do responsável (DPO)

   **Ferramenta:** Startup Legal BR tem gerador de política de privacidade LGPD gratuito.

### 7.4 Backups

- Supabase Free: backups diários, 7 dias de retenção.
- Supabase Pro: Point-in-Time Recovery (7 dias).
- Extra: `pg_dump` mensal via cron → Google Drive / S3.

---

## 8. Plano de Migração

### 8.1 Princípio: não destrutivo

O mockup tem usuários reais no `localStorage`. A migração:
- Não apaga dados sem confirmação explícita do usuário.
- Usa dual-write por 2 semanas como paraquedas.
- Oferece importação explícita com preview dos dados encontrados.

### 8.2 Etapas

**Etapa 1 — Modo híbrido (Fase 1, semanas 1–3)**

Supabase + localStorage em paralelo. Dual-write ativo. Usuário sem conta continua no modo local.

**Etapa 2 — Supabase como fonte primária (Fase 2)**

Dual-write removido. React Query + IndexedDB substitui cache local. `localStorage` só existe como memória de dados não migrados.

**Etapa 3 — Deprecação (Fase 3)**

Banner: "O armazenamento local será removido em 30 dias. Importe seus dados agora." Dados locais anonimizados após o prazo.

### 8.3 Seeds de demonstração

Na versão com backend, as campanhas SEED (`id=1` e `id=2`) existem no banco com `owner_id = null`. Aparecem para todos os usuários em modo leitura. Usuários novos (sem campanhas) as veem automaticamente no onboarding.

### 8.4 Checklist completo de deploy

```
Setup:
□ Criar conta Supabase e projeto em sa-east-1
□ supabase init no repositório
□ supabase migration new initial_schema
□ Aplicar schema (Seção 3.2) na migration
□ supabase db push (local)
□ Criar projeto staging e linkar
□ supabase db push --linked (staging)
□ Configurar Resend como SMTP
□ Criar bucket 'arquivos-mesa' (privado)
□ Aplicar RLS policies (Seção 3.4)
□ Aplicar Storage RLS (Seção 3.5)
□ Criar função get_user_id_by_email (Seção 3.3)
□ Criar trigger match_pending_invites
□ Ativar pg_stat_statements
□ Configurar variáveis de ambiente no Vercel (local, staging, prod)

Código:
□ Instalar @supabase/supabase-js + @tanstack/react-query
□ Criar src/lib/supabase.js e src/lib/queryClient.js
□ Substituir Login component (Magic Link)
□ Implementar hooks useCamps, useChar, useNotifs
□ Implementar dual-write com fallback localStorage
□ Implementar importFromLocalStorage + modal de confirmação
□ Implementar maybeShowOnboarding (wizard automático)
□ Implementar Service Worker base (precaching)

Testes:
□ supabase db reset --linked (staging) antes dos E2E
□ Rodar Playwright: 5 cenários críticos
□ Rodar Vitest: utils + charCalc
□ Testar RLS: jogador não vê campanha alheia
□ Testar Storage RLS: arquivo acessível só por membros
□ Testar convite: email → cadastro → trigger preenche user_id
□ Testar onboarding: novo usuário vê wizard + demos

Deploy:
□ Configurar GitHub Actions (migrate + deploy)
□ Criar branch main → Vercel prod + Supabase prod
□ Criar branch staging → Vercel preview + Supabase staging
□ Deploy em prod
□ Testar em dispositivo móvel real (iOS Safari + Android Chrome)
□ Publicar Política de Privacidade e Termos de Uso
□ Configurar Sentry com source maps do Vite
□ Configurar alerta de queries lentas (pg_cron + Discord)
```

---

## 9. Recomendações Finais

### Cronograma dos primeiros 14 dias

| Dia | Atividade |
|-----|-----------|
| 1 | Criar projeto Supabase (sa-east-1), `supabase init`, migrations, RLS |
| 1 | Configurar Resend como SMTP e testar Magic Link |
| 2 | Conectar repositório ao Vercel; criar branches main/staging |
| 2–3 | Instalar dependências; criar `src/lib/`; substituir Login component |
| 3–5 | Hooks useCamps + useChar; dual-write com fallback localStorage |
| 5–7 | Importação de dados locais + modal de confirmação |
| 7–8 | Onboarding de primeiro uso + campanhas SEED no banco |
| 8–10 | Convites reais + notificações realtime (Fase 2 começa) |
| 10–12 | Testes Vitest + Playwright em staging |
| 12–14 | Revisão com o time; validação end-to-end completa |

### Prioridade das melhorias por impacto

| Melhoria | Impacto | Status |
|----------|---------|--------|
| React Query + IndexedDB | ⭐⭐⭐ Alto — resiliência offline | ✅ Fase 1 |
| Três ambientes CLI | ⭐⭐⭐ Alto — manutenibilidade | ✅ Fase 1 |
| Dual-write fallback | ⭐⭐⭐ Alto — segurança na transição | ✅ Fase 1 |
| Convites reais + notificações realtime | ⭐⭐⭐ Alto — multiplayer | ✅ Fase 2 |
| Storage RLS + upload arquivos | ⭐⭐⭐ Alto — segurança + feature | ✅ Fase 3 |
| Service Worker + PWA base | ⭐⭐ Médio — prep push + offline | ✅ Fase 3 |
| Vitest (unitários) | ⭐⭐ Médio — qualidade | ✅ Fase 3 |
| Modularização frontend (35+ arquivos) | ⭐⭐ Médio — manutenibilidade | ✅ Fase 3 |
| Web Push end-to-end | ⭐⭐ Médio — engajamento | ✅ Fase 4A |
| Notificações persistentes cross-device | ⭐⭐ Médio — engajamento | ✅ Fase 4A |
| Playwright E2E | ⭐⭐ Médio — qualidade | ✅ Configurado |
| **Exportação PDF (YZE + Vaesen)** | ⭐⭐⭐ Alto — retenção | ✅ Fase 4B |
| **Auditoria visual/crash (6 bugs)** | ⭐⭐⭐ Alto — estabilidade | ✅ Fase 4B+ |
| **Sistema de email completo (5 fluxos)** | ⭐⭐ Médio — comunicação | ✅ Fase 4B+ |
| **Mobile safe-area (iPhone home bar)** | ⭐⭐ Médio — UX mobile | ✅ Fase 4B+ |
| **Auditoria DB↔App (3 bugs RPC)** | ⭐⭐⭐ Alto — integridade de dados | ✅ Fase 4B++ |
| **Auth Hook + send-auth-email** | ⭐⭐⭐ Alto — branding + confiança | ✅ Fase 4B++ |
| **Modal redefinição de senha** | ⭐⭐ Médio — UX auth | ✅ Fase 4B++ |
| **Webhook boas-vindas + confirmação email** | ⭐⭐ Médio — onboarding | ✅ Fase 4B++ |
| Polish / PWA install / landing | ⭐⭐ Médio — aquisição | 🔜 **4C (próximo)** |
| Onboarding wizard | ⭐⭐ Médio — retenção | 🔜 4C |
| Backup automatizado | ⭐⭐ Médio — segurança operacional | 🔜 4D |

### Frase-resumo para o time

> "O backend está no ar, os dados persistem com integridade (3 bugs de RPC corrigidos em auditoria), os convites funcionam, as notificações chegam em tempo real e em push, fichas podem ser exportadas em PDF em qualquer device — incluindo iOS — e todos os emails transacionais (cadastro, confirmação, boas-vindas, convite, redefinição de senha) chegam com o template visual da Ligalatica via Resend. O que resta é acabamento: instalar o app como PWA, criar uma landing page para novos usuários e garantir que o primeiro visitante entenda o produto em 30 segundos."

---

*Documento v1.5 — atualizado em 22 de junho de 2026.*
*Reflete o estado real da implementação após conclusão das Fases 1–4B++ (auditoria DB, Auth Hook, modal reset senha, BIMI, webhook boas-vindas). Revisitar a cada sprint.*
