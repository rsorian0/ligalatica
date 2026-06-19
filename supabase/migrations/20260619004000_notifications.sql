-- Ligalatica — Notificações persistentes no banco
-- Substitui o sistema localStorage-only por notificações cross-device

create table if not exists public.notifications (
  id          bigserial    primary key,
  user_id     uuid         not null references public.profiles(id) on delete cascade,
  type        text         not null default 'push',
  -- ex: convite | convite_aceito | convite_recusado | ep_registrado | ficha_criada | ficha_aprovada
  message     text         not null default '',
  camp_title  text,
  camp_id     bigint,      -- supabase id da campanha (opcional)
  url         text,
  read        boolean      not null default false,
  created_at  timestamptz  not null default now()
);

create index if not exists notifications_user_id_idx on public.notifications(user_id);
create index if not exists notifications_read_idx    on public.notifications(user_id, read);

alter table public.notifications enable row level security;

create policy "notifications: usuário lê as suas"
  on public.notifications for select
  using (user_id = auth.uid());

create policy "notifications: usuário marca como lida"
  on public.notifications for update
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy "notifications: authenticated insere"
  on public.notifications for insert
  with check (true);  -- qualquer usuário autenticado pode inserir notif para outro

create policy "notifications: usuário deleta as suas"
  on public.notifications for delete
  using (user_id = auth.uid());

grant select, insert, update, delete on public.notifications to authenticated;
grant usage, select on sequence notifications_id_seq to authenticated;
grant select, insert on public.notifications to service_role;

-- Realtime
alter publication supabase_realtime add table public.notifications;
