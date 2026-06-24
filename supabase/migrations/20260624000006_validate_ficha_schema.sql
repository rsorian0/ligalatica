-- ============================================================
-- Fix #4b: Validação de estrutura mínima em fichas.data na RPC upsert_ficha
--
-- Motivação: fichas.data é JSONB livre — um cliente com bug ou malicioso
-- pode gravar estrutura inválida (attributes como string em vez de array),
-- causando crashes no frontend. A validação na RPC é suficiente porque
-- todo write passa exclusivamente por ela (security definer).
-- ============================================================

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
  -- Validação de estrutura mínima
  IF NOT (p_data ? 'char') THEN
    RAISE EXCEPTION 'Ficha inválida: campo "char" ausente' USING ERRCODE = 'T0003';
  END IF;
  -- attributes, quando presente, deve ser array (nunca string/object)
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

  -- Tenta atualizar row existente
  UPDATE public.fichas
     SET data         = p_data,
         player_email = p_player_email,
         is_npc       = p_is_npc,
         updated_at   = now()
   WHERE local_camp_id = p_local_camp_id
     AND owner_id      = p_owner_id
     AND char_name     = p_char_name;

  -- Se não existia, insere (robusto a qualquer estado da constraint)
  IF NOT FOUND THEN
    INSERT INTO public.fichas
      (local_camp_id, owner_id, char_name, player_email, is_npc, data)
    VALUES
      (p_local_camp_id, p_owner_id, p_char_name, p_player_email, p_is_npc, p_data);
  END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION upsert_ficha(text, uuid, text, text, boolean, jsonb) TO authenticated;
