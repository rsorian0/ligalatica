-- Ligalatica — Fase 4A: Web Push subscriptions
-- Armazena objetos PushSubscription dos usuários para envio de notificações

create table if not exists public.push_subscriptions (
  id          bigserial primary key,
  user_id     uuid        not null references public.profiles(id) on delete cascade,
  endpoint    text        not null,
  p256dh      text        not null,
  auth        text        not null,
  created_at  timestamptz not null default now(),
  unique (user_id, endpoint)
);

alter table public.push_subscriptions enable row level security;

create policy "push_subscriptions: usuário gerencia as suas"
  on public.push_subscriptions for all
  using  (user_id = auth.uid())
  with check (user_id = auth.uid());

grant select, insert, update, delete on public.push_subscriptions to authenticated;
grant usage, select on sequence push_subscriptions_id_seq to authenticated;
