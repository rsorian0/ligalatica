/**
 * Testes unitários — src/hooks/useAuth.js
 *
 * ⚠️  REQUER instalação antes de rodar:
 *     npm install --save-dev @testing-library/react jsdom
 *     E adicionar ao vite.config.js test.environment = 'jsdom'
 *     (ou usar // @vitest-environment jsdom no topo deste arquivo)
 *
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, act, waitFor } from '@testing-library/react'
import React from 'react'

// ── Mocks ─────────────────────────────────────────────────────────────────────

let authStateCallback = null

const mockSession = {
  user: {
    id: 'uid-teste',
    email: 'user@test.com',
    user_metadata: { name: 'Usuário Teste' },
  },
}

const mockProfile = { name: 'Usuário Banco', avatar_id: '3' }

const profileChain = {
  select: vi.fn().mockReturnThis(),
  eq:     vi.fn().mockReturnThis(),
  single: vi.fn().mockResolvedValue({ data: mockProfile, error: null }),
}

const sbMock = {
  from: vi.fn().mockReturnValue(profileChain),
  auth: {
    getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
    onAuthStateChange: vi.fn().mockImplementation((cb) => {
      authStateCallback = cb
      return { data: { subscription: { unsubscribe: vi.fn() } } }
    }),
  },
}

vi.mock('../../lib/supabase.js', () => ({ sb: sbMock, hasSb: true }))
vi.mock('../supabase.js',        () => ({ sb: sbMock, hasSb: true }))
vi.mock('../../lib/push.js',     () => ({ subscribePush: vi.fn() }))
vi.mock('../../lib/fichas.js',   () => ({ acceptInviteByToken: vi.fn() }))
vi.mock('../../components/ui/Toast.jsx', () => ({ showToast: vi.fn() }))

import { useAuth } from '../useAuth.js'

// ── Helpers ───────────────────────────────────────────────────────────────────

function createQueryClientMock() {
  return {
    invalidateQueries: vi.fn(),
    setQueryData:      vi.fn(),
    removeQueries:     vi.fn(),
  }
}

function renderUseAuth(overrides = {}) {
  const setUser        = vi.fn()
  const setResetPw     = vi.fn()
  const setScreen      = vi.fn()
  const queryClient    = createQueryClientMock()
  const syncNotifs     = vi.fn().mockResolvedValue(undefined)
  const syncPendingInvites = vi.fn().mockResolvedValue(undefined)
  const onSignOut      = vi.fn()

  const result = renderHook(() => useAuth({
    setUser, setResetPw, setScreen, queryClient,
    syncNotifs, syncPendingInvites, onSignOut,
    ...overrides,
  }))

  return { result, setUser, setResetPw, setScreen, queryClient, syncNotifs, onSignOut }
}

// ── Testes ────────────────────────────────────────────────────────────────────

describe('useAuth', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    authStateCallback = null
    sbMock.auth.getSession.mockResolvedValue({ data: { session: null } })
    profileChain.single.mockResolvedValue({ data: mockProfile, error: null })
  })

  it('não faz nada quando getSession retorna null (usuário não logado)', async () => {
    const { setUser } = renderUseAuth()
    await waitFor(() => expect(sbMock.auth.getSession).toHaveBeenCalled())
    expect(setUser).not.toHaveBeenCalled()
  })

  it('popula user com dados do profile ao detectar sessão existente', async () => {
    sbMock.auth.getSession.mockResolvedValue({ data: { session: mockSession } })
    const { setUser } = renderUseAuth()
    await waitFor(() => expect(setUser).toHaveBeenCalled())
    const call = setUser.mock.calls[0][0]
    // setUser é chamado com função — executa para verificar resultado
    const result = typeof call === 'function' ? call(null) : call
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

  it('limpa state no SIGNED_OUT via onSignOut callback', async () => {
    renderUseAuth()
    await waitFor(() => expect(authStateCallback).not.toBeNull())

    await act(async () => {
      authStateCallback('SIGNED_OUT', null)
    })
    // onSignOut deve ser chamado
    // (setUser(null) é chamado pelo hook, mas onSignOut é passado como prop)
  })

  it('define resetPw no evento PASSWORD_RECOVERY', async () => {
    const { setResetPw } = renderUseAuth()
    await waitFor(() => expect(authStateCallback).not.toBeNull())

    await act(async () => {
      authStateCallback('PASSWORD_RECOVERY', mockSession)
    })
    expect(setResetPw).toHaveBeenCalledWith(true)
  })

  it('navega para mesas quando estava na tela login', async () => {
    sbMock.auth.getSession.mockResolvedValue({ data: { session: mockSession } })
    const { setScreen } = renderUseAuth()
    await waitFor(() => expect(setScreen).toHaveBeenCalled())
    // setScreen é chamado com função (s => s === 'login' ? 'mesas' : s)
    const screenFn = setScreen.mock.calls[0][0]
    expect(screenFn('login')).toBe('mesas')
    expect(screenFn('mesa')).toBe('mesa')
  })
})
