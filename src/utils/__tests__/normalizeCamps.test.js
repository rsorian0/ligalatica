import { describe, it, expect } from 'vitest'

// ── Inline da função para teste isolado (sem importar o monólito) ─────────────
function normalizeCamps(cs) {
  return cs.map(c => {
    const isVaesen = (c.sistema || 'yze') === 'vaesen'
    return {
      ...c,
      sistema: c.sistema || 'yze',
      skillAttrs: c.skillAttrs || {},
      invites: c.invites || [],
      ownerEmail: c.ownerEmail || null,
      playerNotes: c.playerNotes || {},
      xpDistributedForEp: c.xpDistributedForEp || null,
      players: c.players.map(p => {
        const pIsVaesen = (p.sistema || c.sistema || 'yze') === 'vaesen'
        const normalizedSkills = (c.skills || []).map(sn => {
          const ex = (p.skills || []).find(s => s.n === sn)
          if (pIsVaesen) {
            if (ex) return { n: ex.n, lvl: ex.lvl || 0 }
            return { n: sn, lvl: 0 }
          }
          if (ex) return { arch: false, marcada: false, ...ex }
          return { n: sn, lvl: 0, marcada: false, arch: false }
        })
        const base = { prideUsed: false, ...p, skills: normalizedSkills }
        if (pIsVaesen) {
          return {
            ...base,
            skills: normalizedSkills,
            condicoesFisicas: p.condicoesFisicas || [false, false, false, false],
            condicoesMentais: p.condicoesMentais || [false, false, false, false],
            souvenir: p.souvenir || { desc: '', usadoNestaSessao: false },
            recursos: p.recursos ?? 2,
            capital: p.capital ?? 0,
            defeitos: p.defeitos || [],
            revelacoes: p.revelacoes || [],
            carryMax: p.carryMax || 4,
          }
        }
        return base
      }),
    }
  })
}

// ─────────────────────────────────────────────────────────────────────────────

describe('normalizeCamps', () => {
  const baseCamp = {
    id: 1,
    title: 'Mesa de Teste',
    sistema: 'yze',
    skills: ['Força', 'Combate', 'Observação'],
    players: [],
  }

  it('preenche defaults ausentes na campanha', () => {
    const [result] = normalizeCamps([{ ...baseCamp }])
    expect(result.sistema).toBe('yze')
    expect(result.skillAttrs).toEqual({})
    expect(result.invites).toEqual([])
    expect(result.ownerEmail).toBeNull()
    expect(result.playerNotes).toEqual({})
    expect(result.xpDistributedForEp).toBeNull()
  })

  it('normaliza skills ausentes no jogador (YZE)', () => {
    const camp = {
      ...baseCamp,
      players: [{ char: 'Hélio', skills: [{ n: 'Força', lvl: 3 }] }],
    }
    const [result] = normalizeCamps([camp])
    const player = result.players[0]
    // Força já existia — deve manter lvl
    expect(player.skills.find(s => s.n === 'Força')?.lvl).toBe(3)
    // Combate não existia — deve ser criado com lvl 0
    expect(player.skills.find(s => s.n === 'Combate')).toEqual({ n: 'Combate', lvl: 0, marcada: false, arch: false })
    // prideUsed default
    expect(player.prideUsed).toBe(false)
  })

  it('normaliza campos Vaesen ausentes no jogador', () => {
    const camp = {
      ...baseCamp,
      sistema: 'vaesen',
      skills: ['Agilidade', 'Combate Corpo a Corpo'],
      players: [{ char: 'Ingrid', skills: [] }],
    }
    const [result] = normalizeCamps([camp])
    const player = result.players[0]
    expect(player.condicoesFisicas).toEqual([false, false, false, false])
    expect(player.condicoesMentais).toEqual([false, false, false, false])
    expect(player.souvenir).toEqual({ desc: '', usadoNestaSessao: false })
    expect(player.recursos).toBe(2)
    expect(player.capital).toBe(0)
    expect(player.carryMax).toBe(4)
    expect(player.defeitos).toEqual([])
    expect(player.revelacoes).toEqual([])
  })

  it('preserva recursos=0 (não sobrescreve com default)', () => {
    const camp = {
      ...baseCamp,
      sistema: 'vaesen',
      skills: [],
      players: [{ char: 'Björn', skills: [], recursos: 0 }],
    }
    const [result] = normalizeCamps([camp])
    expect(result.players[0].recursos).toBe(0)
  })

  it('herda sistema da campanha quando jogador não tem sistema definido', () => {
    const camp = {
      ...baseCamp,
      sistema: 'vaesen',
      skills: [],
      players: [{ char: 'Erik' }],
    }
    const [result] = normalizeCamps([camp])
    // Jogador deve ser normalizado como vaesen (herda da campanha)
    expect(result.players[0].condicoesFisicas).toBeDefined()
  })

  it('não modifica campanha sem jogadores', () => {
    const [result] = normalizeCamps([{ ...baseCamp, players: [] }])
    expect(result.players).toEqual([])
  })
})
