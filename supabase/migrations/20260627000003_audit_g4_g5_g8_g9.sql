-- ============================================================
-- Audit fixes — G4, G5, G8, G9
-- G4: upsert_camp_episode, delete_camp_episode, update_camp_player_xp
--     agora fazem UPDATE campanhas SET updated_at = now() ao final,
--     disparando Realtime em todos os clientes conectados.
-- G5: join_camp_as_player aceita apenas invites com status = 'aceito'
--     (remover aceite de 'pendente' — fluxo correto usa accept_invite_and_join)
-- G8: fichas.owner_id torna-se NOT NULL (garante UNIQUE constraint funciona)
-- G9: camp_players.status recebe CHECK constraint com valores permitidos
-- ============================================================


-- ── G4: upsert_camp_episode — adiciona UPDATE campanhas ──────────────────────
CREATE OR REPLACE FUNCTION public.upsert_camp_episode(
  p_campanha_id  bigint,
  p_n            int,
  p_title        text,
  p_session_date text,
  p_status       text,
  p_summary      text,
  p_mood         jsonb,
  p_cenas        jsonb,
  p_arquivos     jsonb,
  p_xp_granted   jsonb DEFAULT '{}'
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM campanhas WHERE id = p_campanha_id AND owner_id = auth.uid()
  ) THEN
    RAISE EXCEPTION 'Apenas o mestre pode gerenciar episódios';
  END IF;

  INSERT INTO public.camp_episodes
    (campanha_id, n, title, session_date, status, summary, mood, cenas, arquivos, xp_granted)
  VALUES
    (p_campanha_id, p_n, p_title, p_session_date, p_status, p_summary,
     p_mood, p_cenas, p_arquivos, p_xp_granted)
  ON CONFLICT (campanha_id, n) DO UPDATE
    SET title        = excluded.title,
        session_date = excluded.session_date,
        status       = excluded.status,
        summary      = excluded.summary,
        mood         = excluded.mood,
        cenas        = excluded.cenas,
        arquivos     = excluded.arquivos,
        xp_granted   = excluded.xp_granted,
        updated_at   = now();

  -- G4: dispara Realtime nos canais de campanhas (mestre + jogadores)
  UPDATE public.campanhas SET updated_at = now() WHERE id = p_campanha_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.upsert_camp_episode(bigint, int, text, text, text, text, jsonb, jsonb, jsonb, jsonb) TO authenticated;


-- ── G4: delete_camp_episode — adiciona UPDATE campanhas ──────────────────────
CREATE OR REPLACE FUNCTION public.delete_camp_episode(
  p_campanha_id bigint,
  p_n           int
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM campanhas WHERE id = p_campanha_id AND owner_id = auth.uid()
  ) THEN
    RAISE EXCEPTION 'Apenas o mestre pode deletar episódios';
  END IF;

  DELETE FROM public.camp_episodes
   WHERE campanha_id = p_campanha_id AND n = p_n;

  -- G4: dispara Realtime
  UPDATE public.campanhas SET updated_at = now() WHERE id = p_campanha_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.delete_camp_episode(bigint, int) TO authenticated;


-- ── G4: update_camp_player_xp — adiciona UPDATE campanhas ────────────────────
CREATE OR REPLACE FUNCTION public.update_camp_player_xp(
  p_campanha_id bigint,
  p_email       text,
  p_xp          int
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM campanhas WHERE id = p_campanha_id AND owner_id = auth.uid()
  ) THEN
    RAISE EXCEPTION 'Apenas o mestre pode atualizar XP';
  END IF;

  UPDATE public.camp_players
     SET xp         = p_xp,
         updated_at = now()
   WHERE campanha_id = p_campanha_id
     AND email       = p_email;

  -- G4: dispara Realtime
  UPDATE public.campanhas SET updated_at = now() WHERE id = p_campanha_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.update_camp_player_xp(bigint, text, int) TO authenticated;


-- ── G5: join_camp_as_player — exige status = 'aceito' (remove 'pendente') ────
-- O fluxo correto de aceite passa por accept_invite_and_join (Q3b/Q3c).
-- join_camp_as_player é mantido para compatibilidade mas não deve aceitar
-- invites pendentes — garantindo que o estado de invites.status seja
-- sempre atualizado antes do jogador entrar em camp_players.
CREATE OR REPLACE FUNCTION public.join_camp_as_player(
  p_campanha_id bigint,
  p_player_name text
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
  v_email := auth.jwt() ->> 'email';
  IF v_email IS NULL THEN
    RAISE EXCEPTION 'Usuário não autenticado';
  END IF;

  -- G5: requer status = 'aceito' (antes aceitava 'pendente' também)
  IF NOT EXISTS (
    SELECT 1 FROM invites
    WHERE campanha_id   = p_campanha_id
      AND invitee_email = v_email
      AND status        = 'aceito'
  ) THEN
    RAISE EXCEPTION 'Convite aceito não encontrado para este usuário nesta campanha';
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
    'name',   COALESCE(p_player_name, split_part(v_email, '@', 1)),
    'char',   '',
    'role',   '',
    'status', 'convidado',
    'xp',     0
  );

  UPDATE campanhas
     SET data       = jsonb_set(data, '{players}', v_players || jsonb_build_array(v_new_player)),
         updated_at = now()
   WHERE id = p_campanha_id
  RETURNING row_to_json(campanhas.*)::jsonb INTO v_result;

  INSERT INTO public.camp_players (campanha_id, email, player_name, char_name, role, status, xp)
  VALUES (p_campanha_id, v_email, COALESCE(p_player_name, split_part(v_email,'@',1)), '', '', 'convidado', 0)
  ON CONFLICT (campanha_id, email) DO NOTHING;

  RETURN v_result;
END;
$$;

GRANT EXECUTE ON FUNCTION public.join_camp_as_player(bigint, text) TO authenticated;


-- ── G8: fichas.owner_id NOT NULL ─────────────────────────────────────────────
-- Segurança antes de aplicar: garantir que não há fichas com owner_id IS NULL
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.fichas WHERE owner_id IS NULL LIMIT 1) THEN
    RAISE EXCEPTION
      'G8 bloqueado: existem fichas com owner_id IS NULL. '
      'Corrija manualmente antes de aplicar esta migration.';
  END IF;
END $$;

ALTER TABLE public.fichas ALTER COLUMN owner_id SET NOT NULL;


-- ── G9: camp_players.status — CHECK constraint ───────────────────────────────
-- Remove constraint existente (se houver) antes de recriar
ALTER TABLE public.camp_players
  DROP CONSTRAINT IF EXISTS camp_players_status_check;

ALTER TABLE public.camp_players
  ADD CONSTRAINT camp_players_status_check
  CHECK (status IN ('convidado', 'rascunho', 'liberada', 'npc'));

-- Índice adicional (G_S1): acelera a subquery nas RLS policies de camp_players e camp_episodes
CREATE INDEX IF NOT EXISTS idx_invites_campanha_email_status
  ON public.invites (campanha_id, invitee_email, status);
