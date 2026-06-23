-- ═══════════════════════════════════════════════════════════════════════════════
-- Ligalatica — Fase 3: Fichas + Invites + Realtime
-- Migração: 20260619000000
-- ═══════════════════════════════════════════════════════════════════════════════

-- ─────────────────────────────────────────────────────────────────────────────
-- FICHAS
-- Fichas de personagem, vinculadas a uma campanha via local_camp_id.
-- O owner_id é o jogador dono da ficha (não o mestre da campanha).
-- ─────────────────────────────────────────────────────────────────────────────
create table if not exists public.fichas (
  id              bigserial primary key,
  local_camp_id   text        not null,   -- id local da campanha (Date.now())
  owner_id        uuid        not null references public.profiles(id) on delete cascade,
  char_name       text        not null,
  player_email    text        not null default '',
  is_npc          boolean     not null default false,
  data            jsonb       not null default '{}',
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (local_camp_id, owner_id, char_name)
);

-- Índices de fichas_local_camp_id e owner_id são criados em 20260619010000
-- (após ADD COLUMN IF NOT EXISTS local_camp_id e owner_id)

-- Trigger: atualiza updated_at automaticamente
-- set_updated_at já foi criada em 20260618000000; apenas garante o trigger na tabela
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end; $$;

drop trigger if exists fichas_updated_at on public.fichas;
create trigger fichas_updated_at
  before update on public.fichas
  for each row execute procedure public.set_updated_at();

-- RLS fichas
alter table public.fichas enable row level security;

-- Jogador acessa (lê/escreve) suas próprias fichas
create policy "fichas: jogador acessa proprias"
  on public.fichas for all
  using  (owner_id = auth.uid())
  with check (owner_id = auth.uid());

-- Mestre lê fichas de campanhas que possui
create policy "fichas: mestre le fichas da campanha"
  on public.fichas for select
  using (
    exists (
      select 1 from public.campanhas c
      where c.local_id = fichas.local_camp_id
        and c.owner_id = auth.uid()
    )
  );

-- ─────────────────────────────────────────────────────────────────────────────
-- INVITES
-- Convites de mestre para jogadores. O token é enviado por email.
-- ─────────────────────────────────────────────────────────────────────────────
create table if not exists public.invites (
  id              bigserial primary key,
  campanha_id     bigint      not null references public.campanhas(id) on delete cascade,
  local_camp_id   text        not null,
  camp_title      text        not null default '',
  inviter_id      uuid        not null references public.profiles(id) on delete cascade,
  invitee_email   text        not null,
  token           text        not null unique default encode(gen_random_bytes(32), 'hex'),
  status          text        not null default 'pendente', -- pendente | aceito | recusado
  created_at      timestamptz not null default now(),
  unique (campanha_id, invitee_email)
);

create index if not exists invites_token_idx         on public.invites(token);
create index if not exists invites_invitee_email_idx on public.invites(invitee_email);

alter table public.invites enable row level security;

-- Mestre gerencia convites das próprias campanhas
create policy "invites: mestre gerencia"
  on public.invites for all
  using  (inviter_id = auth.uid())
  with check (inviter_id = auth.uid());

-- Convidado lê seus próprios convites pelo email
create policy "invites: convidado le pelo email"
  on public.invites for select
  using (
    invitee_email = (select email from public.profiles where id = auth.uid())
  );

-- Convidado pode atualizar status do próprio convite (aceitar/recusar)
create policy "invites: convidado atualiza status"
  on public.invites for update
  using (
    invitee_email = (select email from public.profiles where id = auth.uid())
  );

-- ─────────────────────────────────────────────────────────────────────────────
-- RLS campanhas: jogadores convidados podem ler campanhas aceitas
-- ─────────────────────────────────────────────────────────────────────────────
create policy "campanhas: jogador le se convidado"
  on public.campanhas for select
  using (
    exists (
      select 1 from public.invites i
      where i.campanha_id = campanhas.id
        and i.invitee_email = (select email from public.profiles where id = auth.uid())
        and i.status = 'aceito'
    )
  );

-- ─────────────────────────────────────────────────────────────────────────────
-- REALTIME: habilita para fichas e campanhas
-- ─────────────────────────────────────────────────────────────────────────────
alter publication supabase_realtime add table public.fichas;
alter publication supabase_realtime add table public.campanhas;
alter publication supabase_realtime add table public.invites;
