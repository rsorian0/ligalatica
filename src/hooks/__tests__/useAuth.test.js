/**
 * Testes unitários — src/hooks/useAuth.js
 *
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, act, waitFor } from '@testing-library/react'

// ── Mocks hoisted ─────────────────────────────────────────────────────────────
// sbMock e profileChain devem estar em vi.hoisted para ficarem disponíveis
// no factory de vi.mock (que é hoisted antes das declarações de variáveis).
// callbackRef é um objeto mutável compartilhado para capturar o callback
// de onAuthStateChange sem precisar de variável de módulo.

const { sbMock, profileChain, callbackRef } = vi.hoisted(() => {
  const callbackRef = { current: null }

  const profileChain = {
    select:      vi.fn().mockReturnThis(),
    eq:          vi.fn().mockReturnThis(),
    single:      vi.fn(),
    maybeSingle: vi.fn(),
  }

  const sbMock = {
    from: vi.fn().mockReturnValue(profileChain),
    auth: {
      getSession:        vi.fn(),
      onAuthStateChange: vi.fn().mockImplementation((cb) => {
        callbackRef.current = cb
        return { data: { subscription: { unsubscribe: vi.fn() } } }
      }),
    },
  }

  return { sbMock, profileChain, callbackRef }
})

vi.mock('../../lib/supabase.js', () => ({ sb: sbMock, hasSb: true }))
vi.mock('../../lib/push.js',     () => ({ subscribePush: vi.fn() }))
vi.mock('../../lib/fichas.js',   () => ({ acceptInviteByToken: vi.fn() }))
vi.mock('../../components/ui/Toast.jsx', () => ({ showToast: vi.fn() }))

import { useAuth } from '../useAuth.js'

// ── Fixtures ──────────────────────────────────────────────────────────────────

const mockSession = {
  user: {
    id: 'uid-teste',
    email: 'user@test.com',
    user_metadata: { name: 'Usuário Teste' },
  },
}

const mockProfile = { name: 'Usuário Banco', avatar_id: '3' }

// ── Helpers ───────────────────────────────────────────────────────────────────

function createQueryClientMock() {
  return {
    invalidateQueries: vi.fn(),
    setQueryData:      vi.fn(),
    removeQueries:     vi.fn(),
  }
}

function renderUseAuth(overrides = {}) {
  const setUser             = vi.fn()
  const setResetPw          = vi.fn()
  const setScreen           = vi.fn()
  const queryClient         = createQueryClientMock()
  const syncNotifs          = vi.fn().mockResolvedValue(undefined)
  const syncPendingInvites  = vi.fn().mockResolvedValue(undefined)
  const onSignOut           = vi.fn()

  const result = renderHook(() => useAuth({
    setUser, setResetPw, setScreen, queryClient,
    syncNotifs, syncPendingInvites, onSignOut,
    ...overrides,
  }))

  return { result, setUser, setResetPw, setScreen, queryClient, syncNotifs, onSignOut }
}

// ── Setup ─────────────────────────────────────────────────────────────────────

beforeEach(() => {
  vi.clearAllMocks()
  callbackRef.current = null
  sbMock.from.mockReturnValue(profileChain)
  profileChain.select.mockReturnThis()
  profileChain.eq.mockReturnThis()
  profileChain.single.mockResolvedValue({ data: mockProfile, error: null })
  profileChain.maybeSingle.mockResolvedValue({ data: mockProfile, error: null })
  sbMock.auth.getSession.mockResolvedValue({ data: { session: null } })
  sbMock.auth.onAuthStateChange.mockImplementation((cb) => {
    callbackRef.current = cb
    return { data: { subscription: { unsubscribe: vi.fn() } } }
  })
})

// ── Testes ────────────────────────────────────────────────────────────────────

describe('useAuth', () => {
  it('não faz nada quando getSession retorna null (usuário não logado)', async () => {
    const { setUser } = renderUseAuth()
    await waitFor(() => expect(sbMock.auth.getSession).toHaveBeenCalled())
    expect(setUser).not.toHaveBeenCalled()
  })

  it('popula user com dados do profile ao detectar sessão existente', async () => {
    sbMock.auth.getSession.mockResolvedValue({ data: { session: mockSession } })
    const { setUser } = renderUseAuth()
    // handleLogin chama setUser 2x: (1) fallback imediato, (2) profile do banco em background
    await waitFor(() => expect(setUser).toHaveBeenCalledTimes(2))
    const lastCall = setUser.mock.calls[setUser.mock.calls.length - 1][0]
    const result = typeof lastCall === 'function' ? lastCall(null) : lastCall
    expect(result.id).toBe('uid-teste')
    expect(result.email).toBe('user@test.com')
    expect(result.name).toBe('Usuário Banco')
    expect(result.avatarId).toBe(3)
  })

  it('invalida queries de camps no login com uid correto', async () => {
    sbMock.auth.getSession.mockResolvedValue({ data: { session: mockSession } })
    const { queryClient } = renderUseAuth()
    await waitFor(() => expect(queryClient.invalidateQueries).toHaveBeenCalled())
    expect(queryClient.invalidateQueries).toHaveBeenCalledWith(
      expect.objectContaining({ queryKey: ['camps', 'uid-teste'] })
    )
  })

  it('define resetPw no evento PASSWORD_RECOVERY', async () => {
    const { setResetPw } = renderUseAuth()
    await waitFor(() => expect(callbackRef.current).not.toBeNull())

    await act(async () => {
      callbackRef.current('PASSWORD_RECOVERY', mockSession)
    })
    expect(setResetPw).toHaveBeenCalledWith(true)
  })

  it('navega para mesas quando estava na tela login', async () => {
    sbMock.auth.getSession.mockResolvedValue({ data: { session: mockSession } })
    const { setScreen } = renderUseAuth()
    await waitFor(() => expect(setScreen).toHaveBeenCalled())
    const screenFn = setScreen.mock.calls[0][0]
    expect(screenFn('login')).toBe('mesas')
    expect(screenFn('mesa')).toBe('mesa')
  })
})
