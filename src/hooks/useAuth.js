// ── useAuth ──────────────────────────────────────────────────────────────────
// Orquestra o ciclo de vida da sessão Supabase: carrega perfil, dispara sync
// de camps/notificações, processa invite token da URL e inicia push sub.
//
// Usa queryClient.invalidateQueries para sincronizar camps — em vez de receber
// setCamps como callback. Isso evita problemas de closure stale quando o userId
// ainda não está no estado React no momento em que handleLogin roda.

import { useEffect, useRef } from 'react'
import { sb, hasSb } from '../lib/supabase.js'
import { acceptInviteAndJoin } from '../lib/fichas.js'
import { normalizeCamps } from '../utils/normalizeCamps.js'
import { subscribePush } from '../lib/push.js'
import { showToast } from '../components/ui/Toast.jsx'

/**
 * @param {object} params
 * @param {function}     params.setUser              - setter de user (de App.jsx)
 * @param {function}     params.setResetPw           - setter de resetPw (de App.jsx)
 * @param {function}     params.setScreen            - setter de screen (de App.jsx)
 * @param {QueryClient}  params.queryClient          - instância do React Query client
 * @param {function}     params.syncNotifs           - fn(uid, email) do useNotifications
 * @param {function}     params.syncPendingInvites   - fn(email) do useNotifications
 * @param {function}     params.onSignOut            - callback para limpar estado no logout
 */
export function useAuth({
  setUser,
  setResetPw,
  setScreen,
  queryClient,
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
      const { data: prof } = await sb.from('profiles').select('name,avatar_id').eq('id', session.user.id).maybeSingle()
      if (prof) {
        name     = prof.name     || fallbackName
        avatarId = prof.avatar_id != null ? Number(prof.avatar_id) : null
      }
    } catch (_) {}
    return { id: session.user.id, email: session.user.email, name, avatarId }
  }

  /**
   * Invalida o cache de camps para o usuário logado.
   * useQuery em App.jsx refetch automaticamente quando o cache é invalidado.
   */
  const syncCamps = (uid) => {
    if (!uid) return
    queryClient.invalidateQueries({ queryKey: ['camps', uid] })
  }

  /**
   * Processa ?invite=TOKEN na URL — aceita o convite e adiciona o camp ao cache.
   * Injeta o camp no cache via setQueryData para refletir imediatamente na UI,
   * sem depender do RLS estar já propagado para o fetchAllCampanhas.
   */
  const processInviteToken = async (uid) => {
    const params = new URLSearchParams(window.location.search)
    const token  = params.get('invite')
    if (!token) return
    window.history.replaceState({}, '', window.location.pathname)
    try {
      // accept_invite_and_join: verifica email via JWT, UPDATE atômico, faz join
      const result = await acceptInviteAndJoin(token)
      if (!result) return
      const { invite, camp: row } = result
      if (!row) return
      const newCamp = {
        id:          parseInt(row.local_id, 10) || row.id,
        title:       row.title,
        sistema:     row.sistema,
        status:      row.status,
        _supabaseId: row.id,
        ...(row.data || {}),
      }
      queryClient.setQueryData(['camps', uid], (prev = []) => {
        if (prev.some(c => c.id === newCamp.id)) return prev
        return normalizeCamps([...prev, newCamp])
      })
      showToast(`Você entrou em "${invite.camp_title}"!`, 'success')
    } catch (e) {
      console.warn('[auth] aceite de convite falhou:', e.message)
      // Distinguir erros de segurança de erros técnicos
      const msg = e.message?.includes('outro endereço')
        ? 'Este convite foi enviado para outro email'
        : e.message?.includes('expirado')
          ? 'Link de convite expirado'
          : e.message?.includes('utilizado')
            ? 'Convite já utilizado'
            : 'Link de convite inválido ou expirado'
      showToast(msg, 'error')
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
    // Muda tela imediatamente com dados básicos — não espera loadProfile.
    // Em CI (staging lento) a query ao profiles pode demorar e bloquear setScreen.
    const fallback = {
      id:       session.user.id,
      email:    session.user.email,
      name:     session.user.user_metadata?.name || session.user.email.split('@')[0],
      avatarId: null,
    }
    setUser(prev => {
      if (prev?.id && !isFirstLogin) return prev   // já logado: não reseta
      return fallback
    })
    setScreen(s => s === 'login' ? 'mesas' : s)

    // Carrega nome e avatar em background — atualiza sem bloquear a UI
    loadProfile(session).then(u => {
      setUser(prev => {
        if (!prev?.id) return u
        return { ...prev, name: u.name, avatarId: u.avatarId }
      })
    })

    syncCamps(session.user.id)
    syncNotifs(session.user.id, session.user.email).then(() => syncPendingInvites(session.user.email))
    processInviteToken(session.user.id)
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
    // INITIAL_SESSION: disparado imediatamente ao registrar o listener com a sessão atual.
    // Necessário quando o app demora para inicializar (ex: bundle maior após RA-3) e o
    // Supabase processa o #access_token antes do useEffect registrar o listener.
    // Nesse caso SIGNED_IN já foi disparado internamente sem ninguém ouvindo —
    // apenas INITIAL_SESSION chega ao listener. Tratamos ambos como login.
    const { data: { subscription } } = sb.auth.onAuthStateChange(async (event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        setResetPw(true)
        return
      }
      if ((event === 'SIGNED_IN' || event === 'INITIAL_SESSION') && session) {
        await handleLogin(session, event === 'INITIAL_SESSION')
      }
      if (event === 'SIGNED_OUT') {
        setUser(null)
        onSignOut?.()
      }
    })

    return () => subscription.unsubscribe()
  }, []) // eslint-disable-line
}
