-- RPC: adiciona o jogador autenticado à lista players da campanha
-- Usa security definer para bypassar RLS (o mestre é owner, não o jogador)
-- Valida que existe um convite aceito antes de permitir a modificação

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
  -- Pega o email do usuário autenticado via JWT
  v_email := auth.jwt() ->> 'email';
  if v_email is null then
    raise exception 'Usuário não autenticado';
  end if;

  -- Verifica que existe convite aceito para este email nesta campanha
  if not exists (
    select 1 from invites
    where campanha_id   = p_campanha_id
      and invitee_email = v_email
      and status        in ('aceito', 'pendente')
  ) then
    raise exception 'Convite não encontrado para este usuário nesta campanha';
  end if;

  -- Lê players atuais
  select coalesce(data->'players', '[]'::jsonb)
    into v_players
    from campanhas
   where id = p_campanha_id;

  -- Não duplica se já estiver na lista
  if v_players @> jsonb_build_array(jsonb_build_object('email', v_email)) then
    select row_to_json(c)::jsonb into v_result
      from campanhas c
     where c.id = p_campanha_id;
    return v_result;
  end if;

  -- Monta objeto do novo jogador
  v_new_player := jsonb_build_object(
    'email',  v_email,
    'name',   coalesce(p_player_name, split_part(v_email, '@', 1)),
    'char',   '',
    'role',   '',
    'status', 'convidado',
    'xp',     0
  );

  -- Atualiza campanhas.data.players
  update campanhas
     set data = jsonb_set(
           data,
           '{players}',
           v_players || jsonb_build_array(v_new_player)
         ),
         updated_at = now()
   where id = p_campanha_id
  returning row_to_json(campanhas.*)::jsonb into v_result;

  -- Marca convite como aceito (caso ainda esteja pendente)
  update invites
     set status = 'aceito'
   where campanha_id   = p_campanha_id
     and invitee_email = v_email;

  return v_result;
end;
$$;

-- Garante que qualquer usuário autenticado pode chamar a função
grant execute on function join_camp_as_player(bigint, text) to authenticated;
