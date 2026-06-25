/**
 * Testes unitários — src/hooks/useCampSync.js
 *
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'

// ── Mocks ─────────────────────────────────────────────────────────────────────

vi.mock('../../lib/campanhas.js', () => ({
  upsertCampanha: vi.fn().mockResolvedValue({ id: 42, updatedAt: '2026-06-24T00:00:00Z' }),
  patchCampanha:  vi.fn().mockResolvedValue('2026-06-24T00:00:00Z'),
}))
vi.mock('../../lib/supabase.js', () => ({ sb: {}, hasSb: true }))

import { useCampSync } from '../useCampSync.js'
import { upsertCampanha, patchCampanha } from '../../lib/campanhas.js'

// ── Helpers ───────────────────────────────────────────────────────────────────

const userId = 'uid-mestre'

// makeCamp inclui owner_id para passar o filtro da campanha no hook
const makeCamp = (overrides = {}) => ({
  id: 100,
  title: 'Mesa Teste',
  sistema: 'yze',
  status: 'ativa',
  _supabaseId: 42,
  _supabaseUpdatedAt: '2026-06-24T00:00:00Z',
  owner_id: userId,   // necessário para passar c.owner_id === userId
  players: [],
  episodes: [],
  journal: [],
  sobre: {},
  ...overrides,
})

// Helper: renderiza useCampSync com a assinatura correta { camps, userId, onNewCamp }
const render = (camp, uid = userId, onNewCamp = vi.fn()) =>
  renderHook(() => useCampSync({ camps: [camp], userId: uid, onNewCamp }))

// ── Testes ────────────────────────────────────────────────────────────────────

describe('useCampSync', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('não persiste imediatamente — aguarda debounce', () => {
    const camp = makeCamp()
    render(camp)
    // Sem avançar o timer, nenhuma chamada deve ter ocorrido
    expect(upsertCampanha).not.toHaveBeenCalled()
    expect(patchCampanha).not.toHaveBeenCalled()
  })

  it('chama patchCampanha após debounce quando camp tem _supabaseId', async () => {
    const camp = makeCamp()
    render(camp)

    await act(async () => {
      vi.advanceTimersByTime(3500) // debounce padrão ~3s
    })

    expect(patchCampanha).toHaveBeenCalled()
    expect(upsertCampanha).not.toHaveBeenCalled()
  })

  it('chama upsertCampanha quando camp não tem _supabaseId', async () => {
    const camp = makeCamp({ _supabaseId: null, _supabaseUpdatedAt: null })
    render(camp)

    await act(async () => {
      vi.advanceTimersByTime(3500)
    })

    expect(upsertCampanha).toHaveBeenCalled()
  })

  it('não sincroniza camps seed (id 1 e 2)', async () => {
    const campSeed1 = makeCamp({ id: 1 })
    const campSeed2 = makeCamp({ id: 2 })

    renderHook(() => useCampSync({ camps: [campSeed1], userId }))
    renderHook(() => useCampSync({ camps: [campSeed2], userId }))

    await act(async () => {
      vi.advanceTimersByTime(3500)
    })

    expect(upsertCampanha).not.toHaveBeenCalled()
    expect(patchCampanha).not.toHaveBeenCalled()
  })

  it('não sincroniza quando userId é null', async () => {
    const camp = makeCamp()
    render(camp, null)

    await act(async () => {
      vi.advanceTimersByTime(3500)
    })

    expect(upsertCampanha).not.toHaveBeenCalled()
    expect(patchCampanha).not.toHaveBeenCalled()
  })

  it('cancela sync anterior quando camp muda antes do debounce', async () => {
    const camp1 = makeCamp({ title: 'Mesa A' })
    const camp2 = makeCamp({ title: 'Mesa B' })

    const { rerender } = renderHook(
      ({ camp }) => useCampSync({ camps: [camp], userId }),
      { initialProps: { camp: camp1 } },
    )

    // Muda o camp antes do debounce disparar
    await act(async () => {
      vi.advanceTimersByTime(1000)
    })
    rerender({ camp: camp2 })

    // Avança o restante do debounce a partir do rerender
    await act(async () => {
      vi.advanceTimersByTime(3500)
    })

    // Deve ter chamado apenas 1x (com o camp mais recente)
    expect(patchCampanha).toHaveBeenCalledTimes(1)
  })
})
