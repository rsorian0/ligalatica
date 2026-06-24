-- ============================================================
-- Fix: GRANT SELECT/INSERT/UPDATE/DELETE em camp_players e camp_episodes
-- para o role authenticated.
--
-- Causa do bug: tabelas criadas via SQL migration não recebem grants
-- automáticos no Supabase (diferente de tabelas criadas pelo Dashboard).
-- PostgREST retorna 403 no nested select *, camp_players(*), camp_episodes(*)
-- porque o privilégio base de SELECT está ausente, independente do RLS.
-- ============================================================

-- camp_players: authenticated precisa de SELECT para o nested select via PostgREST
-- INSERT/UPDATE/DELETE são feitos exclusivamente via RPCs security-definer,
-- mas o GRANT deve existir para que as RPCs possam delegar ao caller via anon grants.
grant select on public.camp_players  to authenticated;
grant select on public.camp_episodes to authenticated;

-- Grants de escrita (usados internamente pelas RPCs security-definer)
grant insert, update, delete on public.camp_players  to authenticated;
grant insert, update, delete on public.camp_episodes to authenticated;

-- Sequências (necessário para bigserial / nextval nas RPCs)
grant usage on sequence public.camp_players_id_seq  to authenticated;
grant usage on sequence public.camp_episodes_id_seq to authenticated;
