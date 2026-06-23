-- ── Bucket público para avatares de personagens ───────────────────────────────
-- Avatares são imagens não-sensíveis; bucket público evita a necessidade de
-- signed URLs e simplifica o <img src={url}> em toda a UI.

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'avatares',
  'avatares',
  true,
  2097152,                                   -- 2 MB máx por imagem
  ARRAY['image/jpeg','image/png','image/webp']
)
ON CONFLICT (id) DO NOTHING;

-- ── Policies ──────────────────────────────────────────────────────────────────

-- Qualquer pessoa autenticada pode fazer upload na própria pasta ({userId}/...)
CREATE POLICY "avatares: upload próprio"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'avatares'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

-- Pode sobrescrever (UPDATE) o próprio avatar
CREATE POLICY "avatares: update próprio"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'avatares'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

-- Pode deletar o próprio avatar
CREATE POLICY "avatares: delete próprio"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'avatares'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

-- Leitura pública (necessário para SELECT via API — bucket public já libera o endpoint HTTP)
CREATE POLICY "avatares: leitura pública"
  ON storage.objects FOR SELECT
  TO public
  USING (bucket_id = 'avatares');
