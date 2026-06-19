-- Fix 1: Recursão infinita entre policies de campanhas ↔ fichas
-- Substituir referências cruzadas diretas por funções SECURITY DEFINER

drop policy if exists "campanhas: jogador lê onde participa" on public.campanhas;
drop policy if exists "fichas: mestre lê da campanha" on public.fichas;

create or replace function public.fn_jogador_tem_ficha(p_campanha_id bigint)
returns boolean language sql security definer stable set search_path = public as $$
  select exists (
    select 1 from public.fichas
    where campanha_id = p_campanha_id and player_id = auth.uid()
  );
$$;

create or replace function public.fn_e_mestre_da_campanha(p_campanha_id bigint)
returns boolean language sql security definer stable set search_path = public as $$
  select exists (
    select 1 from public.campanhas
    where id = p_campanha_id and owner_id = auth.uid()
  );
$$;

create policy "campanhas: jogador lê onde participa"
  on public.campanhas for select
  using (public.fn_jogador_tem_ficha(id));

create policy "fichas: mestre lê da campanha"
  on public.fichas for select
  using (public.fn_e_mestre_da_campanha(campanha_id));

-- Fix 2: GRANT de permissões de tabela para roles authenticated e anon
-- (necessário porque "Automatically expose new tables" foi desabilitado)

grant usage on schema public to authenticated;
grant select, insert, update, delete on public.campanhas  to authenticated;
grant select, insert, update, delete on public.fichas     to authenticated;
grant select, insert, update, delete on public.npc_fichas to authenticated;
grant select, insert, update, delete on public.convites   to authenticated;
grant select, update                 on public.profiles   to authenticated;
grant usage, select on all sequences in schema public to authenticated;

grant usage on schema public to anon;
grant select on public.profiles to anon;
