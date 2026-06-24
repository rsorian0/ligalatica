-- ============================================================
-- Ligalatica — Extração de players e episodes do JSONB monolítico
-- para tabelas relacionais
-- ============================================================
-- Abordagem: dual-write segura
--   • Novas tabelas são a fonte primária de leitura
--   • RPCs continuam escrevendo no JSONB (fallback) E nas novas tabelas
--   • Sem remoção de dados existentes — rollback possível a qualquer momento
-- ============================================================

-- ── 1. TABELAS ────────────────────────────────────────────────────────────────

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

create index camp_players_campanha_id_idx on public.camp_players(campanha_id);
create index camp_players_email_idx       on public.camp_players(email);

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
  xp_granted   jsonb not null default '{}',  -- { "char_name": xp_amount }
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (campanha_id, n)
);

create index camp_episodes_campanha_id_idx on public.camp_episodes(campanha_id);

-- Triggers updated_at
create trigger set_updated_at_camp_players
  before update on public.camp_players
  for each row execute procedure public.set_updated_at();

create trigger set_updated_at_camp_episodes
  before update on public.camp_episodes
  for each row execute procedure public.set_updated_at();

-- ── 2. RLS ────────────────────────────────────────────────────────────────────

alter table public.camp_players  enable row level security;
alter table public.camp_episodes enable row level security;

-- camp_players: mestre faz tudo, jogador lê tudo da sua camp
create policy "camp_players: mestre gerencia"
  on public.camp_players for all
  using (
    exists (select 1 from campanhas where id = campanha_id and owner_id = auth.uid())
  );

create policy "camp_players: jogador lê"
  on public.camp_players for select
  using (
    exists (
      select 1 from public.invites
      where campanha_id   = camp_players.campanha_id
        and invitee_email = auth.jwt() ->> 'email'
        and status        = 'aceito'
    )
  );

-- camp_episodes: mestre faz tudo, jogador lê
create policy "camp_episodes: mestre gerencia"
  on public.camp_episodes for all
  using (
    exists (select 1 from campanhas where id = campanha_id and owner_id = auth.uid())
  );

create policy "camp_episodes: jogador lê"
  on public.camp_episodes for select
  using (
    exists (
      select 1 from public.invites
      where campanha_id   = camp_episodes.campanha_id
        and invitee_email = auth.jwt() ->> 'email'
        and status        = 'aceito'
    )
  );

-- ── 3. MIGRAÇÃO DE DADOS (JSONB → tabelas) ────────────────────────────────────

-- Popula camp_players com dados existentes em campanhas.data.players
insert into public.camp_players (campanha_id, email, player_name, char_name, role, status, xp)
select
  c.id,
  p->>'email',
  coalesce(p->>'name',  split_part(p->>'email','@',1)),
  coalesce(p->>'char',  ''),
  coalesce(p->>'role',  ''),
  coalesce(p->>'status','convidado'),
  coalesce((p->>'xp')::int, 0)
from campanhas c,
     jsonb_array_elements(coalesce(c.data->'players','[]'::jsonb)) p
where p->>'email' is not null
on conflict (campanha_id, email) do update
  set player_name = excluded.player_name,
      char_name   = excluded.char_name,
      role        = excluded.role,
      status      = excluded.status,
      xp          = excluded.xp;

-- Popula camp_episodes com dados existentes em campanhas.data.episodes
insert into public.camp_episodes (campanha_id, n, title, session_date, status, summary, mood, cenas, arquivos)
select
  c.id,
  (e->>'n')::int,
  coalesce(e->>'title',   ''),
  coalesce(e->>'when',    ''),
  coalesce(e->>'status',  'encerrado'),
  coalesce(e->>'summary', ''),
  coalesce(e->'mood',    '[]'::jsonb),
  coalesce(e->'cenas',   '[]'::jsonb),
  coalesce(e->'arquivos','[]'::jsonb)
from campanhas c,
     jsonb_array_elements(coalesce(c.data->'episodes','[]'::jsonb)) e
where (e->>'n') is not null
  and (e->>'n')::int > 0
on conflict (campanha_id, n) do update
  set title        = excluded.title,
      session_date = excluded.session_date,
      status       = excluded.status,
      summary      = excluded.summary,
      mood         = excluded.mood,
      cenas        = excluded.cenas,
      arquivos     = excluded.arquivos;

-- ── 4. RPCs ATUALIZADAS (dual-write: JSONB + novas tabelas) ──────────────────

-- join_camp_as_player: também insere em camp_players
create or replace function join_camp_as_player(
  p_campanha_id bigint,
  p_player_name  text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_email        text;
  v_players      jsonb;
  v_new_player   jsonb;
  v_result       jsonb;
begin
  v_email := auth.jwt() ->> 'email';
  if v_email is null then
    raise exception 'Usuário não autenticado';
  end if;

  if not exists (
    select 1 from invites
    where campanha_id   = p_campanha_id
      and invitee_email = v_email
      and status        in ('aceito', 'pendente')
  ) then
    raise exception 'Convite não encontrado para este usuário nesta campanha';
  end if;

  select coalesce(data->'players', '[]'::jsonb)
    into v_players
    from campanhas
   where id = p_campanha_id;

  if v_players @> jsonb_build_array(jsonb_build_object('email', v_email)) then
    select row_to_json(c)::jsonb into v_result from campanhas c where c.id = p_campanha_id;
    return v_result;
  end if;

  v_new_player := jsonb_build_object(
    'email',  v_email,
    'name',   coalesce(p_player_name, split_part(v_email, '@', 1)),
    'char',   '',
    'role',   '',
    'status', 'convidado',
    'xp',     0
  );

  -- Dual-write: JSONB
  update campanhas
     set data       = jsonb_set(data, '{players}', v_players || jsonb_build_array(v_new_player)),
         updated_at = now()
   where id = p_campanha_id
  returning row_to_json(campanhas.*)::jsonb into v_result;

  -- Dual-write: camp_players
  insert into public.camp_players (campanha_id, email, player_name, char_name, role, status, xp)
  values (p_campanha_id, v_email, coalesce(p_player_name, split_part(v_email,'@',1)), '', '', 'convidado', 0)
  on conflict (campanha_id, email) do nothing;

  -- Marca convite como aceito
  update invites
     set status     = 'aceito',
         updated_at = now()
   where campanha_id   = p_campanha_id
     and invitee_email = v_email;

  return v_result;
end;
$$;

grant execute on function join_camp_as_player(bigint, text) to authenticated;

-- update_player_in_camp: também atualiza camp_players
create or replace function update_player_in_camp(
  p_campanha_id bigint,
  p_char_name   text,
  p_status      text default 'rascunho'
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_email   text;
  v_players jsonb;
  v_idx     int;
begin
  v_email := auth.jwt() ->> 'email';
  if v_email is null then raise exception 'Usuário não autenticado'; end if;

  if not exists (
    select 1 from invites
    where campanha_id   = p_campanha_id
      and invitee_email = v_email
      and status        = 'aceito'
  ) then
    raise exception 'Jogador não tem convite aceito nesta campanha';
  end if;

  -- Dual-write: JSONB
  select coalesce(data->'players', '[]'::jsonb) into v_players
    from campanhas where id = p_campanha_id;

  select idx - 1 into v_idx
    from jsonb_array_elements(v_players) with ordinality arr(elem, idx)
   where elem->>'email' = v_email limit 1;

  if v_idx is not null then
    update campanhas
       set data = jsonb_set(
             jsonb_set(data, array['players', v_idx::text, 'char'], to_jsonb(p_char_name)),
             array['players', v_idx::text, 'status'], to_jsonb(p_status)
           ),
           updated_at = now()
     where id = p_campanha_id;
  end if;

  -- Dual-write: camp_players
  update public.camp_players
     set char_name  = p_char_name,
         status     = p_status,
         updated_at = now()
   where campanha_id = p_campanha_id
     and email       = v_email;
end;
$$;

grant execute on function update_player_in_camp(bigint, text, text) to authenticated;

-- remove_player_from_camp: também deleta de camp_players
create or replace function remove_player_from_camp(
  p_campanha_id   bigint,
  p_player_email  text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_players    jsonb;
  v_filtered   jsonb;
  v_local_id   text;
  v_player_uid uuid;
begin
  if not exists (
    select 1 from campanhas where id = p_campanha_id and owner_id = auth.uid()
  ) then
    raise exception 'Apenas o mestre pode remover jogadores';
  end if;

  select local_id into v_local_id  from campanhas where id = p_campanha_id;
  select id       into v_player_uid from profiles  where email = p_player_email;

  -- Cancela o convite
  update public.invites
     set status = 'cancelado', updated_at = now()
   where campanha_id   = p_campanha_id
     and invitee_email = p_player_email;

  -- Dual-write: JSONB
  select coalesce(data->'players', '[]'::jsonb) into v_players
    from campanhas where id = p_campanha_id;

  select jsonb_agg(elem) into v_filtered
    from jsonb_array_elements(v_players) elem
   where elem->>'email' != p_player_email;

  update campanhas
     set data       = jsonb_set(data, '{players}', coalesce(v_filtered, '[]'::jsonb)),
         updated_at = now()
   where id = p_campanha_id;

  -- Dual-write: camp_players
  delete from public.camp_players
   where campanha_id = p_campanha_id
     and email       = p_player_email;

  -- Deleta notificação de convite
  if v_player_uid is not null and v_local_id is not null then
    delete from public.notifications
     where user_id = v_player_uid
       and type    = 'convite'
       and camp_id = v_local_id::bigint;
  end if;
end;
$$;

grant execute on function remove_player_from_camp(bigint, text) to authenticated;

-- liberar_ficha_as_master: também atualiza camp_players.status
create or replace function liberar_ficha_as_master(
  p_campanha_id bigint,
  p_char_name   text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_local_camp_id text;
begin
  if not exists (
    select 1 from campanhas where id = p_campanha_id and owner_id = auth.uid()
  ) then
    raise exception 'Apenas o mestre pode liberar fichas';
  end if;

  select local_id into v_local_camp_id from campanhas where id = p_campanha_id;

  -- Atualiza fichas
  update public.fichas
     set data       = jsonb_set(data, '{status}', '"liberada"'),
         updated_at = now()
   where local_camp_id = v_local_camp_id
     and char_name     = p_char_name;

  -- Dual-write: camp_players.status
  update public.camp_players
     set status     = 'liberada',
         updated_at = now()
   where campanha_id = p_campanha_id
     and char_name   = p_char_name;
end;
$$;

grant execute on function liberar_ficha_as_master(bigint, text) to authenticated;

-- ── 5. NOVOS RPCs ─────────────────────────────────────────────────────────────

-- update_camp_player_xp: atualiza XP do jogador em camp_players
create or replace function update_camp_player_xp(
  p_campanha_id bigint,
  p_email       text,
  p_xp          int
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (
    select 1 from campanhas where id = p_campanha_id and owner_id = auth.uid()
  ) then
    raise exception 'Apenas o mestre pode atualizar XP';
  end if;

  update public.camp_players
     set xp         = p_xp,
         updated_at = now()
   where campanha_id = p_campanha_id
     and email       = p_email;
end;
$$;

grant execute on function update_camp_player_xp(bigint, text, int) to authenticated;

-- upsert_camp_episode: cria ou atualiza episódio
create or replace function upsert_camp_episode(
  p_campanha_id  bigint,
  p_n            int,
  p_title        text,
  p_session_date text,
  p_status       text,
  p_summary      text,
  p_mood         jsonb,
  p_cenas        jsonb,
  p_arquivos     jsonb,
  p_xp_granted   jsonb default '{}'
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (
    select 1 from campanhas where id = p_campanha_id and owner_id = auth.uid()
  ) then
    raise exception 'Apenas o mestre pode gerenciar episódios';
  end if;

  insert into public.camp_episodes
    (campanha_id, n, title, session_date, status, summary, mood, cenas, arquivos, xp_granted)
  values
    (p_campanha_id, p_n, p_title, p_session_date, p_status, p_summary, p_mood, p_cenas, p_arquivos, p_xp_granted)
  on conflict (campanha_id, n) do update
    set title        = excluded.title,
        session_date = excluded.session_date,
        status       = excluded.status,
        summary      = excluded.summary,
        mood         = excluded.mood,
        cenas        = excluded.cenas,
        arquivos     = excluded.arquivos,
        xp_granted   = excluded.xp_granted,
        updated_at   = now();
end;
$$;

grant execute on function upsert_camp_episode(bigint, int, text, text, text, text, jsonb, jsonb, jsonb, jsonb) to authenticated;

-- delete_camp_episode: deleta episódio
create or replace function delete_camp_episode(
  p_campanha_id bigint,
  p_n           int
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (
    select 1 from campanhas where id = p_campanha_id and owner_id = auth.uid()
  ) then
    raise exception 'Apenas o mestre pode deletar episódios';
  end if;

  delete from public.camp_episodes
   where campanha_id = p_campanha_id
     and n           = p_n;
end;
$$;

grant execute on function delete_camp_episode(bigint, int) to authenticated;
