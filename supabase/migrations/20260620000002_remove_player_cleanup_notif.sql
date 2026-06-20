-- Atualiza remove_player_from_camp para também deletar a notificação
-- de convite do jogador removido (evita que o convite reapareça via fetchNotifs).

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
  v_players      jsonb;
  v_filtered     jsonb;
  v_local_id     text;
  v_player_uid   uuid;
begin
  -- Verifica que o caller é dono da campanha
  if not exists (
    select 1 from campanhas where id = p_campanha_id and owner_id = auth.uid()
  ) then
    raise exception 'Apenas o mestre pode remover jogadores';
  end if;

  -- Busca o local_id da campanha e o user_id do jogador
  select local_id into v_local_id from campanhas where id = p_campanha_id;
  select id into v_player_uid from profiles where email = p_player_email;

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
  if v_player_uid is not null and v_local_id is not null then
    delete from public.notifications
     where user_id  = v_player_uid
       and type     = 'convite'
       and camp_id  = v_local_id;
  end if;
end;
$$;

grant execute on function remove_player_from_camp(bigint, text) to authenticated;
