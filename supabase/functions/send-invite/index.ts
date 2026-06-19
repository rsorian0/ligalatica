import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY") ?? ""
const APP_URL        = Deno.env.get("APP_URL") ?? "https://www.ligalatica.com.br"
const SUPABASE_URL   = Deno.env.get("SUPABASE_URL")!
const SUPABASE_ANON  = Deno.env.get("SUPABASE_ANON_KEY")!

const cors = {
  "Access-Control-Allow-Origin":  "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors })

  try {
    const { campanha_id, local_camp_id, camp_title, invitee_email, token } =
      await req.json()

    if (!invitee_email || !camp_title || !token) {
      return new Response(JSON.stringify({ error: "Parâmetros inválidos" }), {
        status: 400, headers: { ...cors, "Content-Type": "application/json" },
      })
    }

    // Identifica o mestre pelo token de auth
    const authHeader = req.headers.get("Authorization") ?? ""
    const sb = createClient(SUPABASE_URL, SUPABASE_ANON, {
      global: { headers: { Authorization: authHeader } },
    })
    const { data: { user } } = await sb.auth.getUser()
    if (!user) {
      return new Response(JSON.stringify({ error: "Não autorizado" }), {
        status: 401, headers: { ...cors, "Content-Type": "application/json" },
      })
    }

    // Busca nome do mestre
    const { data: profile } = await sb
      .from("profiles")
      .select("name")
      .eq("id", user.id)
      .single()
    const inviterName = profile?.name || user.email?.split("@")[0] || "Um mestre"

    // Monta URL de aceite
    const joinUrl = `${APP_URL}?invite=${token}`

    // Envia email via Resend
    if (!RESEND_API_KEY) {
      console.warn("[send-invite] RESEND_API_KEY não configurada — email simulado")
      console.log(`[send-invite] Convite para ${invitee_email}: ${joinUrl}`)
      return new Response(JSON.stringify({ success: true, simulated: true }), {
        status: 200, headers: { ...cors, "Content-Type": "application/json" },
      })
    }

    const emailRes = await fetch("https://api.resend.com/emails", {
      method:  "POST",
      headers: {
        Authorization:  `Bearer ${RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from:    "Ligalatica <no-reply@ligalatica.com.br>",
        to:      [invitee_email],
        subject: `${inviterName} te convidou para "${camp_title}"`,
        html: `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"/></head>
<body style="margin:0;padding:0;background:#0e0c1a;font-family:Georgia,serif;">
  <div style="max-width:480px;margin:40px auto;background:#13111f;border:1px solid rgba(255,255,255,.1);border-radius:16px;padding:40px 32px;">
    <p style="font-size:28px;margin:0 0 4px;letter-spacing:2px;color:#d4a84b;font-weight:700;">⚔ LIGALATICA</p>
    <p style="font-size:11px;color:#e8d8b460;margin:0 0 28px;letter-spacing:4px;text-transform:uppercase;">Onde campanhas ganham memória</p>

    <p style="font-size:16px;color:#e8d8b4;line-height:1.6;margin:0 0 8px;">
      <strong style="color:#d4a84b;">${inviterName}</strong> te convidou para a campanha
    </p>
    <p style="font-size:22px;font-weight:700;color:#e8d8b4;margin:0 0 28px;">"${camp_title}"</p>

    <a href="${joinUrl}"
       style="display:inline-block;padding:14px 28px;background:#d4a84b;color:#0e0c1a;border-radius:10px;text-decoration:none;font-weight:700;font-size:15px;letter-spacing:.5px;">
      Entrar na mesa →
    </a>

    <p style="font-size:12px;color:#e8d8b440;margin:28px 0 0;line-height:1.5;">
      Se você não esperava este convite, pode ignorar este e-mail.<br/>
      O link é válido para uso único.
    </p>
  </div>
</body>
</html>`,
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
