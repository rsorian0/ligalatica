// ── Ligalatica — Notificações persistentes (Supabase) ────────────────────────
import { sb } from './supabase.js'

/**
 * Insere uma notificação no banco para um usuário pelo email.
 * Busca o user_id pelo email na tabela profiles.
 */
export async function addNotifToDb({ forEmail, type, message, campTitle, campId, url, charName }) {
  if (!sb || !forEmail) return null

  // Resolve user_id pelo email
  const { data: profile } = await sb
    .from('profiles')
    .select('id')
    .eq('email', forEmail)
    .maybeSingle()

  if (!profile?.id) return null  // usuário ainda não tem conta

  const { data, error } = await sb
    .from('notifications')
    .insert({
      user_id:    profile.id,
      type:       type || 'push',
      message:    message || '',
      camp_title: campTitle || null,
      camp_id:    campId   || null,
      url:        url      || null,
      char_name:  charName || null,
      read:       false,
    })
    .select('id')
    .single()

  if (error) { console.warn('[notif] erro ao inserir:', error.message); return null }
  return data?.id ?? null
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
