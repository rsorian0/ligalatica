-- ═══════════════════════════════════════════════════════════════════════════════
-- Fix 1: fichas.campanha_id e fichas.player_id são legados do schema inicial
--        e impedem upsertFicha de funcionar (NOT NULL sem valor fornecido).
--        O app usa local_camp_id + owner_id desde 20260619000000.
-- ═══════════════════════════════════════════════════════════════════════════════

ALTER TABLE public.fichas
  ALTER COLUMN campanha_id DROP NOT NULL,
  ALTER COLUMN player_id   DROP NOT NULL;

-- Preenche owner_id a partir de player_id onde ainda não foi preenchido
-- (para fichas criadas sob o schema antigo, se existirem)
UPDATE public.fichas
SET owner_id = player_id
WHERE owner_id IS NULL AND player_id IS NOT NULL;

-- ═══════════════════════════════════════════════════════════════════════════════
-- Fix 2: liberar_ficha_as_master deve também atualizar campanhas.data.players
--        para disparar o realtime do jogador e atualizar char.status na UI.
--        Antes, o app chamava update_player_in_camp como mestre, mas este RPC
--        exige que o caller tenha convite aceito — logo, sempre falhava.
-- ═══════════════════════════════════════════════════════════════════════════════

create or replace function liberar_ficha_as_master(
  p_campanha_id bigint,
  p_char_name   text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_local_camp_id text;
  v_players       jsonb;
  v_idx           int;
begin
  -- Verifica que o caller é dono da campanha
  if not exists (
    select 1 from campanhas where id = p_campanha_id and owner_id = auth.uid()
  ) then
    raise exception 'Apenas o mestre pode liberar fichas';
  end if;

  select local_id into v_local_camp_id from campanhas where id = p_campanha_id;

  -- Atualiza fichas.data->status = 'liberada'
  update public.fichas
     set data       = jsonb_set(data, '{status}', '"liberada"'),
         updated_at = now()
   where local_camp_id = v_local_camp_id
     and char_name     = p_char_name;

  -- Também atualiza campanhas.data.players[*].status para disparar realtime no jogador
  select coalesce(data->'players', '[]'::jsonb)
    into v_players
    from campanhas
   where id = p_campanha_id;

  -- Encontra o índice do jogador pelo char name
  select (idx - 1)
    into v_idx
    from jsonb_array_elements(v_players) with ordinality arr(elem, idx)
   where elem->>'char' = p_char_name
   limit 1;

  if v_idx is not null then
    update campanhas
       set data = jsonb_set(
             data,
             array['players', v_idx::text, 'status'],
             '"liberada"'
           ),
           updated_at = now()
     where id = p_campanha_id;
  end if;
end;
$$;

grant execute on function liberar_ficha_as_master(bigint, text) to authenticated;
