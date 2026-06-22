// Ligalatica — Edge Function: push-notify
// Recebe { user_id, title, body, url } e envia Web Push
// para todas as subscrições do usuário via VAPID.

// @ts-ignore — web-push tem tipos parciais no Deno
import webPush from 'npm:web-push@3.6.7'
import { createClient } from 'npm:@supabase/supabase-js@2'

const VAPID_PUBLIC  = Deno.env.get('VAPID_PUBLIC_KEY')!
const VAPID_PRIVATE = Deno.env.get('VAPID_PRIVATE_KEY')!
const SUPABASE_URL  = Deno.env.get('SUPABASE_URL')!
const SERVICE_KEY   = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

webPush.setVapidDetails(
  'mailto:no-reply@ligalatica.com.br',
  VAPID_PUBLIC,
  VAPID_PRIVATE
)

const CORS = {
  'Access-Control-Allow-Origin':  '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: CORS })
  }

  try {
    const { user_id, title, body, url = '/' } = await req.json()
    if (!user_id || !title) {
      return new Response('missing user_id or title', { status: 400, headers: CORS })
    }

    const sb = createClient(SUPABASE_URL, SERVICE_KEY)
    const { data: subs, error } = await sb
      .from('push_subscriptions')
      .select('endpoint, p256dh, auth')
      .eq('user_id', user_id)

    if (error) throw error
    if (!subs?.length) {
      return new Response(JSON.stringify({ sent: 0 }), { status: 200, headers: { ...CORS, 'Content-Type': 'application/json' } })
    }

    const payload = JSON.stringify({ title, body, url })

    const results = await Promise.allSettled(
      subs.map(s =>
        webPush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          payload,
          { TTL: 86400 }
        )
      )
    )

    const sent = results.filter(r => r.status === 'fulfilled').length
    console.log(`[push-notify] sent ${sent}/${subs.length} to user ${user_id}`)

    return new Response(JSON.stringify({ sent, total: subs.length }), {
      status: 200,
      headers: { ...CORS, 'Content-Type': 'application/json' },
    })
  } catch (err) {
    console.error('[push-notify]', err)
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { ...CORS, 'Content-Type': 'application/json' },
    })
  }
})
