-- ═══════════════════════════════════════════════════════════════════════════════
-- Ligalatica — Fase 3d: Monitoramento de performance
-- ═══════════════════════════════════════════════════════════════════════════════

-- Ativa extensão de estatísticas de queries
create extension if not exists pg_stat_statements;

-- Função auxiliar: retorna queries com média acima do threshold (ms)
-- Chamada pela Edge Function perf-alert
create or replace function public.get_slow_queries(threshold_ms float default 200)
returns table (
  query          text,
  calls          bigint,
  mean_exec_time float,
  total_exec_time float
)
language sql
security definer
as $$
  select
    query,
    calls,
    mean_exec_time,
    total_exec_time
  from pg_stat_statements
  where mean_exec_time > threshold_ms
    and calls > 5          -- ignora queries chamadas poucas vezes
  order by mean_exec_time desc
  limit 10;
$$;
