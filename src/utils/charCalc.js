// ── Cálculos de ficha de personagem ──────────────────────────────────────────

/**
 * Calcula o peso máximo carregável.
 * Usa o atributo Força com seu valor MAX (não cur) × 2.
 * Corrige bug C2: usava .cur em vez de .max.
 */
export function calcCarryMax(attrs) {
  const forca = attrs?.find(a => a.k === 'Força');
  return (forca?.max ?? 4) * 2;
}

/**
 * Inicializa atributos para uma nova ficha YZE.
 * O atributo chave (keyAttrName) recebe max:5, os demais max:4.
 */
export function buildAttrs(attrNames, keyAttrName) {
  return attrNames.map(k => ({
    k,
    cur: 2,
    max: k === keyAttrName ? 5 : 4,
    key: k === keyAttrName,
  }));
}

/**
 * Soma total de pontos de atributo usados (para budget display).
 */
export function calcAttrXpUsed(attrs) {
  return (attrs || []).reduce((sum, a) => sum + (a.cur || 0), 0);
}

/**
 * Soma total de pontos de skill usados (para budget display).
 */
export function calcSkillXpUsed(skills) {
  return (skills || []).reduce((sum, s) => sum + (s.lvl || 0), 0);
}
