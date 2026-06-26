-- ── Security fix Q3b + Q3c ───────────────────────────────────────────────────
-- Substitui o UPDATE direto do cliente na tabela `invites` (sem verificação
-- de identidade) por uma única RPC SECURITY DEFINER atômica.
--
-- Resolve:
--   Q3b — invitee_email verificado via auth.jwt() (nunca confia no cliente)
--   Q3c — race condition: UPDATE atômico com WHERE status='pendente' + RETURNING
--         garante que apenas um chamador bem-sucedido passa; o segundo retorna erro
--
-- Fluxo novo:
--   Cliente chama accept_invite_and_join(p_token, p_player_name)
--   RPC:
--     1. extrai email de auth.jwt()
--     2. UPDATE invites WHERE token=p_token AND status='pendente' AND
--        expires_at>now() AND invitee_email=v_email  (tudo numa transação)
--     3. adiciona jogador ao JSONB e a camp_players (dual-write)
--     4. retorna { invite: {...}, camp: {...} }

CREATE OR REPLACE FUNCTION public.accept_invite_and_join(
  p_token       uuid,
  p_player_name text DEFAULT ''
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_email      text;
  v_invite     record;
  v_players    jsonb;
  v_new_player jsonb;
  v_camp_row   jsonb;
BEGIN
  PERFORM set_config('statement_timeout', '8000', true);

  -- 1. Identidade vem do JWT, nunca do payload do cliente
  v_email := auth.jwt() ->> 'email';
  IF v_email IS NULL THEN
    RAISE EXCEPTION 'Usuário não autenticado'
      USING ERRCODE = 'P0401';
  END IF;

  -- 2. UPDATE atômico: aceita SOMENTE se pendente + não expirado + email bate
  --    A constraint UNIQUE (campanha_id, invitee_email) impede dupla inserção
  UPDATE invites
     SET status     = 'aceito',
         updated_at = now()
   WHERE token         = p_token
     AND status        = 'pendente'
     AND expires_at    > now()
     AND invitee_email = v_email
  RETURNING
    campanha_id,
    local_camp_id,
    camp_title,
    inviter_id,
    inviter_email,
    invitee_email
  INTO v_invite;

  -- Se o UPDATE não retornou linha, descobrir o motivo para mensagem útil
  IF v_invite IS NULL THEN
    IF EXISTS (
      SELECT 1 FROM invites
      WHERE token = p_token AND invitee_email != v_email
    ) THEN
      RAISE EXCEPTION 'Este convite foi enviado para outro endereço de email'
        USING ERRCODE = 'P0403';
    ELSIF EXISTS (
      SELECT 1 FROM invites
      WHERE token = p_token AND status != 'pendente'
    ) THEN
      RAISE EXCEPTION 'Convite já utilizado ou cancelado'
        USING ERRCODE = 'P0409';
    ELSIF EXISTS (
      SELECT 1 FROM invites
      WHERE token = p_token AND expires_at <= now()
    ) THEN
      RAISE EXCEPTION 'Link de convite expirado'
        USING ERRCODE = 'P0410';
    ELSE
      RAISE EXCEPTION 'Convite não encontrado'
        USING ERRCODE = 'P0404';
    END IF;
  END IF;

  -- 3. Carrega players atuais da campanha (JSONB dual-write)
  SELECT coalesce(data -> 'players', '[]'::jsonb)
    INTO v_players
    FROM campanhas
   WHERE id = v_invite.campanha_id;

  v_new_player := jsonb_build_object(
    'email',  v_email,
    'name',   CASE
                WHEN p_player_name IS NOT NULL AND p_player_name != ''
                THEN p_player_name
                ELSE split_part(v_email, '@', 1)
              END,
    'char',   '',
    'role',   '',
    'status', 'convidado',
    'xp',     0
  );

  -- 4. Dual-write: JSONB (idempotente — não duplica se já existir)
  UPDATE campanhas
     SET data = jsonb_set(
           data,
           '{players}',
           CASE
             WHEN v_players @> jsonb_build_array(
                    jsonb_build_object('email', v_email)
                  )
             THEN v_players          -- já era jogador, não duplica
             ELSE v_players || jsonb_build_array(v_new_player)
           END
         ),
         updated_at = now()
   WHERE id = v_invite.campanha_id
  RETURNING row_to_json(campanhas.*)::jsonb INTO v_camp_row;

  -- 5. Dual-write: camp_players (idempotente via ON CONFLICT)
  INSERT INTO public.camp_players (
    campanha_id, email, player_name, char_name, role, status, xp
  )
  VALUES (
    v_invite.campanha_id,
    v_email,
    CASE
      WHEN p_player_name IS NOT NULL AND p_player_name != ''
      THEN p_player_name
      ELSE split_part(v_email, '@', 1)
    END,
    '', '', 'convidado', 0
  )
  ON CONFLICT (campanha_id, email) DO NOTHING;

  -- 6. Retorna invite + campanha para o cliente
  RETURN jsonb_build_object(
    'invite', row_to_json(v_invite)::jsonb,
    'camp',   v_camp_row
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.accept_invite_and_join(uuid, text) TO authenticated;

-- ── Remover UPDATE público em invites via PostgREST ──────────────────────────
-- A única forma de aceitar um convite deve ser via RPC acima.
-- Remove a política UPDATE que permitia qualquer usuário autenticado
-- atualizar qualquer linha (via PostgREST sem verificação de email).
DROP POLICY IF EXISTS "Invitee can update own invite" ON public.invites;
DROP POLICY IF EXISTS "authenticated can update invites" ON public.invites;
DROP POLICY IF EXISTS "Users can update invites" ON public.invites;

-- Política de UPDATE restrita: só o mestre da campanha pode cancelar convites
-- (operação legítima via cancelInvite, que já usa DELETE — mas cobre o UPDATE).
-- O aceite agora é exclusivo da RPC accept_invite_and_join.
-- Se não existir nenhuma política UPDATE, o RLS bloqueia automaticamente.
