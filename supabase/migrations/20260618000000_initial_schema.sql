-- ═══════════════════════════════════════════════════════════════════════════════
-- Liga Galáctica — Schema Inicial
-- Migração: 20260618000000
-- ═══════════════════════════════════════════════════════════════════════════════

-- Extensões
create extension if not exists "uuid-ossp";
create extension if not exists "pg_stat_statements";

-- ─────────────────────────────────────────────────────────────────────────────
-- PROFILES
-- Criado automaticamente via trigger quando auth.users recebe novo usuário
-- ─────────────────────────────────────────────────────────────────────────────
create table public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  email       text not null unique,
  name        text not null default '',
  avatar_id   text,                        -- referência ao avatar escolhido (ex: "av1")
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- Trigger: cria profile automaticamente no signup
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer as $$
begin
  insert into public.profiles (id, email, name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'name', split_part(new.email,'@',1))
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- RLS: profiles
alter table public.profiles enable row level security;
create policy "profiles: leitura pública"   on public.profiles for select using (true);
create policy "profiles: dono edita"        on public.profiles for update using (auth.uid() = id);

-- ─────────────────────────────────────────────────────────────────────────────
-- CAMPANHAS
-- ─────────────────────────────────────────────────────────────────────────────
create table public.campanhas (
  id          bigserial primary key,
  local_id    text,                         -- id local (Date.now()) para reconciliação
  owner_id    uuid not null references public.profiles(id) on delete cascade,
  title       text not null,
  sistema     text not null default 'yze',  -- 'yze' | 'vaesen'
  status      text not null default 'ativa',
  data        jsonb not null default '{}',  -- campos livres da campanha (timeline, episodios, journal, etc.)
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index campanhas_owner_id_idx on public.campanhas(owner_id);
create index campanhas_local_id_idx on public.campanhas(local_id) where local_id is not null;

-- RLS: campanhas (policies sem dependência cross-table primeiro)
alter table public.campanhas enable row level security;

create policy "campanhas: mestre lê as suas"
  on public.campanhas for select
  using (owner_id = auth.uid());

create policy "campanhas: mestre cria"
  on public.campanhas for insert
  with check (owner_id = auth.uid());

create policy "campanhas: mestre edita"
  on public.campanhas for update
  using (owner_id = auth.uid());

create policy "campanhas: mestre deleta"
  on public.campanhas for delete
  using (owner_id = auth.uid());

-- NOTA: "campanhas: jogador lê onde participa" é criada após a tabela fichas (dependência)

-- ─────────────────────────────────────────────────────────────────────────────
-- FICHAS (personagens dos jogadores)
-- ─────────────────────────────────────────────────────────────────────────────
create table public.fichas (
  id           bigserial primary key,
  campanha_id  bigint not null references public.campanhas(id) on delete cascade,
  player_id    uuid not null references public.profiles(id) on delete cascade,
  char_name    text not null default '',
  data         jsonb not null default '{}',  -- todos os campos do personagem
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (campanha_id, player_id)
);

create index fichas_campanha_id_idx on public.fichas(campanha_id);
create index fichas_player_id_idx   on public.fichas(player_id);

-- Policy cross-table adicionada aqui (fichas já existe)
create policy "campanhas: jogador lê onde participa"
  on public.campanhas for select
  using (
    exists (
      select 1 from public.fichas f
      where f.campanha_id = campanhas.id
        and f.player_id = auth.uid()
    )
  );

-- RLS: fichas
alter table public.fichas enable row level security;

create policy "fichas: jogador lê a sua"
  on public.fichas for select
  using (player_id = auth.uid());

create policy "fichas: mestre lê da campanha"
  on public.fichas for select
  using (
    exists (
      select 1 from public.campanhas c
      where c.id = fichas.campanha_id
        and c.owner_id = auth.uid()
    )
  );

create policy "fichas: jogador cria a sua"
  on public.fichas for insert
  with check (player_id = auth.uid());

create policy "fichas: jogador edita a sua"
  on public.fichas for update
  using (player_id = auth.uid());

create policy "fichas: mestre edita da campanha"
  on public.fichas for update
  using (
    exists (
      select 1 from public.campanhas c
      where c.id = fichas.campanha_id
        and c.owner_id = auth.uid()
    )
  );

-- ─────────────────────────────────────────────────────────────────────────────
-- NPC_FICHAS (personagens do mestre — só ele vê)
-- ─────────────────────────────────────────────────────────────────────────────
create table public.npc_fichas (
  id           bigserial primary key,
  campanha_id  bigint not null references public.campanhas(id) on delete cascade,
  owner_id     uuid not null references public.profiles(id) on delete cascade,
  char_name    text not null default '',
  data         jsonb not null default '{}',
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index npc_fichas_campanha_id_idx on public.npc_fichas(campanha_id);

-- RLS: npc_fichas (só mestre)
alter table public.npc_fichas enable row level security;

create policy "npc_fichas: mestre lê e edita"
  on public.npc_fichas for all
  using (owner_id = auth.uid());

-- ─────────────────────────────────────────────────────────────────────────────
-- CONVITES
-- ─────────────────────────────────────────────────────────────────────────────
create table public.convites (
  id           bigserial primary key,
  campanha_id  bigint not null references public.campanhas(id) on delete cascade,
  mestre_id    uuid not null references public.profiles(id) on delete cascade,
  email        text not null,
  user_id      uuid references public.profiles(id) on delete set null,  -- preenchido ao aceitar
  accepted     boolean not null default false,
  created_at   timestamptz not null default now(),
  unique (campanha_id, email)
);

create index convites_email_idx      on public.convites(email);
create index convites_campanha_id_idx on public.convites(campanha_id);
create index convites_user_id_idx    on public.convites(user_id) where user_id is not null;

-- Trigger: quando um usuário se cadastra com email que tem convite pendente,
-- preenche user_id automaticamente
create or replace function public.match_pending_invites()
returns trigger language plpgsql security definer as $$
begin
  update public.convites
  set user_id = new.id
  where email = new.email
    and user_id is null;
  return new;
end;
$$;

create trigger on_profile_created_match_invites
  after insert on public.profiles
  for each row execute procedure public.match_pending_invites();

-- RLS: convites
alter table public.convites enable row level security;

create policy "convites: mestre cria"
  on public.convites for insert
  with check (mestre_id = auth.uid());

create policy "convites: mestre lê os seus"
  on public.convites for select
  using (mestre_id = auth.uid());

create policy "convites: jogador lê os seus"
  on public.convites for select
  using (email = (select email from public.profiles where id = auth.uid()));

create policy "convites: jogador aceita o seu"
  on public.convites for update
  using (email = (select email from public.profiles where id = auth.uid()))
  with check (
    user_id = auth.uid()
    and accepted = true
  );

-- ─────────────────────────────────────────────────────────────────────────────
-- STORAGE: avatares e imagens de campanha
-- ─────────────────────────────────────────────────────────────────────────────
-- Bucket criado manualmente no dashboard ou via CLI:
-- supabase storage create avatars --public
-- supabase storage create campanha-assets

-- RLS de storage (política de tamanho máximo 10MB)
-- insert into storage.policies (name, bucket_id, definition) values (...)
-- Execute via dashboard: Storage → Policies

-- ─────────────────────────────────────────────────────────────────────────────
-- FUNÇÃO: updated_at automático
-- ─────────────────────────────────────────────────────────────────────────────
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger set_updated_at_profiles
  before update on public.profiles
  for each row execute procedure public.set_updated_at();

create trigger set_updated_at_campanhas
  before update on public.campanhas
  for each row execute procedure public.set_updated_at();

create trigger set_updated_at_fichas
  before update on public.fichas
  for each row execute procedure public.set_updated_at();

create trigger set_updated_at_npc_fichas
  before update on public.npc_fichas
  for each row execute procedure public.set_updated_at();
