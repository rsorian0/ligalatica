export const VAESEN_ATTRS = ["Físico","Precisão","Lógica","Empatia"];
export const VAESEN_SKILLS = ["Agilidade","Aprendizado","Combate Corpo a Corpo","Combate à Distância","Força","Furtividade","Inspiração","Investigação","Manipulação","Medicina","Observação","Vigilância"];
export const VAESEN_SKILL_ATTRS = {"Agilidade":"Físico","Combate Corpo a Corpo":"Físico","Força":"Físico","Combate à Distância":"Precisão","Furtividade":"Precisão","Medicina":"Precisão","Aprendizado":"Lógica","Investigação":"Lógica","Vigilância":"Lógica","Inspiração":"Empatia","Manipulação":"Empatia","Observação":"Empatia"};
export const WIZ0 = {
  step:1,title:"",desc:"",category:"fantasia",sistema:"",dice:"pool",damage:"attr",
  skills:["Força Bruta","Combate","Resistência","Pontaria","Mobilidade","Furtividade","Ofício","Observação","Sobrevivência","Cura","Perspicácia","Persuasão"],
  attrs:["Força","Agilidade","Perspicácia","Empatia"],
  systems:[{label:"Willpower",desc:"Para habilidades especiais e magia.",on:false},{label:"Estresse & Pânico",desc:"Push gera estresse; banes disparam pânico.",on:false},{label:"Magia / Mutações",desc:"Disciplinas mágicas como especialidades.",on:false}],
  attrBudget:14,skillBudget:10,
};
export const CHAR0 = {step:1,char:"",role:"",concept:"",aparencia:"",bio:"",pride:"",weakness:"",dream:"",darkSecret:"",buddy:""};
