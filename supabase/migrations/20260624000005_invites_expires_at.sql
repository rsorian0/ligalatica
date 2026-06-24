-- ============================================================
-- Fix #4a: TTL de 72h em convites (invites.expires_at)
--
-- Motivação: tokens sem expiração permanecem válidos indefinidamente,
-- mesmo que o link tenha vazado. Com expires_at, convites expiram 72h
-- após a criação. Status='aceito' já invalida o token pós-uso.
-- ============================================================

ALTER TABLE public.invites
  ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ
    DEFAULT (NOW() + INTERVAL '72 hours');

-- Backfill: convites pendentes existentes ganham 72h a partir de created_at
-- (sem backfill, eles seriam inválidos imediatamente após a migration)
UPDATE public.invites
   SET expires_at = COALESCE(created_at, NOW()) + INTERVAL '72 hours'
 WHERE expires_at IS NULL
   AND status = 'pendente';

COMMENT ON COLUMN public.invites.expires_at IS
  'TTL do convite — 72h após criação. Token expirado é rejeitado mesmo com status=pendente.';
