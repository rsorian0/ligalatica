-- ── Fix RLS do bucket avatares ────────────────────────────────────────────────
-- Problema: (storage.foldername(name))[1] pode retornar text em vez de text[]
-- dependendo da versão do Supabase, causando 400 "new row violates RLS policy".
--
-- Solução: usar split_part(name, '/', 1) que é universalmente confiável.
-- Este patch é idempotente — pode ser rodado quantas vezes quiser.

-- Garante que o bucket existe (idempotente)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'avatares',
  'avatares',
  true,
  2097152,
  ARRAY['image/jpeg','image/png','image/webp']
)
ON CONFLICT (id) DO NOTHING;

-- Remove as policies antigas (caso existam com a condição antiga)
DROP POLICY IF EXISTS "avatares: upload próprio"  ON storage.objects;
DROP POLICY IF EXISTS "avatares: update próprio"  ON storage.objects;
DROP POLICY IF EXISTS "avatares: delete próprio"  ON storage.objects;
DROP POLICY IF EXISTS "avatares: leitura pública" ON storage.objects;

-- Recria com split_part — garantidamente compatível com todas as versões Supabase
CREATE POLICY "avatares: upload próprio"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'avatares'
    AND split_part(name, '/', 1) = auth.uid()::text
  );

CREATE POLICY "avatares: update próprio"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'avatares'
    AND split_part(name, '/', 1) = auth.uid()::text
  );

CREATE POLICY "avatares: delete próprio"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'avatares'
    AND split_part(name, '/', 1) = auth.uid()::text
  );

CREATE POLICY "avatares: leitura pública"
  ON storage.objects FOR SELECT
  TO public
  USING (bucket_id = 'avatares');
