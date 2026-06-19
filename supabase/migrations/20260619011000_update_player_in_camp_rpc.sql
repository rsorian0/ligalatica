-- RPC: atualiza a entrada do jogador autenticado em campanhas.data.players
-- Chamado quando o jogador cria/edita sua ficha para que o mestre veja via real-time.
-- security definer para bypassar RLS (jogador não é owner do campanha).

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
  if v_email is null then
    raise exception 'Usuário não autenticado';
  end if;

  -- Verifica que o jogador tem convite aceito nesta campanha
  if not exists (
    select 1 from invites
    where campanha_id   = p_campanha_id
      and invitee_email = v_email
      and status        = 'aceito'
  ) then
    raise exception 'Jogador não tem convite aceito nesta campanha';
  end if;

  -- Lê players atuais
  select coalesce(data->'players', '[]'::jsonb)
    into v_players
    from campanhas
   where id = p_campanha_id;

  -- Encontra o índice do jogador pelo email
  select idx - 1
    into v_idx
    from jsonb_array_elements(v_players) with ordinality arr(elem, idx)
   where elem->>'email' = v_email
   limit 1;

  if v_idx is null then
    raise exception 'Jogador não encontrado na lista de players';
  end if;

  -- Atualiza char e status do jogador
  update campanhas
     set data = jsonb_set(
           jsonb_set(
             data,
             array['players', v_idx::text, 'char'],
             to_jsonb(p_char_name)
           ),
           array['players', v_idx::text, 'status'],
           to_jsonb(p_status)
         ),
         updated_at = now()
   where id = p_campanha_id;
end;
$$;

grant execute on function update_player_in_camp(bigint, text, text) to authenticated;
