/**
 * Testes unitários — src/lib/campanhas.js
 *
 * Estratégia de mock: vi.mock intercepta o módulo supabase.js antes de cada teste.
 * O objeto `sbMock` é mutável — configure `.resolveWith()` por teste para simular
 * diferentes respostas do Supabase sem instanciar o client real.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'

// ── Builder fluente do Supabase (chainable mock) ──────────────────────────────
// Recria o padrão .from().select().eq().order().limit() que o supabase-js usa.
// Cada test configura `resolveWith` antes de chamar a função testada.

let resolveWith = { data: null, error: null }

const chain = {
  select:  vi.fn().mockReturnThis(),
  eq:      vi.fn().mockReturnThis(),
  order:   vi.fn().mockReturnThis(),
  limit:   vi.fn().mockImplementation(() => Promise.resolve(resolveWith)),
  single:  vi.fn().mockImplementation(() => Promise.resolve(resolveWith)),
  upsert:  vi.fn().mockReturnThis(),
  update:  vi.fn().mockReturnThis(),
  delete:  vi.fn().mockImplementation(() => Promise.resolve(resolveWith)),
  gt:      vi.fn().mockReturnThis(),
}

const sbMock = {
  from: vi.fn().mockReturnValue(chain),
  rpc:  vi.fn().mockImplementation(() => Promise.resolve(resolveWith)),
}

vi.mock('../../lib/supabase.js', () => ({ sb: sbMock, hasSb: true }))
vi.mock('../supabase.js',        () => ({ sb: sbMock, hasSb: true }))

import {
  fetchAllCampanhas,
  fetchCampanhas,
  fetchCampanhaById,
  upsertCampanha,
  mergeCamps,
  patchCampanha,
} from '../campanhas.js'

beforeEach(() => {
  // Reseta todas as implementações e volta ao estado padrão
  vi.clearAllMocks()
  resolveWith = { data: null, error: null }
  // Reconfigura chain após clearAllMocks
  chain.select.mockReturnThis()
  chain.eq.mockReturnThis()
  chain.order.mockReturnThis()
  chain.gt.mockReturnThis()
  chain.upsert.mockReturnThis()
  chain.update.mockReturnThis()
  chain.limit.mockImplementation(() => Promise.resolve(resolveWith))
  chain.single.mockImplementation(() => Promise.resolve(resolveWith))
  chain.delete.mockImplementation(() => Promise.resolve(resolveWith))
  sbMock.from.mockReturnValue(chain)
  sbMock.rpc.mockImplementation(() => Promise.resolve(resolveWith))
})

// ── fetchAllCampanhas ─────────────────────────────────────────────────────────

describe('fetchAllCampanhas', () => {
  it('retorna array vazio quando sb é null', async () => {
    // O módulo mockado tem sb !== null, então testamos via erro simulado
    resolveWith = { data: null, error: { message: 'sem conexão' } }
    chain.limit.mockImplementation(() => Promise.resolve(resolveWith))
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
    resolveWith = { data: [fakeRow], error: null }
    chain.limit.mockImplementation(() => Promise.resolve(resolveWith))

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
    resolveWith = { data: [], error: null }
    chain.limit.mockImplementation(() => Promise.resolve(resolveWith))

    await fetchAllCampanhas()
    expect(chain.limit).toHaveBeenCalledWith(50)
  })

  it('retorna array vazio sem lançar erro para data: []', async () => {
    resolveWith = { data: [], error: null }
    chain.limit.mockImplementation(() => Promise.resolve(resolveWith))

    const result = await fetchAllCampanhas()
    expect(result).toEqual([])
  })
})

// ── fetchCampanhas ────────────────────────────────────────────────────────────

describe('fetchCampanhas', () => {
  it('aplica filtro de owner_id e LIMIT 50', async () => {
    resolveWith = { data: [], error: null }
    chain.limit.mockImplementation(() => Promise.resolve(resolveWith))

    await fetchCampanhas('owner-uuid')
    expect(chain.eq).toHaveBeenCalledWith('owner_id', 'owner-uuid')
    expect(chain.limit).toHaveBeenCalledWith(50)
  })
})

// ── fetchCampanhaById ─────────────────────────────────────────────────────────

describe('fetchCampanhaById', () => {
  it('retorna null para supabaseId falsy', async () => {
    const result = await fetchCampanhaById(null)
    expect(result).toBeNull()
    expect(sbMock.from).not.toHaveBeenCalled()
  })

  it('retorna null em caso de erro (não lança exceção)', async () => {
    resolveWith = { data: null, error: { message: 'campanha não encontrada' } }
    chain.single.mockImplementation(() => Promise.resolve(resolveWith))

    const result = await fetchCampanhaById(999)
    expect(result).toBeNull()
  })

  it('retorna camp mapeado quando encontrado', async () => {
    const fakeRow = {
      id: 7,
      local_id: '1000',
      title: 'Mesa VAESEN',
      sistema: 'vaesen',
      status: 'ativa',
      owner_id: 'uuid-x',
      updated_at: '2026-06-24T10:00:00Z',
      data: {},
      camp_players: [],
      camp_episodes: [],
    }
    resolveWith = { data: fakeRow, error: null }
    chain.single.mockImplementation(() => Promise.resolve(resolveWith))

    const result = await fetchCampanhaById(7)
    expect(result).not.toBeNull()
    expect(result._supabaseId).toBe(7)
    expect(result.sistema).toBe('vaesen')
  })
})

// ── upsertCampanha ────────────────────────────────────────────────────────────

describe('upsertCampanha', () => {
  it('ignora camps com id de seed (1 e 2)', async () => {
    const result1 = await upsertCampanha({ id: 1, title: 'Seed' }, 'owner')
    const result2 = await upsertCampanha({ id: 2, title: 'Seed' }, 'owner')
    expect(result1).toBeNull()
    expect(result2).toBeNull()
    expect(sbMock.from).not.toHaveBeenCalled()
  })

  it('retorna { id, updatedAt } quando upsert ok', async () => {
    resolveWith = { data: { id: 42, updated_at: '2026-06-24T00:00:00Z' }, error: null }
    chain.single.mockImplementation(() => Promise.resolve(resolveWith))
    chain.upsert.mockReturnThis()
    chain.select = vi.fn().mockReturnThis()

    const camp = { id: 999, title: 'Nova Mesa', sistema: 'yze', status: 'ativa' }
    const result = await upsertCampanha(camp, 'uuid-mestre')
    expect(result).toEqual({ id: 42, updatedAt: '2026-06-24T00:00:00Z' })
  })

  it('não inclui players/episodes no payload JSONB (campToRow strip)', async () => {
    resolveWith = { data: { id: 1, updated_at: '2026-06-24' }, error: null }
    chain.single.mockImplementation(() => Promise.resolve(resolveWith))

    const camp = {
      id: 100,
      title: 'Mesa',
      sistema: 'yze',
      status: 'ativa',
      players: [{ char: 'Hélio' }],
      episodes: [{ n: 1, title: 'Ep1' }],
      journal: ['nota'],
    }
    await upsertCampanha(camp, 'uid')

    // Verifica que upsert foi chamado com row que não contém players/episodes
    const call = chain.upsert.mock.calls[0]
    expect(call).toBeDefined()
    const [row] = call
    expect(row.data).not.toHaveProperty('players')
    expect(row.data).not.toHaveProperty('episodes')
    expect(row.data.journal).toEqual(['nota'])
  })
})

// ── mergeCamps (função pura — sem mock) ────────────────────────────────────────

describe('mergeCamps', () => {
  const identity = cs => cs

  it('remote wins para camps com mesmo local_id', () => {
    const local = [{ id: 100, title: 'Local' }]
    const remote = [{ id: 100, title: 'Remoto' }]
    const result = mergeCamps(local, remote, identity)
    expect(result.find(c => c.id === 100)?.title).toBe('Remoto')
  })

  it('mantém camps local-only não sincronizados', () => {
    const local = [{ id: 500, title: 'Offline' }]
    const remote = []
    const result = mergeCamps(local, remote, identity)
    expect(result).toHaveLength(1)
    expect(result[0].id).toBe(500)
  })

  it('nunca toca camps seed (id 1 e 2)', () => {
    const local = [
      { id: 1, title: 'Seed 1' },
      { id: 2, title: 'Seed 2' },
      { id: 100, title: 'Real' },
    ]
    const remote = [{ id: 100, title: 'Remoto' }]
    const result = mergeCamps(local, remote, identity)
    expect(result.find(c => c.id === 1)).toBeDefined()
    expect(result.find(c => c.id === 2)).toBeDefined()
  })

  it('combina seeds + remoto + local-only na ordem correta', () => {
    const local = [
      { id: 1, title: 'Seed' },
      { id: 200, title: 'Apenas Local' },
    ]
    const remote = [{ id: 100, title: 'Remoto' }]
    const result = mergeCamps(local, remote, identity)
    expect(result).toHaveLength(3)
    // Seed primeiro, depois remote, depois local-only
    expect(result[0].id).toBe(1)
    expect(result[1].id).toBe(100)
    expect(result[2].id).toBe(200)
  })
})
