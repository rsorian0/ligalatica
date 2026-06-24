// ── useNotifications ────────────────────────────────────────────────────────
// Gerencia o estado de notificações: persistência local, sync com Supabase,
// real-time channel (postgres_changes) e handler de mensagens do SW.

import { useState, useEffect } from 'react'
import { sb, hasSb } from '../lib/supabase.js'
import { addNotifToDb, fetchNotifs, markAllNotifsRead, deleteReadNotifs } from '../lib/notifications.js'
import { fetchPendingInvitesByEmail } from '../lib/fichas.js'
import { showToast } from '../components/ui/Toast.jsx'

function rowToNotif(r, email) {
  return {
    _dbId:     r.id,
    id:        r.id,
    for:       email,
    type:      r.type,
    message:   r.message,
    campTitle: r.camp_title,
    campId:    r.camp_id,
    url:       r.url,
    charName:  r.char_name || null,
    read:      r.read,
    createdAt: new Date(r.created_at).toLocaleDateString('pt-BR'),
  }
}

export function useNotifications(user) {
  const [notifications, setNotifications] = useState(() => {
    try {
      const s = localStorage.getItem('ligalatica_notifs')
      const stored = s ? JSON.parse(s) : []
      return stored.filter(n => typeof n.id === 'number' && n.id >= 1000)
    } catch { return [] }
  })
  const [notifPanel, setNotifPanel] = useState(false)

  // Persiste no localStorage
  useEffect(() => {
    try { localStorage.setItem('ligalatica_notifs', JSON.stringify(notifications)) } catch {}
  }, [notifications])

  // Real-time: notificações novas chegam do banco
  useEffect(() => {
    if (!hasSb || !user?.id) return
    const channel = sb.channel(`notifs-${user.id}`)
      .on('postgres_changes', {
        event: 'INSERT', schema: 'public', table: 'notifications',
        filter: `user_id=eq.${user.id}`,
      }, (payload) => {
        const row = payload.new
        setNotifications(prev => {
          if (prev.some(n => n._dbId === row.id)) return prev
          // Remove notif local pendente do mesmo tipo+campId (evita duplicata com versão local)
          const deduped = prev.filter(n => n._dbId || n.type !== row.type || n.campId !== row.camp_id)
          return [rowToNotif(row, user.email), ...deduped]
        })
        showToast(row.message, 'info')
      })
      .subscribe()
    return () => sb.removeChannel(channel)
  }, [user?.id]) // eslint-disable-line

  // Handler de mensagens do Service Worker (push chegou enquanto o app estava em foreground)
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return
    const handler = (event) => {
      if (event.data?.type !== 'PUSH_NOTIFICATION') return
      const { notifType = 'push', title, body, url } = event.data
      addNotification({
        for: user?.email || '',
        type: notifType,
        message: body || title,
        campTitle: title,
        read: false,
        createdAt: new Date().toLocaleDateString('pt-BR'),
        url,
      })
      showToast(body || title, 'info')
    }
    navigator.serviceWorker.addEventListener('message', handler)
    return () => navigator.serviceWorker.removeEventListener('message', handler)
  }, [user]) // eslint-disable-line

  // ── funções expostas ─────────────────────────────────────────────────────

  /** Sync completo: substitui o estado local pelas notificações do banco */
  const syncNotifs = async (uid, email) => {
    if (!uid) return
    try {
      const rows = await fetchNotifs(uid)
      // Deduplica convites: mantém só o mais recente por campId
      const seen = new Set()
      const unique = rows.filter(r => {
        if (r.type !== 'convite') return true
        const key = `${r.camp_id}`
        if (seen.has(key)) return false
        seen.add(key)
        return true
      })
      setNotifications(unique.map(r => rowToNotif(r, email)))
    } catch (e) { console.warn('[notifs] sync falhou:', e.message) }
  }

  /** Detecta convites pendentes na tabela invites para este email */
  const syncPendingInvites = async (email) => {
    try {
      const pending = await fetchPendingInvitesByEmail(email)
      if (!pending.length) return
      setNotifications(prev => {
        const existingTokens = new Set(prev.filter(n => n.type === 'convite').map(n => n.url).filter(Boolean))
        const novas = pending
          .filter(inv => !existingTokens.has(inv.token))
          .map(inv => ({
            id: Date.now() + Math.random(),
            read: false,
            createdAt: new Date().toLocaleDateString('pt-BR'),
            for: email,
            type: 'convite',
            campTitle: inv.camp_title,
            url: inv.token,
            message: `Você foi convidado para a mesa "${inv.camp_title}". Clique em Aceitar para entrar.`,
          }))
        if (!novas.length) return prev
        return [...novas, ...prev]
      })
    } catch (e) { console.warn('[notifs] sync convites pendentes falhou:', e.message) }
  }

  /** Adiciona notificação localmente e persiste no banco */
  const addNotification = (n) => {
    const localNotif = { id: Date.now() + Math.random(), read: false, createdAt: new Date().toLocaleDateString('pt-BR'), ...n }
    setNotifications(prev => [localNotif, ...prev])
    if (hasSb && n.for) {
      addNotifToDb({
        forEmail:  n.for,
        type:      n.type,
        message:   n.message,
        campTitle: n.campTitle,
        campId:    n.campId,
        url:       n.url,
        charName:  n.charName,
      }).catch(() => {})
    }
  }

  const markAllRead = async (email) => {
    setNotifications(prev => prev.map(n => n.for === email ? { ...n, read: true } : n))
    if (hasSb && user?.id) await markAllNotifsRead(user.id).catch(() => {})
  }

  const clearReadNotifs = async () => {
    setNotifications(prev => prev.filter(n => !n.read))
    if (hasSb && user?.id) await deleteReadNotifs(user.id).catch(() => {})
  }

  const myNotifs    = (email) => notifications.filter(n => n.for === email)
  const unreadCount = (email) => notifications.filter(n => n.for === email && !n.read).length

  return {
    notifications,
    setNotifications,
    notifPanel,
    setNotifPanel,
    addNotification,
    markAllRead,
    clearReadNotifs,
    myNotifs,
    unreadCount,
    syncNotifs,
    syncPendingInvites,
  }
}
