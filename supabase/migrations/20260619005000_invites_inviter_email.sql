-- Adiciona email do mestre à tabela invites
-- Necessário para notificar o mestre quando o jogador aceita o convite

alter table invites
  add column if not exists inviter_email text;
