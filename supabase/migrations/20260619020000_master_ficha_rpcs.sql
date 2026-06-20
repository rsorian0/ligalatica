-- ============================================================
-- RPCs e políticas para operações do mestre sobre fichas
-- ============================================================

-- 1. Mestre libera ficha: atualiza data->status = 'liberada' na tabela fichas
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
begin
  -- Verifica que o caller é dono da campanha
  if not exists (
    select 1 from campanhas where id = p_campanha_id and owner_id = auth.uid()
  ) then
    raise exception 'Apenas o mestre pode liberar fichas';
  end if;

  select local_id into v_local_camp_id from campanhas where id = p_campanha_id;

  update public.fichas
     set data       = jsonb_set(data, '{status}', '"liberada"'),
         updated_at = now()
   where local_camp_id = v_local_camp_id
     and char_name     = p_char_name;
end;
$$;

grant execute on function liberar_ficha_as_master(bigint, text) to authenticated;

-- 2. Mestre atualiza data da ficha (atributos, ferimentos, etc.)
create or replace function update_ficha_as_master(
  p_campanha_id bigint,
  p_char_name   text,
  p_data        jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_local_camp_id text;
begin
  if not exists (
    select 1 from campanhas where id = p_campanha_id and owner_id = auth.uid()
  ) then
    raise exception 'Apenas o mestre pode editar fichas alheias';
  end if;

  select local_id into v_local_camp_id from campanhas where id = p_campanha_id;

  update public.fichas
     set data       = p_data,
         updated_at = now()
   where local_camp_id = v_local_camp_id
     and char_name     = p_char_name;
end;
$$;

grant execute on function update_ficha_as_master(bigint, text, jsonb) to authenticated;

-- 3. Mestre cancela convite
create or replace function cancel_invite(
  p_campanha_id   bigint,
  p_invitee_email text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (
    select 1 from campanhas where id = p_campanha_id and owner_id = auth.uid()
  ) then
    raise exception 'Apenas o mestre pode cancelar convites';
  end if;

  update public.invites
     set status     = 'cancelado',
         updated_at = now()
   where campanha_id   = p_campanha_id
     and invitee_email = p_invitee_email
     and status        = 'pendente';
end;
$$;

grant execute on function cancel_invite(bigint, text) to authenticated;

-- 4. RLS: jogadores podem SELECT campanhas onde têm convite aceito
--    (necessário para real-time funcionar para jogadores)
drop policy if exists "campanhas: jogador pode ler sua mesa" on public.campanhas;
create policy "campanhas: jogador pode ler sua mesa"
  on public.campanhas for select
  using (
    exists (
      select 1 from public.invites i
      where i.campanha_id   = campanhas.id
        and i.invitee_email = auth.jwt() ->> 'email'
        and i.status        = 'aceito'
    )
  );
