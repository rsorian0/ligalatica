/**
 * Testes unitários — src/lib/fichas.js
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'

// ── Mock hoisted do Supabase ──────────────────────────────────────────────────
const { sbMock, chain } = vi.hoisted(() => {
  const chain = {
    select: vi.fn().mockReturnThis(),
    eq:     vi.fn().mockReturnThis(),
    update: vi.fn().mockReturnThis(),
    upsert: vi.fn().mockReturnThis(),
    delete: vi.fn(),
    gt:     vi.fn(),
    single: vi.fn(),
    limit:  vi.fn(),
  }
  const sbMock = {
    from: vi.fn().mockReturnValue(chain),
    rpc:  vi.fn(),
  }
  return { sbMock, chain }
})

vi.mock('../supabase.js', () => ({ sb: sbMock, hasSb: true }))

import {
  upsertFicha,
  fetchMyInvites,
  acceptInviteByToken,
  fetchFichas,
  createInvite,
} from '../fichas.js'

// ── Setup ─────────────────────────────────────────────────────────────────────
beforeEach(() => {
  vi.clearAllMocks()
  sbMock.from.mockReturnValue(chain)
  chain.select.mockReturnThis()
  chain.eq.mockReturnThis()
  chain.update.mockReturnThis()
  chain.upsert.mockReturnThis()
  chain.delete.mockResolvedValue({ data: null, error: null })
  chain.gt.mockReturnThis()  // não é terminal em acceptInviteByToken; fetchMyInvites testes sobrescrevem
  chain.single.mockResolvedValue({ data: null, error: null })
  chain.limit.mockResolvedValue({ data: [], error: null })
  sbMock.rpc.mockResolvedValue({ data: null, error: null })
})

// ── upsertFicha ───────────────────────────────────────────────────────────────

describe('upsertFicha', () => {
  it('retorna null se player.char está ausente', async () => {
    const result = await upsertFicha({ name: 'Pedro' }, 'camp-1', 'uid')
    expect(result).toBeNull()
    expect(sbMock.rpc).not.toHaveBeenCalled()
  })

  it('retorna null se ownerId está ausente', async () => {
    const result = await upsertFicha({ char: 'Hélio' }, 'camp-1', null)
    expect(result).toBeNull()
    expect(sbMock.rpc).not.toHaveBeenCalled()
  })

  it('chama RPC upsert_ficha com parâmetros corretos', async () => {
    sbMock.rpc.mockResolvedValue({ data: null, error: null })
    const player = { char: 'Rogar', email: 'p@test.com', xp: 3, skills: [] }
    await upsertFicha(player, 100, 'uid-123')

    expect(sbMock.rpc).toHaveBeenCalledWith('upsert_ficha', expect.objectContaining({
      p_char_name:     'Rogar',
      p_owner_id:      'uid-123',
      p_local_camp_id: '100',
      p_player_email:  'p@test.com',
      p_is_npc:        false,
    }))
  })

  it('não inclui _fichaId e _fichaOwnerId no payload data', async () => {
    sbMock.rpc.mockResolvedValue({ data: null, error: null })
    const player = { char: 'Erik', _fichaId: 99, _fichaOwnerId: 'mestre-uid', xp: 0 }
    await upsertFicha(player, 5, 'uid')

    const [, params] = sbMock.rpc.mock.calls[0]
    expect(params.p_data).not.toHaveProperty('_fichaId')
    expect(params.p_data).not.toHaveProperty('_fichaOwnerId')
  })

  it('lança erro quando RPC retorna error', async () => {
    sbMock.rpc.mockResolvedValue({ data: null, error: { message: 'T0003: Ficha inválida' } })
    await expect(upsertFicha({ char: 'X' }, 1, 'uid')).rejects.toThrow()
  })
})

// ── fetchMyInvites ────────────────────────────────────────────────────────────

describe('fetchMyInvites', () => {
  it('filtra por status pendente E expires_at > now()', async () => {
    chain.gt.mockResolvedValue({ data: [], error: null })
    await fetchMyInvites()

    expect(chain.eq).toHaveBeenCalledWith('status', 'pendente')
    expect(chain.gt).toHaveBeenCalledWith('expires_at', expect.any(String))
    // expires_at deve ser uma ISO string válida e futura
    const isoStr = chain.gt.mock.calls.find(c => c[0] === 'expires_at')?.[1]
    expect(new Date(isoStr).getTime()).toBeGreaterThan(0)
  })

  it('retorna array de convites quando há dados', async () => {
    const fakeInvite = { id: 1, token: 'abc', status: 'pendente', camp_title: 'Mesa X' }
    chain.gt.mockResolvedValue({ data: [fakeInvite], error: null })

    const result = await fetchMyInvites()
    expect(result).toHaveLength(1)
    expect(result[0].token).toBe('abc')
  })

  it('retorna array vazio sem lançar erro quando não há convites', async () => {
    chain.gt.mockResolvedValue({ data: [], error: null })
    const result = await fetchMyInvites()
    expect(result).toEqual([])
  })
})

// ── acceptInviteByToken ───────────────────────────────────────────────────────

describe('acceptInviteByToken', () => {
  it('filtra por token, status pendente e expires_at', async () => {
    const fakeInvite = { campanha_id: 7, local_camp_id: '100', camp_title: 'Mesa', inviter_id: 'uid', inviter_email: 'm@test.com' }
    const fakeCamp   = { id: 7, local_id: '100', title: 'Mesa', sistema: 'yze', status: 'ativa', data: {} }

    chain.single
      .mockResolvedValueOnce({ data: fakeInvite, error: null })
      .mockResolvedValueOnce({ data: fakeCamp,   error: null })

    const result = await acceptInviteByToken('token-xyz')

    expect(chain.eq).toHaveBeenCalledWith('token', 'token-xyz')
    expect(chain.eq).toHaveBeenCalledWith('status', 'pendente')
    expect(chain.gt).toHaveBeenCalledWith('expires_at', expect.any(String))
    expect(result.invite).toEqual(fakeInvite)
    expect(result.camp).toEqual(fakeCamp)
  })

  it('lança erro quando token inválido ou expirado', async () => {
    chain.single.mockResolvedValue({ data: null, error: { message: 'no rows returned' } })
    await expect(acceptInviteByToken('token-invalido')).rejects.toThrow()
  })
})

// ── fetchFichas ───────────────────────────────────────────────────────────────

describe('fetchFichas', () => {
  it('busca fichas por local_camp_id e mapeia via rowToPlayer', async () => {
    const fakeRow = { id: 1, owner_id: 'uid', data: { char: 'Rogar', xp: 5, skills: [] } }
    chain.eq.mockResolvedValueOnce({ data: [fakeRow], error: null })

    const result = await fetchFichas('camp-100')
    expect(result).toHaveLength(1)
    expect(result[0]._fichaId).toBe(1)
    expect(result[0]._fichaOwnerId).toBe('uid')
    expect(result[0].char).toBe('Rogar')
  })
})

// ── createInvite ──────────────────────────────────────────────────────────────

describe('createInvite', () => {
  it('retorna token quando upsert ok', async () => {
    // Reassign explícito para garantir chain após vi.clearAllMocks (padrão campanhas.test.js)
    chain.upsert = vi.fn().mockReturnValue(chain)
    chain.select = vi.fn().mockReturnValue(chain)
    chain.single = vi.fn().mockResolvedValue({ data: { token: 'abc-123' }, error: null })
    const token = await createInvite(42, 100, 'Mesa', 'uid-mestre', 'j@test.com', 'm@test.com')
    expect(token).toBe('abc-123')
  })

  it('lança erro quando upsert falha', async () => {
    chain.upsert = vi.fn().mockReturnValue(chain)
    chain.select = vi.fn().mockReturnValue(chain)
    chain.single = vi.fn().mockResolvedValue({ data: null, error: { message: 'unique violation' } })
    await expect(
      createInvite(42, 100, 'Mesa', 'uid', 'j@test.com', 'm@test.com')
    ).rejects.toThrow()
  })
})
