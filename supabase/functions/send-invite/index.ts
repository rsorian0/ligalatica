import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import {
  emailTemplate,
  emailText,
  emailHighlight,
  emailBlock,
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
    const { camp_title, invitee_email, inviter_name } = await req.json()

    if (!invitee_email || !camp_title) {
      return new Response(JSON.stringify({ error: "Parâmetros inválidos" }), {
        status: 400, headers: { ...cors, "Content-Type": "application/json" },
      })
    }

    const inviterName = inviter_name || "Um mestre"

    if (!RESEND_API_KEY) {
      console.warn("[send-invite] RESEND_API_KEY não configurada — email simulado")
      return new Response(JSON.stringify({ success: true, simulated: true }), {
        status: 200, headers: { ...cors, "Content-Type": "application/json" },
      })
    }

    const body =
      emailText(`${emailHighlight(inviterName)} te convidou para uma campanha na Ligalatica:`) +
      emailBlock(`"${camp_title}"`) +
      emailDivider() +
      emailText(`Para aceitar o convite, siga os passos abaixo:`) +
      emailSteps([
        `Acesse <strong style="color:#d4a84b;">ligalatica.com.br</strong>`,
        `Crie sua conta — ou faça login se já tiver uma`,
        `Clique no <strong style="color:#d4a84b;">sininho 🔔</strong> de notificações`,
        `Clique em <strong style="color:#d4a84b;">Aceitar</strong> no convite da mesa`,
      ])

    const html = emailTemplate({
      preheader: `${inviterName} te convidou para "${camp_title}" na Ligalatica`,
      body,
      ctaText:    "Entrar no Ligalatica",
      ctaUrl:     APP_URL,
      footerNote: "Se você não esperava este convite, pode ignorar este email com segurança.",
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
        to:      [invitee_email],
        subject: `${inviterName} te convidou para "${camp_title}" na Ligalatica`,
        html,
      }),
    })

    if (!emailRes.ok) {
      const errText = await emailRes.text()
      console.error("[send-invite] Resend error:", errText)
      return new Response(JSON.stringify({ error: errText }), {
        status: 502, headers: { ...cors, "Content-Type": "application/json" },
      })
    }

    return new Response(JSON.stringify({ success: true }), {
      status: 200, headers: { ...cors, "Content-Type": "application/json" },
    })

  } catch (err) {
    console.error("[send-invite] Erro:", err)
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500, headers: { ...cors, "Content-Type": "application/json" },
    })
  }
})
