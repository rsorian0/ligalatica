-- Adiciona constraint unique(local_id, owner_id) para habilitar upsert sem duplicatas.
-- Ignora linhas onde local_id é null (camps criados diretamente pelo servidor).
alter table public.campanhas
  add constraint campanhas_local_id_owner_unique
  unique nulls not distinct (local_id, owner_id);
