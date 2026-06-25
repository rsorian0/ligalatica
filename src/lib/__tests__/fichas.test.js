/**
 * Testes unitários — src/lib/fichas.js
 *
 * Cobre: upsertFicha, fetchMyInvites, acceptInviteByToken, fetchFichas, createInvite
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'

// ── Mock do Supabase (mesmo padrão de campanhas.test.js) ─────────────────────

let resolveWith = { data: null, error: null }

const chain = {
  select:  vi.fn().mockReturnThis(),
  eq:      vi.fn().mockReturnThis(),
  update:  vi.fn().mockReturnThis(),
  upsert:  vi.fn().mockReturnThis(),
  delete:  vi.fn().mockReturnThis(),
  gt:      vi.fn().mockReturnThis(),
  single:  vi.fn().mockImplementation(() => Promise.resolve(resolveWith)),
  limit:   vi.fn().mockImplementation(() => Promise.resolve(resolveWith)),
}

const sbMock = {
  from: vi.fn().mockReturnValue(chain),
  rpc:  vi.fn().mockImplementation(() => Promise.resolve(resolveWith)),
}

vi.mock('../../lib/supabase.js', () => ({ sb: sbMock, hasSb: true }))
vi.mock('../supabase.js',        () => ({ sb: sbMock, hasSb: true }))

import {
  upsertFicha,
  fetchMyInvites,
  acceptInviteByToken,
  fetchFichas,
  createInvite,
} from '../fichas.js'

beforeEach(() => {
  vi.clearAllMocks()
  resolveWith = { data: null, error: null }
  chain.select.mockReturnThis()
  chain.eq.mockReturnThis()
  chain.update.mockReturnThis()
  chain.upsert.mockReturnThis()
  chain.delete.mockReturnThis()
  chain.gt.mockReturnThis()
  chain.single.mockImplementation(() => Promise.resolve(resolveWith))
  chain.limit.mockImplementation(() => Promise.resolve(resolveWith))
  sbMock.from.mockReturnValue(chain)
  sbMock.rpc.mockImplementation(() => Promise.resolve(resolveWith))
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
    resolveWith = { data: null, error: null }
    sbMock.rpc.mockImplementation(() => Promise.resolve(resolveWith))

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
    resolveWith = { data: null, error: null }
    sbMock.rpc.mockImplementation(() => Promise.resolve(resolveWith))

    const player = { char: 'Erik', _fichaId: 99, _fichaOwnerId: 'mestre-uid', xp: 0 }
    await upsertFicha(player, 5, 'uid')

    const call = sbMock.rpc.mock.calls[0]
    const [, params] = call
    expect(params.p_data).not.toHaveProperty('_fichaId')
    expect(params.p_data).not.toHaveProperty('_fichaOwnerId')
  })

  it('lança erro quando RPC retorna error', async () => {
    resolveWith = { data: null, error: { message: 'T0003: Ficha inválida' } }
    sbMock.rpc.mockImplementation(() => Promise.resolve(resolveWith))

    await expect(upsertFicha({ char: 'X' }, 1, 'uid')).rejects.toThrow()
  })
})

// ── fetchMyInvites ────────────────────────────────────────────────────────────

describe('fetchMyInvites', () => {
  it('filtra por status pendente E expires_at > now()', async () => {
    resolveWith = { data: [], error: null }
    // Simula chain: .from().select().eq().gt() → resolve
    // O último elo antes do await é gt (após o fix D14)
    chain.gt.mockResolvedValue(resolveWith)

    await fetchMyInvites()

    expect(chain.eq).toHaveBeenCalledWith('status', 'pendente')
    expect(chain.gt).toHaveBeenCalledWith('expires_at', expect.any(String))
    // Verifica que expires_at é uma ISO string válida
    const isoStr = chain.gt.mock.calls.find(c => c[0] === 'expires_at')?.[1]
    expect(new Date(isoStr).getTime()).toBeGreaterThan(0)
  })

  it('retorna array de convites quando há dados', async () => {
    const fakeInvite = { id: 1, token: 'abc', status: 'pendente', camp_title: 'Mesa X', expires_at: new Date(Date.now() + 3600000).toISOString() }
    resolveWith = { data: [fakeInvite], error: null }
    chain.gt.mockResolvedValue(resolveWith)

    const result = await fetchMyInvites()
    expect(result).toHaveLength(1)
    expect(result[0].token).toBe('abc')
  })

  it('retorna array vazio sem lançar erro', async () => {
    resolveWith = { data: [], error: null }
    chain.gt.mockResolvedValue(resolveWith)

    const result = await fetchMyInvites()
    expect(result).toEqual([])
  })
})

// ── acceptInviteByToken ───────────────────────────────────────────────────────

describe('acceptInviteByToken', () => {
  it('filtra por token, status pendente e expires_at', async () => {
    const fakeInvite = { campanha_id: 7, local_camp_id: '100', camp_title: 'Mesa', inviter_id: 'uid', inviter_email: 'm@test.com' }
    const fakeCamp   = { id: 7, local_id: '100', title: 'Mesa', sistema: 'yze', status: 'ativa', data: {} }

    // Primeira chamada (update invite) retorna invite
    // Segunda chamada (select camp) retorna camp
    chain.single
      .mockResolvedValueOnce({ data: fakeInvite, error: null })
      .mockResolvedValueOnce({ data: fakeCamp, error: null })

    const result = await acceptInviteByToken('token-xyz')

    expect(chain.eq).toHaveBeenCalledWith('token', 'token-xyz')
    expect(chain.eq).toHaveBeenCalledWith('status', 'pendente')
    expect(chain.gt).toHaveBeenCalledWith('expires_at', expect.any(String))
    expect(result.invite).toEqual(fakeInvite)
    expect(result.camp).toEqual(fakeCamp)
  })

  it('lança erro quando token inválido ou expirado (invite não encontrado)', async () => {
    chain.single.mockResolvedValue({ data: null, error: { message: 'no rows returned' } })

    await expect(acceptInviteByToken('token-invalido')).rejects.toThrow()
  })
})

// ── fetchFichas ───────────────────────────────────────────────────────────────

describe('fetchFichas', () => {
  it('busca fichas por local_camp_id e mapeia via rowToPlayer', async () => {
    const fakeRow = {
      id: 1,
      owner_id: 'uid',
      data: { char: 'Rogar', xp: 5, skills: [] },
    }
    // fetchFichas usa .select('*').eq() e o resultado final é via from().select().eq()
    // A chain termina em eq neste caso — precisamos que o último eq resolva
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
    resolveWith = { data: { token: 'abc-123' }, error: null }
    chain.single.mockImplementation(() => Promise.resolve(resolveWith))

    const token = await createInvite(42, 100, 'Mesa', 'uid-mestre', 'j@test.com', 'm@test.com')
    expect(token).toBe('abc-123')
  })

  it('lança erro quando upsert falha', async () => {
    resolveWith = { data: null, error: { message: 'unique violation' } }
    chain.single.mockImplementation(() => Promise.resolve(resolveWith))

    await expect(
      createInvite(42, 100, 'Mesa', 'uid', 'j@test.com', 'm@test.com')
    ).rejects.toThrow()
  })
})
