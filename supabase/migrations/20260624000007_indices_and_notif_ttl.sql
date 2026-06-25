-- ============================================================
-- Índices de performance + TTL de notificações
-- Q5 da revisão arquitetural 2026-06-24
-- ============================================================

-- ── Índices em camp_players ──────────────────────────────────────────────────
-- Acelera: RLS de campanhas (jogador pode ler camp se tem invite aceito),
--          busca de players por email na tela Mesa.
CREATE INDEX IF NOT EXISTS idx_camp_players_email_status
  ON public.camp_players (email, status);

CREATE INDEX IF NOT EXISTS idx_camp_players_campanha_email
  ON public.camp_players (campanha_id, email);

-- ── Índices em invites ────────────────────────────────────────────────────────
-- Acelera: fetchPendingInvitesByEmail no login, RLS policy "campanhas: jogador le",
--          aceitação de convite por token + expires_at.
CREATE INDEX IF NOT EXISTS idx_invites_invitee_status_expires
  ON public.invites (invitee_email, status, expires_at);

-- ── Índices em notifications ──────────────────────────────────────────────────
-- Acelera: fetchNotifs(uid) que busca todas as notifs de um usuário ordenadas por data.
CREATE INDEX IF NOT EXISTS idx_notifications_user_read_date
  ON public.notifications (user_id, read, created_at DESC);

-- ── TTL de notificações: limpeza de notifs lidas com > 90 dias ───────────────
-- Função chamável manualmente ou via pg_cron / Supabase scheduled functions.
-- Retorna o número de linhas deletadas para telemetria.
CREATE OR REPLACE FUNCTION cleanup_old_notifications()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_deleted integer;
BEGIN
  DELETE FROM public.notifications
   WHERE read = true
     AND created_at < NOW() - INTERVAL '90 days';

  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  RETURN v_deleted;
END;
$$;

-- Apenas superuser pode chamar a função de cleanup (não exposta a usuários)
REVOKE EXECUTE ON FUNCTION cleanup_old_notifications() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION cleanup_old_notifications() FROM authenticated;
GRANT  EXECUTE ON FUNCTION cleanup_old_notifications() TO service_role;
