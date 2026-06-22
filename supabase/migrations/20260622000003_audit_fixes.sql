-- ============================================================
-- Ligalatica — Audit fixes (2026-06-22)
-- 3 bugs encontrados na auditoria ponta-a-ponta DB↔App
-- ============================================================


-- ── Fix 1: update_ficha_as_master → UPSERT (UPDATE + INSERT fallback) ────────
--
-- Bug: RPC era UPDATE-only. Se a ficha do jogador ainda não existia na tabela
-- fichas (ex: jogou sessão mas nunca abriu a ficha), o UPDATE afetava 0 linhas
-- silenciosamente. XP distribuído pelo mestre e edições sumiam sem erro.
-- Fix: adiciona INSERT quando NOT FOUND, buscando owner_id pelo email em p_data.

create or replace function update_ficha_as_master(
  p_campanha_id bigint,
  p_char_name   text,
  p_data        jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_local_camp_id text;
  v_owner_id      uuid;
begin
  -- Verifica que o caller é dono da campanha
  if not exists (
    select 1 from campanhas where id = p_campanha_id and owner_id = auth.uid()
  ) then
    raise exception 'Apenas o mestre pode editar fichas alheias';
  end if;

  select local_id into v_local_camp_id from campanhas where id = p_campanha_id;

  -- Tenta atualizar row existente
  update public.fichas
     set data       = p_data,
         updated_at = now()
   where local_camp_id = v_local_camp_id
     and char_name     = p_char_name;

  -- Se a ficha ainda não existia no banco, cria agora usando o email do p_data
  if not found then
    select id into v_owner_id
      from public.profiles
     where email = p_data->>'email';

    if v_owner_id is not null then
      insert into public.fichas
        (local_camp_id, owner_id, char_name, player_email, is_npc, data)
      values
        (v_local_camp_id,
         v_owner_id,
         p_char_name,
         coalesce(p_data->>'email', ''),
         coalesce((p_data->>'isNpc')::boolean, false),
         p_data)
      on conflict (local_camp_id, owner_id, char_name)
        do update set data = excluded.data, updated_at = now();
    end if;
  end if;
end;
$$;

grant execute on function update_ficha_as_master(bigint, text, jsonb) to authenticated;


-- ── Fix 2: remove_player_from_camp → restaurar deleção de notificação ─────────
--
-- Bug: migration 20260622000002 reescreveu o RPC para adicionar updated_at,
-- mas omitiu o bloco que deleta a notificação "convite" do jogador removido.
-- Regressão das migrations 20260620000002 e 20260620000003.
-- Fix: restaurar lookup de v_player_uid e deleção da notificação.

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
  -- Verifica que o caller é dono da campanha
  if not exists (
    select 1 from campanhas where id = p_campanha_id and owner_id = auth.uid()
  ) then
    raise exception 'Apenas o mestre pode remover jogadores';
  end if;

  -- Busca local_id da campanha e uid do jogador para deleção de notif
  select local_id into v_local_id  from campanhas where id = p_campanha_id;
  select id       into v_player_uid from profiles  where email = p_player_email;

  -- Cancela o convite (qualquer status)
  update public.invites
     set status     = 'cancelado',
         updated_at = now()
   where campanha_id   = p_campanha_id
     and invitee_email = p_player_email;

  -- Remove o jogador de campanhas.data.players
  select coalesce(data->'players', '[]'::jsonb)
    into v_players
    from campanhas
   where id = p_campanha_id;

  select jsonb_agg(elem)
    into v_filtered
    from jsonb_array_elements(v_players) elem
   where elem->>'email' != p_player_email;

  update campanhas
     set data       = jsonb_set(data, '{players}', coalesce(v_filtered, '[]'::jsonb)),
         updated_at = now()
   where id = p_campanha_id;

  -- Deleta a notificação de convite do jogador para esta campanha
  -- (evita que o convite reapareça via fetchNotifs após remoção)
  if v_player_uid is not null and v_local_id is not null then
    delete from public.notifications
     where user_id = v_player_uid
       and type    = 'convite'
       and camp_id = v_local_id::bigint;
  end if;
end;
$$;

grant execute on function remove_player_from_camp(bigint, text) to authenticated;


-- ── Fix 3: join_camp_as_player → atualizar updated_at ao aceitar convite ──────
--
-- Bug: o UPDATE em invites não incluía updated_at = now(), deixando a coluna
-- com o valor do INSERT original (data do envio do convite, não da aceitação).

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
    select row_to_json(c)::jsonb into v_result
      from campanhas c
     where c.id = p_campanha_id;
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

  update campanhas
     set data = jsonb_set(
           data,
           '{players}',
           v_players || jsonb_build_array(v_new_player)
         ),
         updated_at = now()
   where id = p_campanha_id
  returning row_to_json(campanhas.*)::jsonb into v_result;

  -- Marca convite como aceito com updated_at correto
  update invites
     set status     = 'aceito',
         updated_at = now()
   where campanha_id   = p_campanha_id
     and invitee_email = v_email;

  return v_result;
end;
$$;

grant execute on function join_camp_as_player(bigint, text) to authenticated;
