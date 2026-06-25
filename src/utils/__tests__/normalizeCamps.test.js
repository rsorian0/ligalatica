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

// ── Edge cases VAESEN ─────────────────────────────────────────────────────────

describe('normalizeCamps — VAESEN edge cases', () => {
  const vaesenCamp = {
    id: 2,
    title: 'Círculo VAESEN',
    sistema: 'vaesen',
    skills: ['Agilidade', 'Combate Corpo a Corpo', 'Erudição', 'Furtividade'],
    players: [],
  }

  it('preserva condicoesFisicas existentes sem sobrescrever', () => {
    const camp = {
      ...vaesenCamp,
      players: [{ char: 'Astrid', skills: [], condicoesFisicas: [true, false, true, false] }],
    }
    const [result] = normalizeCamps([camp])
    expect(result.players[0].condicoesFisicas).toEqual([true, false, true, false])
  })

  it('preserva condicoesMentais existentes sem sobrescrever', () => {
    const camp = {
      ...vaesenCamp,
      players: [{ char: 'Lars', skills: [], condicoesMentais: [false, false, true, true] }],
    }
    const [result] = normalizeCamps([camp])
    expect(result.players[0].condicoesMentais).toEqual([false, false, true, true])
  })

  it('preserva souvenir existente sem sobrescrever', () => {
    const camp = {
      ...vaesenCamp,
      players: [{ char: 'Sigrid', skills: [], souvenir: { desc: 'Medalha', usadoNestaSessao: true } }],
    }
    const [result] = normalizeCamps([camp])
    expect(result.players[0].souvenir).toEqual({ desc: 'Medalha', usadoNestaSessao: true })
  })

  it('preserva capital=0 (não confunde com falsy)', () => {
    const camp = {
      ...vaesenCamp,
      players: [{ char: 'Björk', skills: [], capital: 0 }],
    }
    const [result] = normalizeCamps([camp])
    expect(result.players[0].capital).toBe(0)
  })

  it('preserva recursos=0 (não confunde com falsy)', () => {
    const camp = {
      ...vaesenCamp,
      players: [{ char: 'Björk', skills: [], recursos: 0 }],
    }
    const [result] = normalizeCamps([camp])
    expect(result.players[0].recursos).toBe(0)
  })

  it('preserva carryMax existente sem sobrescrever', () => {
    const camp = {
      ...vaesenCamp,
      players: [{ char: 'Erik', skills: [], carryMax: 6 }],
    }
    const [result] = normalizeCamps([camp])
    expect(result.players[0].carryMax).toBe(6)
  })

  it('preserva defeitos existentes', () => {
    const camp = {
      ...vaesenCamp,
      players: [{ char: 'Ulf', skills: [], defeitos: ['Fobia de escuridão', 'Pesadelos'] }],
    }
    const [result] = normalizeCamps([camp])
    expect(result.players[0].defeitos).toEqual(['Fobia de escuridão', 'Pesadelos'])
  })

  it('preserva revelacoes existentes', () => {
    const camp = {
      ...vaesenCamp,
      players: [{ char: 'Karin', skills: [], revelacoes: ['Viu algo que não devia'] }],
    }
    const [result] = normalizeCamps([camp])
    expect(result.players[0].revelacoes).toEqual(['Viu algo que não devia'])
  })

  it('normaliza skills VAESEN com lvl existente', () => {
    const camp = {
      ...vaesenCamp,
      players: [{ char: 'Maja', skills: [{ n: 'Agilidade', lvl: 2 }] }],
    }
    const [result] = normalizeCamps([camp])
    const agi = result.players[0].skills.find(s => s.n === 'Agilidade')
    expect(agi).toEqual({ n: 'Agilidade', lvl: 2 })
  })

  it('skill VAESEN ausente no jogador recebe lvl 0', () => {
    const camp = {
      ...vaesenCamp,
      players: [{ char: 'Maja', skills: [] }],
    }
    const [result] = normalizeCamps([camp])
    const erud = result.players[0].skills.find(s => s.n === 'Erudição')
    expect(erud).toEqual({ n: 'Erudição', lvl: 0 })
  })

  it('skill YZE ausente não tem propriedades VAESEN (sem lvl como único campo)', () => {
    const camp = {
      id: 3,
      sistema: 'yze',
      skills: ['Força'],
      players: [{ char: 'Hélio', skills: [] }],
    }
    const [result] = normalizeCamps([camp])
    const skill = result.players[0].skills[0]
    // YZE deve ter marcada e arch, não apenas lvl
    expect(skill).toEqual({ n: 'Força', lvl: 0, marcada: false, arch: false })
  })

  it('mix: campanha YZE e VAESEN no mesmo array preserva sistemas independentes', () => {
    const campYZE = {
      id: 10, sistema: 'yze', skills: ['Força'],
      players: [{ char: 'Herói', skills: [] }],
    }
    const campVaesen = {
      id: 20, sistema: 'vaesen', skills: ['Agilidade'],
      players: [{ char: 'Investigador', skills: [] }],
    }
    const result = normalizeCamps([campYZE, campVaesen])
    const yzePlayer    = result[0].players[0]
    const vaesenPlayer = result[1].players[0]

    // YZE: sem campos VAESEN
    expect(yzePlayer.condicoesFisicas).toBeUndefined()
    expect(yzePlayer.skills[0]).toMatchObject({ marcada: false, arch: false })

    // VAESEN: sem marcada/arch, com condicoes
    expect(vaesenPlayer.condicoesFisicas).toEqual([false, false, false, false])
    expect(vaesenPlayer.skills[0]).not.toHaveProperty('marcada')
  })

  it('múltiplos jogadores na mesma campanha VAESEN são normalizados independentemente', () => {
    const camp = {
      ...vaesenCamp,
      players: [
        { char: 'Astrid', skills: [{ n: 'Agilidade', lvl: 3 }], recursos: 5 },
        { char: 'Lars',   skills: [],                             recursos: 0 },
      ],
    }
    const [result] = normalizeCamps([camp])
    expect(result.players[0].recursos).toBe(5)
    expect(result.players[0].skills.find(s => s.n === 'Agilidade')?.lvl).toBe(3)
    expect(result.players[1].recursos).toBe(0)
    expect(result.players[1].skills.find(s => s.n === 'Agilidade')?.lvl).toBe(0)
  })
})
