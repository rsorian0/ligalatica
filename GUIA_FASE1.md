# Liga Galáctica — Guia Fase 1: Supabase + Magic Link Auth

> **Como usar este guia:** Os passos alternam entre o que você faz no Supabase Dashboard e o que o código já faz automaticamente. Siga na ordem — cada bloco depende do anterior.

---

## Antes de começar

O código desta fase já foi escrito e está em `ligalatica-v3.jsx` + `src/lib/supabase.js`. Você não precisa escrever código — só configurar o Supabase e instalar os pacotes.

**O que vai mudar no app:**
- Login com "link mágico" enviado por e-mail (sem senha)
- Sessão persiste entre abas e após fechar o browser
- Logout limpa sessão tanto local quanto no servidor
- Sem Supabase configurado: app continua funcionando em modo demo local

---

## Passo 1 — Instalar pacotes npm

No terminal, na pasta do projeto:

```bash
npm install @supabase/supabase-js @tanstack/react-query @tanstack/react-query-persist-client @tanstack/query-sync-storage-persister
```

Verifique que o build ainda passa:

```bash
npm run build
```

> ⚠️ O build vai **falhar** até você criar o arquivo `.env.local` no Passo 3. Isso é esperado.

---

## Passo 2 — Criar o projeto no Supabase Dashboard

1. Acesse [supabase.com](https://supabase.com) e faça login na sua conta
2. Clique em **"New project"**
3. Preencha:
   - **Name:** `ligagalatica` (ou qualquer nome)
   - **Database Password:** escolha uma senha forte e salve em lugar seguro
   - **Region:** `South America (São Paulo)` — mais próxima dos seus jogadores
4. Clique em **"Create new project"** e aguarde ~2 minutos

---

## Passo 3 — Copiar as credenciais

1. No Dashboard do projeto, vá em **Settings → API**
2. Copie os dois valores:
   - **Project URL** (ex: `https://abcxyz.supabase.co`)
   - **anon / public** key (começa com `eyJ...`)
3. Na raiz do projeto, crie o arquivo `.env.local`:

```bash
# .env.local — nunca commitar este arquivo!
VITE_SUPABASE_URL=https://SEU-PROJETO.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGci...
VITE_ENV=local
```

4. Verifique que `.env.local` está no `.gitignore`:

```bash
grep ".env.local" .gitignore || echo ".env.local" >> .gitignore
```

5. Agora o build deve passar:

```bash
npm run build
# ✓ built in X.XXs
```

---

## Passo 4 — Rodar a migração SQL

A migração cria todas as tabelas, RLS, triggers e índices.

### Opção A — Via Supabase Dashboard (mais simples)

1. No Dashboard, vá em **SQL Editor**
2. Clique em **"New query"**
3. Copie e cole o conteúdo de `supabase/migrations/20260618000000_initial_schema.sql`
4. Clique em **"Run"** (ou `Ctrl+Enter`)
5. Confirme que aparece: `Success. No rows returned`

### Opção B — Via Supabase CLI (para quando quiser automatizar)

```bash
# Instalar CLI (uma vez)
npm install -g supabase

# Linkar ao projeto
supabase login
supabase link --project-ref SEU-PROJECT-REF

# Rodar migração
supabase db push
```

---

## Passo 5 — Configurar Magic Link (autenticação por e-mail)

### 5a — URL de redirecionamento

1. No Dashboard, vá em **Authentication → URL Configuration**
2. Em **Site URL**, coloque: `http://localhost:5173` (para desenvolvimento local)
3. Em **Redirect URLs**, adicione:
   - `http://localhost:5173`
   - `http://localhost:5173/**`
4. Salve

> Quando for para produção, adicione também a URL de produção aqui.

### 5b — Verificar configuração de e-mail

1. Vá em **Authentication → Providers → Email**
2. Confirme que **"Enable Email provider"** está ativo
3. **"Confirm email"** pode ficar desativado por ora (facilita testes)
4. **"Magic Link"** deve estar ativado por padrão — confirme

---

## Passo 6 — Testar o Magic Link

1. Inicie o servidor de dev:

```bash
npm run dev
```

2. Abra `http://localhost:5173`
3. O app agora mostra: **"Entrar no acervo"** com campo de e-mail
4. Digite seu e-mail e clique em **"Enviar link mágico ✦"**
5. Verifique seu e-mail — chegará uma mensagem do Supabase
6. Clique no link → browser abre o app → você entra automaticamente

> O Supabase usa seu próprio serviço de e-mail durante desenvolvimento. Para produção, conecte um provedor como **Resend** (recomendado) em **Settings → Auth → SMTP**.

---

## Passo 7 — Verificar no Dashboard

1. No Dashboard, vá em **Authentication → Users**
2. Você deve ver seu usuário listado após o login
3. Vá em **Table Editor → profiles**
4. O trigger `on_auth_user_created` deve ter criado automaticamente uma linha com seu e-mail

---

## Como o app se comporta agora

| Situação | Comportamento |
|----------|---------------|
| `.env.local` não existe | App abre em modo demo (botão "Entrar no acervo" direto) |
| `.env.local` configurado | Tela de Magic Link |
| Usuário clica no link do e-mail | Entra automaticamente, sessão persiste |
| Usuário fecha e reabre o browser | Sessão restaurada automaticamente |
| Usuário clica em "Sair da conta" | Sessão destruída no Supabase + localStorage limpo |

---

## Estrutura de arquivos criada nesta fase

```
ligagalatica/
├── .env.example                    ← template de variáveis
├── .env.local                      ← suas credenciais (não commitar!)
├── src/
│   ├── lib/
│   │   ├── supabase.js             ← cliente Supabase (sb, hasSb)
│   │   └── queryClient.js          ← React Query + persister
│   ├── App.jsx                     ← espelho de ligalatica-v3.jsx
│   └── main.jsx
├── supabase/
│   └── migrations/
│       └── 20260618000000_initial_schema.sql
└── ligalatica-v3.jsx               ← fonte canônica (modificada)
```

---

## Próximos passos — Fase 2

Após validar o login, a Fase 2 migrará os dados de campanhas do localStorage para o Supabase:

1. Hook `useCampanhas()` com React Query — lê do Supabase, cache offline
2. Dual-write: cada `updCamp` escreve no Supabase E localStorage simultaneamente
3. Migração de dados existentes: exportar localStorage → importar via SQL
4. Convites reais por e-mail via Resend + Supabase Edge Functions
5. Fichas sincronizadas entre dispositivos

---

## Troubleshooting

**"Invalid API key"** → Verifique se copiou a chave `anon/public` (não a `service_role`)

**Link do e-mail não chega** → Verifique spam. Em dev, Supabase limita a 4 e-mails/hora por IP.

**"Email link is invalid or has expired"** → O link dura 1 hora. Solicite um novo.

**App abre em modo demo após configurar `.env.local`** → Verifique se o Vite foi reiniciado após criar o arquivo (é necessário reiniciar `npm run dev`).

**Tabela `profiles` não criada** → Verifique se a migração rodou sem erros no SQL Editor.
