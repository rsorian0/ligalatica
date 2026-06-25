-- ============================================================
-- D6 — statement_timeout nas RPCs críticas de escrita
-- 2026-06-25
--
-- Motivação:
--   Sem limite de tempo, uma query lenta (lock contention, JSONB grande,
--   ou payload malicioso) pode segurar conexões do pool indefinidamente.
--   `PERFORM set_config('statement_timeout', '5000', true)` aplica um
--   timeout de 5 s LOCAL à transação — cada statement SQL dentro do RPC
--   não pode demorar mais que isso. O timeout se desfaz ao término da
--   função, não afetando o caller.
--
-- RPCs cobertas (todas de escrita, SECURITY DEFINER):
--   • upsert_ficha
--   • patch_campanha
--   • join_camp_as_player
--   • remove_player_from_camp
--   • liberar_ficha_as_master
--   • update_ficha_as_master
--   • add_notification_for_user
-- ============================================================


-- ── 1. upsert_ficha ─────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION upsert_ficha(
  p_local_camp_id text,
  p_owner_id      uuid,
  p_char_name     text,
  p_player_email  text,
  p_is_npc        boolean,
  p_data          jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM set_config('statement_timeout', '5000', true);

  -- Validação de estrutura mínima
  IF NOT (p_data ? 'char') THEN
    RAISE EXCEPTION 'Ficha inválida: campo "char" ausente' USING ERRCODE = 'T0003';
  END IF;
  IF (p_data ? 'attributes') AND jsonb_typeof(p_data -> 'attributes') <> 'array' THEN
    RAISE EXCEPTION 'Ficha inválida: "attributes" deve ser um array' USING ERRCODE = 'T0003';
  END IF;

  -- Segurança: apenas o dono da ficha (ou mestre da campanha) pode gravar
  IF p_owner_id != auth.uid() AND NOT EXISTS (
    SELECT 1 FROM campanhas
     WHERE local_id = p_local_camp_id
       AND owner_id = auth.uid()
  ) THEN
    RAISE EXCEPTION 'Sem permissão para salvar esta ficha';
  END IF;

  UPDATE public.fichas
     SET data         = p_data,
         player_email = p_player_email,
         is_npc       = p_is_npc,
         updated_at   = now()
   WHERE local_camp_id = p_local_camp_id
     AND owner_id      = p_owner_id
     AND char_name     = p_char_name;

  IF NOT FOUND THEN
    INSERT INTO public.fichas
      (local_camp_id, owner_id, char_name, player_email, is_npc, data)
    VALUES
      (p_local_camp_id, p_owner_id, p_char_name, p_player_email, p_is_npc, p_data);
  END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION upsert_ficha(text, uuid, text, text, boolean, jsonb) TO authenticated;


-- ── 2. patch_campanha ────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION patch_campanha(
  p_campanha_id          bigint,
  p_patch                jsonb,
  p_expected_updated_at  timestamptz DEFAULT NULL
)
RETURNS timestamptz
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_current_updated_at  timestamptz;
  v_new_updated_at      timestamptz;
  v_safe_patch          jsonb;
BEGIN
  PERFORM set_config('statement_timeout', '5000', true);

  IF NOT EXISTS (
    SELECT 1 FROM campanhas WHERE id = p_campanha_id AND owner_id = auth.uid()
  ) THEN
    RAISE EXCEPTION 'Apenas o mestre pode modificar a campanha';
  END IF;

  SELECT updated_at INTO v_current_updated_at
    FROM campanhas
   WHERE id = p_campanha_id;

  IF p_expected_updated_at IS NOT NULL
     AND v_current_updated_at IS DISTINCT FROM p_expected_updated_at THEN
    RAISE EXCEPTION 'CONFLICT'
      USING ERRCODE = 'T0001',
            DETAIL  = 'A campanha foi modificada por outro cliente desde a última leitura. Recarregue e tente novamente.';
  END IF;

  v_safe_patch := p_patch - 'players' - 'episodes';

  UPDATE campanhas
     SET data       = data || v_safe_patch,
         updated_at = NOW()
   WHERE id = p_campanha_id
  RETURNING updated_at INTO v_new_updated_at;

  RETURN v_new_updated_at;
END;
$$;

GRANT EXECUTE ON FUNCTION patch_campanha(bigint, jsonb, timestamptz) TO authenticated;


-- ── 3. join_camp_as_player ───────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION join_camp_as_player(
  p_campanha_id bigint,
  p_player_name  text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_email        text;
  v_players      jsonb;
  v_new_player   jsonb;
  v_result       jsonb;
BEGIN
  PERFORM set_config('statement_timeout', '5000', true);

  v_email := auth.jwt() ->> 'email';
  IF v_email IS NULL THEN
    RAISE EXCEPTION 'Usuário não autenticado';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM invites
    WHERE campanha_id   = p_campanha_id
      AND invitee_email = v_email
      AND status        IN ('aceito', 'pendente')
  ) THEN
    RAISE EXCEPTION 'Convite não encontrado para este usuário nesta campanha';
  END IF;

  SELECT coalesce(data->'players', '[]'::jsonb)
    INTO v_players
    FROM campanhas
   WHERE id = p_campanha_id;

  IF v_players @> jsonb_build_array(jsonb_build_object('email', v_email)) THEN
    SELECT row_to_json(c)::jsonb INTO v_result FROM campanhas c WHERE c.id = p_campanha_id;
    RETURN v_result;
  END IF;

  v_new_player := jsonb_build_object(
    'email',  v_email,
    'name',   coalesce(p_player_name, split_part(v_email, '@', 1)),
    'char',   '',
    'role',   '',
    'status', 'convidado',
    'xp',     0
  );

  -- Dual-write: JSONB
  UPDATE campanhas
     SET data       = jsonb_set(data, '{players}', v_players || jsonb_build_array(v_new_player)),
         updated_at = now()
   WHERE id = p_campanha_id
  RETURNING row_to_json(campanhas.*)::jsonb INTO v_result;

  -- Dual-write: camp_players
  INSERT INTO public.camp_players (campanha_id, email, player_name, char_name, role, status, xp)
  VALUES (p_campanha_id, v_email, coalesce(p_player_name, split_part(v_email,'@',1)), '', '', 'convidado', 0)
  ON CONFLICT (campanha_id, email) DO NOTHING;

  -- Marca convite como aceito
  UPDATE invites
     SET status     = 'aceito',
         updated_at = now()
   WHERE campanha_id   = p_campanha_id
     AND invitee_email = v_email;

  RETURN v_result;
END;
$$;

GRANT EXECUTE ON FUNCTION join_camp_as_player(bigint, text) TO authenticated;


-- ── 4. remove_player_from_camp ───────────────────────────────────────────────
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
  PERFORM set_config('statement_timeout', '5000', true);

  IF NOT EXISTS (
    SELECT 1 FROM campanhas WHERE id = p_campanha_id AND owner_id = auth.uid()
  ) THEN
    RAISE EXCEPTION 'Apenas o mestre pode remover jogadores';
  END IF;

  SELECT local_id INTO v_local_id  FROM campanhas WHERE id = p_campanha_id;
  SELECT id       INTO v_player_uid FROM profiles  WHERE email = p_player_email;

  -- Cancela o convite
  UPDATE public.invites
     SET status     = 'cancelado',
         updated_at = now()
   WHERE campanha_id   = p_campanha_id
     AND invitee_email = p_player_email;

  -- Dual-write: JSONB
  SELECT coalesce(data->'players', '[]'::jsonb)
    INTO v_players
    FROM campanhas
   WHERE id = p_campanha_id;

  SELECT jsonb_agg(elem) INTO v_filtered
    FROM jsonb_array_elements(v_players) elem
   WHERE elem->>'email' != p_player_email;

  UPDATE campanhas
     SET data       = jsonb_set(data, '{players}', coalesce(v_filtered, '[]'::jsonb)),
         updated_at = now()
   WHERE id = p_campanha_id;

  -- Dual-write: camp_players
  DELETE FROM public.camp_players
   WHERE campanha_id = p_campanha_id
     AND email       = p_player_email;

  -- Deleta notificação de convite
  IF v_player_uid IS NOT NULL AND v_local_id IS NOT NULL THEN
    DELETE FROM public.notifications
     WHERE user_id = v_player_uid
       AND type    = 'convite'
       AND camp_id = v_local_id::bigint;
  END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION remove_player_from_camp(bigint, text) TO authenticated;


-- ── 5. liberar_ficha_as_master ───────────────────────────────────────────────
CREATE OR REPLACE FUNCTION liberar_ficha_as_master(
  p_campanha_id bigint,
  p_char_name   text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_local_camp_id text;
BEGIN
  PERFORM set_config('statement_timeout', '5000', true);

  IF NOT EXISTS (
    SELECT 1 FROM campanhas WHERE id = p_campanha_id AND owner_id = auth.uid()
  ) THEN
    RAISE EXCEPTION 'Apenas o mestre pode liberar fichas';
  END IF;

  SELECT local_id INTO v_local_camp_id FROM campanhas WHERE id = p_campanha_id;

  -- Atualiza fichas
  UPDATE public.fichas
     SET data       = jsonb_set(data, '{status}', '"liberada"'),
         updated_at = now()
   WHERE local_camp_id = v_local_camp_id
     AND char_name     = p_char_name;

  -- Dual-write: camp_players.status
  UPDATE public.camp_players
     SET status     = 'liberada',
         updated_at = now()
   WHERE campanha_id = p_campanha_id
     AND char_name   = p_char_name;
END;
$$;

GRANT EXECUTE ON FUNCTION liberar_ficha_as_master(bigint, text) TO authenticated;


-- ── 6. update_ficha_as_master ────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION update_ficha_as_master(
  p_campanha_id bigint,
  p_char_name   text,
  p_data        jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_local_camp_id text;
  v_owner_id      uuid;
BEGIN
  PERFORM set_config('statement_timeout', '5000', true);

  IF NOT EXISTS (
    SELECT 1 FROM campanhas WHERE id = p_campanha_id AND owner_id = auth.uid()
  ) THEN
    RAISE EXCEPTION 'Apenas o mestre pode editar fichas alheias';
  END IF;

  SELECT local_id INTO v_local_camp_id FROM campanhas WHERE id = p_campanha_id;

  UPDATE public.fichas
     SET data       = p_data,
         updated_at = now()
   WHERE local_camp_id = v_local_camp_id
     AND char_name     = p_char_name;

  IF NOT FOUND THEN
    SELECT id INTO v_owner_id
      FROM public.profiles
     WHERE email = p_data->>'email';

    IF v_owner_id IS NOT NULL THEN
      INSERT INTO public.fichas
        (local_camp_id, owner_id, char_name, player_email, is_npc, data)
      VALUES
        (v_local_camp_id,
         v_owner_id,
         p_char_name,
         coalesce(p_data->>'email', ''),
         coalesce((p_data->>'isNpc')::boolean, false),
         p_data)
      ON CONFLICT (local_camp_id, owner_id, char_name)
        DO UPDATE SET data = excluded.data, updated_at = now();
    END IF;
  END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION update_ficha_as_master(bigint, text, jsonb) TO authenticated;


-- ── 7. add_notification_for_user ─────────────────────────────────────────────
CREATE OR REPLACE FUNCTION add_notification_for_user(
  p_for_email  text,
  p_type       text,
  p_message    text,
  p_camp_title text    DEFAULT NULL,
  p_camp_id    bigint  DEFAULT NULL,
  p_url        text    DEFAULT NULL,
  p_char_name  text    DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid;
BEGIN
  PERFORM set_config('statement_timeout', '5000', true);

  IF p_camp_id IS NULL THEN
    RAISE EXCEPTION 'camp_id é obrigatório para enviar notificações';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM campanhas
     WHERE id = p_camp_id AND owner_id = auth.uid()
  ) AND NOT EXISTS (
    SELECT 1 FROM invites
     WHERE campanha_id   = p_camp_id
       AND invitee_email = auth.jwt() ->> 'email'
       AND status        IN ('aceito', 'pendente')
  ) THEN
    RAISE EXCEPTION 'Sem permissão para enviar notificação nesta campanha';
  END IF;

  SELECT id INTO v_uid FROM profiles WHERE email = p_for_email;
  IF v_uid IS NULL THEN RETURN; END IF;

  INSERT INTO public.notifications(user_id, type, message, camp_title, camp_id, url, char_name, read)
  VALUES (v_uid, p_type, p_message, p_camp_title, p_camp_id, p_url, p_char_name, false);
END;
$$;

GRANT EXECUTE ON FUNCTION add_notification_for_user(text, text, text, text, bigint, text, text) TO authenticated;
