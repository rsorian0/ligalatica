-- ============================================================
-- Fix 1: cancel_invite — ownership check mais robusto
--   Antes: só verificava campanhas.owner_id = auth.uid()
--   Agora: também aceita se invites.inviter_id = auth.uid()
--          (fallback para casos de mismatch de owner_id)
-- ============================================================
create or replace function cancel_invite(
  p_campanha_id   bigint,
  p_invitee_email text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Verifica: caller é dono da campanha OU foi quem enviou o convite
  if not exists (
    select 1 from campanhas
     where id = p_campanha_id and owner_id = auth.uid()
  ) and not exists (
    select 1 from invites
     where campanha_id   = p_campanha_id
       and invitee_email = p_invitee_email
       and inviter_id    = auth.uid()
  ) then
    raise exception 'Apenas o mestre pode cancelar convites';
  end if;

  update public.invites
     set status     = 'cancelado',
         updated_at = now()
   where campanha_id   = p_campanha_id
     and invitee_email = p_invitee_email
     and status        = 'pendente';
end;
$$;

grant execute on function cancel_invite(bigint, text) to authenticated;


-- ============================================================
-- Fix 2: add_notification_for_user — RPC security definer
--   Permite inserir notificação para OUTRO usuário sem violar RLS.
--   Substitui o INSERT direto em addNotifToDb (que retornava 403
--   ao usar .select('id').single() após inserir para outro user).
-- ============================================================
create or replace function add_notification_for_user(
  p_for_email  text,
  p_type       text,
  p_message    text,
  p_camp_title text    default null,
  p_camp_id    bigint  default null,
  p_url        text    default null,
  p_char_name  text    default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid;
begin
  select id into v_uid from profiles where email = p_for_email;
  if v_uid is null then return; end if;  -- usuário sem conta ainda
  insert into public.notifications(user_id, type, message, camp_title, camp_id, url, char_name, read)
  values (v_uid, p_type, p_message, p_camp_title, p_camp_id, p_url, p_char_name, false);
end;
$$;

grant execute on function add_notification_for_user(text, text, text, text, bigint, text, text) to authenticated;


-- ============================================================
-- Fix 3: remove_player_from_camp — também deleta notif de convite
--   (inclui fix do migration 20260620000002 caso não tenha sido
--    aplicado, é idempotente via create or replace)
-- ============================================================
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

  select local_id into v_local_id from campanhas where id = p_campanha_id;
  select id      into v_player_uid from profiles   where email = p_player_email;

  update public.invites
     set status     = 'cancelado',
         updated_at = now()
   where campanha_id   = p_campanha_id
     and invitee_email = p_player_email;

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

  if v_player_uid is not null and v_local_id is not null then
    delete from public.notifications
     where user_id  = v_player_uid
       and type     = 'convite'
       and camp_id  = v_local_id::bigint;
  end if;
end;
$$;

grant execute on function remove_player_from_camp(bigint, text) to authenticated;
