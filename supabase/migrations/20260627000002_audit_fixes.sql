-- ============================================================
-- Audit fixes — 2026-06-27
-- B1+B15: liberar_ficha_as_master + realtime + player_email
-- B3:     update_player_in_camp + player_name
-- B4:     accept_invite_and_join ON CONFLICT DO UPDATE
-- B10:    remove_player_from_camp deleta fichas órfãs
-- ============================================================

-- ── B1 + B15: liberar_ficha_as_master ───────────────────────────────────────
-- Adiciona p_player_email para evitar colisão por char_name.
-- Adiciona UPDATE campanhas.updated_at para disparar realtime no jogador.
-- DROP da assinatura antiga (bigint, text) para evitar overload ambíguo.
DROP FUNCTION IF EXISTS liberar_ficha_as_master(bigint, text);

CREATE OR REPLACE FUNCTION liberar_ficha_as_master(
  p_campanha_id  bigint,
  p_char_name    text,
  p_player_email text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_local_camp_id text;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM campanhas WHERE id = p_campanha_id AND owner_id = auth.uid()
  ) THEN
    RAISE EXCEPTION 'Apenas o mestre pode liberar fichas';
  END IF;

  SELECT local_id INTO v_local_camp_id FROM campanhas WHERE id = p_campanha_id;

  -- Atualiza ficha: usa email se disponível (evita colisão de char_name)
  UPDATE public.fichas
     SET data       = jsonb_set(data, '{status}', '"liberada"'),
         updated_at = now()
   WHERE local_camp_id = v_local_camp_id
     AND is_npc        = false
     AND CASE
           WHEN p_player_email IS NOT NULL THEN player_email = p_player_email
           ELSE char_name = p_char_name
         END;

  -- Atualiza camp_players.status
  UPDATE public.camp_players
     SET status     = 'liberada',
         updated_at = now()
   WHERE campanha_id = p_campanha_id
     AND CASE
           WHEN p_player_email IS NOT NULL THEN email = p_player_email
           ELSE char_name = p_char_name
         END;

  -- Dispara realtime no canal do jogador (assina UPDATE em campanhas)
  UPDATE public.campanhas
     SET updated_at = now()
   WHERE id = p_campanha_id;
END;
$$;

GRANT EXECUTE ON FUNCTION liberar_ficha_as_master(bigint, text, text) TO authenticated;


-- ── B3: update_player_in_camp — adiciona p_player_name ──────────────────────
-- Persiste nome do jogador em camp_players (antes ficava apenas no JSONB).
-- DROP assinatura antiga (bigint, text, text).
DROP FUNCTION IF EXISTS update_player_in_camp(bigint, text, text);

CREATE OR REPLACE FUNCTION update_player_in_camp(
  p_campanha_id bigint,
  p_char_name   text,
  p_status      text DEFAULT 'rascunho',
  p_player_name text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_email   text;
  v_players jsonb;
  v_idx     int;
BEGIN
  v_email := auth.jwt() ->> 'email';
  IF v_email IS NULL THEN RAISE EXCEPTION 'Usuário não autenticado'; END IF;

  IF NOT EXISTS (
    SELECT 1 FROM invites
    WHERE campanha_id   = p_campanha_id
      AND invitee_email = v_email
      AND status        = 'aceito'
  ) THEN
    RAISE EXCEPTION 'Jogador não tem convite aceito nesta campanha';
  END IF;

  -- Dual-write: JSONB (campanhas.data.players)
  SELECT coalesce(data->'players', '[]'::jsonb) INTO v_players
    FROM campanhas WHERE id = p_campanha_id;

  SELECT idx - 1 INTO v_idx
    FROM jsonb_array_elements(v_players) WITH ORDINALITY arr(elem, idx)
   WHERE elem->>'email' = v_email LIMIT 1;

  IF v_idx IS NOT NULL THEN
    UPDATE campanhas
       SET data = jsonb_set(
             jsonb_set(data, array['players', v_idx::text, 'char'], to_jsonb(p_char_name)),
             array['players', v_idx::text, 'status'], to_jsonb(p_status)
           ),
           updated_at = now()
     WHERE id = p_campanha_id;
  END IF;

  -- Dual-write: camp_players (inclui player_name se fornecido)
  UPDATE public.camp_players
     SET char_name   = p_char_name,
         status      = p_status,
         player_name = COALESCE(p_player_name, player_name),
         updated_at  = now()
   WHERE campanha_id = p_campanha_id
     AND email       = v_email;
END;
$$;

GRANT EXECUTE ON FUNCTION update_player_in_camp(bigint, text, text, text) TO authenticated;


-- ── B4: accept_invite_and_join — ON CONFLICT DO UPDATE ──────────────────────
-- Preserva player_name atualizado no re-convite (antes: DO NOTHING ignorava).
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
  v_pname      text;
BEGIN
  PERFORM set_config('statement_timeout', '8000', true);

  v_email := auth.jwt() ->> 'email';
  IF v_email IS NULL THEN
    RAISE EXCEPTION 'Usuário não autenticado' USING ERRCODE = 'P0401';
  END IF;

  v_pname := CASE
    WHEN p_player_name IS NOT NULL AND p_player_name != '' THEN p_player_name
    ELSE split_part(v_email, '@', 1)
  END;

  UPDATE invites
     SET status     = 'aceito',
         updated_at = now()
   WHERE token         = p_token
     AND status        = 'pendente'
     AND expires_at    > now()
     AND invitee_email = v_email
  RETURNING campanha_id, local_camp_id, camp_title, inviter_id, inviter_email, invitee_email
  INTO v_invite;

  IF v_invite IS NULL THEN
    IF EXISTS (SELECT 1 FROM invites WHERE token = p_token AND invitee_email != v_email) THEN
      RAISE EXCEPTION 'Este convite foi enviado para outro endereço de email' USING ERRCODE = 'P0403';
    ELSIF EXISTS (SELECT 1 FROM invites WHERE token = p_token AND status != 'pendente') THEN
      RAISE EXCEPTION 'Convite já utilizado ou cancelado' USING ERRCODE = 'P0409';
    ELSIF EXISTS (SELECT 1 FROM invites WHERE token = p_token AND expires_at <= now()) THEN
      RAISE EXCEPTION 'Link de convite expirado' USING ERRCODE = 'P0410';
    ELSE
      RAISE EXCEPTION 'Convite não encontrado' USING ERRCODE = 'P0404';
    END IF;
  END IF;

  SELECT coalesce(data -> 'players', '[]'::jsonb) INTO v_players
    FROM campanhas WHERE id = v_invite.campanha_id;

  v_new_player := jsonb_build_object(
    'email',  v_email,
    'name',   v_pname,
    'char',   '',
    'role',   '',
    'status', 'convidado',
    'xp',     0
  );

  UPDATE campanhas
     SET data = jsonb_set(
           data, '{players}',
           CASE
             WHEN v_players @> jsonb_build_array(jsonb_build_object('email', v_email))
             THEN v_players
             ELSE v_players || jsonb_build_array(v_new_player)
           END
         ),
         updated_at = now()
   WHERE id = v_invite.campanha_id
  RETURNING row_to_json(campanhas.*)::jsonb INTO v_camp_row;

  -- DO UPDATE: atualiza player_name se o jogador foi re-convidado
  INSERT INTO public.camp_players (campanha_id, email, player_name, char_name, role, status, xp)
  VALUES (v_invite.campanha_id, v_email, v_pname, '', '', 'convidado', 0)
  ON CONFLICT (campanha_id, email) DO UPDATE
    SET player_name = excluded.player_name,
        status      = 'convidado',
        updated_at  = now();

  RETURN jsonb_build_object('invite', row_to_json(v_invite)::jsonb, 'camp', v_camp_row);
END;
$$;

GRANT EXECUTE ON FUNCTION public.accept_invite_and_join(uuid, text) TO authenticated;


-- ── B10: remove_player_from_camp — deleta fichas órfãs ──────────────────────
CREATE OR REPLACE FUNCTION remove_player_from_camp(
  p_campanha_id   bigint,
  p_player_email  text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_players    jsonb;
  v_filtered   jsonb;
  v_local_id   text;
  v_player_uid uuid;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM campanhas WHERE id = p_campanha_id AND owner_id = auth.uid()
  ) THEN
    RAISE EXCEPTION 'Apenas o mestre pode remover jogadores';
  END IF;

  SELECT local_id INTO v_local_id  FROM campanhas WHERE id = p_campanha_id;
  SELECT id      INTO v_player_uid FROM profiles   WHERE email = p_player_email;

  -- Cancela o convite (qualquer status)
  UPDATE public.invites
     SET status     = 'cancelado',
         updated_at = now()
   WHERE campanha_id   = p_campanha_id
     AND invitee_email = p_player_email;

  -- Remove da tabela relacional (fonte de verdade no rowToCamp)
  DELETE FROM public.camp_players
   WHERE campanha_id = p_campanha_id
     AND email       = p_player_email;

  -- Remove fichas órfãs (evita re-adição via mergeFichaIntoPlayers no re-convite)
  IF v_local_id IS NOT NULL THEN
    DELETE FROM public.fichas
     WHERE local_camp_id = v_local_id
       AND player_email  = p_player_email
       AND is_npc        = false;
  END IF;

  -- Remove do JSONB legado
  SELECT coalesce(data->'players', '[]'::jsonb) INTO v_players
    FROM campanhas WHERE id = p_campanha_id;

  SELECT jsonb_agg(elem) INTO v_filtered
    FROM jsonb_array_elements(v_players) elem
   WHERE elem->>'email' != p_player_email;

  UPDATE campanhas
     SET data       = jsonb_set(data, '{players}', coalesce(v_filtered, '[]'::jsonb)),
         updated_at = now()
   WHERE id = p_campanha_id;

  -- Remove notificação de convite
  IF v_player_uid IS NOT NULL AND v_local_id IS NOT NULL THEN
    DELETE FROM public.notifications
     WHERE user_id = v_player_uid
       AND type    = 'convite'
       AND camp_id = v_local_id::bigint;
  END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION remove_player_from_camp(bigint, text) TO authenticated;
