// Edge Function: send-auth-email
// Intercepta o Auth Hook "send_email" do Supabase e envia emails
// de recuperação de senha e confirmação via Resend com template customizado.
//
// Configuração no Dashboard:
// Authentication → Auth Hooks → Send Email → URL desta função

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
const SUPABASE_URL   = Deno.env.get("SUPABASE_URL")   ?? ""
const APP_URL        = "https://www.ligalatica.com.br"
const FROM_EMAIL     = "no-reply@ligalatica.com.br"
const FROM_NAME      = "Ligalatica"

serve(async (req) => {
  // Supabase envia POST com o payload do hook
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 })
  }

  let payload: any
  try {
    payload = await req.json()
  } catch {
    return new Response(JSON.stringify({ error: "Invalid JSON" }), { status: 400 })
  }

  const { user, email_data } = payload ?? {}
  const {
    token_hash,
    redirect_to,
    email_action_type,
    site_url,
  } = email_data ?? {}

  const userEmail = user?.email
  if (!userEmail || !token_hash) {
    // Não é um payload de email — retorna OK para não bloquear
    return new Response(JSON.stringify({}), { status: 200 })
  }

  // Monta a URL de confirmação
  // site_url do hook pode vir como "https://project.supabase.co/auth/v1" — removemos o sufixo
  const rawBase = (site_url || SUPABASE_URL).replace(/\/auth\/v1\/?$/, "")

  // redirect_to do hook chega sem scheme — usamos APP_URL como fallback garantido
  const appRedirectByType: Record<string, string> = {
    recovery:     `${APP_URL}?reset=1`,
    signup:       APP_URL,
    email_change: APP_URL,
    magiclink:    APP_URL,
    invite:       APP_URL,
  }
  const finalRedirect = appRedirectByType[email_action_type] ?? APP_URL
  const redirectParam = `&redirect_to=${encodeURIComponent(finalRedirect)}`

  const typeParam = email_action_type === "recovery" ? "recovery"
    : email_action_type === "signup"    ? "signup"
    : email_action_type === "magiclink" ? "magiclink"
    : email_action_type === "invite"    ? "invite"
    : email_action_type

  const confirmationUrl = `${rawBase}/auth/v1/verify?token=${token_hash}&type=${typeParam}${redirectParam}`

  // ── Conteúdo por tipo ────────────────────────────────────────────────────
  let subject: string
  let html: string

  if (email_action_type === "recovery") {
    subject = "Redefinir senha — Ligalatica"
    html = emailTemplate({
      preheader: "Redefina sua senha da Ligalatica",
      body: [
        emailText(`Recebemos um pedido para redefinir a senha da sua conta ${emailHighlight(userEmail)}.`),
        emailBlock(userEmail),
        `<div style="margin:16px 0;padding:12px 16px;background:rgba(200,80,80,.08);border:1px solid rgba(200,80,80,.2);border-radius:8px;">
          <p style="margin:0;font-size:12px;color:rgba(220,130,130,.7);font-family:Georgia,serif;line-height:1.6;">
            🔒 Se você não solicitou a redefinição, ignore este email — sua conta está segura.
          </p>
        </div>`,
        emailDivider(),
        `<p style="margin:20px 0 0;font-size:12px;color:rgba(232,216,180,.35);font-family:Georgia,serif;line-height:1.6;">
          O link expira em 1 hora por segurança.
        </p>`,
      ].join(""),
      ctaText: "Redefinir senha",
      ctaUrl: confirmationUrl,
      footerNote: "Se você não solicitou a redefinição de senha, pode ignorar este email.",
    })

  } else if (email_action_type === "signup" || email_action_type === "email_change") {
    subject = "Confirme seu email — Ligalatica"
    html = emailTemplate({
      preheader: "Confirme seu email para entrar na Ligalatica",
      body: [
        emailText(`Bem-vindo à Ligalatica! Clique no botão abaixo para confirmar seu email e ativar sua conta.`),
        emailBlock(userEmail),
        emailDivider(),
      ].join(""),
      ctaText: "Confirmar email",
      ctaUrl: confirmationUrl,
      footerNote: "Se você não criou uma conta na Ligalatica, pode ignorar este email.",
    })

  } else if (email_action_type === "magiclink") {
    subject = "Seu link de acesso — Ligalatica"
    html = emailTemplate({
      preheader: "Seu link de acesso à Ligalatica",
      body: [
        emailText(`Aqui está o seu link de acesso para entrar na ${emailHighlight("Ligalatica")}. O link é válido por 1 hora.`),
        emailBlock(userEmail),
        emailDivider(),
      ].join(""),
      ctaText: "Entrar na Ligalatica",
      ctaUrl: confirmationUrl,
      footerNote: "Se você não solicitou este acesso, pode ignorar este email.",
    })

  } else {
    // Tipo desconhecido — deixa o Supabase lidar
    return new Response(JSON.stringify({}), { status: 200 })
  }

  // ── Envia via Resend ─────────────────────────────────────────────────────
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${RESEND_API_KEY}`,
    },
    body: JSON.stringify({
      from: `${FROM_NAME} <${FROM_EMAIL}>`,
      to:   [userEmail],
      subject,
      html,
    }),
  })

  if (!res.ok) {
    const err = await res.text()
    console.error("[send-auth-email] Resend erro:", err)
    // Retorna erro para o Supabase tentar o fallback
    return new Response(JSON.stringify({ error: err }), { status: 500 })
  }

  // Retorna {} para sinalizar ao Supabase que o email foi enviado com sucesso
  return new Response(JSON.stringify({}), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  })
})
