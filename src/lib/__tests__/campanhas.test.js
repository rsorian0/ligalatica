/**
 * Testes unitários — src/lib/campanhas.js
 *
 * vi.mock é hoisted pelo Vitest antes das declarações — por isso o mock
 * é construído dentro de vi.hoisted(), que também roda no escopo hoisted.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'

// ── Mock hoisted do Supabase ──────────────────────────────────────────────────
const { sbMock, chain } = vi.hoisted(() => {
  const chain = {
    select: vi.fn().mockReturnThis(),
    eq:     vi.fn().mockReturnThis(),
    order:  vi.fn().mockReturnThis(),
    gt:     vi.fn().mockReturnThis(),
    upsert: vi.fn().mockReturnThis(),
    update: vi.fn().mockReturnThis(),
    delete: vi.fn(),
    limit:  vi.fn(),
    single: vi.fn(),
  }
  const sbMock = {
    from: vi.fn().mockReturnValue(chain),
    rpc:  vi.fn(),
  }
  return { sbMock, chain }
})

vi.mock('../supabase.js', () => ({ sb: sbMock, hasSb: true }))

import {
  fetchAllCampanhas,
  fetchCampanhas,
  fetchCampanhaById,
  upsertCampanha,
  mergeCamps,
} from '../campanhas.js'

// ── Setup padrão antes de cada teste ─────────────────────────────────────────
beforeEach(() => {
  vi.clearAllMocks()
  sbMock.from.mockReturnValue(chain)
  chain.select.mockReturnThis()
  chain.eq.mockReturnThis()
  chain.order.mockReturnThis()
  chain.gt.mockReturnThis()
  chain.upsert.mockReturnThis()
  chain.update.mockReturnThis()
  chain.delete.mockResolvedValue({ data: null, error: null })
  chain.limit.mockResolvedValue({ data: null, error: null })
  chain.single.mockResolvedValue({ data: null, error: null })
  sbMock.rpc.mockResolvedValue({ data: null, error: null })
})

// ── fetchAllCampanhas ─────────────────────────────────────────────────────────

describe('fetchAllCampanhas', () => {
  it('lança erro quando query falha', async () => {
    chain.limit.mockResolvedValue({ data: null, error: { message: 'sem conexão' } })
    await expect(fetchAllCampanhas()).rejects.toThrow()
  })

  it('retorna camps mapeados via rowToCamp quando query ok', async () => {
    const fakeRow = {
      id: 42,
      local_id: '1717000000000',
      title: 'Mesa da Floresta',
      sistema: 'yze',
      status: 'ativa',
      owner_id: 'uuid-mestre',
      updated_at: '2026-06-24T00:00:00Z',
      data: { journal: [] },
      camp_players: [
        { email: 'p@test.com', player_name: 'Pedro', char_name: 'Rogar', role: '', status: 'liberada', xp: 3 }
      ],
      camp_episodes: [],
    }
    chain.limit.mockResolvedValue({ data: [fakeRow], error: null })

    const result = await fetchAllCampanhas()
    expect(result).toHaveLength(1)
    expect(result[0].id).toBe(1717000000000)
    expect(result[0]._supabaseId).toBe(42)
    expect(result[0].title).toBe('Mesa da Floresta')
    expect(result[0].players).toHaveLength(1)
    expect(result[0].players[0].char).toBe('Rogar')
    expect(result[0].players[0].xp).toBe(3)
  })

  it('aplica LIMIT 50 na query', async () => {
    chain.limit.mockResolvedValue({ data: [], error: null })
    await fetchAllCampanhas()
    expect(chain.limit).toHaveBeenCalledWith(50)
  })

  it('retorna array vazio sem lançar erro para data: []', async () => {
    chain.limit.mockResolvedValue({ data: [], error: null })
    const result = await fetchAllCampanhas()
    expect(result).toEqual([])
  })
})

// ── fetchCampanhas ────────────────────────────────────────────────────────────

describe('fetchCampanhas', () => {
  it('aplica filtro de owner_id e LIMIT 50', async () => {
    chain.limit.mockResolvedValue({ data: [], error: null })
    await fetchCampanhas('owner-uuid')
    expect(chain.eq).toHaveBeenCalledWith('owner_id', 'owner-uuid')
    expect(chain.limit).toHaveBeenCalledWith(50)
  })
})

// ── fetchCampanhaById ─────────────────────────────────────────────────────────

describe('fetchCampanhaById', () => {
  it('retorna null para supabaseId falsy sem chamar o banco', async () => {
    const result = await fetchCampanhaById(null)
    expect(result).toBeNull()
    expect(sbMock.from).not.toHaveBeenCalled()
  })

  it('retorna null em caso de erro (não lança exceção)', async () => {
    chain.single.mockResolvedValue({ data: null, error: { message: 'campanha não encontrada' } })
    const result = await fetchCampanhaById(999)
    expect(result).toBeNull()
  })

  it('retorna camp mapeado quando encontrado', async () => {
    const fakeRow = {
      id: 7, local_id: '1000', title: 'Mesa VAESEN',
      sistema: 'vaesen', status: 'ativa', owner_id: 'uuid-x',
      updated_at: '2026-06-24T10:00:00Z', data: {},
      camp_players: [], camp_episodes: [],
    }
    chain.single.mockResolvedValue({ data: fakeRow, error: null })

    const result = await fetchCampanhaById(7)
    expect(result).not.toBeNull()
    expect(result._supabaseId).toBe(7)
    expect(result.sistema).toBe('vaesen')
  })
})

// ── upsertCampanha ────────────────────────────────────────────────────────────

describe('upsertCampanha', () => {
  it('ignora camps com id de seed (1 e 2)', async () => {
    const r1 = await upsertCampanha({ id: 1, title: 'Seed' }, 'owner')
    const r2 = await upsertCampanha({ id: 2, title: 'Seed' }, 'owner')
    expect(r1).toBeNull()
    expect(r2).toBeNull()
    expect(sbMock.from).not.toHaveBeenCalled()
  })

  it('retorna { id, updatedAt } quando upsert ok', async () => {
    chain.select = vi.fn().mockReturnThis()
    chain.single.mockResolvedValue({ data: { id: 42, updated_at: '2026-06-24T00:00:00Z' }, error: null })

    const camp = { id: 999, title: 'Nova Mesa', sistema: 'yze', status: 'ativa' }
    const result = await upsertCampanha(camp, 'uuid-mestre')
    expect(result).toEqual({ id: 42, updatedAt: '2026-06-24T00:00:00Z' })
  })

  it('não inclui players/episodes no payload JSONB (campToRow strip)', async () => {
    chain.select = vi.fn().mockReturnThis()
    chain.single.mockResolvedValue({ data: { id: 1, updated_at: '2026-06-24' }, error: null })

    const camp = {
      id: 100, title: 'Mesa', sistema: 'yze', status: 'ativa',
      players: [{ char: 'Hélio' }],
      episodes: [{ n: 1, title: 'Ep1' }],
      journal: ['nota'],
    }
    await upsertCampanha(camp, 'uid')

    const [row] = chain.upsert.mock.calls[0]
    expect(row.data).not.toHaveProperty('players')
    expect(row.data).not.toHaveProperty('episodes')
    expect(row.data.journal).toEqual(['nota'])
  })
})

// ── mergeCamps (função pura — sem mock) ────────────────────────────────────────

describe('mergeCamps', () => {
  const identity = cs => cs

  it('remote wins para camps com mesmo local_id', () => {
    const local  = [{ id: 100, title: 'Local'  }]
    const remote = [{ id: 100, title: 'Remoto' }]
    const result = mergeCamps(local, remote, identity)
    expect(result.find(c => c.id === 100)?.title).toBe('Remoto')
  })

  it('mantém camps local-only não sincronizados', () => {
    const result = mergeCamps([{ id: 500, title: 'Offline' }], [], identity)
    expect(result).toHaveLength(1)
    expect(result[0].id).toBe(500)
  })

  it('nunca toca camps seed (id 1 e 2)', () => {
    const local  = [{ id: 1 }, { id: 2 }, { id: 100, title: 'Real' }]
    const remote = [{ id: 100, title: 'Remoto' }]
    const result = mergeCamps(local, remote, identity)
    expect(result.find(c => c.id === 1)).toBeDefined()
    expect(result.find(c => c.id === 2)).toBeDefined()
  })

  it('combina seeds + remoto + local-only na ordem correta', () => {
    const local  = [{ id: 1, title: 'Seed' }, { id: 200, title: 'Apenas Local' }]
    const remote = [{ id: 100, title: 'Remoto' }]
    const result = mergeCamps(local, remote, identity)
    expect(result).toHaveLength(3)
    expect(result[0].id).toBe(1)
    expect(result[1].id).toBe(100)
    expect(result[2].id).toBe(200)
  })
})
