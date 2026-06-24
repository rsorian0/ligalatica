-- ============================================================
-- Ligalatica — Fix ownership check em add_notification_for_user
-- ============================================================
-- Problema: qualquer usuário autenticado podia chamar a RPC para
-- inserir notificação para qualquer outro usuário (spam/phishing interno).
-- Fix: exige que o caller seja mestre (owner) ou jogador com convite
-- aceito/pendente na campanha referenciada pelo p_camp_id.
-- p_camp_id agora é obrigatório (NOT NULL) — todas as notificações
-- do sistema estão vinculadas a uma campanha.
-- ============================================================

create or replace function add_notification_for_user(
  p_for_email  text,
  p_type       text,
  p_message    text,
  p_camp_title text    default null,
  p_camp_id    bigint  default null,
  p_url        text    default null,
  p_char_name  text    default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid;
begin
  -- Requer camp_id: todas as notificações do app têm contexto de campanha
  if p_camp_id is null then
    raise exception 'camp_id é obrigatório para enviar notificações';
  end if;

  -- Verifica que o caller tem relação com a campanha:
  -- é o mestre (owner) OU é jogador com convite aceito/pendente
  if not exists (
    select 1 from campanhas
     where id = p_camp_id and owner_id = auth.uid()
  ) and not exists (
    select 1 from invites
     where campanha_id   = p_camp_id
       and invitee_email = auth.jwt() ->> 'email'
       and status        in ('aceito', 'pendente')
  ) then
    raise exception 'Sem permissão para enviar notificação nesta campanha';
  end if;

  -- Resolve o UUID do destinatário pelo email
  select id into v_uid from profiles where email = p_for_email;
  if v_uid is null then return; end if;  -- usuário ainda sem conta

  insert into public.notifications(user_id, type, message, camp_title, camp_id, url, char_name, read)
  values (v_uid, p_type, p_message, p_camp_title, p_camp_id, p_url, p_char_name, false);
end;
$$;

grant execute on function add_notification_for_user(text, text, text, text, bigint, text, text) to authenticated;
