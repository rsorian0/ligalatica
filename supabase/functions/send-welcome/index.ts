import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import {
  emailTemplate,
  emailText,
  emailHighlight,
  emailSteps,
  emailDivider,
} from "../_shared/emailTemplate.ts"

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY") ?? ""
const APP_URL        = Deno.env.get("APP_URL") ?? "https://www.ligalatica.com.br"

const cors = {
  "Access-Control-Allow-Origin":  "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors })

  try {
    // Acionado por Database Webhook em auth.users INSERT
    // Payload: { type: "INSERT", record: { email, id, ... } }
    const payload = await req.json()
    const email = payload?.record?.email ?? payload?.email

    if (!email) {
      return new Response(JSON.stringify({ error: "Email não encontrado no payload" }), {
        status: 400, headers: { ...cors, "Content-Type": "application/json" },
      })
    }

    if (!RESEND_API_KEY) {
      console.warn("[send-welcome] RESEND_API_KEY não configurada — email simulado")
      return new Response(JSON.stringify({ success: true, simulated: true }), {
        status: 200, headers: { ...cors, "Content-Type": "application/json" },
      })
    }

    const body =
      emailText(`Sua conta está pronta. Bem-vindo ao ${emailHighlight("Ligalatica")} — o lugar onde as histórias das suas campanhas de RPG ganham vida e memória.`) +
      emailDivider() +
      emailText(`Para começar, aqui está o que você pode fazer:`) +
      emailSteps([
        `Crie sua ${emailHighlight("primeira mesa")} ou entre em uma campanha existente`,
        `Adicione jogadores com o ${emailHighlight("sistema de convites")} por email`,
        `Registre sessões, cenas e personagens no ${emailHighlight("Diário do Cronista")}`,
        `Acesse sua ${emailHighlight("Ficha do personagem")} e exporte em PDF`,
      ])

    const html = emailTemplate({
      preheader: "Sua conta no Ligalatica está pronta. Hora de começar a aventura.",
      body,
      ctaText:    "Ir para o Ligalatica",
      ctaUrl:     APP_URL,
      footerNote: "Você recebeu este email por ter criado uma conta no Ligalatica.",
      appUrl:     APP_URL,
    })

    const emailRes = await fetch("https://api.resend.com/emails", {
      method:  "POST",
      headers: {
        Authorization:  `Bearer ${RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from:    "Ligalatica <no-reply@ligalatica.com.br>",
        to:      [email],
        subject: "Bem-vindo ao Ligalatica! Sua aventura começa aqui",
        html,
      }),
    })

    if (!emailRes.ok) {
      const errText = await emailRes.text()
      console.error("[send-welcome] Resend error:", errText)
      return new Response(JSON.stringify({ error: errText }), {
        status: 502, headers: { ...cors, "Content-Type": "application/json" },
      })
    }

    console.log("[send-welcome] Email de boas-vindas enviado para:", email)
    return new Response(JSON.stringify({ success: true }), {
      status: 200, headers: { ...cors, "Content-Type": "application/json" },
    })

  } catch (err) {
    console.error("[send-welcome] Erro:", err)
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500, headers: { ...cors, "Content-Type": "application/json" },
    })
  }
})
