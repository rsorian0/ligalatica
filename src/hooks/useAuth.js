// ── useAuth ──────────────────────────────────────────────────────────────────
// Orquestra o ciclo de vida da sessão Supabase: carrega perfil, dispara sync
// de camps/notificações, processa invite token da URL e inicia push sub.
//
// Não owna estado — setUser/setResetPw/setScreen vêm de App.jsx.
// Agnóstico a camps e notificações — recebe funções de sync como callbacks.

import { useEffect, useRef } from 'react'
import { sb, hasSb } from '../lib/supabase.js'
import { fetchAllCampanhas } from '../lib/campanhas.js'
import { subscribePush } from '../lib/push.js'
import { acceptInviteByToken } from '../lib/fichas.js'
import { normalizeCamps } from '../utils/normalizeCamps.js'
import { showToast } from '../components/ui/Toast.jsx'

/**
 * @param {object} params
 * @param {function} params.setUser              - setter de user (de App.jsx)
 * @param {function} params.setResetPw           - setter de resetPw (de App.jsx)
 * @param {function} params.setScreen            - setter de screen (de App.jsx)
 * @param {function} params.setCamps             - setter de camps (de App.jsx)
 * @param {function} params.syncNotifs           - fn(uid, email) do useNotifications
 * @param {function} params.syncPendingInvites   - fn(email) do useNotifications
 * @param {function} params.onSignOut            - callback para limpar estado no logout
 */
export function useAuth({
  setUser,
  setResetPw,
  setScreen,
  setCamps,
  syncNotifs,
  syncPendingInvites,
  onSignOut,
}) {
  const pushSubRef = useRef(null)  // userId já inscrito — evita re-subscribe

  // ── helpers ──────────────────────────────────────────────────────────────

  /** Carrega nome e avatarId do profiles do banco */
  const loadProfile = async (session) => {
    const fallbackName = session.user.user_metadata?.name || session.user.email.split('@')[0]
    let name = fallbackName, avatarId = null
    try {
      const { data: prof } = await sb.from('profiles').select('name,avatar_id').eq('id', session.user.id).single()
      if (prof) {
        name     = prof.name     || fallbackName
        avatarId = prof.avatar_id != null ? Number(prof.avatar_id) : null
      }
    } catch (_) {}
    return { id: session.user.id, email: session.user.email, name, avatarId }
  }

  /**
   * Busca campanhas remotas e mescla com o estado local.
   * Remote é autoritativo: inclui mesas próprias + mesas onde o user é jogador (via RLS).
   * Preserva: seeds (id 1,2) + camps offline sem _supabaseId ainda.
   */
  const syncCamps = async (uid, email) => {
    if (!uid || !email) return
    try {
      const remote = await fetchAllCampanhas()
      setCamps(prev => {
        const seeds   = prev.filter(c => c.id === 1 || c.id === 2)
        const unsaved = prev.filter(c => c.ownerEmail === email && !c._supabaseId && c.id !== 1 && c.id !== 2)
        return normalizeCamps([...seeds, ...remote, ...unsaved])
      })
    } catch (e) { console.warn('[auth] sync camps falhou:', e.message) }
  }

  /** Processa ?invite=TOKEN na URL — entra na campanha automaticamente */
  const processInviteToken = async () => {
    const params = new URLSearchParams(window.location.search)
    const token  = params.get('invite')
    if (!token) return
    window.history.replaceState({}, '', window.location.pathname)
    try {
      const { invite, camp: row } = await acceptInviteByToken(token)
      if (!row) return
      const newCamp = {
        id:          parseInt(row.local_id, 10) || row.id,
        title:       row.title,
        sistema:     row.sistema,
        status:      row.status,
        _supabaseId: row.id,
        ...(row.data || {}),
      }
      setCamps(prev => {
        if (prev.some(c => c.id === newCamp.id)) return prev
        return normalizeCamps([...prev, newCamp])
      })
      showToast(`Você entrou em "${invite.camp_title}"!`, 'success')
    } catch (e) {
      console.warn('[auth] aceite de convite falhou:', e.message)
      showToast('Link de convite inválido ou expirado', 'error')
    }
  }

  /** Inicializa push subscription uma única vez por userId */
  const initPush = (uid) => {
    if (pushSubRef.current === uid) return
    pushSubRef.current = uid
    setTimeout(() => subscribePush(uid), 3000)
  }

  // Ações de login: executadas tanto no getSession inicial quanto no onAuthStateChange
  const handleLogin = async (session, isFirstLogin = false) => {
    const u = await loadProfile(session)
    setUser(prev => {
      // Se já está logado, atualiza apenas nome/avatar (evita resetar id/email)
      if (prev?.id && !isFirstLogin) return { ...prev, name: u.name, avatarId: u.avatarId }
      return u
    })
    setScreen(s => s === 'login' ? 'mesas' : s)
    syncCamps(session.user.id, session.user.email)
    syncNotifs(session.user.id, session.user.email).then(() => syncPendingInvites(session.user.email))
    processInviteToken()
    initPush(session.user.id)
  }

  // ── auth lifecycle ────────────────────────────────────────────────────────

  useEffect(() => {
    if (!hasSb) return

    // Sessão já existente (refresh da página)
    sb.auth.getSession().then(async ({ data: { session } }) => {
      if (session) await handleLogin(session, /* isFirstLogin */ true)
    })

    // Mudanças de estado de auth
    const { data: { subscription } } = sb.auth.onAuthStateChange(async (event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        setResetPw(true)
        return
      }
      if (event === 'SIGNED_IN' && session) {
        await handleLogin(session)
      }
      if (event === 'SIGNED_OUT') {
        setUser(null)
        onSignOut?.()
      }
    })

    return () => subscription.unsubscribe()
  }, []) // eslint-disable-line
}
