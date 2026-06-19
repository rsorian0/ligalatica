// ── Constantes e utilitários do sistema Vaesen ────────────────────────────────

export const VAESEN_ATTRS = ["Físico", "Precisão", "Lógica", "Empatia"];

export const VAESEN_SKILLS = [
  "Agilidade", "Aprendizado", "Combate Corpo a Corpo", "Combate à Distância",
  "Força", "Furtividade", "Inspiração", "Investigação",
  "Manipulação", "Medicina", "Observação", "Vigilância",
];

export const VAESEN_SKILL_ATTRS = {
  "Agilidade":              "Físico",
  "Combate Corpo a Corpo":  "Físico",
  "Força":                  "Físico",
  "Combate à Distância":    "Precisão",
  "Furtividade":            "Precisão",
  "Medicina":               "Precisão",
  "Aprendizado":            "Lógica",
  "Investigação":           "Lógica",
  "Vigilância":             "Lógica",
  "Inspiração":             "Empatia",
  "Manipulação":            "Empatia",
  "Observação":             "Empatia",
};

export const VAESEN_AGE = [
  { v: "jovem",      l: "Jovem",      sub: "17–25 anos", attrBudget: 15, skillBudget: 10 },
  { v: "meia-idade", l: "Meia-idade", sub: "26–50 anos", attrBudget: 14, skillBudget: 12 },
  { v: "idoso",      l: "Idoso",      sub: "51+ anos",   attrBudget: 13, skillBudget: 14 },
];
