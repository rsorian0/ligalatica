// ── Ligalatica — Notificações persistentes (Supabase) ────────────────────────
import { sb } from './supabase.js'

/**
 * Insere uma notificação no banco para um usuário pelo email.
 * Usa RPC security-definer para contornar RLS ao inserir para outro usuário.
 * (INSERT direto + .select() falhava 403 porque SELECT RLS bloqueia user_id != auth.uid())
 */
export async function addNotifToDb({ forEmail, type, message, campTitle, campId, url, charName }) {
  if (!sb || !forEmail) return null

  const { error } = await sb.rpc('add_notification_for_user', {
    p_for_email:  forEmail,
    p_type:       type     || 'push',
    p_message:    message  || '',
    p_camp_title: campTitle || null,
    p_camp_id:    campId != null ? Number(campId) : null,
    p_url:        url      || null,
    p_char_name:  charName || null,
  })

  if (error) { console.warn('[notif] erro ao inserir:', error.message); return null }
  return null  // ID não é necessário — a notif já foi inserida
}

/**
 * Busca todas as notificações do usuário logado (mais recentes primeiro).
 */
export async function fetchNotifs(userId) {
  if (!sb || !userId) return []
  const { data, error } = await sb
    .from('notifications')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(50)
  if (error) { console.warn('[notif] erro ao buscar:', error.message); return [] }
  return data || []
}

/**
 * Marca uma notificação como lida.
 */
export async function markNotifRead(notifId) {
  if (!sb || !notifId) return
  await sb.from('notifications').update({ read: true }).eq('id', notifId)
}

/**
 * Marca todas as notificações do usuário como lidas.
 */
export async function markAllNotifsRead(userId) {
  if (!sb || !userId) return
  await sb.from('notifications').update({ read: true }).eq('user_id', userId).eq('read', false)
}

/**
 * Remove todas as notificações lidas do usuário.
 */
export async function deleteReadNotifs(userId) {
  if (!sb || !userId) return
  await sb.from('notifications').delete().eq('user_id', userId).eq('read', true)
}
