-- Adiciona char_name à tabela notifications para que o mestre possa navegar
-- à ficha correta ao clicar "Ver ficha" após receber notif ficha_criada
ALTER TABLE public.notifications
  ADD COLUMN IF NOT EXISTS char_name text;
