-- ============================================================
-- Audit fixes — G10, G11
--
-- G10: Rate limit em add_notification_for_user
--      Máx 50 notificações por (recipient × camp) por hora.
--      Evita inundação da caixa via loop malicioso sem precisar
--      de extensão pg_ratelimit ou tabela auxiliar.
--      Retorno silencioso (não expõe info sobre inbox alheio).
--
-- G11: Cleanup lazy de notificações antigas
--      Em ~1% das chamadas a add_notification_for_user, executa
--      DELETE de notificações obsoletas:
--        • Lidas   com > 90 dias  (já coberto por cleanup_old_notifications)
--        • Não-lidas com > 365 dias (sem interação há 1 ano → descartável)
--      Não requer pg_cron nem Edge Function agendada.
-- ============================================================


CREATE OR REPLACE FUNCTION public.add_notification_for_user(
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
  v_uid          uuid;
  v_recent_count integer;
BEGIN
  -- Requer camp_id: todas as notificações do app têm contexto de campanha
  IF p_camp_id IS NULL THEN
    RAISE EXCEPTION 'camp_id é obrigatório para enviar notificações';
  END IF;

  -- Verifica que o caller tem relação com a campanha:
  -- é o mestre (owner) OU jogador com convite aceito/pendente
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

  -- Resolve o UUID do destinatário pelo email
  SELECT id INTO v_uid FROM profiles WHERE email = p_for_email;
  IF v_uid IS NULL THEN RETURN; END IF;  -- usuário ainda sem conta

  -- G10: Rate limit — máx 50 notifs por (recipient × camp) por hora.
  -- Contamos no destinatário (não no sender) porque a tabela não armazena
  -- quem enviou; o objetivo é proteger o inbox, não identificar o caller.
  -- 50/h é generoso para qualquer sessão real de RPG.
  SELECT COUNT(*) INTO v_recent_count
    FROM public.notifications
   WHERE user_id    = v_uid
     AND camp_id    = p_camp_id
     AND created_at > NOW() - INTERVAL '1 hour';

  IF v_recent_count >= 50 THEN
    RETURN;  -- Silently drop — não expõe info sobre inbox do destinatário
  END IF;

  -- Insere a notificação
  INSERT INTO public.notifications(user_id, type, message, camp_title, camp_id, url, char_name, read)
  VALUES (v_uid, p_type, p_message, p_camp_title, p_camp_id, p_url, p_char_name, FALSE);

  -- G11: Cleanup lazy — executa em ~1% das chamadas sem precisar de cron.
  -- Deleta: lidas com > 90 dias, não-lidas com > 365 dias.
  -- O RANDOM() evita contention em bursts; a limpeza é best-effort.
  IF RANDOM() < 0.01 THEN
    DELETE FROM public.notifications
     WHERE (read = TRUE  AND created_at < NOW() - INTERVAL '90 days')
        OR (read = FALSE AND created_at < NOW() - INTERVAL '365 days');
  END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION public.add_notification_for_user(text, text, text, text, bigint, text, text) TO authenticated;


-- ── G11 complement: atualiza cleanup_old_notifications para incluir não-lidas ──
-- A função manual agora limpa ambos os casos (lidas 90d + não-lidas 365d),
-- alinhando com o comportamento lazy acima.
CREATE OR REPLACE FUNCTION public.cleanup_old_notifications()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_deleted integer;
BEGIN
  DELETE FROM public.notifications
   WHERE (read = TRUE  AND created_at < NOW() - INTERVAL '90 days')
      OR (read = FALSE AND created_at < NOW() - INTERVAL '365 days');

  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  RETURN v_deleted;
END;
$$;

-- Mantém restrição: só service_role pode chamar o cleanup manual
REVOKE EXECUTE ON FUNCTION public.cleanup_old_notifications() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.cleanup_old_notifications() FROM authenticated;
GRANT  EXECUTE ON FUNCTION public.cleanup_old_notifications() TO service_role;
