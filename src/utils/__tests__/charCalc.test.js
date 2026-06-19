import { describe, it, expect } from 'vitest'

// ── Lógica extraída inline para teste isolado ─────────────────────────────────

// carryMax = max do atributo Força × 2
function calcCarryMax(attrs) {
  const forca = attrs?.find(a => a.k === 'Força')
  return (forca?.max ?? 4) * 2
}

// Atributo chave recebe max:5, demais max:4
function buildAttrs(attrNames, keyAttrName) {
  return attrNames.map((k, i) => ({
    k,
    cur: 2,
    max: k === keyAttrName ? 5 : 4,
    key: k === keyAttrName,
  }))
}

// XP budget YZE: soma de cur de todos os atributos
function calcAttrXpUsed(attrs) {
  return (attrs || []).reduce((sum, a) => sum + (a.cur || 0), 0)
}

// XP budget YZE: soma de lvl de todas as skills
function calcSkillXpUsed(skills) {
  return (skills || []).reduce((sum, s) => sum + (s.lvl || 0), 0)
}

// ─────────────────────────────────────────────────────────────────────────────

describe('calcCarryMax', () => {
  it('usa max do atributo Força, não cur', () => {
    const attrs = [{ k: 'Força', cur: 2, max: 4 }, { k: 'Agilidade', cur: 3, max: 4 }]
    expect(calcCarryMax(attrs)).toBe(8) // 4 × 2
  })

  it('retorna 8 quando Força tem max padrão 4', () => {
    const attrs = buildAttrs(['Força', 'Agilidade', 'Perspicácia', 'Empatia'], 'Agilidade')
    expect(calcCarryMax(attrs)).toBe(8) // Força max=4 (não é key)
  })

  it('retorna 10 quando Força é atributo chave (max=5)', () => {
    const attrs = buildAttrs(['Força', 'Agilidade', 'Perspicácia', 'Empatia'], 'Força')
    expect(calcCarryMax(attrs)).toBe(10) // Força max=5 × 2
  })

  it('usa 4 como fallback quando Força não existe', () => {
    const attrs = [{ k: 'Empatia', cur: 2, max: 4 }]
    expect(calcCarryMax(attrs)).toBe(8) // fallback max=4
  })

  it('usa 4 como fallback quando attrs é undefined', () => {
    expect(calcCarryMax(undefined)).toBe(8)
  })
})

describe('buildAttrs', () => {
  it('atributo chave recebe max:5', () => {
    const attrs = buildAttrs(['Força', 'Agilidade'], 'Força')
    expect(attrs[0]).toMatchObject({ k: 'Força', max: 5, key: true })
  })

  it('atributos não-chave recebem max:4', () => {
    const attrs = buildAttrs(['Força', 'Agilidade'], 'Força')
    expect(attrs[1]).toMatchObject({ k: 'Agilidade', max: 4, key: false })
  })

  it('todos os atributos começam com cur:2', () => {
    const attrs = buildAttrs(['Força', 'Agilidade', 'Perspicácia', 'Empatia'], 'Força')
    attrs.forEach(a => expect(a.cur).toBe(2))
  })
})

describe('calcAttrXpUsed e calcSkillXpUsed', () => {
  it('soma corretamente os pontos de atributo', () => {
    const attrs = [
      { k: 'Força', cur: 3 },
      { k: 'Agilidade', cur: 4 },
      { k: 'Perspicácia', cur: 2 },
      { k: 'Empatia', cur: 5 },
    ]
    expect(calcAttrXpUsed(attrs)).toBe(14)
  })

  it('soma corretamente os pontos de skill', () => {
    const skills = [
      { n: 'Força Bruta', lvl: 2 },
      { n: 'Combate', lvl: 3 },
      { n: 'Observação', lvl: 0 },
    ]
    expect(calcSkillXpUsed(skills)).toBe(5)
  })

  it('retorna 0 para arrays vazios', () => {
    expect(calcAttrXpUsed([])).toBe(0)
    expect(calcSkillXpUsed([])).toBe(0)
  })
})
