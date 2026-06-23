// ── Normalização de campanhas ─────────────────────────────────────────────────
// Garante que campos opcionais têm defaults e skills estão normalizadas.
// Executado após carregar do localStorage ou Supabase.

export function normalizeCamps(cs) {
  return cs.map(c => {
    return {
      ...c,
      sistema: c.sistema || 'yze',
      skillAttrs: c.skillAttrs || {},
      invites: c.invites || [],
      timeline: c.timeline || [],
      ownerEmail: c.ownerEmail || null,
      playerNotes: c.playerNotes || {},
      xpDistributedForEp: c.xpDistributedForEp || null,
      sobre: c.sobre || {},
      players: (c.players || []).map(p => {
        const pIsVaesen = (p.sistema || c.sistema || 'yze') === 'vaesen';
        const normalizedSkills = (c.skills || []).map(sn => {
          const ex = (p.skills || []).find(s => s.n === sn);
          if (pIsVaesen) {
            if (ex) return { n: ex.n, lvl: ex.lvl || 0 };
            return { n: sn, lvl: 0 };
          }
          if (ex) return { arch: false, marcada: false, ...ex };
          return { n: sn, lvl: 0, marcada: false, arch: false };
        });
        const base = { prideUsed: false, ...p, skills: normalizedSkills };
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
          };
        }
        return base;
      }),
    };
  });
}
