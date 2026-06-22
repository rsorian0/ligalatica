-- Fix: coluna is_npc ausente na tabela fichas
-- A migração 20260619000000 define is_npc no CREATE TABLE IF NOT EXISTS,
-- mas a tabela já existia do schema inicial (20260618000000) sem essa coluna.
-- A migração 20260619010000 (fichas_add_local_camp_id) adicionou local_camp_id,
-- owner_id, player_email e char_name via ALTER TABLE, mas não is_npc.
-- Resultado: upsert_ficha RPC falha com "column is_npc does not exist".

ALTER TABLE public.fichas
  ADD COLUMN IF NOT EXISTS is_npc boolean NOT NULL DEFAULT false;
