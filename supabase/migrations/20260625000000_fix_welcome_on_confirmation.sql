-- ── Fix: email de boas-vindas só após confirmação da conta ──────────────────
-- Remove o trigger de INSERT (enviava antes da confirmação).
-- Cria trigger de UPDATE que dispara apenas quando email_confirmed_at
-- passa de NULL para um valor — ou seja, exatamente no momento da confirmação.

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

CREATE OR REPLACE FUNCTION public.handle_new_user_welcome()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Só dispara quando email_confirmed_at acaba de ser preenchido
  IF (OLD.email_confirmed_at IS NULL AND NEW.email_confirmed_at IS NOT NULL) THEN
    PERFORM supabase_functions.http_request(
      'https://ohqdiznhdxxlwsexkzig.supabase.co/functions/v1/send-welcome',
      'POST',
      '{"Content-Type": "application/json"}'::jsonb,
      jsonb_build_object(
        'type',   'CONFIRMED',
        'record', jsonb_build_object(
          'id',    NEW.id,
          'email', NEW.email
        )
      ),
      5000
    );
  END IF;
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING '[send-welcome] Erro ao enfileirar webhook: %', SQLERRM;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_confirmed ON auth.users;

CREATE TRIGGER on_auth_user_confirmed
  AFTER UPDATE ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user_welcome();
