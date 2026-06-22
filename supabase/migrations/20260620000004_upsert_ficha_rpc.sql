-- RPC: upsert_ficha
-- Substitui o upsert direto (.upsert com onConflict) que falhava silenciosamente
-- quando a constraint fichas_local_camp_owner_char_unique não existia na instância.
-- Usa UPDATE → INSERT (sem ON CONFLICT) para ser resiliente a qualquer estado da tabela.

create or replace function upsert_ficha(
  p_local_camp_id text,
  p_owner_id      uuid,
  p_char_name     text,
  p_player_email  text,
  p_is_npc        boolean,
  p_data          jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Segurança: apenas o dono da ficha (ou mestre da campanha) pode gravar
  if p_owner_id != auth.uid() and not exists (
    select 1 from campanhas where local_id = p_local_camp_id and owner_id = auth.uid()
  ) then
    raise exception 'Sem permissão para salvar esta ficha';
  end if;

  -- Tenta atualizar row existente
  update public.fichas
     set data         = p_data,
         player_email = p_player_email,
         is_npc       = p_is_npc,
         updated_at   = now()
   where local_camp_id = p_local_camp_id
     and owner_id      = p_owner_id
     and char_name     = p_char_name;

  -- Se não existia, insere (robusto a qualquer estado da constraint)
  if not found then
    insert into public.fichas
      (local_camp_id, owner_id, char_name, player_email, is_npc, data)
    values
      (p_local_camp_id, p_owner_id, p_char_name, p_player_email, p_is_npc, p_data);
  end if;
end;
$$;

grant execute on function upsert_ficha(text, uuid, text, text, boolean, jsonb) to authenticated;


-- Garante também que a constraint existe para futuras operações
-- (idempotente: DROP IF EXISTS antes de ADD)
do $$
begin
  -- Zera NULLs herdados de dados antigos para poder criar constraint NOT NULL
  update public.fichas set local_camp_id = '' where local_camp_id is null;
  update public.fichas set char_name     = '' where char_name     is null;

  -- Tenta adicionar NOT NULL (ignora se já existir)
  begin
    alter table public.fichas alter column local_camp_id set not null;
  exception when others then null;
  end;
  begin
    alter table public.fichas alter column char_name set not null;
  exception when others then null;
  end;

  -- Recria constraint única (idempotente)
  begin
    alter table public.fichas
      drop constraint if exists fichas_local_camp_owner_char_unique;
    alter table public.fichas
      add constraint fichas_local_camp_owner_char_unique
      unique (local_camp_id, owner_id, char_name);
  exception when others then null;
  end;
end;
$$;
