-- ============================================================
-- Ligalatica — Fix: campanha visível com invite pendente
-- Migration: 20260622000004
-- ============================================================
--
-- Problema:
--   A policy "campanhas: jogador lê onde participa" usava fn_jogador_tem_ficha,
--   que checa fichas.campanha_id + fichas.player_id (schema da migration inicial).
--   Fichas criadas pelas migrations modernas usam owner_id + local_camp_id.
--   Fichas stale de sessões de teste antigas (com player_id preenchido) faziam
--   a função retornar TRUE, permitindo que o jogador visse a campanha mesmo
--   com um invite ainda pendente.
--   Resultado: campanha aparecia em "Outras mesas" antes de aceitar o convite.
--
-- Fix:
--   Dropa a policy fichas-based e as funções auxiliares que não são mais usadas.
--   Acesso de jogadores passa a ser controlado EXCLUSIVAMENTE pela policy
--   "campanhas: jogador le se convidado" (migration 20260619000000),
--   que exige invites.status = 'aceito'.
--
-- Políticas resultantes em campanhas:
--   SELECT → mestre: owner_id = auth.uid()
--   SELECT → jogador: invite aceito (status = 'aceito')
--   INSERT/UPDATE/DELETE → somente mestre
-- ============================================================

-- 1. Remove a policy problemática de campanhas
DROP POLICY IF EXISTS "campanhas: jogador lê onde participa" ON public.campanhas;

-- 2. Remove a policy de fichas que depende de fn_e_mestre_da_campanha
--    (fichas_add_local_camp_id deveria ter dropado, mas não aconteceu no banco)
DROP POLICY IF EXISTS "fichas: mestre lê da campanha" ON public.fichas;

-- 3. Remove as funções auxiliares obsoletas
DROP FUNCTION IF EXISTS public.fn_jogador_tem_ficha(bigint);
DROP FUNCTION IF EXISTS public.fn_e_mestre_da_campanha(bigint);
