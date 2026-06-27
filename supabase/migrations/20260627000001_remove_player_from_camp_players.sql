-- Fix: remove_player_from_camp também deleta da tabela camp_players
-- Antes: só atualizava campanhas.data.players (JSONB legado)
-- rowToCamp lê de camp_players com precedência — jogador voltava no refresh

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

  SELECT local_id INTO v_local_id FROM campanhas WHERE id = p_campanha_id;
  SELECT id      INTO v_player_uid FROM profiles   WHERE email = p_player_email;

  -- Cancela o convite (qualquer status — inclusive 'aceito')
  UPDATE public.invites
     SET status     = 'cancelado',
         updated_at = now()
   WHERE campanha_id   = p_campanha_id
     AND invitee_email = p_player_email;

  -- Remove da tabela relacional (fonte de verdade no rowToCamp)
  DELETE FROM public.camp_players
   WHERE campanha_id = p_campanha_id
     AND email       = p_player_email;

  -- Remove do JSONB legado (para compatibilidade com clients antigos)
  SELECT coalesce(data->'players', '[]'::jsonb)
    INTO v_players
    FROM campanhas
   WHERE id = p_campanha_id;

  SELECT jsonb_agg(elem)
    INTO v_filtered
    FROM jsonb_array_elements(v_players) elem
   WHERE elem->>'email' != p_player_email;

  UPDATE campanhas
     SET data       = jsonb_set(data, '{players}', coalesce(v_filtered, '[]'::jsonb)),
         updated_at = now()
   WHERE id = p_campanha_id;

  -- Remove notificação de convite do jogador
  IF v_player_uid IS NOT NULL AND v_local_id IS NOT NULL THEN
    DELETE FROM public.notifications
     WHERE user_id = v_player_uid
       AND type    = 'convite'
       AND camp_id = v_local_id::bigint;
  END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION remove_player_from_camp(bigint, text) TO authenticated;
