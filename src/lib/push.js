// ── Ligalatica — Web Push (Fase 4A) ──────────────────────────────────────────
import { sb } from './supabase.js'

const VAPID_PUBLIC = import.meta.env.VITE_VAPID_PUBLIC_KEY

// Converte base64url → Uint8Array (necessário para applicationServerKey)
function urlBase64ToUint8Array(b64url) {
  const pad    = '='.repeat((4 - b64url.length % 4) % 4)
  const b64std = (b64url + pad).replace(/-/g, '+').replace(/_/g, '/')
  const raw    = atob(b64std)
  return Uint8Array.from([...raw].map(c => c.charCodeAt(0)))
}

/**
 * Solicita permissão de push ao usuário e salva a subscrição no Supabase.
 * Deve ser chamado após login, com interação do usuário (ex: clique).
 * Retorna true se subscrito, false se negado ou não suportado.
 */
export async function subscribePush(userId) {
  if (!sb || !userId) return false
  if (!('PushManager' in window) || !('serviceWorker' in navigator)) return false
  if (!VAPID_PUBLIC) { console.warn('[push] VITE_VAPID_PUBLIC_KEY não definida'); return false }

  try {
    const perm = Notification.permission === 'granted'
      ? 'granted'
      : await Notification.requestPermission()

    if (perm !== 'granted') return false

    const reg = await navigator.serviceWorker.ready
    let sub   = await reg.pushManager.getSubscription()

    if (!sub) {
      sub = await reg.pushManager.subscribe({
        userVisibleOnly:      true,
        applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC),
      })
    }

    const { endpoint, keys: { p256dh, auth } } = sub.toJSON()

    const { error } = await sb.from('push_subscriptions').upsert(
      { user_id: userId, endpoint, p256dh, auth },
      { onConflict: 'user_id,endpoint' }
    )
    if (error) throw error

    console.log('[push] subscrito com sucesso')
    return true
  } catch (e) {
    console.warn('[push] erro ao subscrever:', e.message)
    return false
  }
}

/**
 * Envia push para um usuário (pelo user_id) via Edge Function push-notify.
 * @param {string} targetUserId
 * @param {string} title
 * @param {string} body
 * @param {string} url
 * @param {string} type  — tipo da notificação: convite | convite_aceito | ep_registrado | ficha_criada | ficha_aprovada
 * Silencia erros — push nunca deve quebrar o fluxo principal.
 */
export async function sendPush(targetUserId, title, body, url = '/', type = 'push') {
  if (!sb || !targetUserId) return
  try {
    const { data: { session } } = await sb.auth.getSession()
    if (!session) return

    await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/push-notify`, {
      method:  'POST',
      headers: {
        'Content-Type':  'application/json',
        'Authorization': `Bearer ${session.access_token}`,
      },
      body: JSON.stringify({ user_id: targetUserId, title, body, url, type }),
    })
  } catch (e) {
    console.warn('[push] falha ao enviar:', e.message)
  }
}

/**
 * Busca o user_id de um usuário pelo email (via tabela profiles).
 * Usado para enviar push ao convidado pelo email do convite.
 */
export async function getUserIdByEmail(email) {
  if (!sb) return null
  const { data } = await sb
    .from('profiles')
    .select('id')
    .eq('email', email)
    .maybeSingle()
  return data?.id ?? null
}
