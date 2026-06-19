export const SISTEMA_META = {
  yze:    {icon:"sistema_yze",    scene:"yze",    label:"YZE SRD",     grad:"linear-gradient(135deg,rgba(186,117,23,.30) 0%,rgba(12,10,26,.55) 100%)"},
  vaesen: {icon:"sistema_vaesen", scene:"vaesen", label:"VAESEN RPG",  grad:"linear-gradient(135deg,rgba(90,50,160,.40) 0%,rgba(12,10,26,.55) 100%)"},
  _:      {icon:"sword",   scene:"_",      label:"Sistema",     grad:"linear-gradient(135deg,rgba(60,80,100,.30) 0%,rgba(12,10,26,.55) 100%)"},
};

export const MESA_CATS = [
  {v:"fantasia",    l:"Fantasia",          icon:"cat_fantasia"},
  {v:"sci-fi",      l:"Ficção científica",  icon:"cat_scifi"},
  {v:"horror",      l:"Horror",             icon:"cat_horror"},
  {v:"investigacao",l:"Investigação",       icon:"cat_invest"},
  {v:"pos-apo",     l:"Pós-apocalíptico",   icon:"cat_posap"},
  {v:"historico",   l:"Histórico",          icon:"cat_historico"},
  {v:"steampunk",   l:"Steampunk",          icon:"cat_steampunk"},
  {v:"outro",       l:"Outro / Híbrido",    icon:"cat_outro"},
];

export const SISTEMAS = [
  {v:"yze", l:"YZE SRD", sub:"Sistema genérico configurável (Alien, Coriolis, Mutant Year Zero…)", icon:"sistema_yze"},
  {v:"vaesen", l:"VAESEN RPG", sub:"Horror nórdico século XIX — sistema fixo, condições, arquétipos", icon:"sistema_vaesen"},
];
