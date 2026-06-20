# Guia: Configuração de Email no Supabase Dashboard

Execute este guia uma vez para ativar todos os templates customizados e o webhook de boas-vindas.

---

## Task #78 — Templates de Auth no Dashboard

Os templates HTML já estão prontos em `supabase/email-templates/`. Basta copiá-los no Dashboard.

### Passo a passo

1. Acesse o [Supabase Dashboard](https://supabase.com/dashboard) → seu projeto
2. Menu lateral: **Authentication** → **Email Templates**

### Template 1: Confirmação de email

- Clique em **Confirm signup**
- Em **Subject**: `Confirme seu email — Ligalatica`
- Em **Body**: cole o conteúdo de `supabase/email-templates/confirmacao-email.html`
- Clique em **Save**

### Template 2: Recuperação de senha

- Clique em **Reset password**
- Em **Subject**: `Redefinir senha da sua conta Ligalatica`
- Em **Body**: cole o conteúdo de `supabase/email-templates/recuperar-senha.html`
- Clique em **Save**

> **Variáveis usadas nos templates:**
> - `{{ .Email }}` — email do usuário
> - `{{ .ConfirmationURL }}` — link gerado pelo Supabase
>
> Não altere essas variáveis — são interpoladas automaticamente pelo Supabase Auth.

---

## Task #79 — Database Webhook para send-welcome

O webhook dispara `send-welcome` toda vez que um novo usuário se cadastra.

### Passo a passo

1. Acesse o [Supabase Dashboard](https://supabase.com/dashboard) → seu projeto
2. Menu lateral: **Database** → **Webhooks**
3. Clique em **Create a new hook**

### Configuração do webhook

| Campo | Valor |
|-------|-------|
| **Name** | `on_user_signup_send_welcome` |
| **Table** | `auth.users` |
| **Events** | `INSERT` |
| **Type** | `Supabase Edge Functions` |
| **Edge Function** | `send-welcome` |

4. Clique em **Confirm**

> O webhook envia o payload `{ type: "INSERT", record: { email, id, ... } }` para a função `send-welcome`,
> que já está preparada para receber e extrair o campo `email`.

---

## Deploy das Edge Functions

Se as funções ainda não foram deployadas, rode no terminal:

```bash
# Deploy de todas as funções
supabase functions deploy send-invite --project-ref SEU_PROJECT_REF
supabase functions deploy send-welcome --project-ref SEU_PROJECT_REF
supabase functions deploy send-invite-accepted --project-ref SEU_PROJECT_REF
supabase functions deploy push-notify --project-ref SEU_PROJECT_REF
```

Ou todas de uma vez:
```bash
supabase functions deploy --project-ref SEU_PROJECT_REF
```

### Variáveis de ambiente das funções

No Dashboard → **Edge Functions** → selecione cada função → **Secrets**:

| Variável | Valor |
|----------|-------|
| `RESEND_API_KEY` | sua chave do [Resend](https://resend.com) |
| `APP_URL` | `https://www.ligalatica.com.br` |
| `VAPID_PRIVATE_KEY` | sua VAPID private key (para push-notify) |

---

## Mapa completo do sistema de email

| Email | Quando dispara | Destinatário | Arquivo |
|-------|---------------|--------------|---------|
| Confirmação de conta | Cadastro | Novo usuário | `email-templates/confirmacao-email.html` |
| Recuperação de senha | Reset password | Usuário | `email-templates/recuperar-senha.html` |
| Convite para mesa | Mestre convida jogador | Jogador convidado | `functions/send-invite/` |
| Boas-vindas | Novo cadastro (Webhook) | Novo usuário | `functions/send-welcome/` |
| Convite aceito | Jogador aceita convite | Mestre | `functions/send-invite-accepted/` |
