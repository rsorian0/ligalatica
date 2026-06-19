import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"

// Envia alerta para Discord quando há queries lentas (>200ms média)
// Chamada via pg_cron a cada hora (configurar no Supabase Dashboard)

const DISCORD_WEBHOOK = Deno.env.get("DISCORD_WEBHOOK_URL") ?? ""
const SUPABASE_URL    = Deno.env.get("SUPABASE_URL")!
const SUPABASE_KEY    = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
const THRESHOLD_MS    = 200

serve(async () => {
  try {
    const sb = createClient(SUPABASE_URL, SUPABASE_KEY)

    // Busca queries lentas
    const { data, error } = await sb.rpc("get_slow_queries", { threshold_ms: THRESHOLD_MS })
    if (error) {
      console.error("[perf-alert] Erro ao buscar queries:", error.message)
      return new Response(JSON.stringify({ error: error.message }), { status: 500 })
    }

    const slow = data || []
    if (slow.length === 0) {
      console.log("[perf-alert] Nenhuma query lenta encontrada.")
      return new Response(JSON.stringify({ ok: true, slow: 0 }), { status: 200 })
    }

    // Formata mensagem
    const lines = slow.map((q: { query: string; mean_exec_time: number; calls: number }) =>
      `• \`${q.query.slice(0, 80)}…\`\n  ⏱ ${q.mean_exec_time.toFixed(0)}ms média · ${q.calls} chamadas`
    )
    const msg = `🐢 **Ligalatica — Queries lentas (>${THRESHOLD_MS}ms)**\n\n${lines.join("\n\n")}`

    if (DISCORD_WEBHOOK) {
      await fetch(DISCORD_WEBHOOK, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: msg }),
      })
      console.log(`[perf-alert] Alerta enviado para Discord (${slow.length} queries).`)
    } else {
      console.log("[perf-alert] DISCORD_WEBHOOK_URL não configurada — log apenas:")
      console.log(msg)
    }

    return new Response(JSON.stringify({ ok: true, slow: slow.length }), { status: 200 })
  } catch (err) {
    console.error("[perf-alert] Erro:", err)
    return new Response(JSON.stringify({ error: String(err) }), { status: 500 })
  }
})
