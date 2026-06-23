-- ── Webhook: envia email de boas-vindas após novo cadastro ────────────────────
-- Dispara a Edge Function send-welcome quando um usuário é inserido em auth.users.
-- Usa supabase_functions.http_request (função interna do Supabase que inclui
-- o service_role JWT automaticamente na chamada).

CREATE OR REPLACE FUNCTION public.handle_new_user_welcome()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Chama a Edge Function de forma assíncrona (não bloqueia o INSERT)
  PERFORM supabase_functions.http_request(
    'https://ohqdiznhdxxlwsexkzig.supabase.co/functions/v1/send-welcome',
    'POST',
    '{"Content-Type": "application/json"}'::jsonb,
    jsonb_build_object(
      'type',   'INSERT',
      'record', jsonb_build_object(
        'id',    NEW.id,
        'email', NEW.email
      )
    ),
    5000   -- timeout ms
  );
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  -- Nunca falha o INSERT por causa do email
  RAISE WARNING '[send-welcome] Erro ao enfileirar webhook: %', SQLERRM;
  RETURN NEW;
END;
$$;

-- Remove trigger anterior se existir (idempotente)
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user_welcome();
