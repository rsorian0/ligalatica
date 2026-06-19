-- ═══════════════════════════════════════════════════════════════════════════════
-- Ligalatica — Fase 3a: Arquivos (Supabase Storage)
-- Migração: 20260619001000
-- ═══════════════════════════════════════════════════════════════════════════════

-- ─────────────────────────────────────────────────────────────────────────────
-- TABELA: arquivos
-- Metadados de arquivos enviados para o Storage.
-- O arquivo real fica em Storage bucket "arquivos-mesa".
-- ─────────────────────────────────────────────────────────────────────────────
create table if not exists public.arquivos (
  id            bigserial primary key,
  local_camp_id text        not null,
  name          text        not null,
  size          bigint      not null default 0,
  ftype         text        not null default '',
  storage_path  text        not null,
  uploaded_by   uuid        references public.profiles(id) on delete set null,
  created_at    timestamptz not null default now()
);

create index if not exists arquivos_local_camp_id_idx on public.arquivos(local_camp_id);

alter table public.arquivos enable row level security;

-- Mestre da campanha gerencia todos os arquivos
create policy "arquivos: mestre gerencia"
  on public.arquivos for all
  using (
    exists (
      select 1 from public.campanhas c
      where c.local_id = arquivos.local_camp_id
        and c.owner_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.campanhas c
      where c.local_id = arquivos.local_camp_id
        and c.owner_id = auth.uid()
    )
  );

-- Quem fez upload pode ver seus próprios arquivos
create policy "arquivos: uploader le proprio"
  on public.arquivos for select
  using (uploaded_by = auth.uid());

-- Jogadores convidados (aceitos) podem ver arquivos da campanha
create policy "arquivos: jogador convidado le"
  on public.arquivos for select
  using (
    exists (
      select 1 from public.invites i
      where i.local_camp_id = arquivos.local_camp_id
        and i.invitee_email = (select email from public.profiles where id = auth.uid())
        and i.status = 'aceito'
    )
  );

-- ─────────────────────────────────────────────────────────────────────────────
-- STORAGE RLS: bucket "arquivos-mesa"
-- Criar o bucket via Dashboard: Storage → New bucket → "arquivos-mesa" (private)
-- ─────────────────────────────────────────────────────────────────────────────

-- Mestre pode fazer upload no próprio diretório (local_camp_id = primeiro segmento do path)
create policy "storage: mestre upload"
  on storage.objects for insert
  with check (
    bucket_id = 'arquivos-mesa'
    and exists (
      select 1 from public.campanhas c
      where c.local_id = split_part(name, '/', 1)
        and c.owner_id = auth.uid()
    )
  );

-- Mestre pode deletar arquivos da própria campanha
create policy "storage: mestre delete"
  on storage.objects for delete
  using (
    bucket_id = 'arquivos-mesa'
    and exists (
      select 1 from public.campanhas c
      where c.local_id = split_part(name, '/', 1)
        and c.owner_id = auth.uid()
    )
  );

-- Mestre e jogadores convidados podem baixar (select)
create policy "storage: membros baixam"
  on storage.objects for select
  using (
    bucket_id = 'arquivos-mesa'
    and (
      -- mestre
      exists (
        select 1 from public.campanhas c
        where c.local_id = split_part(name, '/', 1)
          and c.owner_id = auth.uid()
      )
      or
      -- jogador convidado aceito
      exists (
        select 1 from public.invites i
        where i.local_camp_id = split_part(name, '/', 1)
          and i.invitee_email = (select email from public.profiles where id = auth.uid())
          and i.status = 'aceito'
      )
    )
  );

-- Realtime para arquivos
alter publication supabase_realtime add table public.arquivos;
