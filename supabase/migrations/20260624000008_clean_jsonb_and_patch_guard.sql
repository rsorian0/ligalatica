-- ============================================================
-- Q2: Limpar JSONB residual + proteger patch_campanha
-- 2026-06-24
--
-- Motivação:
--   Antes da migration 20260624000003 (camp_players/camp_episodes),
--   campanhas.data continha 'players' e 'episodes' como chaves JSONB.
--   A função campToRow no cliente já exclui essas chaves nos novos writes,
--   mas rows antigas ainda podem tê-las. Além disso, patch_campanha faz
--   merge JSONB livre (data = data || p_patch), sem filtrar essas chaves.
--   Um cliente desatualizado poderia re-introduzi-las no JSONB.
-- ============================================================

-- ── 1. Limpeza das chaves residuais em campanhas existentes ─────────────────
UPDATE public.campanhas
   SET data = data - 'players' - 'episodes'
 WHERE data ? 'players'
    OR data ? 'episodes';

-- ── 2. Atualizar patch_campanha para ignorar players/episodes no patch ───────
-- A RPC agora strip 'players' e 'episodes' do p_patch antes do merge,
-- garantindo que as tabelas relacionais (camp_players, camp_episodes)
-- sejam sempre a fonte de verdade, independente do que o cliente enviar.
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
  -- Verifica que o caller é dono da campanha
  IF NOT EXISTS (
    SELECT 1 FROM campanhas WHERE id = p_campanha_id AND owner_id = auth.uid()
  ) THEN
    RAISE EXCEPTION 'Apenas o mestre pode modificar a campanha';
  END IF;

  -- Guarda updated_at antes de aplicar o patch
  SELECT updated_at INTO v_current_updated_at
    FROM campanhas
   WHERE id = p_campanha_id;

  -- Optimistic lock: rejeita se o cliente esperava um updated_at diferente do atual
  IF p_expected_updated_at IS NOT NULL
     AND v_current_updated_at IS DISTINCT FROM p_expected_updated_at THEN
    RAISE EXCEPTION 'CONFLICT'
      USING ERRCODE = 'T0001',
            DETAIL  = 'A campanha foi modificada por outro cliente desde a última leitura. Recarregue e tente novamente.';
  END IF;

  -- Strip de chaves gerenciadas por tabelas relacionais.
  -- Garante que players/episodes nunca sobrescrevam as tabelas relacionais,
  -- mesmo que um cliente desatualizado envie essas chaves no patch.
  v_safe_patch := p_patch - 'players' - 'episodes';

  -- Aplica o patch com merge JSONB (chaves do patch sobrescrevem chaves do data,
  -- chaves ausentes no patch são preservadas intactas).
  UPDATE campanhas
     SET data       = data || v_safe_patch,
         updated_at = NOW()
   WHERE id = p_campanha_id
  RETURNING updated_at INTO v_new_updated_at;

  RETURN v_new_updated_at;
END;
$$;

GRANT EXECUTE ON FUNCTION patch_campanha(bigint, jsonb, timestamptz) TO authenticated;
