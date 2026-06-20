-- RPC: mestre remove um jogador da mesa
-- - Cancela o convite (qualquer status, inclusive 'aceito')
-- - Remove o jogador de campanhas.data.players
-- Necessário security definer pois o mestre não tem UPDATE policy em invites
-- para convites de outros usuários.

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
  v_players  jsonb;
  v_filtered jsonb;
begin
  -- Verifica que o caller é dono da campanha
  if not exists (
    select 1 from campanhas where id = p_campanha_id and owner_id = auth.uid()
  ) then
    raise exception 'Apenas o mestre pode remover jogadores';
  end if;

  -- Cancela o convite (qualquer status — inclusive 'aceito')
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
end;
$$;

grant execute on function remove_player_from_camp(bigint, text) to authenticated;
