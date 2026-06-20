import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import {
  emailTemplate,
  emailText,
  emailHighlight,
  emailBlock,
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
    // camp_title: nome da mesa
    // player_name: nome do jogador que aceitou
    // player_email: email do jogador
    // master_email: email do mestre (destinatário)
    const { camp_title, player_name, player_email, master_email } = await req.json()

    if (!master_email || !camp_title) {
      return new Response(JSON.stringify({ error: "Parâmetros inválidos" }), {
        status: 400, headers: { ...cors, "Content-Type": "application/json" },
      })
    }

    const playerLabel = player_name || player_email || "Um jogador"

    if (!RESEND_API_KEY) {
      console.warn("[send-invite-accepted] RESEND_API_KEY não configurada — email simulado")
      return new Response(JSON.stringify({ success: true, simulated: true }), {
        status: 200, headers: { ...cors, "Content-Type": "application/json" },
      })
    }

    const body =
      emailText(`${emailHighlight(playerLabel)} aceitou o convite e entrou na sua campanha:`) +
      emailBlock(`"${camp_title}"`) +
      emailDivider() +
      emailText(`Agora você pode acompanhar a ficha do jogador pela tela da mesa. Quando ele criar e enviar a ficha para aprovação, você será notificado.`) +
      emailText(`Acesse o Ligalatica para ver quem está na campanha e liberar a ficha quando estiver pronta.`)

    const html = emailTemplate({
      preheader: `${playerLabel} entrou em "${camp_title}" — acesse o Ligalatica para ver a mesa`,
      body,
      ctaText:    "Ver a mesa",
      ctaUrl:     APP_URL,
      footerNote: "Você recebeu este email porque alguém aceitou um convite para uma mesa que você criou no Ligalatica.",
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
        to:      [master_email],
        subject: `${playerLabel} entrou em "${camp_title}"`,
        html,
      }),
    })

    if (!emailRes.ok) {
      const errText = await emailRes.text()
      console.error("[send-invite-accepted] Resend error:", errText)
      return new Response(JSON.stringify({ error: errText }), {
        status: 502, headers: { ...cors, "Content-Type": "application/json" },
      })
    }

    console.log("[send-invite-accepted] Email enviado para:", master_email)
    return new Response(JSON.stringify({ success: true }), {
      status: 200, headers: { ...cors, "Content-Type": "application/json" },
    })

  } catch (err) {
    console.error("[send-invite-accepted] Erro:", err)
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500, headers: { ...cors, "Content-Type": "application/json" },
    })
  }
})
