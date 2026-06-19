/**
 * Template de email padrão Ligalatica.
 * Usado por todas as Edge Functions que enviam emails.
 */

export interface EmailTemplateOptions {
  /** Título no pré-cabeçalho (texto oculto que aparece no preview do cliente de email) */
  preheader?: string
  /** Conteúdo HTML do corpo — use emailText(), emailSteps(), emailHighlight() para montar */
  body: string
  /** Texto do botão CTA */
  ctaText: string
  /** URL do botão CTA */
  ctaUrl: string
  /** Nota de rodapé customizada */
  footerNote?: string
  /** URL base do app (padrão: https://www.ligalatica.com.br) */
  appUrl?: string
}

/** Parágrafo de texto padrão */
export function emailText(html: string): string {
  return `<p style="margin:0 0 14px;font-size:16px;color:rgba(232,216,180,.85);font-family:Georgia,'Times New Roman',serif;line-height:1.7;">${html}</p>`
}

/** Nome em destaque dourado */
export function emailHighlight(text: string): string {
  return `<strong style="color:#d4a84b;">${text}</strong>`
}

/** Bloco de destaque (nome da campanha, título, etc.) */
export function emailBlock(html: string): string {
  return `<div style="margin:16px 0;padding:16px 20px;background:rgba(212,168,75,.07);border-left:3px solid #d4a84b;border-radius:0 8px 8px 0;">
  <p style="margin:0;font-size:20px;font-weight:700;color:#e8d8b4;font-family:Georgia,'Times New Roman',serif;">${html}</p>
</div>`
}

/** Lista numerada de passos */
export function emailSteps(steps: string[]): string {
  const items = steps.map((s, i) => `
    <tr>
      <td valign="top" style="padding:6px 12px 6px 0;white-space:nowrap;">
        <span style="display:inline-block;width:22px;height:22px;background:#d4a84b;color:#0a0917;border-radius:50%;font-size:11px;font-weight:700;font-family:Georgia,serif;text-align:center;line-height:22px;">${i + 1}</span>
      </td>
      <td valign="top" style="padding:6px 0;">
        <p style="margin:0;font-size:14px;color:rgba(232,216,180,.7);font-family:Georgia,'Times New Roman',serif;line-height:1.6;">${s}</p>
      </td>
    </tr>`).join('')
  return `<table cellpadding="0" cellspacing="0" border="0" style="margin:16px 0;">${items}</table>`
}

/** Divisor decorativo */
export function emailDivider(): string {
  return `<div style="height:1px;background:linear-gradient(90deg,transparent,rgba(212,168,75,.3) 30%,rgba(212,168,75,.3) 70%,transparent);margin:24px 0;"></div>`
}

/** Monta o HTML completo do email */
export function emailTemplate(opts: EmailTemplateOptions): string {
  const appUrl = opts.appUrl ?? 'https://www.ligalatica.com.br'
  const preheader = opts.preheader ?? ''

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width,initial-scale=1"/>
  <meta name="x-apple-disable-message-reformatting"/>
  <!--[if mso]><noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript><![endif]-->
</head>
<body style="margin:0;padding:0;background:#0a0917;font-family:Georgia,'Times New Roman',serif;-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%;">

  <!-- Preheader oculto -->
  <div style="display:none;font-size:1px;color:#0a0917;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;">${preheader}&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;</div>

  <!-- Wrapper externo -->
  <table width="100%" cellpadding="0" cellspacing="0" border="0" role="presentation" style="background:#0a0917;">
    <tr>
      <td align="center" style="padding:40px 16px;">

        <!-- Card principal -->
        <table width="100%" cellpadding="0" cellspacing="0" border="0" role="presentation"
          style="max-width:520px;background:#13111f;border:1px solid rgba(212,168,75,.2);border-radius:16px;overflow:hidden;">

          <!-- Cabeçalho com logo -->
          <tr>
            <td style="background:#0e0c1a;padding:32px 36px 24px;">
              <table cellpadding="0" cellspacing="0" border="0" role="presentation">
                <tr>
                  <td>
                    <div style="font-size:10px;letter-spacing:7px;text-transform:uppercase;color:#d4a84b;font-weight:700;font-family:Georgia,serif;margin-bottom:6px;">⚔&nbsp;&nbsp;LIGALATICA</div>
                    <div style="font-size:9px;letter-spacing:3px;text-transform:uppercase;color:rgba(232,216,180,.3);font-family:Georgia,serif;">Onde campanhas ganham memória</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Linha dourada decorativa -->
          <tr>
            <td style="height:2px;background:linear-gradient(90deg,rgba(212,168,75,0),#d4a84b 25%,#d4a84b 75%,rgba(212,168,75,0));"></td>
          </tr>

          <!-- Corpo -->
          <tr>
            <td style="padding:36px 36px 28px;">
              ${opts.body}

              <!-- Botão CTA -->
              <table cellpadding="0" cellspacing="0" border="0" role="presentation" style="margin-top:28px;">
                <tr>
                  <td style="border-radius:10px;" bgcolor="#d4a84b">
                    <a href="${opts.ctaUrl}"
                       style="display:inline-block;padding:14px 32px;background:#d4a84b;color:#0a0917;border-radius:10px;text-decoration:none;font-weight:700;font-size:15px;font-family:Georgia,'Times New Roman',serif;letter-spacing:.5px;">
                      ${opts.ctaText} →
                    </a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Rodapé -->
          <tr>
            <td style="padding:20px 36px 28px;border-top:1px solid rgba(255,255,255,.06);">
              <p style="margin:0 0 6px;font-size:11px;color:rgba(232,216,180,.3);font-family:Georgia,serif;line-height:1.6;">
                ${opts.footerNote ?? 'Se você não esperava este email, pode ignorá-lo com segurança.'}
              </p>
              <p style="margin:0;font-size:10px;color:rgba(232,216,180,.2);font-family:Georgia,serif;">
                © Ligalatica &middot;
                <a href="${appUrl}" style="color:rgba(212,168,75,.45);text-decoration:none;">ligalatica.com.br</a>
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`
}
