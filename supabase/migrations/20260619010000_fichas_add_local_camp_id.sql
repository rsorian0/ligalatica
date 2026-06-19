-- Adiciona colunas modernas à tabela fichas existente
-- A tabela foi criada originalmente com campanha_id (bigint)
-- O app agora usa local_camp_id (text) + owner_id + player_email

ALTER TABLE public.fichas
  ADD COLUMN IF NOT EXISTS local_camp_id text,
  ADD COLUMN IF NOT EXISTS owner_id      uuid references public.profiles(id) on delete cascade,
  ADD COLUMN IF NOT EXISTS player_email  text not null default '',
  ADD COLUMN IF NOT EXISTS char_name     text;

-- Preenche char_name a partir do campo data->>'char' se ainda não existir
UPDATE public.fichas
SET char_name = data->>'char'
WHERE char_name IS NULL;

-- Preenche local_camp_id a partir de campanhas.local_id
UPDATE public.fichas f
SET local_camp_id = c.local_id
FROM public.campanhas c
WHERE c.id = f.campanha_id
  AND f.local_camp_id IS NULL;

-- Preenche player_email a partir de data->>'email'
UPDATE public.fichas f
SET player_email = coalesce(f.data->>'email', '')
WHERE f.player_email = '';

-- Agora torna NOT NULL
ALTER TABLE public.fichas
  ALTER COLUMN local_camp_id SET NOT NULL,
  ALTER COLUMN char_name     SET NOT NULL;

-- Índices
CREATE INDEX IF NOT EXISTS fichas_local_camp_id_idx ON public.fichas(local_camp_id);
CREATE INDEX IF NOT EXISTS fichas_owner_id_idx      ON public.fichas(owner_id);

-- Unique constraint que o upsert usa
ALTER TABLE public.fichas
  DROP CONSTRAINT IF EXISTS fichas_local_camp_owner_char_unique;
ALTER TABLE public.fichas
  ADD CONSTRAINT fichas_local_camp_owner_char_unique
  UNIQUE (local_camp_id, owner_id, char_name);

-- RLS: jogador gerencia sua própria ficha
DROP POLICY IF EXISTS "fichas: jogador gerencia sua ficha" ON public.fichas;
CREATE POLICY "fichas: jogador gerencia sua ficha"
  ON public.fichas FOR ALL
  USING  (owner_id = auth.uid())
  WITH CHECK (owner_id = auth.uid());

-- RLS: mestre lê fichas da campanha que possui
DROP POLICY IF EXISTS "fichas: mestre lê da campanha"    ON public.fichas;
DROP POLICY IF EXISTS "fichas: mestre le fichas da campanha" ON public.fichas;
CREATE POLICY "fichas: mestre le fichas da campanha"
  ON public.fichas FOR SELECT
  USING (
    exists (
      select 1 from public.campanhas c
      where c.local_id = fichas.local_camp_id
        and c.owner_id = auth.uid()
    )
  );
