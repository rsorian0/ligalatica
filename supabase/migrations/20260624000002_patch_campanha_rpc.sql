-- ============================================================
-- Ligalatica — RPC patch_campanha com controle de concorrência
-- ============================================================
-- Substitui o upsert full-JSONB por um merge atômico de chaves.
-- Uso: mestre envia apenas os campos que ele próprio modificou
-- (episodios, journal, sobre, notes, etc.). O campo "players"
-- é gerenciado exclusivamente pelas RPCs join/remove/update_player,
-- e não deve ser enviado como patch para evitar last-write-wins.
--
-- Retorna o novo updated_at para o cliente atualizar o token de lock.
-- ============================================================

create or replace function patch_campanha(
  p_campanha_id          bigint,
  p_patch                jsonb,
  p_expected_updated_at  timestamptz default null
)
returns timestamptz
language plpgsql
security definer
set search_path = public
as $$
declare
  v_current_updated_at  timestamptz;
  v_new_updated_at      timestamptz;
begin
  -- Verifica que o caller é dono da campanha
  if not exists (
    select 1 from campanhas where id = p_campanha_id and owner_id = auth.uid()
  ) then
    raise exception 'Apenas o mestre pode modificar a campanha';
  end if;

  -- Guarda updated_at antes de aplicar o patch
  select updated_at into v_current_updated_at
    from campanhas
   where id = p_campanha_id;

  -- Optimistic lock: rejeita se o cliente esperava um updated_at diferente do atual
  if p_expected_updated_at is not null
     and v_current_updated_at is distinct from p_expected_updated_at then
    raise exception 'CONFLICT'
      using errcode = 'T0001',
            detail  = 'A campanha foi modificada por outro cliente desde a última leitura. Recarregue e tente novamente.';
  end if;

  -- Aplica o patch com merge JSONB (chaves do patch sobrescrevem chaves do data,
  -- chaves ausentes no patch são preservadas intactas — inclusive "players").
  update campanhas
     set data       = data || p_patch,
         updated_at = now()
   where id = p_campanha_id
  returning updated_at into v_new_updated_at;

  return v_new_updated_at;
end;
$$;

grant execute on function patch_campanha(bigint, jsonb, timestamptz) to authenticated;
