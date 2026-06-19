import { useState, useEffect, useRef } from "react";
import { Shield, Sword, Swords, Pen, Mail, Bell, Search, Lock, BookOpen, Trash2, Star, Trophy, Skull, AlertTriangle, Flame, Eye, Settings, Wand2, User, Camera, Image as LucideImage, Music, Clapperboard, Paperclip, Package, Zap, Sparkles, Lightbulb, Users, ScrollText, Smile, Frown, Meh, Moon, Rocket, Check, X, Cpu, Heart, Coins, Folder, FolderOpen, Dices, Target, Drama, Gamepad2, Network, Menu, ClipboardList, Files, StickyNote, Layers, Cpu as Chip, CircleAlert } from "lucide-react";
import { sb, hasSb } from './lib/supabase.js';
import { fetchCampanhas, upsertCampanha, deleteCampanha, mergeCamps } from './lib/campanhas.js';
import { upsertFicha, fetchFichas, createInvite, fetchMyInvites, acceptInviteByToken } from './lib/fichas.js';
import { uploadArquivo, fetchArquivos, getSignedUrl, deleteArquivo } from './lib/arquivos.js';

// ── Fontes Google + CSS global — injeção síncrona no módulo ─────────────
(()=>{
  if(typeof document==='undefined') return;
  const id='ligalatica-fonts';
  if(document.getElementById(id)) return;
  ['https://fonts.googleapis.com','https://fonts.gstatic.com'].forEach(href=>{
    const l=document.createElement('link');
    l.rel='preconnect'; l.href=href;
    if(href.includes('gstatic')) l.crossOrigin='anonymous';
    document.head.appendChild(l);
  });
  const s=document.createElement('style');
  s.id=id;
  s.textContent=`
    @import url('https://fonts.googleapis.com/css2?family=Courier+Prime:ital,wght@0,400;0,700;1,400&family=Silkscreen:wght@400;700&display=swap');
    *, *::before, *::after { box-sizing: border-box; }
    body, #root { font-family: 'Silkscreen', monospace; background: #0f0a04; color: #F3EAD8; margin: 0; }
    input, textarea, select { font-family: 'Courier Prime', Georgia, serif !important; }
    p, span.narrative, .narrative { font-family: 'Courier Prime', Georgia, serif; }
    button { font-family: 'Silkscreen', monospace; }
    h1, h2, h3, h4 { font-family: 'Silkscreen', monospace; }
  `;
  document.head.insertBefore(s,document.head.firstChild);
})();

const C = {
  night:"#1E2A44", nightLight:"#26355a", nightDark:"#141d30",
  gold:"#D4A65A", goldLight:"#e8c07a", parch:"#F3EAD8",
  emerald:"#3FA36C", arcane:"#7158B5", red:"#e05252", amber:"#f59e0b",
};
const BF = "'Courier Prime',Georgia,serif"; // fonte de leitura / texto corrido
// Bug8: conversor numérico consistente (aceita vírgula como separador decimal)
const toNum=(v,def=0)=>{if(typeof v==="number")return v;const n=parseFloat(String(v||"").replace(",","."));return isNaN(n)?def:n;};
// ── pixel press shadow helpers ──────────────────────────────────────────────
const px = {
  press:  (col) => ({ borderBottom:`3px solid ${col}`, borderRight:`3px solid ${col}`, borderTop:"1px solid rgba(255,255,255,.18)", borderLeft:"1px solid rgba(255,255,255,.18)" }),
  ghost:  { borderBottom:"3px solid rgba(0,0,0,.5)", borderRight:"3px solid rgba(0,0,0,.5)", borderTop:"1px solid rgba(255,255,255,.15)", borderLeft:"1px solid rgba(255,255,255,.15)" },
};
const S = {
  card:    { background:C.nightLight, border:"2px solid rgba(255,255,255,.10)", borderRadius:0 },
  goldCard:{ background:"rgba(212,166,90,.06)", border:"2px solid rgba(212,166,90,.25)", borderRadius:0 },
  input:   { background:C.nightDark, border:"2px solid rgba(255,255,255,.15)", borderRadius:0, color:C.parch, padding:"10px 14px", fontSize:15, width:"100%", outline:"none", fontFamily:BF, boxSizing:"border-box" },
  textarea:{ background:C.nightDark, border:"2px solid rgba(255,255,255,.15)", borderRadius:0, color:C.parch, padding:"12px 14px", fontSize:15, width:"100%", outline:"none", resize:"none", fontFamily:BF, boxSizing:"border-box", lineHeight:1.8 },
  btnGold: { background:C.gold, color:C.nightDark, border:"none", borderRadius:0, padding:"10px 20px", fontSize:14, fontWeight:700, cursor:"pointer", fontFamily:"'Silkscreen',monospace", letterSpacing:"0.03em" },
  btnGhost:{ background:`${C.nightDark}cc`, color:`${C.parch}90`, border:"1px solid rgba(255,255,255,.12)", borderRadius:0, padding:"10px 20px", fontSize:14, fontWeight:700, cursor:"pointer", fontFamily:"'Silkscreen',monospace" },
  btnGreen:{ background:C.emerald, color:"#fff", border:"none", borderRadius:0, padding:"10px 20px", fontSize:14, fontWeight:700, cursor:"pointer", fontFamily:"'Silkscreen',monospace" },
  btnAmber:{ background:C.amber, color:"#fff", border:"none", borderRadius:0, padding:"10px 20px", fontSize:14, fontWeight:700, cursor:"pointer", fontFamily:"'Silkscreen',monospace" },
  btnRed:  { background:"rgba(224,82,82,.15)", color:C.red, border:`1px solid ${C.red}40`, borderRadius:0, padding:"8px 14px", fontSize:12, fontWeight:700, cursor:"pointer", fontFamily:"'Silkscreen',monospace" },
  label:   { fontSize:12, fontWeight:700, color:`${C.parch}55`, display:"block", marginBottom:6, fontFamily:BF },
  eyebrow: { fontSize:10, fontWeight:700, textTransform:"uppercase", letterSpacing:"0.14em", color:`${C.gold}90`, fontFamily:"'Silkscreen',monospace" },
  pill:    { display:"inline-flex", alignItems:"center", gap:4, borderRadius:0, padding:"2px 8px", fontSize:11, fontWeight:700, fontFamily:"'Silkscreen',monospace" },
  editBtn: { background:"none", border:"none", color:`${C.parch}40`, cursor:"pointer", fontSize:13, padding:"2px 6px", borderRadius:0, fontFamily:BF },
};
const VC = { ama:C.emerald, odeia:C.red, desconfia:C.amber, deve:C.gold, teme:C.arcane, admira:C.gold };

const SEED = {
  id:1, title:"Sombras de Coriolis", sistema:"yze", preset:"Pool d6 · Dano em atributo",
  desc:"Uma campanha de ficção científica no universo de Coriolis. A tripulação da nave Ícarus sobreviveu ao naufrágio — mas os segredos que carregavam os seguem pelo deserto.",
  attrs:["Força","Agilidade","Perspicácia","Empatia"],
  skills:["Força Bruta","Combate","Resistência","Pontaria","Mobilidade","Furtividade","Ofício","Observação","Sobrevivência","Cura","Perspicácia","Persuasão"],
  skillAttrs:{"Força Bruta":"Força","Combate":"Força","Resistência":"Força","Pontaria":"Agilidade","Mobilidade":"Agilidade","Furtividade":"Agilidade","Ofício":"Perspicácia","Observação":"Perspicácia","Sobrevivência":"Perspicácia","Cura":"Empatia","Perspicácia":"Empatia","Persuasão":"Empatia"},
  attrBudget:14, skillBudget:10, owner:"Você", ownerEmail:"aldric@ligalatica.app",
  invites:[{email:"tarn@ligalatica.app",sentAt:"14/06/2026",accepted:false}],

  players:[
    // ── Vesna — Ativa, veterana ──────────────────────────────────────────────
    { name:"Você", char:"Vesna", role:"Batedora", status:"liberada", xp:12, email:"aldric@ligalatica.app",
      concept:'"Fugitiva que conhece atalhos demais."',
      bio:"Cabelos curtos, cicatriz no queixo. Fala pouco, move-se como sombra.",
      pride:"Nunca abandonou ninguém para trás.", weakness:"Desconfia de toda autoridade.",
      dream:"Encontrar a irmã desaparecida.", darkSecret:"Roubou a relíquia que incriminou Kael.",
      buddy:"Mara", broken:false, crits:null, willpower:2, prideUsed:false,
      armor:{name:"Colete reforçado",rating:2}, carryUsed:3, carryMax:6,
      attributes:[{k:"Força",cur:2,max:3,key:false},{k:"Agilidade",cur:5,max:5,key:true},{k:"Perspicácia",cur:4,max:4,key:false},{k:"Empatia",cur:2,max:2,key:false}],
      skills:[{n:"Força Bruta",lvl:0,marcada:false,arch:false},{n:"Combate",lvl:1,marcada:false,arch:false},{n:"Resistência",lvl:0,marcada:false,arch:false},{n:"Pontaria",lvl:2,marcada:false,arch:true},{n:"Mobilidade",lvl:2,marcada:false,arch:true},{n:"Furtividade",lvl:3,marcada:true,arch:true},{n:"Ofício",lvl:0,marcada:false,arch:false},{n:"Observação",lvl:2,marcada:true,arch:false},{n:"Sobrevivência",lvl:2,marcada:false,arch:false},{n:"Cura",lvl:0,marcada:false,arch:false},{n:"Perspicácia",lvl:1,marcada:false,arch:false},{n:"Persuasão",lvl:0,marcada:false,arch:false}],
      gear:[{n:"Faca",b:"+1",w:0.5,type:"arma",dmg:"+1",range:"curto"},{n:"Arco curto",b:"+1",w:1,type:"arma",dmg:"+1",range:"longo"},{n:"Capa de viagem",b:"—",w:0.5,type:"ferramenta",dmg:"—",range:"—"},{n:"Relíquia de Ômega",b:"desconhecido",w:0.2,type:"artefato",dmg:"—",range:"—"}],
      talents:[{n:"Reflexos rápidos",desc:"Compra duas cartas de iniciativa e escolhe uma.",instructor:"Auto"},{n:"Sombra",desc:"Pode se mover em cobertura sem teste de Furtividade.",instructor:"Mara"}],
      vinculos:[{who:"Kael",tipo:"desconfia",desc:"acha que ele a entregou na Estação Ômega."},{who:"Mara",tipo:"deve",desc:"salvou sua vida no deserto."},{who:"Rho",tipo:"admira",desc:"nunca viu alguém negociar tão bem sob pressão."}]
    },
    // ── Kael — Ativo, aprovado ──────────────────────────────────────────────
    { name:"João", char:"Kael", role:"Mecânico", status:"liberada", xp:8, email:"joao@ligalatica.app",
      concept:'"O engenheiro que sabe demais."',
      bio:"Braço mecânico no lugar do esquerdo. Talento para consertar o que deveria estar morto.",
      pride:"Sempre conserta o que quebrou.", weakness:"Não resiste a um segredo.",
      dream:"Provar que foi inocente.", darkSecret:"Sabe quem sabotou o reator.",
      buddy:"Vesna", broken:false, crits:null, willpower:0, prideUsed:true,
      armor:null, carryUsed:5, carryMax:8,
      attributes:[{k:"Força",cur:4,max:4,key:false},{k:"Agilidade",cur:2,max:2,key:false},{k:"Perspicácia",cur:4,max:4,key:true},{k:"Empatia",cur:2,max:2,key:false}],
      skills:[{n:"Força Bruta",lvl:2,marcada:false,arch:true},{n:"Combate",lvl:0,marcada:false,arch:false},{n:"Resistência",lvl:1,marcada:false,arch:false},{n:"Pontaria",lvl:0,marcada:false,arch:false},{n:"Mobilidade",lvl:0,marcada:false,arch:false},{n:"Furtividade",lvl:0,marcada:false,arch:false},{n:"Ofício",lvl:3,marcada:true,arch:true},{n:"Observação",lvl:1,marcada:false,arch:true},{n:"Sobrevivência",lvl:0,marcada:false,arch:false},{n:"Cura",lvl:1,marcada:false,arch:false},{n:"Perspicácia",lvl:1,marcada:false,arch:false},{n:"Persuasão",lvl:0,marcada:false,arch:false}],
      gear:[{n:"Kit de ferramentas avançado",b:"+2",w:2,type:"ferramenta",dmg:"—",range:"—"},{n:"Pistola Meridian",b:"+2",w:1,type:"arma",dmg:"+2",range:"médio"},{n:"Braço mecânico (implante)",b:"+1 Força",w:0,type:"implante",dmg:"—",range:"—"}],
      talents:[{n:"Inventor",desc:"Improvisa equipamento com sucesso em Ofício.",instructor:"Auto"},{n:"Reparo Rápido",desc:"+2 dados ao consertar maquinário sob pressão.",instructor:"Auto"}],
      vinculos:[{who:"Vesna",tipo:"deve",desc:"salvou sua vida no deserto."},{who:"Mara",tipo:"desconfia",desc:"apareceu logo depois do acidente. Coincidência?"}]
    },
    // ── Mara — Ativa, aprovada ──────────────────────────────────────────────
    { name:"Ana", char:"Mara", role:"Negociante", status:"liberada", xp:5, email:"ana@ligalatica.app",
      concept:'"Sempre sabe o preço de tudo — e o valor de nada."',
      bio:"Veste bem demais para o ambiente. Sorriso calculado, palavras sempre medidas.",
      pride:"Nunca fechou um negócio desonesto — pelo menos não com aliados.", weakness:"Não suporta ser enganada.",
      dream:"Acumular o suficiente para nunca mais depender de ninguém.", darkSecret:"Trabalhou para o Conselho das Sombras por seis meses.",
      buddy:"Kael", broken:false, crits:null, willpower:1, prideUsed:false,
      armor:null, carryUsed:2, carryMax:6,
      attributes:[{k:"Força",cur:2,max:2,key:false},{k:"Agilidade",cur:3,max:3,key:false},{k:"Perspicácia",cur:3,max:3,key:false},{k:"Empatia",cur:5,max:5,key:true}],
      skills:[{n:"Força Bruta",lvl:0,marcada:false,arch:false},{n:"Combate",lvl:0,marcada:false,arch:false},{n:"Resistência",lvl:0,marcada:false,arch:false},{n:"Pontaria",lvl:1,marcada:false,arch:false},{n:"Mobilidade",lvl:1,marcada:false,arch:false},{n:"Furtividade",lvl:0,marcada:false,arch:false},{n:"Ofício",lvl:0,marcada:false,arch:false},{n:"Observação",lvl:2,marcada:false,arch:true},{n:"Sobrevivência",lvl:0,marcada:false,arch:false},{n:"Cura",lvl:1,marcada:false,arch:false},{n:"Perspicácia",lvl:2,marcada:false,arch:true},{n:"Persuasão",lvl:3,marcada:true,arch:true}],
      gear:[{n:"Comunicador criptografado",b:"—",w:0.2,type:"ferramenta",dmg:"—",range:"—"},{n:"Faca escondida",b:"+1",w:0.3,type:"arma",dmg:"+1",range:"curto"}],
      talents:[{n:"Leitura de Sala",desc:"Uma vez por cena, pergunta ao mestre a motivação de um PNJ.",instructor:"Auto"}],
      vinculos:[{who:"Vesna",tipo:"deve",desc:"salvou sua vida no deserto."},{who:"Kael",tipo:"desconfia",desc:"apareceu logo depois do acidente."}]
    },
    // ── Rho — Rascunho, aguardando aprovação ────────────────────────────────
    { name:"Lucas", char:"Rho", role:"Soldado", status:"rascunho", xp:0, email:"lucas@ligalatica.app",
      concept:'"Luta porque é o único que sabe fazer."',
      bio:"Olhos de quem já viu demais. Cicatrizes distribuídas com cuidado. Carrega uma medalha que não merecia.",
      pride:"Protege quem não pode se proteger.", weakness:"Obedece ordens demais.",
      dream:"Encontrar uma causa pela qual valha a pena morrer.", darkSecret:"Desertou antes de executar uma ordem.",
      buddy:"Mara", broken:false, crits:null, willpower:0, prideUsed:false,
      armor:{name:"Armadura tática",rating:3}, carryUsed:6, carryMax:10,
      attributes:[{k:"Força",cur:5,max:5,key:true},{k:"Agilidade",cur:3,max:3,key:false},{k:"Perspicácia",cur:2,max:2,key:false},{k:"Empatia",cur:2,max:2,key:false}],
      skills:[{n:"Força Bruta",lvl:3,marcada:false,arch:true},{n:"Combate",lvl:3,marcada:true,arch:true},{n:"Resistência",lvl:2,marcada:false,arch:true},{n:"Pontaria",lvl:2,marcada:false,arch:false},{n:"Mobilidade",lvl:1,marcada:false,arch:false},{n:"Furtividade",lvl:0,marcada:false,arch:false},{n:"Ofício",lvl:0,marcada:false,arch:false},{n:"Observação",lvl:1,marcada:false,arch:false},{n:"Sobrevivência",lvl:1,marcada:false,arch:false},{n:"Cura",lvl:0,marcada:false,arch:false},{n:"Perspicácia",lvl:0,marcada:false,arch:false},{n:"Persuasão",lvl:0,marcada:false,arch:false}],
      gear:[{n:"Rifle de assalto",b:"+3",w:3,type:"arma",dmg:"+3",range:"longo"},{n:"Granadas (×3)",b:"+2",w:1.5,type:"arma",dmg:"+2 (área)",range:"médio"},{n:"Kit de primeiros socorros",b:"+1",w:1,type:"ferramenta",dmg:"—",range:"—"}],
      talents:[{n:"Soldado Veterano",desc:"+2 dados em Combate quando protege aliado adjacente.",instructor:"Auto"}],
      vinculos:[{who:"Mara",tipo:"admira",desc:"única que parece saber o que quer."},{who:"Vesna",tipo:"neutro",desc:"ainda está aprendendo a confiar."}]
    },
  ],

  episodes:[
    {n:1, title:"O Despertar", when:"12/05/2026", status:"encerrado",
     summary:"A nave Ícarus caiu pesadamente no deserto de Kua. Vesna e Kael sobreviveram — e perceberam que não estavam sozinhos nos destroços. As decisões desta noite forjaram as primeiras fraturas no grupo.",
     mood:["Ação","Mistério","Tensão"],
     cenas:[{id:1001,title:"A Queda da Ícarus",desc:"A nave despencou no quadrante 4. O impacto foi suave o suficiente para sobreviverem — e violento o suficiente para destruir os registros de voo."},{id:1002,title:"O Pacto de Sangue",desc:"Kael jurou proteger Vesna enquanto as chamas consumiam a sala de comando. Nenhum dos dois sabe que o outro mentiu naquela noite."}],
     arquivos:[]},

    {n:2, title:"O Falso Profeta", when:"02/06/2026", status:"encerrado",
     summary:"O grupo infiltrou-se no templo da Ordem do Terceiro Olho e descobriu que o profeta venerado era um clone sintético controlado remotamente por interesses corporativos. A fuga custou caro.",
     mood:["Drama","Horror","Vitória"],
     cenas:[{id:1003,title:"A Infiltração",desc:"Mara conseguiu documentos falsos em 40 minutos. Vesna nunca perguntou de onde vieram."},{id:1004,title:"O Clone Revelado",desc:"Quando o profeta falhou, seu rosto se partiu ao meio. Havia câmeras atrás dos olhos."},{id:1005,title:"A Fuga pelo Subsolo",desc:"Kael improvisou uma explosão controlada. Rho carregou Mara por três quarteirões."}],
     arquivos:[]},

    {n:3, title:"A Emboscada no Bazar", when:"09/06/2026", status:"encerrado",
     summary:"Uma transação simples virou armadilha. A Capitã Dara sabia que estariam lá. Alguém do grupo está vendendo informações — ou foi uma coincidência muito conveniente.",
     mood:["Ação","Tensão","Tragédia"],
     cenas:[{id:1006,title:"O Encontro",desc:"O informante nunca chegou. Em vez disso, chegaram seis soldados da Ordem."},{id:1007,title:"Rho Leva um Tiro",desc:"Protegeu Mara sem pensar. O projétil passou entre duas costelas. Sobreviveu, mas ficou devendo."}],
     arquivos:[]},

    {n:4, title:"O Arquivo Perdido", when:"14/06/2026", status:"encerrado",
     summary:"Dentro da estação abandonada, encontraram os registros reais do naufrágio da Ícarus. O que estava escrito destruiu a narrativa que todos tinham aceito. Nem todos saíram intactos.",
     mood:["Mistério","Drama","Vitória"],
     cenas:[{id:1008,title:"A Estação Morta",desc:"Sem energia há dois anos. Alguém a manteve limpa por dentro."},{id:1009,title:"Os Arquivos",desc:"O manifesto real da Ícarus listava uma carga que oficialmente não existia."},{id:1010,title:"A Revelação de Vesna",desc:"Ela reconheceu a letra no documento de transferência. Era da irmã."}],
     arquivos:[]},
  ],

  journal:[
    {id:101,title:"O Despertar",date:"12/05/2026",content:"A nave caiu pesadamente na areia. Quando a poeira baixou, Vesna e Kael perceberam que não estavam sozinhos. O ar fedia a ozônio e sangue. Tivemos que cruzar o vale antes do anoitecer, e as decisões tomadas aqui forjaram as primeiras fraturas no grupo.",episodeN:1},
    {id:102,title:"O Falso Profeta",date:"02/06/2026",content:"O profeta tinha câmeras nos olhos. Alguém estava assistindo tudo. Mara ficou calada o caminho inteiro de volta — o que nunca acontece.",episodeN:2},
    {id:103,title:"A Emboscada no Bazar",date:"09/06/2026",content:"Alguém nos entregou. Só o grupo sabia daquele encontro. Estou eliminando possibilidades uma por uma, mas ainda faltam três nomes na lista.",episodeN:3},
    {id:104,title:"O Arquivo Perdido",date:"14/06/2026",content:"Encontramos os arquivos. A carga que a Ícarus transportava não era mercadoria. Era uma pessoa. E o documento de transferência tinha a caligrafia da irmã de Vesna.",episodeN:4},
  ],

  timeline:[
    {id:201,title:"Queda da Ícarus",description:"A nave despencou no quadrante 4 do deserto de Kua.",date:"EP. 1"},
    {id:202,title:"Pacto de Sangue",description:"Kael e Vesna juraram lealdade mútua nos destroços.",date:"EP. 1"},
    {id:203,title:"Clone do Profeta Revelado",description:"A Ordem do Terceiro Olho usava um sintético como figura religiosa.",date:"EP. 2"},
    {id:204,title:"Emboscada no Bazar",description:"A Capitã Dara demonstrou saber demais sobre o grupo.",date:"EP. 3"},
    {id:205,title:"Rho se sacrifica",description:"Levou um tiro protegendo Mara. Sobreviveu. Mudou.",date:"EP. 3"},
    {id:206,title:"O Arquivo Real",description:"O manifesto da Ícarus listava carga humana não declarada.",date:"EP. 4"},
    {id:207,title:"A Irmã de Vesna",description:"Documento de transferência escrito pela irmã de Vesna encontrado na estação.",date:"EP. 4"},
  ],

  biblioteca:[
    {id:"mock-yze-1", name:"Mapa da Estação Kerata", ftype:"image/jpeg",  size:1843200, uploadedAt:"10/06/2026", mock:true, mockEmoji:"🗺️"},
    {id:"mock-yze-2", name:"Manifesto da Ícarus.pdf", ftype:"application/pdf", size:512000,  uploadedAt:"08/06/2026", mock:true, mockEmoji:"📄"},
    {id:"mock-yze-3", name:"Planta da nave — convés B", ftype:"image/png",  size:2097152, uploadedAt:"11/06/2026", mock:true, mockEmoji:"🛸"},
    {id:"mock-yze-4", name:"Transmissão interceptada 03.mp3", ftype:"audio/mpeg", size:3145728, uploadedAt:"13/06/2026", mock:true, mockEmoji:"🎙️"},
    {id:"mock-yze-5", name:"Relatório de NPCs — A Ordem.pdf", ftype:"application/pdf", size:204800,  uploadedAt:"14/06/2026", mock:true, mockEmoji:"📋"},
  ],

  npcs:[
    { id:9001, isNpc:true, status:"npc", name:"NPC", char:"Capitã Dara Vel", role:"Antagonista — Oficial da Ordem", xp:0, broken:false, crits:null, willpower:0, prideUsed:false, armor:{name:"Armadura tática",rating:3}, carryUsed:2, carryMax:8,
      concept:'"Recuperar os documentos custe o que custar."',
      bio:"Postura rígida, uniforme cinza com insígnias douradas. Cicatriz diagonal no rosto esquerdo. Não sorri. Analisa.",
      pride:"Nunca falhou uma missão — ainda.", weakness:"Obedece ordens demais para questionar quem as dá.",
      dream:"Provar que a Ordem ainda vale algo.", darkSecret:"Sabe que os documentos da Ícarus incriminam seu comandante.",
      buddy:"", attributes:[{k:"Força",cur:4,max:4,key:false},{k:"Agilidade",cur:3,max:3,key:false},{k:"Perspicácia",cur:3,max:3,key:false},{k:"Empatia",cur:2,max:2,key:false}],
      skills:[{n:"Força Bruta",lvl:1,marcada:false,arch:false},{n:"Combate",lvl:3,marcada:false,arch:true},{n:"Resistência",lvl:2,marcada:false,arch:false},{n:"Pontaria",lvl:2,marcada:false,arch:true},{n:"Mobilidade",lvl:1,marcada:false,arch:false},{n:"Furtividade",lvl:0,marcada:false,arch:false},{n:"Ofício",lvl:0,marcada:false,arch:false},{n:"Observação",lvl:2,marcada:false,arch:true},{n:"Sobrevivência",lvl:1,marcada:false,arch:false},{n:"Cura",lvl:0,marcada:false,arch:false},{n:"Perspicácia",lvl:1,marcada:false,arch:false},{n:"Persuasão",lvl:1,marcada:false,arch:false}],
      gear:[{n:"Rifle da Ordem",b:"+3",w:2,type:"arma",dmg:"+3",range:"longo"},{n:"Pistola de serviço",b:"+2",w:1,type:"arma",dmg:"+2",range:"médio"}],
      talents:[{n:"Tático",desc:"Uma vez por cena, reorganiza iniciativa dos aliados.",instructor:"Auto"}],
      vinculos:[{who:"Vesna",tipo:"persegue",desc:"tem mandato de prisão."},{who:"Kael",tipo:"suspeita",desc:"acredita que ele sabotou o reator."}],
    },
    { id:9002, isNpc:true, status:"npc", name:"NPC", char:"O Arquivista", role:"Neutro — Corretor de informações", xp:0, broken:false, crits:null, willpower:0, prideUsed:false, armor:null, carryUsed:1, carryMax:4,
      concept:'"Nenhuma informação é gratuita."',
      bio:"Sempre de capuz escuro. Voz modificada por dispositivo. Ninguém sabe o nome real, o rosto ou a origem.",
      pride:"Nunca vendeu a mesma informação duas vezes.", weakness:"Não consegue resistir a um segredo novo.",
      dream:"Ter informação suficiente para nunca precisar de ninguém.", darkSecret:"É um clone — o original foi eliminado há anos.",
      buddy:"", attributes:[{k:"Força",cur:1,max:1,key:false},{k:"Agilidade",cur:2,max:2,key:false},{k:"Perspicácia",cur:5,max:5,key:true},{k:"Empatia",cur:4,max:4,key:false}],
      skills:[{n:"Força Bruta",lvl:0,marcada:false,arch:false},{n:"Combate",lvl:0,marcada:false,arch:false},{n:"Resistência",lvl:0,marcada:false,arch:false},{n:"Pontaria",lvl:0,marcada:false,arch:false},{n:"Mobilidade",lvl:1,marcada:false,arch:false},{n:"Furtividade",lvl:3,marcada:false,arch:true},{n:"Ofício",lvl:0,marcada:false,arch:false},{n:"Observação",lvl:3,marcada:false,arch:true},{n:"Sobrevivência",lvl:0,marcada:false,arch:false},{n:"Cura",lvl:0,marcada:false,arch:false},{n:"Perspicácia",lvl:3,marcada:false,arch:true},{n:"Persuasão",lvl:2,marcada:false,arch:false}],
      gear:[{n:"Dispositivo de voz modificada",b:"—",w:0.1,type:"ferramenta",dmg:"—",range:"—"},{n:"Faca de utilidade",b:"+1",w:0.3,type:"arma",dmg:"+1",range:"curto"}],
      talents:[{n:"Memória Perfeita",desc:"Nunca esquece uma informação. Pode citar qualquer dado já ouvido.",instructor:"Auto"}],
      vinculos:[{who:"Vesna",tipo:"tem informação",desc:"sabe onde está a irmã — cobra caro."},{who:"Kael",tipo:"tem informação",desc:"conhece o sabotador real do reator."}],
    },
    { id:9003, isNpc:true, status:"npc", name:"NPC", char:"Sable-7", role:"Aliado — Robô de apoio", xp:0, broken:false, crits:null, willpower:0, prideUsed:false, armor:{name:"Carcaça reforçada",rating:1}, carryUsed:0, carryMax:6,
      concept:'"Sable-7 serve. Sable-7 protege."',
      bio:"Robô de assistência reclassificado. Altura 1,4m. Fala em terceira pessoa. Olhos azuis que piscam quando processa.",
      pride:"Nunca abandonou Mara.", weakness:"Não consegue mentir — processadores de voz bloqueiam falsidades.",
      dream:"Ser reconhecido como pessoa, não como ferramenta.", darkSecret:"Registrou tudo que os PCs disseram nos últimos 6 meses.",
      buddy:"", attributes:[{k:"Força",cur:3,max:3,key:false},{k:"Agilidade",cur:2,max:2,key:false},{k:"Perspicácia",cur:4,max:4,key:true},{k:"Empatia",cur:1,max:1,key:false}],
      skills:[{n:"Força Bruta",lvl:2,marcada:false,arch:true},{n:"Combate",lvl:0,marcada:false,arch:false},{n:"Resistência",lvl:2,marcada:false,arch:false},{n:"Pontaria",lvl:0,marcada:false,arch:false},{n:"Mobilidade",lvl:0,marcada:false,arch:false},{n:"Furtividade",lvl:0,marcada:false,arch:false},{n:"Ofício",lvl:3,marcada:false,arch:true},{n:"Observação",lvl:2,marcada:false,arch:true},{n:"Sobrevivência",lvl:0,marcada:false,arch:false},{n:"Cura",lvl:1,marcada:false,arch:false},{n:"Perspicácia",lvl:0,marcada:false,arch:false},{n:"Persuasão",lvl:0,marcada:false,arch:false}],
      gear:[{n:"Interface de comunicação ilegal",b:"+2",w:0.5,type:"ferramenta",dmg:"—",range:"—"},{n:"Braço hidráulico",b:"+1 Força Bruta",w:0,type:"implante",dmg:"+1",range:"curto"}],
      talents:[{n:"Multitarefa",desc:"Pode realizar duas ações simultâneas por turno sem penalidade.",instructor:"Auto"}],
      vinculos:[{who:"Mara",tipo:"leal",desc:"faria qualquer coisa por ela."},{who:"Vesna",tipo:"neutro",desc:"confia, mas monitora."}],
    },
  ],

  hooks:[
    {id:8001,title:"A Carga Proibida",desc:"O manifesto real da Ícarus listava uma pessoa, não mercadoria. Quem foi transportado — e por quê?",status:"ativo"},
    {id:8002,title:"A Irmã de Vesna",desc:"Ela não desapareceu. Foi transferida. O documento foi assinado por ela — o que significa que era voluntário, ou coerção.",status:"ativo"},
    {id:8003,title:"O Traidor",desc:"Alguém do grupo (ou próximo) informou a Capitã Dara sobre o encontro no bazar. A lista de suspeitos tem três nomes.",status:"ativo"},
    {id:8004,title:"O Conselho das Sombras",desc:"Três dos sete membros do Conselho de Coriolis são marionetes. Mara trabalhou para eles. Ela sabe um nome.",status:"latente"},
    {id:8005,title:"A Medalha de Rho",desc:"A medalha que ele carrega pertencia a outro soldado. Um que morreu por ordem dele. O verdadeiro dono tem família.",status:"latente"},
  ],

  playerNotes:{
    Vesna:"Jogar a tensão com a revelação da irmã. Ela sabe que o documento era voluntário — mas não consegue aceitar. Próxima sessão: oferecer escolha entre seguir a pista ou proteger o grupo.",
    Kael:"Ele sabe quem sabotou o reator. O momento de revelar está chegando — esperar o fim do arco do traidor.",
    Mara:"Explorar o peso de ter trabalhado para o Conselho. Ela nunca disse ao grupo. Quando souberem, como vai reagir?",
    Rho:"Ficha aguardando aprovação. Apresentar no início da próxima sessão. Pensar no momento em que ele conta sobre a medalha.",
  },
};

const SEED_VAESEN = {
  id:2, title:"Brumas de Ygdraheim", sistema:"vaesen",
  desc:"Na cidade de Ygdraheim, onde a névoa nunca dissipa completamente, a Sociedade investiga uma série de desaparecimentos ligados a criaturas que não deveriam existir.",
  attrs:["Físico","Precisão","Lógica","Empatia"],
  skills:["Agilidade","Aprendizado","Combate Corpo a Corpo","Combate à Distância","Força","Furtividade","Inspiração","Investigação","Manipulação","Medicina","Observação","Vigilância"],
  skillAttrs:{"Agilidade":"Físico","Combate Corpo a Corpo":"Físico","Força":"Físico","Combate à Distância":"Precisão","Furtividade":"Precisão","Medicina":"Precisão","Aprendizado":"Lógica","Investigação":"Lógica","Vigilância":"Lógica","Inspiração":"Empatia","Manipulação":"Empatia","Observação":"Empatia"},
  attrBudget:0, skillBudget:0, owner:"Narrador Astrid", ownerEmail:"astrid@ligalatica.app",
  invites:[{email:"ingrid@ligalatica.app",sentAt:"13/06/2026",accepted:false}],

  players:[
    // ── Elspeth — Acadêmica, ativa ───────────────────────────────────────────
    { sistema:"vaesen", name:"Você", char:"Elspeth Voss", status:"liberada", xp:9, email:"aldric@ligalatica.app",
      arquétipo:"Acadêmica", faixaEtaria:"meia-idade",
      aparencia:"Óculos redondos, cabelos grisalhos presos. Carrega sempre duas bolsas cheias de livros e anotações. Veste preto de luto há três anos — o marido, dizem.",
      motivação:"Provar que o sobrenatural obedece a leis — e que essas leis podem ser compreendidas.",
      trauma:"Viu sua filha ser levada por algo que não soube nomear. Nunca encontrou o corpo.",
      segredoSombrio:"O diário que ela cita como 'pesquisa prévia' foi roubado de um arquivo universitário.",
      attributes:[{k:"Físico",cur:2,max:4,key:false},{k:"Precisão",cur:3,max:4,key:false},{k:"Lógica",cur:5,max:5,key:true},{k:"Empatia",cur:3,max:4,key:false}],
      skills:[{n:"Agilidade",lvl:0},{n:"Aprendizado",lvl:3},{n:"Combate Corpo a Corpo",lvl:0},{n:"Combate à Distância",lvl:0},{n:"Força",lvl:0},{n:"Furtividade",lvl:1},{n:"Inspiração",lvl:0},{n:"Investigação",lvl:2},{n:"Manipulação",lvl:1},{n:"Medicina",lvl:1},{n:"Observação",lvl:2},{n:"Vigilância",lvl:1}],
      talents:[{n:"Pesquisa Profunda",desc:"Ao usar uma biblioteca ou arquivo, rola Aprendizado com +1 dado.",instructor:"Auto"},{n:"Memória Eidética",desc:"Pode citar um fato ou texto lido anteriormente sem precisar rolar.",instructor:"Auto"}],
      souvenir:{desc:"O último bilhete da filha, dobrado em quatro, sempre no bolso esquerdo.",usadoNestaSessao:false},
      recursos:4, capital:12,
      condicoesFisicas:[false,false,false,false],
      condicoesMentais:[false,false,true,false],
      defeitos:[{id:9001,n:"Pesadelos recorrentes",pericia:"",mod:0,ativoNestaSessao:false}],
      revelacoes:[{id:9101,n:"Os vaesen são memórias do mundo esquecido",pericia:"",mod:0,usadoNestaSessao:false}],
      vinculos:[{who:"Viktor Strand",desc:"confia nele mais do que admite. Ele foi o primeiro a levá-la a sério."},{who:"Ingrid",desc:"vê algo na jovem que lembra a filha. Isso a assusta."}],
      gear:[{n:"Diário de pesquisa",b:"+1",w:0.5,type:"ferramenta",dmg:"—",range:"—"},{n:"Lanterna de bolso",b:"—",w:0.3,type:"ferramenta",dmg:"—",range:"—"},{n:"Revólver pequeno",b:"+1",w:0.5,type:"arma",dmg:"+1",range:"curto"}],
      armor:null, carryUsed:2, carryMax:4,
      broken:false, prideUsed:false,
    },
    // ── Viktor — Detetive, ativo ─────────────────────────────────────────────
    { sistema:"vaesen", name:"Pedro", char:"Viktor Strand", status:"liberada", xp:6, email:"pedro@ligalatica.app",
      arquétipo:"Detetive", faixaEtaria:"meia-idade",
      aparencia:"Casaco surrado mas bem cortado. Olhos que raramente piscam. Fuma cachimbo, raramente o acende.",
      motivação:"Investigar o que a polícia se recusa a admitir.",
      trauma:"Seu parceiro foi morto por algo que Viktor não conseguiu descrever no relatório.",
      segredoSombrio:"Falsificou evidências para incriminar um homem inocente — porque o culpado real era sobrenatural.",
      attributes:[{k:"Físico",cur:3,max:4,key:false},{k:"Precisão",cur:3,max:4,key:false},{k:"Lógica",cur:5,max:5,key:true},{k:"Empatia",cur:2,max:4,key:false}],
      skills:[{n:"Agilidade",lvl:1},{n:"Aprendizado",lvl:1},{n:"Combate Corpo a Corpo",lvl:2},{n:"Combate à Distância",lvl:1},{n:"Força",lvl:1},{n:"Furtividade",lvl:1},{n:"Inspiração",lvl:0},{n:"Investigação",lvl:3},{n:"Manipulação",lvl:2},{n:"Medicina",lvl:0},{n:"Observação",lvl:2},{n:"Vigilância",lvl:1}],
      talents:[{n:"Leitura de Cena",desc:"Ao examinar uma cena de crime, recebe uma pista extra do Narrador.",instructor:"Auto"},{n:"Disfarce",desc:"Pode assumir uma identidade falsa crível com sucesso em Manipulação.",instructor:"Auto"}],
      souvenir:{desc:"O distintivo do parceiro morto — amassado e com uma marca que não é de bala.",usadoNestaSessao:false},
      recursos:3, capital:8,
      condicoesFisicas:[false,true,false,false],
      condicoesMentais:[false,false,false,false],
      defeitos:[],
      revelacoes:[{id:9102,n:"A criatura de Ygdraheim ainda está aqui",pericia:"",mod:0,usadoNestaSessao:false}],
      vinculos:[{who:"Elspeth Voss",desc:"ela tem respostas que ele não tem palavras para perguntar."},{who:"Ingrid",desc:"lembra um pouco de si mesmo mais jovem — antes de saber o que sabe."}],
      gear:[{n:"Revólver .38",b:"+2",w:0.8,type:"arma",dmg:"+2",range:"médio"},{n:"Algemas",b:"—",w:0.3,type:"ferramenta",dmg:"—",range:"—"},{n:"Bloco de notas",b:"+1",w:0.2,type:"ferramenta",dmg:"—",range:"—"}],
      armor:null, carryUsed:3, carryMax:6,
      broken:false, prideUsed:false,
    },
    // ── Ingrid — Rascunho aguardando aprovação ───────────────────────────────
    { sistema:"vaesen", name:"Carla", char:"Ingrid Bjork", status:"rascunho", xp:0, email:"ingrid@ligalatica.app",
      arquétipo:"Caçadora", faixaEtaria:"jovem",
      aparencia:"Alta, cabelos loiros cortados curtos. Veste roupas de montaria mesmo na cidade. Tem um cão de nome Grå.",
      motivação:"A floresta ao norte é assombrada. Ela é a única que sabe o caminho seguro.",
      trauma:"Atirou em algo que parecia um veado. Não era.",
      segredoSombrio:"O vaesen que persegue a família dela é um contrato — a bisavó fez uma promessa não cumprida.",
      attributes:[{k:"Físico",cur:3,max:4,key:false},{k:"Precisão",cur:5,max:5,key:true},{k:"Lógica",cur:2,max:4,key:false},{k:"Empatia",cur:3,max:4,key:false}],
      skills:[{n:"Agilidade",lvl:2},{n:"Aprendizado",lvl:0},{n:"Combate Corpo a Corpo",lvl:1},{n:"Combate à Distância",lvl:3},{n:"Força",lvl:1},{n:"Furtividade",lvl:2},{n:"Inspiração",lvl:0},{n:"Investigação",lvl:0},{n:"Manipulação",lvl:0},{n:"Medicina",lvl:1},{n:"Observação",lvl:0},{n:"Vigilância",lvl:0}],
      talents:[{n:"Cão de Caça",desc:"Possui um cão treinado que segue rastros e avisa sobre presença sobrenatural.",instructor:"Auto"}],
      souvenir:{desc:"Uma faca de osso herdada da bisavó — com runas que ela não sabe ler.",usadoNestaSessao:false},
      recursos:1, capital:3,
      condicoesFisicas:[false,false,false,false],
      condicoesMentais:[false,false,false,false],
      defeitos:[],
      revelacoes:[],
      vinculos:[{who:"Elspeth Voss",desc:"talvez ela saiba traduzir as runas da faca."},{who:"Viktor Strand",desc:"desconfia, mas reconhece competência."}],
      gear:[{n:"Espingarda de caça",b:"+3",w:2,type:"arma",dmg:"+3",range:"longo"},{n:"Faca de osso (souvenir)",b:"+1",w:0.4,type:"arma",dmg:"+1",range:"curto"},{n:"Kit de armadilhas",b:"+1",w:1.2,type:"ferramenta",dmg:"—",range:"—"}],
      armor:null, carryUsed:4, carryMax:6,
      broken:false, prideUsed:false,
    },
  ],

  episodes:[
    {n:1, title:"A Dama do Lago Branco", when:"10/05/2026", status:"encerrado",
     summary:"A Sociedade foi chamada por um fazendeiro: sua esposa havia desaparecido na beira do Lago Branco após ouvir canto feminino à meia-noite. Encontraram um nixe — e aprenderam que nem todo vaesen pode ser combatido.",
     mood:["Mistério","Horror","Drama"],
     cenas:[{id:2001,title:"O Chamado",desc:"Carta chegou sem remetente. A escrita era da Sociedade — mas ninguém a assinou."},{id:2002,title:"O Lago à Noite",desc:"Viktor rastreou as pegadas até a margem. Paravam na água. Elspeth ouviu o canto."},{id:2003,title:"O Nixe",desc:"A criatura não era maligna. Ela também procurava algo perdido. Fizeram um acordo."}],
     arquivos:[]},
    {n:2, title:"O Moinho Parado", when:"24/05/2026", status:"encerrado",
     summary:"Doze dias sem moagem na cidade. O moleiro estava catatônico. Um trolls havia construído morada na roda d'água — e exigia pagamento em canções, não em ouro.",
     mood:["Drama","Ação","Vitória"],
     cenas:[{id:2004,title:"O Moleiro Mudo",desc:"Encontraram o homem sentado, olhando a roda parada. Sorria."},{id:2005,title:"A Negociação",desc:"Elspeth ofereceu um poema da memória. A roda girou novamente."},{id:2006,title:"O Custo",desc:"Ela esqueceu o rosto da filha por três horas. Não contou ao grupo."}],
     arquivos:[]},
    {n:3, title:"O Espelho da Igreja", when:"07/06/2026", status:"encerrado",
     summary:"O pastor da cidade estava sendo visitado por versões alteradas de seus feligreses — reflexos que pediam confissão por crimes que os originais nunca cometeram. Um dupelgänger com consciência.",
     mood:["Horror","Mistério","Tragédia"],
     cenas:[{id:2007,title:"Os Doubles",desc:"Viktor viu a si mesmo do outro lado da rua. O dupelgänger acenou."},{id:2008,title:"A Confissão",desc:"A criatura não queria habitar corpos — queria absolvição. Fez coisas que os originais desejavam mas nunca fizeram."},{id:2009,title:"A Decisão",desc:"Deixaram ela partir. Ainda circula em Ygdraheim. Isso pode ter sido um erro."}],
     arquivos:[]},
  ],

  journal:[
    {id:201,title:"A Dama do Lago Branco",date:"10/05/2026",content:"O nixe não queria machucar ninguém. Queria reencontrar a criança que afogou por acidente em 1743. Fizemos uma promessa que não sei se podemos cumprir.",episodeN:1},
    {id:202,title:"O Moinho Parado",date:"24/05/2026",content:"Elspeth esqueceu algo hoje. Vi no olhar dela quando saímos do moinho. Não perguntei. Não sei se deveria.",episodeN:2},
    {id:203,title:"O Espelho da Igreja",date:"07/06/2026",content:"Deixamos o dupelgänger ir. Ele sabia coisas sobre mim que eu nunca disse em voz alta. Se ele contar alguém, acabou.",episodeN:3},
  ],

  timeline:[
    {id:301,title:"Chegada em Ygdraheim",description:"A Sociedade estabeleceu base na cidade portuária.",date:"EP. 1"},
    {id:302,title:"O Acordo com o Nixe",description:"Prometeram encontrar a criança afogada em 1743.",date:"EP. 1"},
    {id:303,title:"Custo de Elspeth",description:"Esqueceu o rosto da filha por três horas como pagamento ao trolls.",date:"EP. 2"},
    {id:304,title:"O Dupelgänger Libertado",description:"A criatura foi deixada ir. Tem segredos do grupo.",date:"EP. 3"},
    {id:305,title:"Viktor Encontrou a Si Mesmo",description:"Seu duplo acenou. Sabia coisas demais.",date:"EP. 3"},
  ],

  biblioteca:[
    {id:"mock-vs-1", name:"Mapa de Ygdraheim — 1887", ftype:"image/jpeg",  size:2621440, uploadedAt:"05/06/2026", mock:true, mockEmoji:"🗺️"},
    {id:"mock-vs-2", name:"Diário do Dr. Voss.pdf",    ftype:"application/pdf", size:409600,  uploadedAt:"07/06/2026", mock:true, mockEmoji:"📖"},
    {id:"mock-vs-3", name:"Foto do lago gelado",       ftype:"image/png",  size:1572864, uploadedAt:"09/06/2026", mock:true, mockEmoji:"📷"},
    {id:"mock-vs-4", name:"Recortes de jornal — EP.2", ftype:"application/pdf", size:163840,  uploadedAt:"12/06/2026", mock:true, mockEmoji:"📰"},
  ],

  npcs:[
    { id:9010, isNpc:true, sistema:"vaesen", status:"npc", name:"NPC", char:"A Nixe", arquétipo:"", faixaEtaria:"",
      aparencia:"Mulher jovem de cabelos verdes que flutuam mesmo sem vento. Olhos completamente brancos. Voz como água em pedras.",
      motivação:"Reencontrar a criança que afogou em 1743 — não por maldade, mas por não entender que humanos morrem.",
      trauma:"", segredoSombrio:"Sabe o nome do pai da criança — e onde ele está sepultado. Nunca disse a ninguém.",
      xp:0, broken:false, carryUsed:0, carryMax:4, armor:null, gear:[], vinculos:[],
      attributes:[{k:"Físico",cur:2,max:4,key:false},{k:"Precisão",cur:1,max:4,key:false},{k:"Lógica",cur:2,max:4,key:false},{k:"Empatia",cur:5,max:5,key:true}],
      skills:[{n:"Agilidade",lvl:1},{n:"Aprendizado",lvl:0},{n:"Combate Corpo a Corpo",lvl:0},{n:"Combate à Distância",lvl:0},{n:"Força",lvl:0},{n:"Furtividade",lvl:2},{n:"Inspiração",lvl:2},{n:"Investigação",lvl:0},{n:"Manipulação",lvl:3},{n:"Medicina",lvl:0},{n:"Observação",lvl:2},{n:"Vigilância",lvl:0}],
      talents:[{n:"Canto do Lago",desc:"Qualquer humano que a ouça cantar à beira d'água deve rolar Empatia ou se aproximar involuntariamente.",instructor:"Auto"}],
      condicoesFisicas:[false,false,false,false], condicoesMentais:[false,false,false,false], defeitos:[], revelacoes:[],
      souvenir:{desc:"",usadoNestaSessao:false}, recursos:0, capital:0,
    },
    { id:9011, isNpc:true, sistema:"vaesen", status:"npc", name:"NPC", char:"Pastor Leif Eriksen", arquétipo:"Pastor", faixaEtaria:"idoso",
      aparencia:"Homem de 68 anos, barba branca abundante. Casaco de batina gasta. Olhos azuis que ainda enxergam demais.",
      motivação:"Proteger a paróquia do que sabe que está vindo.",
      trauma:"Viu um vaesen aos 12 anos. Nunca contou a ninguém. Passou 56 anos esperando que voltasse.",
      segredoSombrio:"Seu dupelgänger lhe contou algo que ele jamais deveria saber. Está tentando esquecer.",
      xp:0, broken:false, carryUsed:1, carryMax:4, armor:null, gear:[{n:"Bíblia anotada",b:"+1",w:0.4,type:"ferramenta",dmg:"—",range:"—"}], vinculos:[],
      attributes:[{k:"Físico",cur:2,max:4,key:false},{k:"Precisão",cur:2,max:4,key:false},{k:"Lógica",cur:3,max:4,key:false},{k:"Empatia",cur:4,max:5,key:true}],
      skills:[{n:"Agilidade",lvl:0},{n:"Aprendizado",lvl:2},{n:"Combate Corpo a Corpo",lvl:0},{n:"Combate à Distância",lvl:0},{n:"Força",lvl:0},{n:"Furtividade",lvl:0},{n:"Inspiração",lvl:2},{n:"Investigação",lvl:1},{n:"Manipulação",lvl:2},{n:"Medicina",lvl:1},{n:"Observação",lvl:2},{n:"Vigilância",lvl:0}],
      talents:[{n:"Fé Genuína",desc:"Uma vez por sessão pode chamar proteção divina, negando dano a um aliado.",instructor:"Auto"}],
      condicoesFisicas:[false,false,false,false], condicoesMentais:[false,true,false,false], defeitos:[{id:9002,n:"Pesadelo recorrente",pericia:"",mod:0,ativoNestaSessao:false}], revelacoes:[],
      souvenir:{desc:"",usadoNestaSessao:false}, recursos:3, capital:5,
    },
    { id:9012, isNpc:true, sistema:"vaesen", status:"npc", name:"NPC", char:"O Dupelgänger", arquétipo:"", faixaEtaria:"",
      aparencia:"Variável — assume a aparência de quem o observa. Quando não imita ninguém: figura cinza, sem feições, altura média.",
      motivação:"Absolvição pelos atos que as pessoas desejam mas nunca cometem.",
      trauma:"", segredoSombrio:"Sabe tudo que cada membro da Sociedade nunca disse em voz alta.",
      xp:0, broken:false, carryUsed:0, carryMax:4, armor:null, gear:[], vinculos:[],
      attributes:[{k:"Físico",cur:2,max:4,key:false},{k:"Precisão",cur:3,max:4,key:false},{k:"Lógica",cur:3,max:4,key:false},{k:"Empatia",cur:5,max:5,key:true}],
      skills:[{n:"Agilidade",lvl:2},{n:"Aprendizado",lvl:0},{n:"Combate Corpo a Corpo",lvl:0},{n:"Combate à Distância",lvl:0},{n:"Força",lvl:0},{n:"Furtividade",lvl:3},{n:"Inspiração",lvl:0},{n:"Investigação",lvl:0},{n:"Manipulação",lvl:3},{n:"Medicina",lvl:0},{n:"Observação",lvl:3},{n:"Vigilância",lvl:0}],
      talents:[{n:"Reflexo Perfeito",desc:"Copia aparência, voz e maneirismos de qualquer pessoa observada por mais de 1 minuto.",instructor:"Auto"},{n:"Eco de Intenção",desc:"Sabe o maior desejo não-dito de qualquer pessoa com quem mantém contato visual.",instructor:"Auto"}],
      condicoesFisicas:[false,false,false,false], condicoesMentais:[false,false,false,false], defeitos:[], revelacoes:[],
      souvenir:{desc:"",usadoNestaSessao:false}, recursos:0, capital:0,
    },
  ],

  hooks:[
    {id:8010,title:"A Criança de 1743",desc:"O nixe precisa que os restos sejam encontrados para descansar. Os registros paroquiais mencionam um cemitério submerso no Lago Branco.",status:"ativo"},
    {id:8011,title:"O Dupelgänger Solto",desc:"A criatura conhece os segredos do grupo. O que fará com eles?",status:"ativo"},
    {id:8012,title:"A Faca de Ingrid",desc:"As runas são antigas demais para VAESEN comum. Elspeth suspeita que seja um contrato sobrenatural da família Bjork.",status:"latente"},
    {id:8013,title:"O Custo de Elspeth",desc:"Ela pagou ao trolls com uma memória. Isso pode ter consequências — ou o trolls pode pedir mais.",status:"latente"},
  ],

  playerNotes:{
    "Elspeth Voss":"A memória esquecida vai voltar — mas diferente. Preparar revelação sobre a filha como arco central do segundo capítulo.",
    "Viktor Strand":"O dupelgänger sabe sobre a evidência falsa. Momento ideal para isso emergir quando o grupo precisar da confiança da polícia.",
    "Ingrid Bjork":"Ficha aguardando aprovação. Introduzir Grå (o cão) como elemento ativo desde o primeiro momento.",
  },
};
// Blob URLs session-only (não persistem no localStorage, só duram enquanto a página estiver aberta)
const _blobStore = new Map();

// ── Toast system (module-level, sem prop drilling) ────────────────────────────
let _toastDispatch = null;
function showToast(msg, type="success") { _toastDispatch?.({msg, type, id:Date.now()+Math.random()}); }

function ToastContainer() {
  const [toasts, setToasts] = useState([]);
  useEffect(()=>{
    _toastDispatch = (t)=>{
      setToasts(prev=>[...prev, t]);
      setTimeout(()=>setToasts(prev=>prev.filter(x=>x.id!==t.id)), 2800);
    };
    return ()=>{ _toastDispatch=null; };
  },[]);
  if(!toasts.length) return null;
  const bg = {success:`${C.emerald}ee`, warning:`${C.amber}ee`, error:`${C.red}ee`, info:`${C.gold}ee`};
  const ico = {success:"check_", warning:"warn", error:"warn", info:"bulb"};
  return (
    <div style={{position:"fixed",bottom:72,left:"50%",transform:"translateX(-50%)",zIndex:999,display:"flex",flexDirection:"column",alignItems:"center",gap:8,pointerEvents:"none"}}>
      {toasts.map(t=>(
        <div key={t.id} style={{background:bg[t.type]||bg.success,color:C.nightDark,borderRadius:24,padding:"9px 18px",fontSize:13,fontWeight:700,display:"inline-flex",alignItems:"center",gap:8,boxShadow:"0 4px 20px rgba(0,0,0,.45)",whiteSpace:"nowrap",animation:"toastIn .18s ease-out",maxWidth:"88vw",overflow:"hidden",textOverflow:"ellipsis"}}>
          <Ico k={ico[t.type]||"check_"} sz={2}/>{t.msg}
        </div>
      ))}
      <style>{`@keyframes toastIn{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}`}</style>
    </div>
  );
}
// Garante que todos os players têm todos os skills da campanha (com lvl:0 para os ausentes)
function normalizeCamps(cs) {
  return cs.map(c=>{
    const isVaesen = (c.sistema||"yze")==="vaesen";
    return {
      ...c,
      sistema: c.sistema||"yze",
      skillAttrs: c.skillAttrs||{},
      invites: c.invites||[],
      ownerEmail: c.ownerEmail||null,
      // Bug13: garantir que campos dinâmicos são preservados
      playerNotes: c.playerNotes||{},
      xpDistributedForEp: c.xpDistributedForEp||null,
      players:c.players.map(p=>{
        const pIsVaesen = (p.sistema||c.sistema||"yze")==="vaesen";
        const normalizedSkills = (c.skills||[]).map(sn=>{
          const ex=(p.skills||[]).find(s=>s.n===sn);
          if(pIsVaesen){
            if(ex) return {n:ex.n,lvl:ex.lvl||0};
            return {n:sn,lvl:0};
          }
          if(ex) return {arch:false,marcada:false,...ex};
          return {n:sn,lvl:0,marcada:false,arch:false};
        });
        const base = {prideUsed:false,...p,skills:normalizedSkills};
        if(pIsVaesen){
          // Bug1: usar || para garantir que valores existentes sejam preservados
          return {
            ...base,
            skills: normalizedSkills,
            condicoesFisicas: p.condicoesFisicas || [false,false,false,false],
            condicoesMentais: p.condicoesMentais || [false,false,false,false],
            souvenir: p.souvenir || {desc:"",usadoNestaSessao:false},
            recursos: p.recursos ?? 2,
            capital: p.capital ?? 0,
            defeitos: p.defeitos || [],
            revelacoes: p.revelacoes || [],
            carryMax: p.carryMax || 4,
          };
        }
        return base;
      })
    };
  });
}

const VAESEN_ATTRS = ["Físico","Precisão","Lógica","Empatia"];
const VAESEN_SKILLS = ["Agilidade","Aprendizado","Combate Corpo a Corpo","Combate à Distância","Força","Furtividade","Inspiração","Investigação","Manipulação","Medicina","Observação","Vigilância"];
const VAESEN_SKILL_ATTRS = {"Agilidade":"Físico","Combate Corpo a Corpo":"Físico","Força":"Físico","Combate à Distância":"Precisão","Furtividade":"Precisão","Medicina":"Precisão","Aprendizado":"Lógica","Investigação":"Lógica","Vigilância":"Lógica","Inspiração":"Empatia","Manipulação":"Empatia","Observação":"Empatia"};
const WIZ0 = {
  step:1,title:"",desc:"",category:"fantasia",sistema:"",dice:"pool",damage:"attr",
  skills:["Força Bruta","Combate","Resistência","Pontaria","Mobilidade","Furtividade","Ofício","Observação","Sobrevivência","Cura","Perspicácia","Persuasão"],
  attrs:["Força","Agilidade","Perspicácia","Empatia"],
  systems:[{label:"Willpower",desc:"Para habilidades especiais e magia.",on:false},{label:"Estresse & Pânico",desc:"Push gera estresse; banes disparam pânico.",on:false},{label:"Magia / Mutações",desc:"Disciplinas mágicas como especialidades.",on:false}],
  attrBudget:14,skillBudget:10,
};
const CHAR0 = {step:1,char:"",role:"",concept:"",aparencia:"",bio:"",pride:"",weakness:"",dream:"",darkSecret:"",buddy:""};

function useMobile() {
  const [m,setM] = useState(()=>typeof window!=="undefined"&&window.innerWidth<640);
  useEffect(()=>{const f=()=>setM(window.innerWidth<640);window.addEventListener("resize",f);return()=>window.removeEventListener("resize",f);},[]);
  return m;
}

function Logo({size, variant=1, width, height, style={}}) {
  // variant 1 = símbolo (quadrado), 2 = composta vertical, 3 = composta horizontal
  // Use width/height props directly if provided, else fall back to size
  const src = `/logo${variant}.svg`;
  const w = width ?? (variant===1 ? size : undefined);
  const h = height ?? size;
  return <img src={src} width={w} height={h} style={{display:"block",...style}} alt="Ligalatica"/>;
}

// ── Pixel Art Engine ─────────────────────────────────────────────────────────
const CMAP={
  _:null, D:'#0a0e1a', N:'#141d30', B:'#1a2640',
  G:C.gold, g:'#7a5c24', W:C.parch, w:'#c8b87a',
  E:C.emerald, e:'#2a6a47', A:C.arcane, a:'#4a3880',
  R:C.red, M:'#c0d4f0', m:'#7890b4', S:'#ffffff',
};
const pp=str=>str.trim().split('\n').map(r=>r.trim().split('').map(ch=>CMAP[ch]??null));
function PixelSprite({pixels,size=4,style={}}){
  const h=pixels.length,w=pixels[0]?.length||0;
  return(
    <svg width={w*size} height={h*size} style={{imageRendering:'pixelated',display:'block',...style}}>
      {pixels.flatMap((row,y)=>row.map((c,x)=>c?<rect key={`${x}:${y}`} x={x*size} y={y*size} width={size} height={size} fill={c}/>:null))}
    </svg>
  );
}
// ── Mapa de ícones Lucide → chave IC ─────────────────────────────────────────
const ICON_MAP={
  // Navegação
  mesa:     Swords,
  ficha:    ClipboardList,
  diario:   BookOpen,
  vinculos: Network,
  arquivos: Files,
  notas:    StickyNote,
  mesas:    Layers,
  // UI
  shield:   Shield,    sword:    Sword,     gamepad:  Gamepad2,
  pen:      Pen,       env:      Mail,      mask_:    Drama,
  bell:     Bell,      menu_:    Menu,      srch:     Search,
  lock:     Lock,      folder2:  FolderOpen,book:     BookOpen,
  trash:    Trash2,    star:     Star,      trophy:   Trophy,
  skull:    Skull,     warn:     AlertTriangle, target: Target,
  dice2:    Dices,     fire:     Flame,     eye2:     Eye,
  gear:     Settings,  wand:     Wand2,     person:   User,
  camera:   Camera,    image_:   LucideImage, music_: Music,
  film_:    Clapperboard, clip_: Paperclip, box:      Package,
  bolt:     Zap,       sparkle:  Sparkles,  bulb:     Lightbulb,
  people:   Users,     scroll_:  ScrollText,happy:    Smile,
  worry:    Frown,     shock:    Meh,       moon:     Moon,
  rocket2:  Rocket,    check_:   Check,     xmark:    X,
  chip:     Cpu,       heart:    Heart,     coin:     Coins,
  folder_:  Folder,    vinculos2:Network,
};

// ── Artwork customizado Ligalatica (estilo Tibia/SNES) ─────────────────────
const LIG_ART={
  // Navegação
  mesas:<><rect x="-18" y="-18" width="14" height="14" rx="1" fill="#4a7a3a"/><rect x="-18" y="-18" width="14" height="2" fill="#5a9a48"/><rect x="-18" y="-18" width="2" height="14" fill="#5a9a48" opacity="0.5"/><rect x="4" y="-18" width="14" height="14" rx="1" fill="#4a7a3a"/><rect x="4" y="-18" width="14" height="2" fill="#5a9a48"/><rect x="-18" y="4" width="14" height="14" rx="1" fill="#c8a042"/><rect x="-18" y="4" width="14" height="2" fill="#e6c060"/><rect x="4" y="4" width="14" height="14" rx="1" fill="#4a7a3a"/><rect x="4" y="4" width="14" height="2" fill="#5a9a48"/></>,
  mesa:<><polygon points="0,-22 18,-12 18,6 0,24 -18,6 -18,-12" fill="#2a4a8a"/><polygon points="0,-20 16,-11 16,5 0,22 -16,5 -16,-11" fill="#3a5aaa"/><polygon points="0,-20 16,-11 16,5 0,22 -16,5 -16,-11" fill="none" stroke="#6a8ada" strokeWidth="1"/><rect x="-6" y="-10" width="12" height="18" rx="1" fill="#c8a042"/><rect x="-6" y="-10" width="12" height="2" fill="#e6c060"/><rect x="-8" y="-4" width="16" height="3" fill="#c8a042"/><rect x="-8" y="-4" width="16" height="1" fill="#e6c060"/></>,
  ficha:<><rect x="-18" y="-22" width="36" height="44" rx="2" fill="#c8b88e"/><rect x="-18" y="-22" width="36" height="2" fill="#dcc89c"/><rect x="-18" y="-22" width="2" height="44" fill="#a09070"/><circle cx="0" cy="-10" r="8" fill="#d4a870"/><circle cx="0" cy="-10" r="7" fill="#e0b880"/><rect x="-4" y="-13" width="3" height="3" fill="#5a3a1a"/><rect x="1" y="-13" width="3" height="3" fill="#5a3a1a"/><rect x="-3" y="-7" width="6" height="2" rx="1" fill="#b07060" opacity="0.7"/><rect x="-8" y="-20" width="16" height="6" rx="2" fill="#5a3010"/><rect x="-12" y="4" width="24" height="2" fill="#7a6848"/><rect x="-12" y="9" width="18" height="2" fill="#7a6848"/><rect x="-12" y="14" width="22" height="2" fill="#7a6848"/><rect x="-12" y="19" width="14" height="2" fill="#7a6848"/></>,
  diario:<><rect x="-18" y="-20" width="36" height="42" rx="2" fill="#5a2808"/><rect x="-18" y="-20" width="36" height="3" fill="#7a3810"/><rect x="-18" y="-20" width="4" height="42" fill="#c8a042"/><rect x="-18" y="-20" width="2" height="42" fill="#e6c060" opacity="0.5"/><rect x="-10" y="-12" width="20" height="2" fill="#d4c49a" opacity="0.6"/><rect x="-10" y="-7" width="16" height="2" fill="#d4c49a" opacity="0.6"/><rect x="-10" y="-2" width="20" height="2" fill="#d4c49a" opacity="0.6"/><rect x="-10" y="3" width="12" height="2" fill="#d4c49a" opacity="0.6"/><rect x="-8" y="10" width="16" height="12" rx="2" fill="#c8a042"/><rect x="-8" y="10" width="16" height="2" fill="#e6c060"/><path d="M-4,10 L-4,5 A4,4 0 0,1 4,5 L4,10" fill="none" stroke="#c8a042" strokeWidth="3"/><path d="M-4,10 L-4,5 A4,4 0 0,1 4,5 L4,10" fill="none" stroke="#e6c060" strokeWidth="1"/><circle cx="0" cy="16" r="3" fill="#1a1208"/></>,
  vinculos:<><rect x="-20" y="-8" width="16" height="16" rx="8" fill="none" stroke="#c8a042" strokeWidth="5"/><rect x="-20" y="-8" width="16" height="16" rx="8" fill="none" stroke="#e6c060" strokeWidth="1.5" opacity="0.5"/><rect x="4" y="-8" width="16" height="16" rx="8" fill="none" stroke="#8a6828" strokeWidth="5"/><rect x="4" y="-8" width="16" height="16" rx="8" fill="none" stroke="#c8a042" strokeWidth="1.5" opacity="0.5"/><rect x="-4" y="-4" width="8" height="8" fill="#1a1208"/><rect x="-4" y="-4" width="8" height="8" fill="none" stroke="#c8a042" strokeWidth="1.5" opacity="0.8"/><circle cx="0" cy="0" r="4" fill="#5a1a8a"/><circle cx="0" cy="0" r="3" fill="#7a2ac0"/><circle cx="-1" cy="-1" r="1" fill="#b060f0" opacity="0.8"/></>,
  arquivos:<><rect x="-20" y="-4" width="40" height="26" rx="2" fill="#8a6020"/><rect x="-20" y="-4" width="40" height="3" fill="#b08030"/><rect x="-20" y="-10" width="18" height="8" rx="2" fill="#8a6020"/><rect x="-20" y="-10" width="18" height="2" fill="#b08030"/><rect x="-14" y="0" width="10" height="18" rx="1" fill="#d4c49a"/><rect x="-14" y="0" width="10" height="1.5" fill="#ecdba8"/><rect x="-2" y="2" width="10" height="16" rx="1" fill="#c8b88e"/><rect x="10" y="4" width="8" height="14" rx="1" fill="#b8a87e"/><rect x="-10" y="5" width="6" height="1" fill="#8a7848" opacity="0.6"/><rect x="-10" y="8" width="6" height="1" fill="#8a7848" opacity="0.6"/></>,
  notas:<><rect x="-16" y="-22" width="32" height="44" rx="2" fill="#2a4a2a"/><rect x="-16" y="-22" width="32" height="2" fill="#3a6a3a"/><rect x="14" y="-22" width="2" height="44" fill="#1a3a1a"/><circle cx="-16" cy="-16" r="3" fill="none" stroke="#c8a042" strokeWidth="2"/><circle cx="-16" cy="-4" r="3" fill="none" stroke="#c8a042" strokeWidth="2"/><circle cx="-16" cy="8" r="3" fill="none" stroke="#c8a042" strokeWidth="2"/><circle cx="-16" cy="20" r="3" fill="none" stroke="#c8a042" strokeWidth="2"/><rect x="-8" y="-17" width="18" height="1.5" fill="#5a8a5a" opacity="0.8"/><rect x="-8" y="-10" width="18" height="1.5" fill="#5a8a5a" opacity="0.8"/><rect x="-8" y="-3" width="14" height="1.5" fill="#5a8a5a" opacity="0.8"/><rect x="-8" y="4" width="18" height="1.5" fill="#5a8a5a" opacity="0.8"/><rect x="-8" y="11" width="12" height="1.5" fill="#5a8a5a" opacity="0.8"/><rect x="-8" y="18" width="18" height="1.5" fill="#5a8a5a" opacity="0.8"/></>,
  // Blocos da ficha
  atrib:<><polygon points="6,-22 -8,2 2,2 -6,22 10,-4 0,-4" fill="#e6c060"/><polygon points="6,-22 -8,2 2,2 -6,22 10,-4 0,-4" fill="none" stroke="#ffffff" strokeWidth="0.8" opacity="0.5"/><polygon points="4,-20 -6,2 2,2" fill="#ffffff" opacity="0.25"/></>,
  pericias:<><circle cx="-2" cy="0" r="20" fill="none" stroke="#8b1a1a" strokeWidth="3"/><circle cx="-2" cy="0" r="14" fill="none" stroke="#c02020" strokeWidth="2.5"/><circle cx="-2" cy="0" r="8" fill="none" stroke="#8b1a1a" strokeWidth="2"/><circle cx="-2" cy="0" r="3" fill="#c02020"/><line x1="12" y1="-14" x2="-2" y2="0" stroke="#c8a042" strokeWidth="2.5" strokeLinecap="round"/><polygon points="12,-14 6,-18 14,-20 16,-12" fill="#c8a042"/></>,
  conds:<><path d="M0,18 L-18,-4 A10,10 0 0,1 0,-2 A10,10 0 0,1 18,-4 Z" fill="#8b1a1a"/><path d="M0,18 L-18,-4 A10,10 0 0,1 0,-2 A10,10 0 0,1 18,-4 Z" fill="none" stroke="#c02020" strokeWidth="1.5" opacity="0.7"/><path d="M0,18 L-16,-3 A8,8 0 0,1 0,-1" fill="#b02020" opacity="0.5"/><polyline points="-4,-8 -1,0 -5,4" fill="none" stroke="#ff6060" strokeWidth="1.2" opacity="0.7"/><polyline points="6,-6 3,2 7,6" fill="none" stroke="#ff6060" strokeWidth="1.2" opacity="0.7"/></>,
  equip:<><rect x="-16" y="-6" width="32" height="28" rx="2" fill="#4a5a3a"/><rect x="-16" y="-6" width="32" height="2" fill="#6a7a5a"/><rect x="-20" y="-12" width="14" height="10" rx="2" fill="#3a4a2a"/><rect x="-20" y="-12" width="14" height="2" fill="#5a6a3a"/><rect x="6" y="-12" width="14" height="10" rx="2" fill="#3a4a2a"/><rect x="6" y="-12" width="14" height="2" fill="#5a6a3a"/><rect x="-3" y="-4" width="6" height="26" fill="#2a3a1a"/><rect x="-6" y="4" width="12" height="4" rx="1" fill="#c8a042"/><rect x="-6" y="4" width="12" height="1" fill="#e6c060"/><rect x="-6" y="14" width="12" height="4" rx="1" fill="#c8a042"/><rect x="-6" y="14" width="12" height="1" fill="#e6c060"/><rect x="-14" y="-22" width="28" height="12" rx="3" fill="#2a3a1a"/><rect x="-14" y="-22" width="28" height="2" fill="#4a5a2a"/></>,
  apar:<><ellipse cx="0" cy="-4" rx="14" ry="18" fill="#1a2a4a"/><ellipse cx="0" cy="-4" rx="14" ry="18" fill="none" stroke="#c8a042" strokeWidth="3"/><ellipse cx="0" cy="-4" rx="14" ry="18" fill="none" stroke="#e6c060" strokeWidth="1" opacity="0.4"/><ellipse cx="-4" cy="-8" rx="4" ry="6" fill="#2a4a6a" opacity="0.6"/><rect x="-3" y="14" width="6" height="10" rx="1" fill="#7a4e28"/><rect x="-3" y="14" width="2" height="10" fill="#9a6838" opacity="0.5"/><rect x="-5" y="12" width="10" height="4" rx="1" fill="#c8a042"/></>,
  talent:<><rect x="-18" y="14" width="36" height="4" rx="2" fill="#5a3818" transform="rotate(-45 0 0)"/><rect x="-18" y="14" width="36" height="1" rx="1" fill="#8a5828" opacity="0.8" transform="rotate(-45 0 0)"/><circle cx="14" cy="-14" r="5" fill="#e6c060"/><circle cx="14" cy="-14" r="4" fill="#fff8c0"/><circle cx="14" cy="-14" r="2" fill="#ffffff"/><polygon points="-12,-16 -10,-20 -8,-16 -12,-18 -8,-18" fill="#e6c060"/><polygon points="-4,8 -2,4 0,8 -4,6 0,6" fill="#c8a042" opacity="0.8"/><polygon points="8,4 10,0 12,4 8,2 12,2" fill="#e6c060" opacity="0.6"/></>,
  pers:<><rect x="-16" y="-6" width="32" height="8" rx="4" fill="#c8a042"/><rect x="-16" y="-6" width="32" height="2" fill="#e6c060"/><rect x="-16" y="22" width="32" height="8" rx="4" fill="#c8a042"/><rect x="-16" y="22" width="32" height="2" fill="#e6c060"/><rect x="-12" y="-2" width="24" height="26" fill="#d4c49a"/><rect x="-12" y="-2" width="24" height="1" fill="#ecdba8"/><rect x="-8" y="3" width="16" height="1.5" fill="#6a5030" opacity="0.7"/><rect x="-8" y="8" width="12" height="1.5" fill="#6a5030" opacity="0.7"/><rect x="-8" y="13" width="16" height="1.5" fill="#6a5030" opacity="0.7"/><rect x="-8" y="18" width="10" height="1.5" fill="#6a5030" opacity="0.7"/></>,
  // Campos da ficha (Grupo 2)
  orgulho:<><polygon points="0,-22 5,-7 21,-7 9,2 13,18 0,8 -13,18 -9,2 -21,-7 -5,-7" fill="#c8a042"/><polygon points="0,-20 4,-7 18,-7 8,1 11,16 0,7 -11,16 -8,1 -18,-7 -4,-7" fill="#e6c060"/><polygon points="0,-18 3,-6 12,-6 5,0 7,12 0,5 -7,12 -5,0 -12,-6 -3,-6" fill="#fff0a0" opacity="0.5"/><rect x="-2" y="-22" width="4" height="8" rx="1" fill="#ffffff" opacity="0.4"/></>,
  fraqueza:<><rect x="-20" y="-6" width="14" height="12" rx="6" fill="none" stroke="#7a7068" strokeWidth="4"/><rect x="6" y="-6" width="14" height="12" rx="6" fill="none" stroke="#7a7068" strokeWidth="4"/><polyline points="-2,-8 2,-2 -3,4" fill="none" stroke="#c02020" strokeWidth="2.5" strokeLinecap="round"/><polyline points="2,4 -2,8 3,14" fill="none" stroke="#c02020" strokeWidth="2" strokeLinecap="round" opacity="0.6"/></>,
  sonho:<><circle cx="-14" cy="-16" r="1.5" fill="#d4c49a" opacity="0.5"/><circle cx="10" cy="-20" r="1" fill="#d4c49a" opacity="0.4"/><circle cx="18" cy="-10" r="1.5" fill="#d4c49a" opacity="0.5"/><circle cx="-6" cy="-8" r="1" fill="#d4c49a" opacity="0.3"/><polygon points="4,-18 7,-10 4,-12 6,-4 1,-10 4,-8" fill="#e6c060"/><polygon points="4,-18 7,-10 4,-12 6,-4 1,-10 4,-8" fill="none" stroke="#fff0a0" strokeWidth="0.6" opacity="0.5"/><line x1="-14" y1="18" x2="4" y2="-16" stroke="#e6c060" strokeWidth="2" strokeLinecap="round" opacity="0.5"/><line x1="-16" y1="14" x2="-4" y2="-8" stroke="#e6c060" strokeWidth="1" opacity="0.3"/></>,
  parceiro:<><polygon points="8,-20 22,-12 22,4 8,18 -6,4 -6,-12" fill="#2a4a8a" stroke="#4a6aaa" strokeWidth="1.5"/><polygon points="-8,-18 6,-10 6,6 -8,20 -22,6 -22,-10" fill="#3a5aaa" stroke="#6a8ada" strokeWidth="1.5"/><polygon points="-8,-16 4,-10 4,5 -8,18 -20,5 -20,-10" fill="#5a7aca" opacity="0.3"/><rect x="-14" y="-6" width="12" height="18" rx="1" fill="#c8a042" opacity="0.8"/><rect x="-14" y="-6" width="12" height="2" fill="#e6c060" opacity="0.8"/></>,
  segsombrio:<><path d="M-20,0 Q0,-12 20,0" fill="none" stroke="#7a2ac0" strokeWidth="3"/><path d="M-18,0 Q0,-10 18,0 Q0,10 -18,0" fill="#2a0a4a" stroke="#5a2a8a" strokeWidth="1.5"/><circle cx="0" cy="2" r="7" fill="#3a0a5a"/><circle cx="0" cy="2" r="5" fill="#5a1a8a"/><circle cx="-2" cy="0" r="1.5" fill="#ffffff" opacity="0.4"/><rect x="-7" y="-4" width="14" height="10" rx="2" fill="#c8a042"/><rect x="-7" y="-4" width="14" height="2" fill="#e6c060"/><path d="M-3,-4 L-3,-8 A3,3 0 0,1 3,-8 L3,-4" fill="none" stroke="#c8a042" strokeWidth="2.5"/><path d="M-3,-4 L-3,-8 A3,3 0 0,1 3,-8 L3,-4" fill="none" stroke="#e6c060" strokeWidth="1"/><circle cx="0" cy="2" r="2" fill="#1a1208"/></>,
  motivacao:<><path d="M0,22 Q-16,10 -12,-8 Q-8,-20 0,-24 Q-2,-12 4,-16 Q12,-22 14,-8 Q18,8 14,22 Z" fill="#8b2a08"/><path d="M0,20 Q-12,8 -8,-6 Q-4,-18 0,-20 Q-1,-10 4,-14 Q10,-18 10,-6 Q14,6 10,20 Z" fill="#c8401a"/><path d="M0,14 Q-6,4 -4,-4 Q-2,-12 0,-14 Q0,-6 3,-9 Q7,-12 6,-3 Q8,6 5,14 Z" fill="#e6a020"/><path d="M0,8 Q-3,2 -2,-2 Q0,-6 0,-8 Q1,-4 3,-5 Q5,-6 4,-1 Q5,4 2,8 Z" fill="#fff0a0"/></>,
  trauma:<><ellipse cx="0" cy="-2" rx="16" ry="20" fill="#1a2a4a" stroke="#5a7aaa" strokeWidth="2.5"/><line x1="0" y1="-22" x2="-8" y2="4" stroke="#c8f0ff" strokeWidth="1.2" opacity="0.7"/><line x1="0" y1="-22" x2="10" y2="2" stroke="#c8f0ff" strokeWidth="1" opacity="0.6"/><line x1="-8" y1="4" x2="-14" y2="14" stroke="#c8f0ff" strokeWidth="0.8" opacity="0.5"/><line x1="10" y1="2" x2="14" y2="12" stroke="#c8f0ff" strokeWidth="0.8" opacity="0.5"/><line x1="-4" y1="-8" x2="-10" y2="-2" stroke="#c8f0ff" strokeWidth="0.8" opacity="0.4"/><polygon points="4,-6 14,2 8,8" fill="#2a4a6a" stroke="#5a7aaa" strokeWidth="1"/><rect x="-3" y="18" width="6" height="8" rx="1" fill="#7a4e28"/><rect x="-5" y="16" width="10" height="4" rx="1" fill="#c8a042"/></>,
  ferimentos:<><rect x="-10" y="-22" width="20" height="44" rx="4" fill="#d4a870"/><rect x="-10" y="-22" width="6" height="44" fill="#c09860" opacity="0.4"/><rect x="-14" y="-8" width="28" height="16" rx="2" fill="#d4c49a"/><rect x="-14" y="-8" width="28" height="2" fill="#ecdba8"/><rect x="-3" y="-6" width="6" height="12" rx="1" fill="#c02020"/><rect x="-7" y="-2" width="14" height="4" rx="1" fill="#c02020"/><circle cx="-10" cy="4" r="2.5" fill="#8b1a1a" opacity="0.6"/><circle cx="12" cy="-2" r="2" fill="#8b1a1a" opacity="0.5"/></>,
  armadura:<><path d="M-18,20 L-18,-4 Q-18,-22 0,-22 Q18,-22 18,-4 L18,20 Z" fill="#5a5a6a"/><path d="M-16,20 L-16,-3 Q-16,-20 0,-20 Q16,-20 16,-3 L16,20 Z" fill="#7a7a8a"/><rect x="-14" y="-4" width="28" height="14" rx="2" fill="#3a3a4a"/><rect x="-14" y="-4" width="28" height="2" fill="#5a5a6a"/><rect x="-10" y="0" width="8" height="3" rx="1" fill="#1a1208"/><rect x="2" y="0" width="8" height="3" rx="1" fill="#1a1208"/><rect x="-10" y="5" width="8" height="3" rx="1" fill="#1a1208"/><rect x="2" y="5" width="8" height="3" rx="1" fill="#1a1208"/><rect x="-2" y="-26" width="4" height="8" rx="1" fill="#c8a042"/><rect x="-4" y="-22" width="8" height="4" rx="1" fill="#c8a042"/><path d="M-14,-6 Q-10,-18 -4,-20" fill="none" stroke="#b0b0c0" strokeWidth="2" strokeLinecap="round" opacity="0.5"/></>,
  experiencia:<><polygon points="0,-22 14,-14 20,0 14,14 0,22 -14,14 -20,0 -14,-14" fill="#2a4a8a"/><polygon points="0,-20 12,-13 18,0 12,13 0,20 -12,13 -18,0 -12,-13" fill="#3a6aaa"/><polygon points="0,-16 8,-10 12,0 8,10 0,16 -8,10 -12,0 -8,-10" fill="#5a8aca" opacity="0.5"/><polygon points="-8,-14 0,-20 8,-14 4,-8 -4,-8" fill="#ffffff" opacity="0.2"/><circle cx="-5" cy="-10" r="2.5" fill="#ffffff" opacity="0.35"/><rect x="-8" y="-4" width="4" height="8" rx="1" fill="#ffffff" opacity="0.9"/><rect x="-3" y="-4" width="2" height="3" fill="#ffffff" opacity="0.9"/><rect x="-3" y="-1" width="2" height="2" fill="#ffffff" opacity="0.9"/><rect x="-3" y="1" width="2" height="3" fill="#ffffff" opacity="0.9"/><rect x="1" y="-4" width="2" height="8" fill="#ffffff" opacity="0.9"/><rect x="3" y="-4" width="4" height="3" rx="1" fill="#ffffff" opacity="0.9"/><rect x="3" y="1" width="4" height="3" rx="1" fill="#ffffff" opacity="0.9"/></>,
  carga:<><rect x="-2" y="-22" width="4" height="44" rx="1" fill="#8a6020"/><rect x="-2" y="-22" width="1" height="44" fill="#b08030" opacity="0.5"/><rect x="-14" y="18" width="28" height="4" rx="2" fill="#7a5010"/><rect x="-6" y="12" width="12" height="8" rx="2" fill="#8a6020"/><rect x="-20" y="-8" width="40" height="3" rx="1" fill="#c8a042"/><rect x="-20" y="-8" width="40" height="1" fill="#e6c060"/><line x1="-18" y1="-5" x2="-18" y2="6" stroke="#c8a042" strokeWidth="1.5"/><line x1="18" y1="-5" x2="18" y2="8" stroke="#c8a042" strokeWidth="1.5"/><rect x="-24" y="6" width="12" height="3" rx="1" fill="#8a6020"/><rect x="12" y="8" width="12" height="3" rx="1" fill="#8a6020"/><circle cx="-18" cy="4" r="4" fill="#5a4030"/><circle cx="18" cy="6" r="6" fill="#5a4030"/><circle cx="18" cy="6" r="5" fill="#7a5040"/></>,
  capital:<><ellipse cx="-8" cy="18" rx="10" ry="3" fill="#7a5010"/><rect x="-18" y="4" width="20" height="14" fill="#c8a042"/><rect x="-18" y="4" width="20" height="2" fill="#e6c060"/><ellipse cx="-8" cy="4" rx="10" ry="3" fill="#e6c060"/><ellipse cx="12" cy="22" rx="8" ry="2.5" fill="#7a5010"/><rect x="4" y="10" width="16" height="12" fill="#c8a042"/><rect x="4" y="10" width="16" height="2" fill="#e6c060"/><ellipse cx="12" cy="10" rx="8" ry="2.5" fill="#e6c060"/><ellipse cx="-14" cy="-8" rx="7" ry="2" fill="#c8a042" transform="rotate(-15 -14 -8)"/><ellipse cx="-14" cy="-8" rx="6" ry="1.5" fill="#e6c060" transform="rotate(-15 -14 -8)"/></>,
  relacoes:<><circle cx="0" cy="-16" r="5" fill="#3a5aaa"/><circle cx="-16" cy="6" r="5" fill="#3a5aaa"/><circle cx="16" cy="6" r="5" fill="#3a5aaa"/><circle cx="0" cy="18" r="5" fill="#c8a042"/><circle cx="0" cy="0" r="7" fill="#5a2a8a"/><circle cx="0" cy="0" r="5" fill="#7a3abc"/><line x1="0" y1="-11" x2="0" y2="-6" stroke="#6a8ada" strokeWidth="1.5"/><line x1="-12" y1="4" x2="-5" y2="0" stroke="#6a8ada" strokeWidth="1.5"/><line x1="12" y1="4" x2="5" y2="0" stroke="#6a8ada" strokeWidth="1.5"/><line x1="0" y1="6" x2="0" y2="13" stroke="#c8a042" strokeWidth="1.5"/><circle cx="-2" cy="-2" r="1.5" fill="#ffffff" opacity="0.4"/></>,
  campo:<><rect x="-20" y="-22" width="40" height="28" rx="2" fill="#2a3a2a"/><rect x="-20" y="-22" width="40" height="3" fill="#3a5a3a"/><rect x="-16" y="-16" width="28" height="2" fill="#5a8a5a" opacity="0.6"/><rect x="-16" y="-10" width="20" height="2" fill="#5a8a5a" opacity="0.6"/><rect x="-16" y="-4" width="24" height="2" fill="#5a8a5a" opacity="0.6"/><circle cx="10" cy="12" r="12" fill="#1a2a1a" stroke="#3a6a3a" strokeWidth="2"/><rect x="6" y="8" width="8" height="8" rx="1" fill="#4a8a4a"/><rect x="6" y="4" width="8" height="2" rx="1" fill="#4a8a4a"/><rect x="2" y="8" width="16" height="2" rx="1" fill="#4a8a4a"/></>,
  // Badges e status (Grupo 3)
  bativa:<><polygon points="0,-22 16,-12 16,6 0,22 -16,6 -16,-12" fill="#2a5a2a"/><polygon points="0,-20 14,-11 14,5 0,20 -14,5 -14,-11" fill="#3a7a3a"/><polygon points="0,-20 14,-11 14,5 0,20 -14,5 -14,-11" fill="none" stroke="#60c060" strokeWidth="1" opacity="0.4"/><polyline points="-8,0 -1,9 10,-8" fill="none" stroke="#a0f0a0" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/></>,
  brascunho:<><polygon points="-16,-22 8,-22 18,-12 18,22 -16,22" fill="#6a6858"/><polygon points="8,-22 18,-12 8,-12" fill="#4a4838"/><polygon points="-16,-22 8,-22 8,-12 18,-12 18,22 -16,22" fill="none" stroke="#8a8870" strokeWidth="1.5"/><rect x="-10" y="-8" width="14" height="1.5" fill="#4a4838" opacity="0.7"/><rect x="-10" y="-2" width="10" height="1.5" fill="#4a4838" opacity="0.7"/><rect x="-10" y="4" width="14" height="1.5" fill="#4a4838" opacity="0.7"/><rect x="2" y="0" width="4" height="18" rx="1" fill="#c8a042" transform="rotate(35 4 10)"/><polygon points="6,18 10,18 8,24" fill="#d4c49a" transform="rotate(35 4 10)"/><rect x="2" y="0" width="4" height="3" rx="1" fill="#c02020" transform="rotate(35 4 10)"/></>,
  bxp:<><polygon points="0,-22 10,-6 20,10 0,22 -20,10 -10,-6" fill="#3a5aaa"/><polygon points="0,-20 9,-5 18,9 0,20 -18,9 -9,-5" fill="#5a7aca"/><polygon points="0,-16 6,-4 12,6 0,14 -12,6 -6,-4" fill="#8aaaea" opacity="0.5"/><polygon points="0,-22 10,-6 0,-4 -10,-6" fill="#ffffff" opacity="0.25"/><circle cx="-5" cy="-10" r="3" fill="#ffffff" opacity="0.3"/><line x1="20" y1="-18" x2="14" y2="-12" stroke="#e6c060" strokeWidth="1.5"/><line x1="-20" y1="-18" x2="-14" y2="-12" stroke="#e6c060" strokeWidth="1.5"/><line x1="0" y1="-26" x2="0" y2="-20" stroke="#e6c060" strokeWidth="1.5"/></>,
  baprovada:<><rect x="-16" y="-4" width="24" height="8" rx="4" fill="#c8a042"/><rect x="-16" y="20" width="24" height="6" rx="3" fill="#c8a042"/><rect x="-12" y="0" width="16" height="22" fill="#d4c49a"/><rect x="-8" y="4" width="8" height="1.5" fill="#7a6848" opacity="0.6"/><polygon points="4,10 6,5 8,10 13,10 9,13 10,18 6,15 2,18 3,13 -1,10" fill="#c8a042"/><polygon points="4,10 6,6 8,10 12,10 9,12 10,17 6,14 2,17 3,12 0,10" fill="#e6c060"/></>,
  bepaberto:<><rect x="-14" y="-22" width="28" height="6" rx="1" fill="#c8a042"/><rect x="-14" y="16" width="28" height="6" rx="1" fill="#c8a042"/><polygon points="-12,-16 12,-16 4,0 12,16 -12,16 -4,0" fill="#1a2a4a"/><polygon points="-12,-16 12,-16 4,0 12,16 -12,16 -4,0" fill="none" stroke="#5a7aaa" strokeWidth="1.5"/><polygon points="-10,-14 10,-14 3,-3 -3,-3" fill="#f0a020" opacity="0.9"/><rect x="-1" y="-3" width="2" height="6" fill="#f0c040" opacity="0.8"/><polygon points="-4,10 4,10 8,14 -8,14" fill="#c8a042" opacity="0.4"/><circle cx="16" cy="-18" r="6" fill="#f0a020"/><circle cx="16" cy="-18" r="4" fill="#f0c040"/></>,
  bepenc:<><rect x="-14" y="-22" width="28" height="6" rx="1" fill="#c8a042"/><rect x="-14" y="16" width="28" height="6" rx="1" fill="#c8a042"/><polygon points="-12,-16 12,-16 4,0 12,16 -12,16 -4,0" fill="#1a2a4a"/><polygon points="-12,-16 12,-16 4,0 12,16 -12,16 -4,0" fill="none" stroke="#5a7aaa" strokeWidth="1.5"/><polygon points="-4,-14 4,-14 1,-10 -1,-10" fill="#f0a020" opacity="0.3"/><polygon points="-3,0 3,0 10,14 -10,14" fill="#f0a020" opacity="0.9"/><polygon points="-2,0 2,0 8,12 -8,12" fill="#f0c040" opacity="0.5"/><circle cx="16" cy="-18" r="6" fill="#3a6a3a"/><polyline points="13,-18 15,-16 19,-21" fill="none" stroke="#a0f0a0" strokeWidth="1.8" strokeLinecap="round"/></>,
  bconquista:<><path d="M-14,-20 L14,-20 L12,4 Q8,14 0,16 Q-8,14 -12,4 Z" fill="#c8a042"/><path d="M-12,-18 L12,-18 L10,4 Q6,12 0,14 Q-6,12 -10,4 Z" fill="#e6c060"/><path d="M-14,-14 Q-22,-10 -20,0 Q-18,8 -12,6" fill="none" stroke="#c8a042" strokeWidth="3"/><path d="M14,-14 Q22,-10 20,0 Q18,8 12,6" fill="none" stroke="#c8a042" strokeWidth="3"/><rect x="-8" y="16" width="16" height="4" rx="1" fill="#c8a042"/><rect x="-12" y="20" width="24" height="4" rx="1" fill="#c8a042"/><rect x="-12" y="20" width="24" height="1" fill="#e6c060"/><polygon points="-6,-16 0,-20 2,-12 -4,-10" fill="#ffffff" opacity="0.2"/></>,
  bbloq:<><path d="M-14,-20 L14,-20 L12,4 Q8,14 0,16 Q-8,14 -12,4 Z" fill="#4a4838"/><path d="M-14,-14 Q-22,-10 -20,0 Q-18,8 -12,6" fill="none" stroke="#4a4838" strokeWidth="3"/><path d="M14,-14 Q22,-10 20,0 Q18,8 12,6" fill="none" stroke="#4a4838" strokeWidth="3"/><rect x="-8" y="16" width="16" height="4" rx="1" fill="#4a4838"/><rect x="-12" y="20" width="24" height="4" rx="1" fill="#4a4838"/><rect x="-7" y="-6" width="14" height="10" rx="2" fill="#7a7068"/><rect x="-7" y="-6" width="14" height="2" fill="#9a9080"/><path d="M-3,-6 L-3,-10 A3,3 0 0,1 3,-10 L3,-6" fill="none" stroke="#7a7068" strokeWidth="2.5"/><circle cx="0" cy="-1" r="2" fill="#1a1208"/></>,
  bqfis:<><path d="M0,18 L-18,-4 A10,10 0 0,1 0,-2 A10,10 0 0,1 18,-4 Z" fill="#6a1010"/><polyline points="0,-2 -3,4 2,8 -2,14 0,18" fill="none" stroke="#ff4040" strokeWidth="2" strokeLinecap="round"/><circle cx="-12" cy="10" r="2" fill="#8b1a1a"/><circle cx="14" cy="6" r="1.5" fill="#8b1a1a"/><circle cx="-4" cy="16" r="1" fill="#8b1a1a"/><line x1="-8" y1="-16" x2="-2" y2="-10" stroke="#c02020" strokeWidth="2" strokeLinecap="round"/><line x1="-2" y1="-16" x2="-8" y2="-10" stroke="#c02020" strokeWidth="2" strokeLinecap="round"/></>,
  bqmen:<><ellipse cx="0" cy="0" rx="18" ry="16" fill="#3a1a4a"/><ellipse cx="0" cy="0" rx="16" ry="14" fill="#4a2060"/><line x1="0" y1="-14" x2="0" y2="14" stroke="#2a0a3a" strokeWidth="2"/><path d="M-12,-6 Q-16,-2 -12,4" fill="none" stroke="#6a3a8a" strokeWidth="1.5"/><path d="M12,-6 Q16,-2 12,4" fill="none" stroke="#6a3a8a" strokeWidth="1.5"/><path d="M-6,-12 Q-10,-8 -6,-4" fill="none" stroke="#6a3a8a" strokeWidth="1.2"/><path d="M6,-12 Q10,-8 6,-4" fill="none" stroke="#6a3a8a" strokeWidth="1.2"/><polyline points="-8,-8 0,-2 8,-8" fill="none" stroke="#c02020" strokeWidth="2" strokeLinecap="round"/><polyline points="-4,2 0,-2 4,4" fill="none" stroke="#c02020" strokeWidth="2" strokeLinecap="round"/><circle cx="-10" cy="6" r="3" fill="none" stroke="#b060f0" strokeWidth="1" opacity="0.6"/><circle cx="10" cy="6" r="3" fill="none" stroke="#b060f0" strokeWidth="1" opacity="0.6"/></>,
  bpride:<><polygon points="0,-22 5,-7 21,-7 9,2 13,18 0,8 -13,18 -9,2 -21,-7 -5,-7" fill="none" stroke="#5a5040" strokeWidth="2.5"/><line x1="-18" y1="-18" x2="18" y2="18" stroke="#c02020" strokeWidth="2.5" strokeLinecap="round" opacity="0.8"/><circle cx="-14" cy="-10" r="1.5" fill="#5a5040" opacity="0.6"/><circle cx="12" cy="10" r="1" fill="#5a5040" opacity="0.5"/><circle cx="4" cy="-16" r="1" fill="#5a5040" opacity="0.4"/></>,
  bevol:<><rect x="-24" y="-24" width="48" height="48" rx="3" fill="none" stroke="#c8a042" strokeWidth="1.5" opacity="0.6"/><polygon points="0,-18 8,-6 4,6 -4,6 -8,-6" fill="#3a5aaa"/><polygon points="0,-16 6,-5 3,5 -3,5 -6,-5" fill="#5a7aca"/><polygon points="0,-18 8,-6 0,-10 -8,-6" fill="#ffffff" opacity="0.2"/><rect x="-1" y="6" width="2" height="6" fill="#c8a042" opacity="0.7"/><rect x="-2" y="12" width="4" height="4" fill="#c8a042" opacity="0.4"/><rect x="-3" y="16" width="6" height="3" fill="#c8a042" opacity="0.2"/><polygon points="-16,-10 -14,-14 -12,-10 -16,-12 -12,-12" fill="#c8a042" opacity="0.8"/><polygon points="14,-14 16,-18 18,-14 14,-16 18,-16" fill="#c8a042" opacity="0.8"/></>,
  // Mood da sessão (Grupo 5)
  macao:<><rect x="-2" y="-22" width="4" height="36" fill="#c0b8a8" transform="rotate(45 0 0)"/><rect x="-2" y="-22" width="1" height="36" fill="#ffffff" opacity="0.4" transform="rotate(45 0 0)"/><rect x="-8" y="4" width="14" height="3" fill="#c8a042" transform="rotate(45 0 0)"/><rect x="-2" y="-22" width="4" height="36" fill="#8a4028" transform="rotate(-45 0 0)"/><rect x="-2" y="-22" width="1" height="36" fill="#b06040" opacity="0.5" transform="rotate(-45 0 0)"/><rect x="-8" y="4" width="14" height="3" fill="#c8a042" transform="rotate(-45 0 0)"/><circle cx="0" cy="0" r="4" fill="#e6c060"/><circle cx="0" cy="0" r="2" fill="#fff0a0"/></>,
  mmisterio:<><rect x="-18" y="-18" width="28" height="36" rx="2" fill="#3a2a1a" opacity="0.8"/><rect x="-12" y="-10" width="16" height="1.5" fill="#6a5030" opacity="0.5"/><rect x="-12" y="-4" width="12" height="1.5" fill="#6a5030" opacity="0.5"/><rect x="-12" y="2" width="14" height="1.5" fill="#6a5030" opacity="0.5"/><circle cx="4" cy="-2" r="12" fill="#1a2a3a" stroke="#5a7aaa" strokeWidth="3.5"/><circle cx="4" cy="-2" r="8" fill="none" stroke="#8aaaca" strokeWidth="1" opacity="0.4"/><text x="4" y="3" fontFamily="monospace" fontSize="12" fill="#c8a042" textAnchor="middle">?</text><rect x="12" y="8" width="14" height="4" rx="2" fill="#7a4e28" transform="rotate(45 12 8)"/></>,
  mdrama:<><ellipse cx="0" cy="0" rx="18" ry="20" fill="#2a3a6a"/><ellipse cx="0" cy="0" rx="16" ry="18" fill="#3a4a7a"/><ellipse cx="-7" cy="-6" rx="4" ry="5" fill="#1a2a4a"/><ellipse cx="7" cy="-6" rx="4" ry="5" fill="#1a2a4a"/><path d="M-8,8 Q0,4 8,8" fill="none" stroke="#8aaaca" strokeWidth="2.5" strokeLinecap="round"/><ellipse cx="-7" cy="2" rx="1.5" ry="3" fill="#8aaaca"/><ellipse cx="7" cy="2" rx="1.5" ry="3" fill="#8aaaca"/><ellipse cx="0" cy="0" rx="18" ry="20" fill="none" stroke="#c8a042" strokeWidth="1.5"/></>,
  mcomedia:<><ellipse cx="0" cy="0" rx="18" ry="20" fill="#5a3a1a"/><ellipse cx="0" cy="0" rx="16" ry="18" fill="#7a4a20"/><path d="M-10,-8 Q-7,-12 -4,-8" fill="none" stroke="#e6c060" strokeWidth="2.5" strokeLinecap="round"/><path d="M4,-8 Q7,-12 10,-8" fill="none" stroke="#e6c060" strokeWidth="2.5" strokeLinecap="round"/><path d="M-10,4 Q0,16 10,4" fill="#5a2810"/><path d="M-10,4 Q0,16 10,4" fill="none" stroke="#e6c060" strokeWidth="2" strokeLinecap="round"/><rect x="-6" y="4" width="12" height="5" rx="1" fill="#d4c49a"/><circle cx="-12" cy="2" r="4" fill="#c05030" opacity="0.5"/><circle cx="12" cy="2" r="4" fill="#c05030" opacity="0.5"/><ellipse cx="0" cy="0" rx="18" ry="20" fill="none" stroke="#c8a042" strokeWidth="1.5"/></>,
  mtensao:<><ellipse cx="-4" cy="-8" rx="14" ry="9" fill="#2a2a3a"/><ellipse cx="6" cy="-4" rx="12" ry="8" fill="#3a3a4a"/><ellipse cx="-8" cy="-2" rx="10" ry="7" fill="#2a2a3a"/><ellipse cx="0" cy="0" rx="16" ry="8" fill="#3a3a4a"/><polygon points="4,-2 -4,8 1,8 -6,22 10,6 3,6" fill="#e6c060"/><polygon points="4,-2 -4,8 1,8 -6,22 10,6 3,6" fill="none" stroke="#ffffff" strokeWidth="0.6" opacity="0.4"/><polygon points="3,-1 -3,7 1,7" fill="#ffffff" opacity="0.3"/></>,
  mtragedia:<><ellipse cx="0" cy="-2" rx="16" ry="18" fill="#4a3828"/><ellipse cx="0" cy="-2" rx="14" ry="16" fill="#6a4a38"/><rect x="-8" y="12" width="6" height="8" rx="1" fill="#3a2818"/><rect x="2" y="12" width="6" height="8" rx="1" fill="#3a2818"/><ellipse cx="-5" cy="0" rx="4" ry="5" fill="#1a1208"/><ellipse cx="5" cy="0" rx="4" ry="5" fill="#1a1208"/><path d="M-4,8 Q0,6 4,8" fill="none" stroke="#1a1208" strokeWidth="2"/><polygon points="-18,-18 -14,-26 -10,-18" fill="#c8a042"/><polygon points="-4,-20 0,-28 4,-20" fill="#c8a042"/><polygon points="10,-18 14,-26 18,-18" fill="#c8a042"/><rect x="-18" y="-18" width="36" height="6" fill="#c8a042"/><rect x="-18" y="-18" width="36" height="1" fill="#e6c060"/><polyline points="0,-24 -2,-18 2,-16 0,-12" fill="none" stroke="#8b1a1a" strokeWidth="2"/></>,
  mvitoria:<><path d="M-12,-20 L12,-20 L10,-2 Q6,10 0,12 Q-6,10 -10,-2 Z" fill="#c8a042"/><path d="M-10,-18 L10,-18 L8,-2 Q4,8 0,10 Q-4,8 -8,-2 Z" fill="#e6c060"/><path d="M-12,-16 Q-16,-12 -14,-4 Q-12,2 -10,0" fill="none" stroke="#c8a042" strokeWidth="3"/><path d="M12,-16 Q16,-12 14,-4 Q12,2 10,0" fill="none" stroke="#c8a042" strokeWidth="3"/><rect x="-6" y="12" width="12" height="4" rx="1" fill="#c8a042"/><rect x="-10" y="16" width="20" height="4" rx="1" fill="#c8a042"/><rect x="-20" y="-22" width="4" height="4" rx="1" fill="#c02020" transform="rotate(20 -20 -22)"/><rect x="16" y="-18" width="4" height="4" rx="1" fill="#3a7a3a" transform="rotate(-15 16 -18)"/><rect x="-18" y="4" width="3" height="3" rx="1" fill="#3a5aaa" transform="rotate(30 -18 4)"/><rect x="18" y="2" width="3" height="3" rx="1" fill="#c8a042" transform="rotate(-20 18 2)"/><circle cx="-14" cy="-8" r="2" fill="#e6c060"/><circle cx="16" cy="6" r="2" fill="#c02020"/></>,
  mhorror:<><ellipse cx="0" cy="10" rx="22" ry="14" fill="#0a0808" opacity="0.9"/><ellipse cx="-8" cy="-2" rx="7" ry="9" fill="#2a0a0a"/><ellipse cx="8" cy="-2" rx="7" ry="9" fill="#2a0a0a"/><ellipse cx="-8" cy="-2" rx="5" ry="7" fill="#8b0a0a"/><ellipse cx="8" cy="-2" rx="5" ry="7" fill="#8b0a0a"/><ellipse cx="-8" cy="0" rx="2" ry="5" fill="#1a0000"/><ellipse cx="8" cy="0" rx="2" ry="5" fill="#1a0000"/><circle cx="-6" cy="-4" r="1.5" fill="#ff4040" opacity="0.8"/><circle cx="10" cy="-4" r="1.5" fill="#ff4040" opacity="0.8"/><polyline points="-16,16 -12,8 -8,14" fill="none" stroke="#3a2818" strokeWidth="2.5"/><polyline points="-4,18 0,10 4,18" fill="none" stroke="#3a2818" strokeWidth="2.5"/><polyline points="8,14 12,8 16,16" fill="none" stroke="#3a2818" strokeWidth="2.5"/></>,
  mrevelacao:<><rect x="-18" y="4" width="16" height="18" rx="1" fill="#4a2a10"/><rect x="-18" y="4" width="16" height="2" fill="#6a3a18"/><rect x="2" y="4" width="16" height="18" rx="1" fill="#3a2010"/><rect x="2" y="4" width="16" height="2" fill="#5a3018"/><rect x="-2" y="2" width="4" height="22" fill="#2a1808"/><polygon points="0,4 -8,-18 -2,-8 -10,-26 6,-10 0,-20" fill="#e6c060"/><polygon points="0,4 -8,-18 -2,-8 -10,-26 6,-10 0,-20" fill="none" stroke="#ffffff" strokeWidth="0.5" opacity="0.4"/><circle cx="-16" cy="-10" r="2" fill="#e6c060" opacity="0.7"/><circle cx="14" cy="-14" r="1.5" fill="#e6c060" opacity="0.6"/><circle cx="16" cy="0" r="1" fill="#e6c060" opacity="0.5"/></>,
  mromance:<><path d="M0,16 L-16,-4 A9,9 0 0,1 0,-2 A9,9 0 0,1 16,-4 Z" fill="#8b1a1a"/><path d="M0,14 L-14,-3 A7,7 0 0,1 0,-1 A7,7 0 0,1 14,-3 Z" fill="#c02020"/><path d="M0,14 L-12,-2 A5,5 0 0,1 0,0" fill="#e03030" opacity="0.4"/><circle cx="-14" cy="-16" r="5" fill="#8b1a1a"/><circle cx="-14" cy="-16" r="4" fill="#c02020"/><circle cx="-14" cy="-16" r="2" fill="#e03030"/><rect x="-16" y="-12" width="2" height="6" rx="1" fill="#2a5a1a"/><polygon points="-18,-10 -14,-10 -16,-8" fill="#2a5a1a"/><circle cx="14" cy="-16" r="5" fill="#8b1a1a"/><circle cx="14" cy="-16" r="4" fill="#c02020"/><circle cx="14" cy="-16" r="2" fill="#e03030"/><rect x="14" y="-12" width="2" height="6" rx="1" fill="#2a5a1a"/><polygon points="12,-10 16,-10 14,-8" fill="#2a5a1a"/></>,
  mexplora:<><circle cx="0" cy="0" r="20" fill="#1a2a3a"/><circle cx="0" cy="0" r="19" fill="none" stroke="#4a6a8a" strokeWidth="2"/><circle cx="0" cy="0" r="17" fill="none" stroke="#c8a042" strokeWidth="0.75" opacity="0.3"/><text x="0" y="-12" fontFamily="monospace" fontSize="8" fill="#d4c49a" textAnchor="middle">N</text><text x="0" y="18" fontFamily="monospace" fontSize="8" fill="#d4c49a" textAnchor="middle">S</text><text x="-14" y="4" fontFamily="monospace" fontSize="8" fill="#d4c49a" textAnchor="middle">W</text><text x="14" y="4" fontFamily="monospace" fontSize="8" fill="#d4c49a" textAnchor="middle">E</text><polygon points="0,-14 -3,0 0,-2 3,0" fill="#c02020"/><polygon points="0,14 -3,0 0,2 3,0" fill="#8a8070"/><circle cx="0" cy="0" r="3" fill="#c8a042"/><circle cx="0" cy="0" r="2" fill="#e6c060"/></>,
  mpolitica:<><rect x="-20" y="2" width="40" height="20" rx="1" fill="#2a2010"/><rect x="-20" y="2" width="10" height="10" fill="#3a3020"/><rect x="0" y="2" width="10" height="10" fill="#3a3020"/><rect x="-10" y="12" width="10" height="10" fill="#3a3020"/><rect x="10" y="12" width="10" height="10" fill="#3a3020"/><rect x="-4" y="4" width="8" height="14" rx="1" fill="#d4c49a"/><rect x="-4" y="4" width="8" height="2" fill="#ecdba8"/><rect x="-6" y="14" width="12" height="4" rx="1" fill="#c8b88e"/><polygon points="-8,-18 -4,-24 0,-20 4,-24 8,-18" fill="#c8a042"/><rect x="-8" y="-18" width="16" height="6" fill="#c8a042"/><rect x="-8" y="-18" width="16" height="1" fill="#e6c060"/><rect x="-4" y="-12" width="8" height="4" rx="1" fill="#c8a042"/></>,
  // Ações e botões (Grupo 4)
  cancelar:<><circle cx="0" cy="0" r="19" fill="#3a0a0a"/><circle cx="0" cy="0" r="18" fill="none" stroke="#7a2020" strokeWidth="2"/><line x1="-10" y1="-10" x2="10" y2="10" stroke="#e05050" strokeWidth="3.5" strokeLinecap="round"/><line x1="10" y1="-10" x2="-10" y2="10" stroke="#e05050" strokeWidth="3.5" strokeLinecap="round"/></>,
  voltar:<><polygon points="-20,0 -2,-14 -2,-6 20,-6 20,6 -2,6 -2,14" fill="#5a7aaa"/><polygon points="-18,0 -2,-12 -2,-6 18,-6 18,4 -2,4 -2,12" fill="#7a9aca"/><polygon points="-20,0 -2,-14 -2,-6 -18,-6" fill="#9abaea" opacity="0.3"/></>,
  continuar:<><polygon points="20,0 2,-14 2,-6 -20,-6 -20,6 2,6 2,14" fill="#c8a042"/><polygon points="18,0 2,-12 2,-6 -18,-6 -18,4 2,4 2,12" fill="#e6c060"/><polygon points="20,0 2,-14 2,-6 18,-6" fill="#ffffff" opacity="0.2"/></>,
  salvar:<><rect x="-18" y="-22" width="36" height="44" rx="2" fill="#4a5a8a"/><rect x="-18" y="-22" width="36" height="3" fill="#6a7aaa"/><rect x="-6" y="-22" width="16" height="14" rx="1" fill="#2a3a6a"/><rect x="-4" y="-20" width="8" height="10" rx="1" fill="#8aaaea" opacity="0.3"/><rect x="-14" y="2" width="28" height="18" rx="1" fill="#d4c49a"/><rect x="-10" y="6" width="20" height="1.5" fill="#8a7848" opacity="0.6"/><rect x="-10" y="10" width="14" height="1.5" fill="#8a7848" opacity="0.6"/><rect x="-10" y="14" width="18" height="1.5" fill="#8a7848" opacity="0.6"/></>,
  aprovar:<><circle cx="-4" cy="-6" r="12" fill="none" stroke="#c8a042" strokeWidth="5"/><circle cx="-4" cy="-6" r="12" fill="none" stroke="#e6c060" strokeWidth="1.5" opacity="0.4"/><circle cx="-4" cy="-6" r="6" fill="#1a1208"/><circle cx="-4" cy="-6" r="4" fill="#2a2010"/><rect x="6" y="-10" width="14" height="6" rx="1" fill="#c8a042"/><rect x="6" y="-10" width="14" height="2" fill="#e6c060"/><rect x="12" y="-4" width="4" height="6" rx="1" fill="#c8a042"/><rect x="16" y="-4" width="4" height="4" rx="1" fill="#c8a042"/><circle cx="14" cy="14" r="8" fill="#3a6a3a"/><polyline points="10,14 13,17 18,10" fill="none" stroke="#a0f0a0" strokeWidth="2" strokeLinecap="round"/></>,
  additem:<><rect x="-3" y="-18" width="4" height="24" fill="#c0b8a8"/><rect x="-3" y="-18" width="1" height="24" fill="#e0d8c8" opacity="0.5"/><rect x="-8" y="6" width="14" height="3" fill="#c8a042"/><rect x="-3" y="9" width="4" height="10" fill="#5c3a1a"/><rect x="-4" y="19" width="6" height="4" rx="1" fill="#c8a042"/><circle cx="12" cy="-14" r="9" fill="#2a4a2a" stroke="#3a6a3a" strokeWidth="1.5"/><rect x="8" y="-16" width="8" height="4" rx="1" fill="#80c060"/><rect x="10" y="-20" width="4" height="12" rx="1" fill="#80c060"/></>,
  addtal:<><rect x="-16" y="8" width="30" height="4" rx="2" fill="#5a3818" transform="rotate(-45 0 0)"/><circle cx="12" cy="-12" r="5" fill="#e6c060"/><circle cx="12" cy="-12" r="3" fill="#ffffff" opacity="0.5"/><circle cx="-12" cy="14" r="9" fill="#2a4a2a" stroke="#3a6a3a" strokeWidth="1.5"/><rect x="-16" y="12" width="8" height="4" rx="1" fill="#80c060"/><rect x="-14" y="8" width="4" height="12" rx="1" fill="#80c060"/></>,
  addvinc:<><rect x="-14" y="-8" width="14" height="14" rx="7" fill="none" stroke="#c8a042" strokeWidth="4"/><circle cx="6" cy="0" r="5" fill="#5a1a8a" stroke="#7a3abc" strokeWidth="1.5"/><circle cx="-2" cy="-2" r="1.5" fill="#ffffff" opacity="0.35"/><circle cx="14" cy="14" r="9" fill="#2a4a2a" stroke="#3a6a3a" strokeWidth="1.5"/><rect x="10" y="12" width="8" height="4" rx="1" fill="#80c060"/><rect x="12" y="8" width="4" height="12" rx="1" fill="#80c060"/></>,
  addmarco:<><rect x="-12" y="-22" width="3" height="44" rx="1" fill="#8a6020"/><polygon points="-9,-22 18,-14 -9,-6" fill="#c8a042"/><polygon points="-9,-20 16,-13 -9,-7" fill="#e6c060" opacity="0.5"/><ellipse cx="-10" cy="22" rx="10" ry="3" fill="#5a4010" opacity="0.7"/><circle cx="14" cy="14" r="9" fill="#2a4a2a" stroke="#3a6a3a" strokeWidth="1.5"/><rect x="10" y="12" width="8" height="4" rx="1" fill="#80c060"/><rect x="12" y="8" width="4" height="12" rx="1" fill="#80c060"/></>,
  distxp:<><circle cx="-12" cy="-6" r="8" fill="#8a6020"/><circle cx="-12" cy="-6" r="7" fill="#c8a042"/><circle cx="-12" cy="-6" r="5" fill="#e6c060"/><circle cx="12" cy="-6" r="8" fill="#8a6020"/><circle cx="12" cy="-6" r="7" fill="#c8a042"/><circle cx="12" cy="-6" r="5" fill="#e6c060"/><line x1="-4" y1="10" x2="4" y2="10" stroke="#c8a042" strokeWidth="2.5"/><polygon points="-4,10 -10,6 -10,14" fill="#c8a042"/><polygon points="4,10 10,6 10,14" fill="#c8a042"/></>,
  copiarlink:<><path d="M-4,-18 Q-16,-18 -16,-8 Q-16,0 -8,2 L0,2" fill="none" stroke="#5a7aaa" strokeWidth="5" strokeLinecap="round"/><path d="M-4,-18 Q-14,-18 -14,-8 Q-14,0 -6,2 L0,2" fill="none" stroke="#8aaaea" strokeWidth="2" strokeLinecap="round" opacity="0.4"/><path d="M4,-2 Q16,-2 16,8 Q16,18 8,18 L0,18" fill="none" stroke="#c8a042" strokeWidth="5" strokeLinecap="round"/><path d="M4,-2 Q14,-2 14,8 Q14,16 6,16 L0,16" fill="none" stroke="#e6c060" strokeWidth="2" strokeLinecap="round" opacity="0.4"/><rect x="-3" y="-2" width="6" height="4" rx="1" fill="#7a9aca"/><rect x="14" y="-22" width="10" height="10" rx="2" fill="none" stroke="#c8a042" strokeWidth="1.5"/><rect x="10" y="-18" width="10" height="10" rx="2" fill="#1a1208" stroke="#c8a042" strokeWidth="1.5"/></>,
  upload:<><rect x="-18" y="4" width="36" height="18" rx="2" fill="#2a3a4a"/><rect x="-18" y="4" width="36" height="3" fill="#3a5a6a"/><polygon points="0,-20 12,-6 5,-6 5,4 -5,4 -5,-6 -12,-6" fill="#5a7aaa"/><polygon points="0,-18 10,-6 5,-6 5,2 -5,2 -5,-6 -10,-6" fill="#8aaaca"/><polygon points="0,-20 12,-6 5,-6 5,-12" fill="#aacaea" opacity="0.3"/><line x1="-14" y1="4" x2="14" y2="4" stroke="#5a7aaa" strokeWidth="1.5" strokeDasharray="3,2"/></>,
  logout:<><rect x="-18" y="-22" width="28" height="44" rx="2" fill="#3a2810"/><rect x="-18" y="-22" width="28" height="3" fill="#5a3a18"/><rect x="-18" y="-22" width="3" height="44" fill="#2a1808"/><circle cx="4" cy="2" r="3" fill="#c8a042"/><circle cx="4" cy="2" r="2" fill="#e6c060"/><polygon points="20,0 8,-10 8,-4 -2,-4 -2,4 8,4 8,10" fill="#c02020"/><polygon points="18,0 8,-8 8,-4 0,-4 0,2 8,2 8,8" fill="#e05050"/></>,
  avatar:<><circle cx="-4" cy="-2" r="16" fill="#2a3a5a"/><circle cx="-4" cy="-2" r="15" fill="#3a4a6a"/><circle cx="-4" cy="-8" r="6" fill="#5a7aaa"/><path d="M-18,14 Q-18,4 -4,4 Q10,4 10,14" fill="#5a7aaa"/><polygon points="10,-22 18,-14 8,6 0,8" fill="#c8a042"/><polygon points="10,-22 18,-14 14,-8 8,-16" fill="#e6c060"/><polygon points="0,8 8,6 4,12" fill="#d4c49a"/><rect x="-2" y="8" width="3" height="4" rx="1" fill="#c02020" transform="rotate(-45 0 8)"/></>,
  criarmesa:<><rect x="-18" y="-6" width="10" height="24" fill="#4a5a6a"/><rect x="-20" y="-14" width="14" height="10" rx="1" fill="#3a4a5a"/><rect x="-20" y="-18" width="3" height="6" fill="#3a4a5a"/><rect x="-15" y="-18" width="3" height="6" fill="#3a4a5a"/><rect x="-10" y="-18" width="3" height="6" fill="#3a4a5a"/><path d="M-8,18 L-8,8 Q-8,2 -4,2 Q0,2 0,8 L0,18" fill="#1a2a3a"/><circle cx="12" cy="6" r="12" fill="#2a4a2a" stroke="#3a6a3a" strokeWidth="1.5"/><rect x="8" y="4" width="8" height="4" rx="1" fill="#80c060"/><rect x="10" y="0" width="4" height="12" rx="1" fill="#80c060"/></>,
  enviar:<><rect x="-18" y="-10" width="36" height="26" rx="2" fill="#4a5a6a"/><rect x="-18" y="-10" width="36" height="3" fill="#6a7a8a"/><polygon points="-18,-10 0,6 18,-10" fill="none" stroke="#8aaaca" strokeWidth="1.5"/><polygon points="-18,-10 -18,4 0,6 18,4 18,-10 0,4" fill="#3a4a5a"/><polygon points="0,-22 12,-14 5,-14 5,-10 -5,-10 -5,-14 -12,-14" fill="#c8a042"/><polygon points="0,-20 10,-13 5,-13 5,-10 -5,-10 -5,-13 -10,-13" fill="#e6c060"/></>,
  menumob:<><rect x="-18" y="-10" width="36" height="6" rx="3" fill="#c8a042"/><rect x="-18" y="-10" width="36" height="2" fill="#e6c060"/><rect x="-18" y="2" width="36" height="6" rx="3" fill="#c8a042"/><rect x="-18" y="2" width="36" height="2" fill="#e6c060"/><rect x="-18" y="-22" width="36" height="6" rx="3" fill="#c8a042"/><rect x="-18" y="-22" width="36" height="2" fill="#e6c060"/><rect x="-10" y="12" width="20" height="10" rx="5" fill="none" stroke="#5a7aaa" strokeWidth="1.5"/><circle cx="0" cy="17" r="2" fill="#5a7aaa"/></>,
  // Categorias de mesa (Grupo 6)
  cat_fantasia:<><circle cx="12" cy="-14" r="8" fill="#2a3a5a"/><circle cx="15" cy="-16" r="6" fill="#0f0a04"/><rect x="-20" y="2" width="40" height="22" fill="#3a3a4a"/><rect x="-20" y="2" width="40" height="2" fill="#5a5a6a"/><rect x="-22" y="-10" width="12" height="14" fill="#2a2a3a"/><rect x="10" y="-10" width="12" height="14" fill="#2a2a3a"/><rect x="-22" y="-16" width="3" height="8" fill="#2a2a3a"/><rect x="-17" y="-16" width="3" height="8" fill="#2a2a3a"/><rect x="-12" y="-16" width="3" height="8" fill="#2a2a3a"/><rect x="10" y="-16" width="3" height="8" fill="#2a2a3a"/><rect x="15" y="-16" width="3" height="8" fill="#2a2a3a"/><rect x="20" y="-16" width="3" height="8" fill="#2a2a3a"/><path d="M-5,24 L-5,10 Q-5,4 0,4 Q5,4 5,10 L5,24" fill="#1a1a2a"/><rect x="-18" y="-4" width="6" height="6" rx="1" fill="#c8a042" opacity="0.5"/><rect x="12" y="-4" width="6" height="6" rx="1" fill="#c8a042" opacity="0.5"/></>,
  cat_scifi:<><circle cx="-18" cy="-18" r="1" fill="#d4c49a" opacity="0.6"/><circle cx="16" cy="-14" r="1" fill="#d4c49a" opacity="0.5"/><circle cx="-8" cy="-22" r="1" fill="#d4c49a" opacity="0.4"/><circle cx="20" cy="-22" r="1" fill="#d4c49a" opacity="0.5"/><ellipse cx="0" cy="-2" rx="16" ry="7" fill="#4a5a6a"/><ellipse cx="0" cy="-2" rx="14" ry="5" fill="#5a6a7a"/><ellipse cx="0" cy="-6" rx="8" ry="6" fill="#3a4a5a"/><ellipse cx="0" cy="-6" rx="6" ry="4" fill="#1a2a4a" stroke="#5a7aaa" strokeWidth="1"/><circle cx="-2" cy="-8" r="2" fill="#8aaaca" opacity="0.4"/><polygon points="-16,-4 -26,12 -10,8" fill="#3a4a5a"/><polygon points="16,-4 26,12 10,8" fill="#3a4a5a"/><polygon points="-16,-3 -24,10 -12,7" fill="#4a5a6a" opacity="0.5"/><polygon points="16,-3 24,10 12,7" fill="#4a5a6a" opacity="0.5"/><ellipse cx="-18" cy="12" rx="5" ry="3" fill="#c8a042" opacity="0.8"/><ellipse cx="18" cy="12" rx="5" ry="3" fill="#c8a042" opacity="0.8"/><ellipse cx="-18" cy="14" rx="4" ry="4" fill="#e6c060" opacity="0.5"/><ellipse cx="18" cy="14" rx="4" ry="4" fill="#e6c060" opacity="0.5"/></>,
  cat_horror:<><circle cx="14" cy="-16" r="7" fill="#3a1010"/><circle cx="14" cy="-16" r="5" fill="#6a1a1a"/><rect x="-18" y="2" width="36" height="22" fill="#2a1a1a"/><polygon points="-22,2 0,-18 22,2" fill="#1a1010"/><polygon points="-20,2 0,-16 20,2" fill="none" stroke="#3a2020" strokeWidth="1.5"/><rect x="-4" y="-24" width="8" height="10" fill="#1a1010"/><polygon points="-6,-24 0,-30 6,-24" fill="#1a1010"/><rect x="-12" y="6" width="8" height="8" rx="1" fill="#6a1a1a" opacity="0.8"/><rect x="4" y="6" width="8" height="8" rx="1" fill="#6a1a1a" opacity="0.8"/><rect x="-2" y="-8" width="4" height="6" rx="1" fill="#6a1a1a" opacity="0.6"/><path d="M-4,24 L-4,14 Q-4,10 0,10 Q4,10 4,14 L4,24" fill="#1a0808"/><path d="M-2,-20 Q-8,-26 -12,-22 Q-8,-18 -2,-20" fill="#1a1010"/><path d="M2,-20 Q8,-26 12,-22 Q8,-18 2,-20" fill="#1a1010"/></>,
  cat_invest:<><circle cx="-2" cy="-4" r="16" fill="#1a2a3a" stroke="#5a7aaa" strokeWidth="3.5"/><circle cx="-2" cy="-4" r="11" fill="#0f1a28" stroke="#8aaaca" strokeWidth="1" opacity="0.4"/><path d="M-14,-4 Q-2,-14 10,-4 Q-2,6 -14,-4 Z" fill="#2a3a4a"/><circle cx="-2" cy="-4" r="5" fill="#c8a042"/><circle cx="-2" cy="-4" r="3" fill="#e6c060"/><circle cx="-2" cy="-4" r="1.5" fill="#1a1208"/><circle cx="-4" cy="-6" r="1" fill="#ffffff" opacity="0.5"/><rect x="11" y="10" width="16" height="5" rx="2" fill="#7a4e28" transform="rotate(45 11 10)"/></>,
  cat_posap:<><rect x="-22" y="8" width="44" height="16" fill="#2a1a08"/><rect x="-22" y="8" width="44" height="2" fill="#3a2810"/><polyline points="-20,10 -14,16 -6,12 2,18 10,14 18,20 22,16" fill="none" stroke="#1a1208" strokeWidth="1.5"/><circle cx="0" cy="-6" r="14" fill="#2a2010"/><circle cx="0" cy="-6" r="12" fill="none" stroke="#8a8020" strokeWidth="1"/><circle cx="0" cy="-6" r="4" fill="#8a8020"/><circle cx="0" cy="-6" r="3" fill="#c8c030"/><path d="M0,-6 L-10,-18 A12,12 0 0,1 10,-18 Z" fill="#8a8020"/><path d="M0,-6 L12,4 A12,12 0 0,1 -2,8 Z" fill="#8a8020"/><path d="M0,-6 L-10,4 A12,12 0 0,1 -12,-16 Z" fill="#8a8020"/><circle cx="0" cy="-6" r="2" fill="#e6e040"/></>,
  cat_historico:<><rect x="-18" y="-22" width="10" height="44" fill="#7a7060"/><rect x="-18" y="-22" width="10" height="3" fill="#9a9070"/><rect x="-20" y="-24" width="14" height="4" rx="1" fill="#8a8068"/><rect x="-20" y="18" width="14" height="4" rx="1" fill="#8a8068"/><rect x="-16" y="-18" width="2" height="38" fill="#6a6050" opacity="0.4"/><rect x="-12" y="-18" width="2" height="38" fill="#6a6050" opacity="0.4"/><rect x="-10" y="-18" width="2" height="38" fill="#6a6050" opacity="0.4"/><rect x="-1" y="-20" width="5" height="32" fill="#b8b0a0"/><rect x="-1" y="-20" width="2" height="32" fill="#d8d0c0" opacity="0.5"/><rect x="-6" y="12" width="14" height="4" rx="1" fill="#c8a042"/><rect x="-6" y="12" width="14" height="1" fill="#e6c060"/><rect x="0" y="16" width="4" height="8" rx="1" fill="#5c3a1a"/><rect x="-2" y="24" width="8" height="4" rx="2" fill="#c8a042"/></>,
  cat_steampunk:<><circle cx="0" cy="2" r="16" fill="#5a4a30"/><circle cx="0" cy="2" r="14" fill="#7a6040"/><circle cx="0" cy="2" r="8" fill="#1a1208"/><circle cx="0" cy="2" r="6" fill="#2a2010"/><rect x="-3" y="-16" width="6" height="5" rx="1" fill="#6a5030" transform="rotate(0 0 2)"/><rect x="-3" y="-16" width="6" height="5" rx="1" fill="#6a5030" transform="rotate(45 0 2)"/><rect x="-3" y="-16" width="6" height="5" rx="1" fill="#6a5030" transform="rotate(90 0 2)"/><rect x="-3" y="-16" width="6" height="5" rx="1" fill="#6a5030" transform="rotate(135 0 2)"/><rect x="-3" y="-16" width="6" height="5" rx="1" fill="#6a5030" transform="rotate(180 0 2)"/><rect x="-3" y="-16" width="6" height="5" rx="1" fill="#6a5030" transform="rotate(225 0 2)"/><rect x="-3" y="-16" width="6" height="5" rx="1" fill="#6a5030" transform="rotate(270 0 2)"/><rect x="-3" y="-16" width="6" height="5" rx="1" fill="#6a5030" transform="rotate(315 0 2)"/><circle cx="0" cy="2" r="3" fill="#c8a042"/><path d="M10,-14 Q14,-20 10,-24" fill="none" stroke="#8a8a8a" strokeWidth="2.5" strokeLinecap="round" opacity="0.7"/><path d="M16,-8 Q20,-14 16,-18" fill="none" stroke="#8a8a8a" strokeWidth="2" strokeLinecap="round" opacity="0.5"/></>,
  cat_outro:<><polygon points="0,-22 20,6 -20,6" fill="#3a2a5a"/><polygon points="0,-22 20,6 0,22 -20,6" fill="#2a1a4a"/><polygon points="0,-20 18,5 0,20 -18,5" fill="none" stroke="#7a5aaa" strokeWidth="1.5"/><polygon points="0,-22 20,6 -20,6" fill="none" stroke="#9a7aca" strokeWidth="1"/><polygon points="0,-18 14,4 -14,4" fill="#5a3a8a" opacity="0.4"/><text x="0" y="1" fontFamily="monospace" fontSize="9" fill="#c8a042" textAnchor="middle" fontWeight="bold">20</text><circle cx="-4" cy="-14" r="2" fill="#ffffff" opacity="0.2"/></>,
  // Ícones de sistema (Grupo 7)
  sistema_yze:<><circle cx="-14" cy="-2" r="10" fill="#4a5a3a"/><circle cx="-14" cy="-2" r="8" fill="#5a6a4a"/><circle cx="-14" cy="-2" r="4" fill="#1a1208"/><circle cx="-14" cy="-2" r="3" fill="#2a2818"/><rect x="-16" y="-14" width="4" height="4" rx="1" fill="#5a6a4a" transform="rotate(0 -14 -2)"/><rect x="-16" y="-14" width="4" height="4" rx="1" fill="#5a6a4a" transform="rotate(60 -14 -2)"/><rect x="-16" y="-14" width="4" height="4" rx="1" fill="#5a6a4a" transform="rotate(120 -14 -2)"/><rect x="-16" y="-14" width="4" height="4" rx="1" fill="#5a6a4a" transform="rotate(180 -14 -2)"/><rect x="-16" y="-14" width="4" height="4" rx="1" fill="#5a6a4a" transform="rotate(240 -14 -2)"/><rect x="-16" y="-14" width="4" height="4" rx="1" fill="#5a6a4a" transform="rotate(300 -14 -2)"/><circle cx="-14" cy="-2" r="2" fill="#c8a042"/><rect x="4" y="-16" width="22" height="22" rx="3" fill="#3a4a5a"/><rect x="4" y="-16" width="22" height="3" fill="#5a6a7a"/><rect x="4" y="-16" width="3" height="22" fill="#2a3a4a"/><rect x="4" y="-16" width="22" height="22" rx="3" fill="none" stroke="#8aaaca" strokeWidth="1.2"/><circle cx="10" cy="-10" r="2.5" fill="#c8a042"/><circle cx="10" cy="-2" r="2.5" fill="#c8a042"/><circle cx="10" cy="6" r="2.5" fill="#c8a042"/><circle cx="20" cy="-10" r="2.5" fill="#c8a042"/><circle cx="20" cy="-2" r="2.5" fill="#c8a042"/><circle cx="20" cy="6" r="2.5" fill="#c8a042"/><path d="M-4,10 Q0,16 4,10" fill="none" stroke="#80c060" strokeWidth="2" strokeLinecap="round"/><polygon points="-4,10 -8,14 0,14" fill="#80c060"/></>,
  sistema_vaesen:<><ellipse cx="0" cy="14" rx="30" ry="10" fill="#0a0a18" opacity="0.8"/><polygon points="-28,14 -24,2 -20,14" fill="#0a1020"/><polygon points="-20,14 -16,4 -12,14" fill="#0a1020"/><polygon points="12,14 16,4 20,14" fill="#0a1020"/><polygon points="20,14 24,2 28,14" fill="#0a1020"/><path d="M-24,0 Q0,-16 24,0 Q0,16 -24,0 Z" fill="#1a0a2a"/><path d="M-22,0 Q0,-14 22,0 Q0,14 -22,0 Z" fill="#2a0a4a" stroke="#5a2a8a" strokeWidth="1.5"/><circle cx="0" cy="0" r="10" fill="#3a0a5a"/><circle cx="0" cy="0" r="8" fill="#5a1a8a"/><ellipse cx="0" cy="0" rx="3" ry="8" fill="#0a0010"/><circle cx="-3" cy="-3" r="2" fill="#ffffff" opacity="0.4"/><text x="-20" y="-8" fontFamily="monospace" fontSize="8" fill="#5a7aaa" opacity="0.7">ᚱ</text><text x="14" y="-8" fontFamily="monospace" fontSize="8" fill="#5a7aaa" opacity="0.7">ᚢ</text><text x="-22" y="10" fontFamily="monospace" fontSize="8" fill="#5a7aaa" opacity="0.5">ᚾ</text><text x="16" y="10" fontFamily="monospace" fontSize="8" fill="#5a7aaa" opacity="0.5">ᛟ</text></>,
  // Conquistas narrativas (Grupo 8/8b)
  badge_sobrev:<><path d="M0,18 L-18,-4 A10,10 0 0,1 0,-2 A10,10 0 0,1 18,-4 Z" fill="#8b1a1a"/><path d="M0,16 L-16,-3 A8,8 0 0,1 0,-1 A8,8 0 0,1 16,-3 Z" fill="#c02020"/><line x1="-2" y1="-4" x2="4" y2="12" stroke="#d4c49a" strokeWidth="2" strokeLinecap="round"/><line x1="-4" y1="-1" x2="-1" y2="-1" stroke="#d4c49a" strokeWidth="1.5" transform="rotate(-30 -2 -1)"/><line x1="-4" y1="4" x2="-1" y2="4" stroke="#d4c49a" strokeWidth="1.5" transform="rotate(-30 -2 4)"/><line x1="0" y1="9" x2="3" y2="9" stroke="#d4c49a" strokeWidth="1.5" transform="rotate(-30 1 9)"/><polygon points="-20,-20 -16,-24 -12,-20 -16,-22 -12,-22" fill="#c8a042" opacity="0.9"/></>,
  badge_sacr:<><rect x="-18" y="10" width="36" height="12" rx="2" fill="#3a3028"/><rect x="-16" y="8" width="32" height="4" rx="1" fill="#4a4038"/><rect x="-18" y="10" width="36" height="2" fill="#5a5048"/><path d="M0,8 Q-6,2 -4,-6 Q-2,-12 0,-14 Q-1,-6 2,-8 Q6,-12 6,-4 Q8,4 4,8 Z" fill="#5a2808" opacity="0.8"/><path d="M0,8 Q-4,4 -2,-2 Q0,-8 0,-10 Q0,-4 2,-6 Q4,-8 4,-2 Q6,4 2,8 Z" fill="#8a3a10"/><path d="M0,8 Q-2,4 0,-2 Q1,-6 0,-8 Q1,-2 2,-4 Q4,-6 2,0 Q3,4 0,8 Z" fill="#c86020" opacity="0.6"/><path d="M-1,-14 Q-4,-20 -1,-24" fill="none" stroke="#5a5050" strokeWidth="2" strokeLinecap="round" opacity="0.6"/><path d="M2,-14 Q5,-19 2,-23" fill="none" stroke="#5a5050" strokeWidth="1.5" strokeLinecap="round" opacity="0.4"/><path d="M-10,-2 Q-14,-8 -10,-12 Q-8,-14 -6,-12 L-4,-8" fill="none" stroke="#d4a870" strokeWidth="3" strokeLinecap="round"/></>,
  badge_romance:<><path d="M10,14 L-2,-2 A7,7 0 0,1 10,0 A7,7 0 0,1 22,-2 Z" fill="#5a1a1a"/><path d="M10,12 L0,-1 A5,5 0 0,1 10,1 A5,5 0 0,1 20,-1 Z" fill="#8b1a1a"/><path d="M-4,16 L-20,-2 A10,10 0 0,1 -4,-1 A10,10 0 0,1 12,-2 Z" fill="#8b1a1a"/><path d="M-4,14 L-18,-1 A8,8 0 0,1 -4,0 A8,8 0 0,1 10,-1 Z" fill="#c02020"/><path d="M-4,14 L-16,-1 A6,6 0 0,1 -4,0" fill="#e03030" opacity="0.4"/><circle cx="-18" cy="-18" r="2" fill="#e6c060" opacity="0.8"/><polygon points="16,-20 18,-24 20,-20 16,-22 20,-22" fill="#c8a042" opacity="0.7"/><circle cx="20" cy="-10" r="1.5" fill="#e6c060" opacity="0.6"/></>,
  badge_traicao:<><circle cx="0" cy="-10" r="8" fill="#3a2a1a"/><path d="M-12,22 Q-12,4 0,4 Q12,4 12,22" fill="#3a2a1a"/><rect x="-2" y="-22" width="4" height="20" fill="#b8b0a0" transform="rotate(15 0 0)"/><rect x="-2" y="-22" width="1" height="20" fill="#d8d0c0" opacity="0.5" transform="rotate(15 0 0)"/><rect x="-6" y="-3" width="10" height="3" rx="1" fill="#c8a042" transform="rotate(15 0 0)"/><rect x="-2" y="0" width="4" height="8" rx="1" fill="#5c3a1a" transform="rotate(15 0 0)"/><circle cx="4" cy="2" r="2.5" fill="#8b1a1a" opacity="0.8"/><circle cx="8" cy="6" r="1.5" fill="#8b1a1a" opacity="0.6"/><circle cx="2" cy="8" r="1" fill="#8b1a1a" opacity="0.5"/></>,
  badge_artepico:<><rect x="-14" y="12" width="28" height="6" rx="2" fill="#7a6020"/><rect x="-14" y="12" width="28" height="2" fill="#9a8030"/><rect x="-6" y="8" width="12" height="6" rx="1" fill="#6a5018"/><circle cx="0" cy="-4" r="16" fill="#1a0a3a"/><circle cx="0" cy="-4" r="15" fill="none" stroke="#7a3abc" strokeWidth="2"/><circle cx="0" cy="-4" r="10" fill="#2a0a5a"/><circle cx="0" cy="-4" r="6" fill="#5a1a9a"/><circle cx="0" cy="-4" r="3" fill="#b060f0"/><circle cx="-2" cy="-6" r="1.5" fill="#ffffff" opacity="0.6"/><line x1="0" y1="-20" x2="0" y2="-14" stroke="#b060f0" strokeWidth="1.5" opacity="0.7"/><line x1="11" y1="-15" x2="7" y2="-11" stroke="#b060f0" strokeWidth="1.5" opacity="0.7"/><line x1="-11" y1="-15" x2="-7" y2="-11" stroke="#b060f0" strokeWidth="1.5" opacity="0.7"/><line x1="15" y1="-4" x2="10" y2="-4" stroke="#b060f0" strokeWidth="1.5" opacity="0.7"/><line x1="-15" y1="-4" x2="-10" y2="-4" stroke="#b060f0" strokeWidth="1.5" opacity="0.7"/></>,
  badge_lenda:<><polygon points="0,-24 20,-14 20,6 0,24 -20,6 -20,-14" fill="#2a3a6a"/><polygon points="0,-22 18,-13 18,5 0,22 -18,5 -18,-13" fill="#3a4a7a"/><polygon points="0,-22 18,-13 18,5 0,22 -18,5 -18,-13" fill="none" stroke="#6a8ada" strokeWidth="1" opacity="0.4"/><polygon points="0,-14 2,-8 8,-8 3,-4 5,2 0,-2 -5,2 -3,-4 -8,-8 -2,-8" fill="#c8a042"/><polygon points="-10,4 -8,0 -5,0 -7,2 -6,6 -10,4 -14,6 -13,2 -15,0 -12,0" fill="#c8a042"/><polygon points="10,4 12,0 15,0 13,2 14,6 10,4 6,6 7,2 5,0 8,0" fill="#c8a042"/><polygon points="0,-24 20,-14 20,6 0,24 -20,6 -20,-14" fill="none" stroke="#c8a042" strokeWidth="2"/></>,
  badge_5ep:<><rect x="-18" y="12" width="24" height="8" rx="4" fill="#7a5010" opacity="0.5"/><rect x="-18" y="6" width="24" height="8" rx="4" fill="#8a6020" opacity="0.6"/><rect x="-18" y="0" width="24" height="8" rx="4" fill="#9a7030"/><rect x="-18" y="-6" width="24" height="8" rx="4" fill="#a88030"/><rect x="-18" y="-12" width="24" height="8" rx="4" fill="#c8a042"/><rect x="-18" y="-12" width="24" height="2" fill="#e6c060"/><circle cx="14" cy="2" r="12" fill="#2a3a2a" stroke="#4a6a3a" strokeWidth="1.5"/><text x="14" y="7" fontFamily="monospace" fontSize="14" fill="#80c060" textAnchor="middle" fontWeight="bold">5</text></>,
  badge_npc:<><ellipse cx="0" cy="4" rx="16" ry="18" fill="#3a2a5a"/><ellipse cx="0" cy="4" rx="14" ry="16" fill="#4a3a6a"/><ellipse cx="0" cy="4" rx="14" ry="16" fill="none" stroke="#c8a042" strokeWidth="1.5"/><ellipse cx="-6" cy="0" rx="4" ry="5" fill="#1a0a2a"/><ellipse cx="6" cy="0" rx="4" ry="5" fill="#1a0a2a"/><ellipse cx="-6" cy="0" rx="2.5" ry="3.5" fill="#b060f0" opacity="0.7"/><ellipse cx="6" cy="0" rx="2.5" ry="3.5" fill="#b060f0" opacity="0.7"/><path d="M-6,10 Q0,14 6,10" fill="none" stroke="#c8a042" strokeWidth="2" strokeLinecap="round"/><polygon points="-14,-12 -10,-20 -6,-14" fill="#c8a042"/><polygon points="-4,-16 0,-24 4,-16" fill="#c8a042"/><polygon points="6,-14 10,-20 14,-12" fill="#c8a042"/><rect x="-14" y="-12" width="28" height="6" fill="#c8a042"/><rect x="-14" y="-12" width="28" height="1" fill="#e6c060"/><circle cx="-8" cy="-10" r="2" fill="#8b1a1a"/><circle cx="0" cy="-10" r="2" fill="#3a6a3a"/><circle cx="8" cy="-10" r="2" fill="#3a5aaa"/></>,
  // ── VAESEN Blocos específicos ────────────────────────────────────────────
  vconds_fis:<><rect x="-22" y="-8" width="10" height="14" rx="2" fill="#3a1010"/><rect x="-22" y="-8" width="10" height="3" fill="#6a2020"/><rect x="-10" y="-8" width="10" height="14" rx="2" fill="#3a1010"/><rect x="-10" y="-8" width="10" height="3" fill="#6a2020"/><rect x="2" y="-8" width="10" height="14" rx="2" fill="#3a1010"/><rect x="2" y="-8" width="10" height="3" fill="#6a2020"/><rect x="14" y="-8" width="10" height="14" rx="2" fill="#3a1010"/><rect x="14" y="-8" width="10" height="3" fill="#6a2020"/><path d="M0,10 L-14,-4 A8,8 0 0,1 0,-2 A8,8 0 0,1 14,-4 Z" fill="#6a1010"/><polyline points="-2,-2 1,4 5,-2" fill="none" stroke="#ff4040" strokeWidth="1.5" strokeLinecap="round"/></>,
  vconds_men:<><rect x="-22" y="-8" width="10" height="14" rx="2" fill="#1a0a2a" stroke="#5a2a8a" strokeWidth="1.5"/><rect x="-10" y="-8" width="10" height="14" rx="2" fill="#1a0a2a" stroke="#5a2a8a" strokeWidth="1.5"/><rect x="2" y="-8" width="10" height="14" rx="2" fill="#1a0a2a" stroke="#5a2a8a" strokeWidth="1.5"/><rect x="14" y="-8" width="10" height="14" rx="2" fill="#1a0a2a" stroke="#5a2a8a" strokeWidth="1.5"/><path d="M-8,-8 Q-4,-16 0,-8 Q4,-16 8,-8" fill="none" stroke="#b060f0" strokeWidth="2" strokeLinecap="round"/><circle cx="0" cy="4" r="4" fill="#5a1a8a"/><circle cx="-1" cy="3" r="1.5" fill="#ffffff" opacity="0.4"/></>,
  vrecursos:<><ellipse cx="-8" cy="8" rx="10" ry="3" fill="#7a5010"/><rect x="-18" y="-6" width="20" height="14" fill="#c8a042"/><rect x="-18" y="-6" width="20" height="2" fill="#e6c060"/><ellipse cx="-8" cy="-6" rx="10" ry="3" fill="#e6c060"/><ellipse cx="10" cy="12" rx="8" ry="2.5" fill="#7a5010"/><rect x="2" y="0" width="16" height="12" fill="#c8a042"/><rect x="2" y="0" width="16" height="2" fill="#e6c060"/><ellipse cx="10" cy="0" rx="8" ry="2.5" fill="#e6c060"/></>,
  vsouvenir:<><rect x="-14" y="-22" width="28" height="6" rx="1" fill="#c8a042"/><rect x="-14" y="-22" width="28" height="1" fill="#e6c060"/><rect x="-14" y="16" width="28" height="6" rx="1" fill="#c8a042"/><polygon points="-12,-16 12,-16 4,0 12,16 -12,16 -4,0" fill="#1a2a4a"/><polygon points="-12,-16 12,-16 4,0 12,16 -12,16 -4,0" fill="none" stroke="#5a7aaa" strokeWidth="1.5"/><polygon points="-10,-14 10,-14 3,-3 -3,-3" fill="#f0a020" opacity="0.9"/><polygon points="-3,2 3,2 10,14 -10,14" fill="#f0a020" opacity="0.5"/><rect x="-1" y="-3" width="2" height="6" fill="#f0c040" opacity="0.8"/></>,
  vdefeitos:<><path d="M-22,0 Q0,-14 22,0 Q0,14 -22,0 Z" fill="#2a0a4a" stroke="#5a2a8a" strokeWidth="1.5"/><circle cx="0" cy="0" r="8" fill="#c8a042"/><circle cx="0" cy="0" r="6" fill="#e6b820"/><ellipse cx="0" cy="0" rx="2" ry="6" fill="#1a0a00"/><line x1="-16" y1="-10" x2="16" y2="10" stroke="#c02020" strokeWidth="1.5" opacity="0.6"/><line x1="16" y1="-10" x2="-16" y2="10" stroke="#c02020" strokeWidth="1.5" opacity="0.6"/></>,
  // ── VAESEN Atributos ─────────────────────────────────────────────────────
  vattr_fisico:<><path d="M-14,20 Q-16,8 -10,-4 Q-4,-14 2,-16 Q10,-18 16,-10 Q20,0 14,8 Q8,14 2,14 Q-4,14 -4,20" fill="#d4a870"/><ellipse cx="8" cy="-2" rx="8" ry="10" fill="#e8c090"/><ellipse cx="8" cy="-2" rx="6" ry="8" fill="#f0c8a0" opacity="0.5"/><path d="M2,-10 Q8,-14 14,-8" fill="none" stroke="#b08050" strokeWidth="1.5" opacity="0.6"/></>,
  vattr_precisao:<><path d="M-22,0 Q0,-14 22,0 Q0,14 -22,0 Z" fill="#1a2a3a"/><path d="M-20,0 Q0,-12 20,0 Q0,12 -20,0 Z" fill="#2a3a4a" stroke="#4a6a8a" strokeWidth="1"/><circle cx="0" cy="0" r="8" fill="#c8a042"/><circle cx="0" cy="0" r="6" fill="#e6c060"/><circle cx="0" cy="0" r="2.5" fill="#1a1208"/><circle cx="-3" cy="-3" r="1.5" fill="#ffffff" opacity="0.5"/></>,
  vattr_logica:<><ellipse cx="0" cy="-2" rx="14" ry="16" fill="#2a2010"/><ellipse cx="0" cy="-2" rx="12" ry="14" fill="#3a3018"/><ellipse cx="0" cy="-2" rx="12" ry="14" fill="none" stroke="#8a8020" strokeWidth="1.5"/><line x1="0" y1="-14" x2="0" y2="-10" stroke="#e6e040" strokeWidth="1.5"/><line x1="8" y1="-10" x2="6" y2="-6" stroke="#e6e040" strokeWidth="1.5"/><line x1="-8" y1="-10" x2="-6" y2="-6" stroke="#e6e040" strokeWidth="1.5"/><rect x="-8" y="14" width="16" height="4" rx="2" fill="#5a5030"/></>,
  vattr_empatia:<><path d="M-14,22 Q-16,10 -14,0 Q-12,-8 -10,-10 L-10,4 Q-8,-14 -6,-16 L-6,2 Q-4,-16 -2,-18 L-2,0 Q0,-18 2,-18 L2,0 Q4,-16 6,-14 L6,-2 Q8,-4 10,0 Q12,8 10,22 Z" fill="#d4a870"/><path d="M-2,16 L-10,8 A5,5 0 0,1 -2,10 A5,5 0 0,1 6,8 Z" fill="#c02020"/><path d="M-2,14 L-8,8 A3,3 0 0,1 -2,10 A3,3 0 0,1 4,8 Z" fill="#e03030"/></>,
  // ── VAESEN Faixas etárias ────────────────────────────────────────────────
  vidade_jovem:<><circle cx="0" cy="-4" r="10" fill="#c8a042"/><circle cx="0" cy="-4" r="8" fill="#e6c060"/><rect x="-22" y="-4" width="44" height="10" fill="#1a2a1a"/><rect x="-22" y="-4" width="44" height="2" fill="#2a4a2a"/><rect x="-2" y="-4" width="4" height="12" rx="2" fill="#3a6a2a"/><ellipse cx="-6" cy="0" rx="6" ry="4" fill="#4a8a3a" transform="rotate(-20 -6 0)"/><ellipse cx="6" cy="2" rx="6" ry="4" fill="#4a8a3a" transform="rotate(20 6 2)"/></>,
  vidade_meia:<><rect x="-14" y="-22" width="28" height="6" rx="1" fill="#c8a042"/><rect x="-14" y="16" width="28" height="6" rx="1" fill="#c8a042"/><polygon points="-12,-16 12,-16 4,0 12,16 -12,16 -4,0" fill="#1a2a4a"/><polygon points="-12,-16 12,-16 4,0 12,16 -12,16 -4,0" fill="none" stroke="#5a7aaa" strokeWidth="1.5"/><polygon points="-10,-14 10,-14 2,-6 -2,-6" fill="#f0a020" opacity="0.8"/><polygon points="-2,6 2,6 10,14 -10,14" fill="#f0a020" opacity="0.8"/><line x1="-18" y1="-8" x2="-18" y2="8" stroke="#8a7a50" strokeWidth="1.5" opacity="0.6"/><line x1="18" y1="-8" x2="18" y2="8" stroke="#8a7a50" strokeWidth="1.5" opacity="0.6"/></>,
  vidade_idoso:<><circle cx="0" cy="-10" r="10" fill="#2a2a3a" opacity="0.6"/><circle cx="3" cy="-12" r="8" fill="#0f0a04"/><path d="M-10,4 Q-14,10 -18,16 Q-14,18 -10,14 Q-8,20 -4,22" fill="none" stroke="#5a4020" strokeWidth="3" strokeLinecap="round"/><path d="M0,4 Q0,12 0,22" fill="none" stroke="#4a3018" strokeWidth="3" strokeLinecap="round"/><path d="M10,4 Q14,10 18,16 Q14,18 10,14 Q8,20 4,22" fill="none" stroke="#5a4020" strokeWidth="3" strokeLinecap="round"/><rect x="-4" y="2" width="8" height="6" rx="2" fill="#5a4020"/></>,
  // ── VAESEN Arquétipos ────────────────────────────────────────────────────
  varch_andarilho:<><rect x="8" y="-24" width="4" height="44" rx="2" fill="#7a4e28"/><ellipse cx="10" cy="-22" rx="5" ry="4" fill="#5a3818"/><rect x="-14" y="10" width="12" height="10" rx="2" fill="#3a2010"/><rect x="-14" y="10" width="12" height="2" fill="#5a3018"/><path d="M-14,20 Q-18,22 -18,24 L-2,24 L-2,20" fill="#2a1808"/><rect x="-4" y="14" width="12" height="6" rx="2" fill="#3a2010"/><path d="M-4,20 Q-8,22 -8,24 L8,24 L8,20" fill="#2a1808"/></>,
  varch_academica:<><circle cx="-7" cy="-14" r="7" fill="none" stroke="#c8a042" strokeWidth="2"/><circle cx="7" cy="-14" r="7" fill="none" stroke="#c8a042" strokeWidth="2"/><line x1="-14" y1="-14" x2="-20" y2="-10" stroke="#c8a042" strokeWidth="1.5" strokeLinecap="round"/><line x1="14" y1="-14" x2="20" y2="-10" stroke="#c8a042" strokeWidth="1.5" strokeLinecap="round"/><circle cx="-7" cy="-14" r="5" fill="#1a2a3a" opacity="0.6"/><circle cx="7" cy="-14" r="5" fill="#1a2a3a" opacity="0.6"/><rect x="-18" y="8" width="30" height="14" rx="1" fill="#5a2808"/><rect x="-16" y="2" width="26" height="8" rx="1" fill="#2a4a2a"/><rect x="-14" y="-4" width="22" height="8" rx="1" fill="#3a2a5a"/></>,
  varch_cacadora:<><path d="M-14,-22 Q-26,0 -14,22" fill="none" stroke="#8a6020" strokeWidth="4" strokeLinecap="round"/><line x1="-14" y1="-22" x2="-14" y2="22" stroke="#d4c49a" strokeWidth="1.5"/><rect x="-12" y="-2" width="30" height="3" rx="1" fill="#a08050"/><polygon points="18,-4 26,0 18,4" fill="#b8b0a0"/><polygon points="-12,-4 -18,-8 -14,-2" fill="#c02020"/><polygon points="-12,4 -18,8 -14,2" fill="#c02020"/><line x1="-14" y1="-22" x2="-8" y2="-1" stroke="#d4c49a" strokeWidth="1.5"/><line x1="-14" y1="22" x2="-8" y2="1" stroke="#d4c49a" strokeWidth="1.5"/></>,
  varch_detetive:<><rect x="-14" y="-14" width="28" height="10" rx="4" fill="#3a3020"/><rect x="-14" y="-14" width="28" height="2" fill="#5a5040"/><ellipse cx="-18" cy="-8" rx="6" ry="3" fill="#3a3020" transform="rotate(-10 -18 -8)"/><ellipse cx="18" cy="-8" rx="6" ry="3" fill="#3a3020" transform="rotate(10 18 -8)"/><circle cx="-4" cy="6" r="12" fill="#1a2a3a" stroke="#5a7aaa" strokeWidth="3.5"/><circle cx="-4" cy="6" r="8" fill="none" stroke="#8aaaca" strokeWidth="1" opacity="0.4"/><rect x="4" y="14" width="14" height="4" rx="2" fill="#7a4e28" transform="rotate(45 4 14)"/></>,
  varch_escritora:<><path d="M10,22 Q-14,-2 -4,-24" fill="none" stroke="#d4c49a" strokeWidth="2" strokeLinecap="round"/><path d="M10,22 Q14,-2 4,-24 Q-4,-16 -4,-24" fill="#d4c49a" opacity="0.4"/><ellipse cx="-10" cy="16" rx="10" ry="6" fill="#2a1a0a"/><ellipse cx="-10" cy="14" rx="9" ry="5" fill="#3a2810"/><ellipse cx="-10" cy="14" rx="9" ry="5" fill="none" stroke="#5a3818" strokeWidth="1.5"/><ellipse cx="-10" cy="12" rx="6" ry="3" fill="#0a0a18" opacity="0.8"/></>,
  varch_medica:<><rect x="-18" y="2" width="28" height="20" rx="3" fill="#2a3a5a"/><rect x="-4" y="-2" width="8" height="6" rx="2" fill="#2a3a5a" stroke="#3a4a6a" strokeWidth="1.5"/><rect x="-5" y="10" width="10" height="4" rx="1" fill="#c02020"/><rect x="-2" y="7" width="4" height="10" rx="1" fill="#c02020"/><rect x="6" y="-24" width="3" height="20" rx="1" fill="#b8b0a0"/><polygon points="6,-4 9,-4 11,2 6,4" fill="#c8c0b0"/><rect x="6" y="-24" width="3" height="6" rx="1" fill="#5a4a2a"/></>,
  varch_ocultista:<><rect x="-18" y="-18" width="28" height="36" rx="2" fill="#1a0a2a"/><rect x="-18" y="-18" width="4" height="36" fill="#b060f0" opacity="0.4"/><polygon points="0,-6 3,2 -5,-2 5,-2 -3,2" fill="none" stroke="#b060f0" strokeWidth="1.2"/><circle cx="0" cy="-2" r="8" fill="none" stroke="#7a3a9a" strokeWidth="1" opacity="0.6"/><rect x="6" y="-2" width="4" height="6" rx="1" fill="#c8a042"/><polygon points="14,-22 18,-14 14,-6 10,-14" fill="#3a0a5a" stroke="#b060f0" strokeWidth="1"/><circle cx="14" cy="-14" r="2" fill="#d090ff" opacity="0.7"/></>,
  varch_oficial:<><path d="M-16,-4 Q-18,-22 0,-24 Q18,-22 16,-4 L14,4 L-14,4 Z" fill="#4a5a3a"/><rect x="-14" y="4" width="28" height="8" rx="2" fill="#3a4a2a"/><rect x="-10" y="8" width="20" height="4" rx="1" fill="#1a2a0a"/><polygon points="-6,-20 -4,-26 -2,-20" fill="#c8a042"/><polygon points="2,-22 4,-28 6,-22" fill="#c8a042"/><polygon points="8,-20 10,-26 12,-20" fill="#c8a042"/><rect x="-6" y="-20" width="18" height="4" fill="#c8a042"/><rect x="-6" y="-6" width="12" height="8" rx="1" fill="#c8a042"/></>,
  varch_pastor:<><rect x="8" y="0" width="4" height="24" rx="2" fill="#7a4e28"/><path d="M10,0 Q10,-14 16,-18 Q22,-20 22,-14 Q22,-8 16,-8" fill="none" stroke="#8a5828" strokeWidth="4" strokeLinecap="round"/><ellipse cx="-8" cy="10" rx="12" ry="8" fill="#d4c49a"/><circle cx="-4" cy="6" r="5" fill="#d4c49a"/><circle cx="-14" cy="6" r="4" fill="#d4c49a"/><circle cx="-8" cy="4" r="5" fill="#d4c49a"/><circle cx="-2" cy="2" r="5" fill="#c8b888"/><circle cx="-1" cy="1" r="1.5" fill="#3a2010"/><rect x="-14" y="18" width="3" height="6" rx="1" fill="#a09060"/><rect x="-8" y="18" width="3" height="6" rx="1" fill="#a09060"/></>,
  varch_servical:<><rect x="-12" y="-4" width="24" height="28" rx="2" fill="#d4d4c4"/><rect x="-12" y="-4" width="24" height="3" fill="#e4e4d4"/><path d="M-8,-4 Q-12,-10 -8,-12 Q-4,-10 -6,-4" fill="#c4c4b4"/><path d="M8,-4 Q12,-10 8,-12 Q4,-10 6,-4" fill="#c4c4b4"/><rect x="-6" y="8" width="12" height="10" rx="2" fill="#c4c4b4"/><ellipse cx="8" cy="-18" rx="16" ry="4" fill="#7a7060"/><ellipse cx="8" cy="-18" rx="14" ry="3" fill="#9a9070"/><rect x="4" y="-22" width="8" height="5" rx="2" fill="#d4c49a"/></>,
  // ── Misc / Sistema ───────────────────────────────────────────────────────
  logo:<><rect x="-22" y="-20" width="8" height="36" rx="2" fill="#c8a042"/><rect x="-22" y="-20" width="8" height="4" fill="#e6c060"/><rect x="-22" y="12" width="28" height="8" rx="2" fill="#c8a042"/><rect x="6" y="-22" width="16" height="16" rx="2" fill="#3a4a5a"/><rect x="6" y="-22" width="16" height="3" fill="#5a6a7a"/><circle cx="10" cy="-17" r="2" fill="#c8a042"/><circle cx="18" cy="-17" r="2" fill="#c8a042"/><circle cx="10" cy="-9" r="2" fill="#c8a042"/><circle cx="18" cy="-9" r="2" fill="#c8a042"/><circle cx="14" cy="-13" r="2" fill="#c8a042"/></>,
  avatar_default:<><circle cx="0" cy="-2" r="20" fill="#2a2a3a"/><circle cx="0" cy="-2" r="19" fill="none" stroke="#4a4a5a" strokeWidth="1.5"/><circle cx="0" cy="-10" r="8" fill="#4a4a5a"/><path d="M-16,20 Q-16,4 0,4 Q16,4 16,20" fill="#4a4a5a"/></>,
  vazio:<><polygon points="-18,2 0,-8 18,2 18,20 -18,20" fill="#2a2010"/><polygon points="-18,2 0,-8 18,2 0,12" fill="#3a3018"/><polygon points="-18,2 0,-8 18,2 18,20 -18,20" fill="none" stroke="#5a5028" strokeWidth="1.5"/><polygon points="-18,-6 0,-18 18,-6 0,6" fill="#1a1808"/><polygon points="-18,-6 0,-18 18,-6 0,6" fill="none" stroke="#5a5028" strokeWidth="1.5"/><circle cx="-6" cy="12" r="1.5" fill="#5a5028" opacity="0.6"/><circle cx="0" cy="12" r="1.5" fill="#5a5028" opacity="0.6"/><circle cx="6" cy="12" r="1.5" fill="#5a5028" opacity="0.6"/></>,
  carregando:<><circle cx="0" cy="0" r="18" fill="none" stroke="#3a3020" strokeWidth="4"/><path d="M0,-18 A18,18 0 0,1 18,0" fill="none" stroke="#c8a042" strokeWidth="4" strokeLinecap="round"/><path d="M18,0 A18,18 0 0,1 0,18" fill="none" stroke="#c8a042" strokeWidth="4" strokeLinecap="round" opacity="0.6"/><path d="M0,18 A18,18 0 0,1 -18,0" fill="none" stroke="#c8a042" strokeWidth="4" strokeLinecap="round" opacity="0.3"/><polygon points="0,-10 8,6 -8,6" fill="#c8a042" opacity="0.5"/><polygon points="0,10 -8,-6 8,-6" fill="#c8a042" opacity="0.5"/></>,
  sucesso:<><polygon points="0,-22 4,-12 14,-18 10,-8 22,-6 14,0 20,10 10,8 10,22 2,14 -6,22 -4,10 -18,12 -10,4 -20,-4 -8,-6 -12,-18 -2,-12" fill="#2a4a2a"/><circle cx="0" cy="0" r="14" fill="#3a6a3a"/><circle cx="0" cy="0" r="13" fill="#4a8a4a"/><polyline points="-8,2 -2,10 10,-8" fill="none" stroke="#c8f0a0" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/></>,
  restrito:<><rect x="-16" y="-2" width="32" height="24" rx="4" fill="#4a3818"/><rect x="-16" y="-2" width="32" height="4" fill="#6a5028"/><path d="M-10,-2 L-10,-12 A10,10 0 0,1 10,-12 L10,-2" fill="none" stroke="#5a4020" strokeWidth="6" strokeLinecap="round"/><circle cx="0" cy="10" r="5" fill="#2a1808"/><rect x="-2" y="12" width="4" height="6" rx="1" fill="#2a1808"/></>,
  link:<><path d="M-8,-18 Q-20,-18 -20,-8 Q-20,2 -12,4 L-4,4" fill="none" stroke="#5a7aaa" strokeWidth="5" strokeLinecap="round"/><path d="M8,18 Q20,18 20,8 Q20,-2 12,-4 L4,-4" fill="none" stroke="#c8a042" strokeWidth="5" strokeLinecap="round"/><circle cx="0" cy="0" r="5" fill="#c8a042"/><circle cx="0" cy="0" r="3" fill="#e6c060"/><polygon points="18,-20 20,-24 22,-20 18,-22 22,-22" fill="#c8a042" opacity="0.8"/></>,
  mestre:<><path d="M-14,-6 Q-16,-20 0,-22 Q16,-20 14,-6 L12,2 L-12,2 Z" fill="#4a5a3a"/><rect x="-14" y="2" width="28" height="8" rx="2" fill="#3a4a2a"/><rect x="-10" y="6" width="20" height="4" rx="1" fill="#1a2a0a"/><polygon points="-6,-20 -4,-26 -2,-20" fill="#c8a042"/><polygon points="2,-22 4,-28 6,-22" fill="#c8a042"/><polygon points="8,-20 10,-26 12,-20" fill="#c8a042"/><rect x="-6" y="-20" width="18" height="4" fill="#c8a042"/><rect x="8" y="-2" width="3" height="16" rx="1" fill="#7a4e28" transform="rotate(20 8 4)"/></>,
  jogador:<><rect x="-18" y="-22" width="28" height="40" rx="2" fill="#3a2a5a"/><rect x="-18" y="-22" width="4" height="40" fill="#2a1a4a"/><circle cx="-2" cy="-12" r="6" fill="#5a4a7a"/><rect x="-12" y="-4" width="20" height="2" fill="#7a6aaa" opacity="0.6"/><rect x="-12" y="2" width="6" height="2" rx="1" fill="#c8a042" opacity="0.7"/><rect x="-12" y="7" width="4" height="2" rx="1" fill="#c8a042" opacity="0.5"/><rect x="10" y="0" width="16" height="16" rx="3" fill="#3a4a5a"/><circle cx="14" cy="4" r="1.8" fill="#c8a042"/><circle cx="22" cy="4" r="1.8" fill="#c8a042"/><circle cx="14" cy="8" r="1.8" fill="#c8a042"/><circle cx="22" cy="8" r="1.8" fill="#c8a042"/><circle cx="14" cy="12" r="1.8" fill="#c8a042"/><circle cx="22" cy="12" r="1.8" fill="#c8a042"/></>,
  aviso:<><polygon points="0,-22 22,20 -22,20" fill="#5a1a08"/><polygon points="0,-20 20,18 -20,18" fill="#8b2a08"/><polygon points="0,-20 20,18 -20,18" fill="none" stroke="#c84020" strokeWidth="1.5"/><rect x="-3" y="-10" width="6" height="12" rx="2" fill="#e6c060"/><circle cx="0" cy="8" r="3" fill="#e6c060"/></>,

};

// Ícone com frame Ligalatica (fundo escuro + borda ouro)
function LigIco({k, sz=32, style={}}){
  const art=LIG_ART[k];
  if(!art) return null;
  return(
    <svg viewBox="-26 -26 52 52" width={sz} height={sz}
      style={{display:'inline-block',verticalAlign:'middle',flexShrink:0,...style}}>
      <rect x="-26" y="-26" width="52" height="52" rx="3" fill="#1a1208" stroke="#3d2608" strokeWidth="2"/>
      <rect x="-25" y="-25" width="50" height="50" rx="2" fill="none" stroke="#c8a042" strokeWidth="0.6" opacity="0.45"/>
      {art}
    </svg>
  );
}

// Helper: render ícone (customizado Ligalatica > Lucide fallback)
function Ico({k, sz=3, color, strokeWidth=1.5, style={}}){
  if(LIG_ART[k]) return <LigIco k={k} sz={sz*8} style={style}/>;
  const LI=ICON_MAP[k];
  if(!LI) return null;
  return <LI size={sz*8} color={color} strokeWidth={strokeWidth}
    style={{display:'inline-block',verticalAlign:'middle',flexShrink:0,...style}}/>;
}
function PI(k,sz=3){return <Ico k={k} sz={sz}/>;}


// Mood icon map (label → IC key)
const MOOD_ICON={
  "Ação":"macao","Drama":"mdrama","Mistério":"mmisterio","Comédia":"mcomedia",
  "Tensão":"mtensao","Tragédia":"mtragedia","Vitória":"mvitoria","Horror":"mhorror",
  "Revelação":"mrevelacao","Romance":"mromance","Exploração":"mexplora","Política":"mpolitica",
};

// Mesa category icon map (v → IC key)
const CAT_ICON={
  "fantasia":"cat_fantasia","sci-fi":"cat_scifi","horror":"cat_horror","investigacao":"cat_invest",
  "pos-apo":"cat_posap","historico":"cat_historico","steampunk":"cat_steampunk","outro":"cat_outro",
};

// Mesa card scene thumbnails (20×12)
const SCENES={
  yze: pp([
    'NNNNNNNNNNNNNNNNNNNN',
    'NS_NNNNNNNNNNNNS_NNN',
    'NNNNNNNNNNNNNNNNNNNN',
    'NNNNNNNNN_NNNNNNNNNN',
    'NNNNNNNN_G_NNNNNNNNN',
    'NNNNNNN_GGG_NNNNNNNN',
    'NNNNNNN_GwG_NNNNNNNN',
    'NNNNNNN_GGG_NNNNNNNN',
    'NNNNNN_GGGGG_NNNNNNN',
    'NNNNNNN_EeE_NNNNNNNN',
    'NNNNS_NNNNNNNNNS_NNN',
    'NNNNNNNNNNNNNNNNNNNN',
  ].join('\n')),
  vaesen: pp([
    'NNNNNNNNNNNNNNNNNNNN',
    'NNNNNMMMMNNNNNNSNNNN',
    'NNNNNMMMMMMNNNNNNNN_',
    'NNNNNMMmwMMNNNNNNNNN',
    'NNNNNNNMMMMNNNNNN_NN',
    'NNNNNNNNNNaaNNNNNNNN',
    'NNNNNNNNNaaaaaNNNNNN',
    'NNNNNNNNNAAAAaNNNNNN',
    'NNNNNNNNNAmAmaNNNNNN',
    'NNNNNNNNNAmAmaNNNNNN',
    'NS_NNNNNNNNNNNNNNS_N',
    'NNNNNNNNNNNNNNNNNNNN',
  ].join('\n')),
  _: pp([
    'NNNNNNNNNNNNNNNNNNNN',
    'NS_NNNNNNNNNNNNS_NNN',
    'NNNNNNNNNNNNNNNNNNNN',
    'NNNNNNNGGNNNNNNNNNN_',
    'NNNNNNNGGGNNNNNNNNNN',
    'NNNNNNNGGGNNNNNNNNN_',
    'NNNNNN_GGGGG_NNNNNNN',
    'NNNNNNN_GwG_NNNNNNNN',
    'NNNNNNN__G__NNNNNNNN',
    'NNNNNNNNNNNNNNNNNNNN',
    'NNNNS_NNNNNNNNNS_NNN',
    'NNNNNNNNNNNNNNNNNNNN',
  ].join('\n')),
};

function Pips({lvl,newLvl}) {
  return <div style={{display:"flex",gap:3}}>{[1,2,3,4,5].map(i=>{const filled=i<=(newLvl??lvl),isNew=newLvl!=null&&i>lvl&&i<=newLvl;return <div key={i} style={{width:10,height:10,borderRadius:2,background:filled?(isNew?C.emerald:C.gold):"rgba(255,255,255,.1)",border:`1.5px solid ${filled?(isNew?C.emerald:C.gold):"rgba(255,255,255,.15)"}`}}/>;})}</div>;
}
function StatusBadge({status}) {
  if(status==="liberada")   return <span style={{...S.pill,background:`${C.emerald}20`,color:C.emerald,border:`1px solid ${C.emerald}40`}}>✓ Ativa</span>;
  if(status==="convidado")  return <span style={{...S.pill,background:`rgba(120,100,200,.15)`,color:"#a090f0",border:`1px solid rgba(120,100,200,.3)`,display:"inline-flex",alignItems:"center",gap:4}}><Ico k="env" sz={2}/> Convidado</span>;
  if(status==="npc")        return <span style={{...S.pill,background:`${C.gold}15`,color:C.gold,border:`1px solid ${C.gold}30`,display:"inline-flex",alignItems:"center",gap:4}}><Ico k="mask_" sz={2}/> NPC</span>;
  return <span style={{...S.pill,background:`${C.amber}15`,color:C.amber,border:`1px solid ${C.amber}30`,display:"inline-flex",alignItems:"center",gap:4}}><Ico k="warn" sz={2}/> Rascunho</span>;
}

// ── ConviteModal ─────────────────────────────────────────────────────────────
function ConviteModal({setModal,onDone,camp}) {
  const [email,setEmail]=useState("");
  const ok=email.includes("@")&&email.includes(".");
  return (
    <div style={{position:"fixed",inset:0,background:"rgba(0,0,0,.7)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:200,padding:16}}>
      <div style={{background:C.nightDark,borderRadius:16,padding:24,width:"100%",maxWidth:380,border:"1px solid rgba(255,255,255,.1)"}}>
        <h2 style={{fontSize:17,fontWeight:700,color:C.parch,margin:"0 0 4px"}}>Convidar jogador</h2>
        <p style={{fontSize:12,color:`${C.parch}40`,marginBottom:18}}>O jogador receberá uma notificação ao entrar no app com este e-mail.</p>
        {camp&&<div style={{...S.card,padding:"8px 12px",marginBottom:16,display:"flex",alignItems:"center",gap:8}}>
          <Ico k="mesa" sz={2}/>
          <span style={{fontSize:12,color:`${C.parch}70`}}>Mesa: <strong style={{color:C.parch}}>{camp.title}</strong></span>
        </div>}
        <label style={S.label}>E-mail do jogador</label>
        <input type="email" style={{...S.input,marginTop:6,marginBottom:20}} value={email}
          onChange={e=>setEmail(e.target.value)} placeholder="jogador@email.com" autoFocus
          onKeyDown={e=>{if(e.key==="Enter"&&ok)onDone(email.trim());if(e.key==="Escape")setModal(null);}}/>
        <div style={{display:"flex",gap:10,justifyContent:"flex-end"}}>
          <button style={S.btnGhost} onClick={()=>setModal(null)}>Cancelar</button>
          <button style={{...S.btnGold,display:"inline-flex",alignItems:"center",gap:6}} disabled={!ok} onClick={()=>onDone(email.trim())}><Ico k="env" sz={2}/> Enviar convite</button>
        </div>
      </div>
    </div>
  );
}

// ── NpcModal ──────────────────────────────────────────────────────────────────
function NpcModal({setModal,onDone,initial=null}) {
  const [d,setD]=useState(initial||{nome:"",papel:"",notas:""});
  const editing=!!initial?.id;
  const ok=d.nome.trim();
  return (
    <div style={{position:"fixed",inset:0,background:"rgba(0,0,0,.7)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:200,padding:16}}>
      <div style={{background:C.nightDark,borderRadius:16,padding:24,width:"100%",maxWidth:420,border:"1px solid rgba(255,255,255,.1)"}}>
        <h2 style={{fontSize:17,fontWeight:700,color:C.parch,margin:"0 0 4px"}}>{editing?"Editar NPC":"Novo NPC"}</h2>
        <p style={{fontSize:12,color:`${C.parch}40`,marginBottom:18}}>Visível apenas para o mestre. Não pontua XP.</p>
        <label style={S.label}>Nome</label>
        <input style={{...S.input,marginTop:6,marginBottom:12}} value={d.nome} autoFocus
          onChange={e=>setD(x=>({...x,nome:e.target.value}))}
          placeholder="Ex: Inspetor Renard"
          onKeyDown={e=>{if(e.key==="Escape")setModal(null);}}/>
        <label style={S.label}>Papel / Função</label>
        <input style={{...S.input,marginTop:6,marginBottom:12}} value={d.papel}
          onChange={e=>setD(x=>({...x,papel:e.target.value}))}
          placeholder="Ex: Delegado local, antagonista"
          onKeyDown={e=>{if(e.key==="Escape")setModal(null);}}/>
        <label style={S.label}>Aparência</label>
        <input style={{...S.input,marginTop:6,marginBottom:12}} value={d.aparencia||""}
          onChange={e=>setD(x=>({...x,aparencia:e.target.value}))}
          placeholder="Como este NPC se parece?"
          onKeyDown={e=>{if(e.key==="Escape")setModal(null);}}/>
        <label style={S.label}>Motivação</label>
        <input style={{...S.input,marginTop:6,marginBottom:12}} value={d.motivacao||""}
          onChange={e=>setD(x=>({...x,motivacao:e.target.value}))}
          placeholder="O que este NPC quer?"
          onKeyDown={e=>{if(e.key==="Escape")setModal(null);}}/>
        <label style={S.label}>Notas / Segredos</label>
        <textarea style={{...S.textarea,height:90,marginTop:6,marginBottom:20}} value={d.notas}
          onChange={e=>setD(x=>({...x,notas:e.target.value}))}
          placeholder="Segredos, relação com os PCs, comportamento..."
          onKeyDown={e=>{if(e.key==="Escape")setModal(null);}}/>
        <div style={{display:"flex",gap:10,justifyContent:"flex-end"}}>
          <button style={S.btnGhost} onClick={()=>setModal(null)}>Cancelar</button>
          <button style={S.btnGold} disabled={!ok} onClick={()=>onDone({...d,id:initial?.id})}>{editing?"Salvar alterações":"Adicionar NPC"}</button>
        </div>
      </div>
    </div>
  );
}

// ── NotificationsPanel ────────────────────────────────────────────────────────
const NOTIF_META={
  convite:         {icon:"env",     bg:"rgba(127,119,221,.18)", accent:"#7F77DD"},
  ficha_criada:    {icon:"chip",    bg:"rgba(55,138,221,.18)",  accent:"#378ADD"},
  ficha_aprovada:  {icon:"shield",  bg:"rgba(99,153,34,.18)",   accent:"#639922"},
  ep_registrado:   {icon:"star",    bg:"rgba(186,117,23,.18)",  accent:"#BA7517"},
  convite_aceito:  {icon:"sparkle", bg:"rgba(99,153,34,.18)",   accent:"#639922"},
  convite_recusado:{icon:"xmark",   bg:"rgba(226,75,74,.18)",   accent:"#E24B4A"},
};
function NotificationsPanel({notifs,onClose,onAcceptInvite,onDeclineInvite,onMarkRead,onGoTo,onGoToFicha}) {
  const unread=notifs.filter(n=>!n.read).length;
  return (
    <div style={{position:"fixed",inset:0,zIndex:300,display:"flex",justifyContent:"flex-end"}} onClick={onClose}>
      <div onClick={e=>e.stopPropagation()} style={{width:"100%",maxWidth:380,background:C.nightDark,height:"100%",display:"flex",flexDirection:"column",boxShadow:"-4px 0 40px rgba(0,0,0,.7)",borderLeft:`1px solid rgba(255,255,255,.08)`}}>

        {/* header */}
        <div style={{padding:"20px 20px 14px",borderBottom:"1px solid rgba(255,255,255,.08)",display:"flex",alignItems:"center",justifyContent:"space-between",flexShrink:0}}>
          <div>
            <h2 style={{fontSize:16,fontWeight:700,color:C.parch,margin:0}}>Notificações</h2>
            {unread>0
              ?<p style={{fontSize:11,color:C.amber,marginTop:2,fontWeight:600}}>{unread} nova{unread>1?"s":""}</p>
              :<p style={{fontSize:11,color:`${C.parch}30`,marginTop:2}}>Tudo em dia</p>
            }
          </div>
          <div style={{display:"flex",gap:8,alignItems:"center"}}>
            {unread>0&&<button onClick={onMarkRead} style={{...S.btnGhost,padding:"4px 10px",fontSize:11}}>Marcar todas</button>}
            <button onClick={onClose} style={{background:"none",border:"none",color:`${C.parch}40`,cursor:"pointer",fontSize:20,lineHeight:1,padding:4}}>✕</button>
          </div>
        </div>

        {/* lista */}
        <div style={{flex:1,overflowY:"auto",padding:"12px 14px",display:"flex",flexDirection:"column",gap:8}}>
          {notifs.length===0&&(
            <div style={{textAlign:"center",padding:"48px 20px"}}>
              <div style={{display:"flex",justifyContent:"center",marginBottom:10}}><Ico k="bell" sz={5}/></div>
              <p style={{fontSize:13,color:`${C.parch}30`}}>Sem notificações por enquanto.</p>
            </div>
          )}
          {[...notifs].reverse().map(n=>{
            const m=NOTIF_META[n.type]||{icon:"bell",bg:`rgba(255,255,255,.06)`,accent:C.gold};
            return (
              <div key={n.id} style={{
                background:C.night,
                border:`1px solid rgba(255,255,255,.07)`,
                borderLeft:`3px solid ${n.read?"rgba(255,255,255,.08)":m.accent}`,
                borderRadius:10,
                padding:"12px 14px",
                opacity:n.read?.55:1,
                transition:"opacity .2s",
              }}>
                <div style={{display:"flex",gap:10,alignItems:"flex-start"}}>
                  {/* ícone colorido */}
                  <div style={{width:34,height:34,borderRadius:"50%",background:m.bg,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>
                    <Ico k={m.icon} sz={3}/>
                  </div>
                  <div style={{flex:1,minWidth:0}}>
                    <p style={{fontSize:12.5,color:C.parch,lineHeight:1.5,margin:0}}>{n.message}</p>
                    <p style={{fontSize:10,color:`${C.parch}30`,marginTop:4}}>{n.campTitle&&<span style={{color:`${C.parch}40`,fontWeight:600}}>{n.campTitle} · </span>}{n.createdAt}</p>

                    {/* ações por tipo */}
                    {n.type==="convite"&&!n.read&&(
                      <div style={{display:"flex",gap:8,marginTop:10}}>
                        <button onClick={()=>onAcceptInvite(n)} style={{...S.btnGreen,padding:"5px 14px",fontSize:12}}>✓ Aceitar</button>
                        <button onClick={()=>onDeclineInvite(n)} style={{...S.btnGhost,padding:"5px 12px",fontSize:12,color:C.red,border:`1px solid ${C.red}40`}}>Recusar</button>
                      </div>
                    )}
                    {n.type==="ficha_criada"&&(
                      <button onClick={()=>{if(onGoToFicha&&n.campId&&n.charName)onGoToFicha(n.campId,n.charName);else onGoTo("ficha");onClose();}} style={{...S.btnGhost,marginTop:8,padding:"5px 12px",fontSize:12}}>Ver ficha →</button>
                    )}
                    {n.type==="ficha_aprovada"&&(
                      <button onClick={()=>{onGoTo("ficha");onClose();}} style={{...S.btnGhost,marginTop:8,padding:"5px 12px",fontSize:12}}>Ver ficha →</button>
                    )}
                    {n.type==="ep_registrado"&&(
                      <button onClick={()=>{onGoTo("diario");onClose();}} style={{...S.btnGhost,marginTop:8,padding:"5px 12px",fontSize:12}}>Ver episódio →</button>
                    )}
                  </div>

                  {/* ponto de não-lido */}
                  {!n.read&&<div style={{width:7,height:7,borderRadius:"50%",background:m.accent,flexShrink:0,marginTop:4}}/>}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

const SISTEMA_META = {
  yze:    {icon:"sistema_yze",    scene:"yze",    label:"YZE SRD",     grad:"linear-gradient(135deg,rgba(186,117,23,.30) 0%,rgba(12,10,26,.55) 100%)"},
  vaesen: {icon:"sistema_vaesen", scene:"vaesen", label:"VAESEN RPG",  grad:"linear-gradient(135deg,rgba(90,50,160,.40) 0%,rgba(12,10,26,.55) 100%)"},
  _:      {icon:"sword",   scene:"_",      label:"Sistema",     grad:"linear-gradient(135deg,rgba(60,80,100,.30) 0%,rgba(12,10,26,.55) 100%)"},
};

function EditBtn({onClick}) {
  return <button onClick={e=>{e.stopPropagation();onClick();}} style={{...S.editBtn,display:"inline-flex",alignItems:"center",justifyContent:"center"}} title="Editar"><Ico k="pen" sz={2}/></button>;
}
function DelBtn({onClick, label="Excluído", confirmMsg=null}) {
  const [confirm, setConfirm] = useState(false);
  if(confirm) return (
    <span style={{display:"inline-flex",alignItems:"center",gap:4,flexWrap:"wrap"}}>
      {confirmMsg&&<span style={{fontSize:11,color:C.red,fontWeight:600,whiteSpace:"nowrap"}}>{confirmMsg}</span>}
      <button onClick={e=>{e.stopPropagation();onClick();setConfirm(false);showToast(label,"warning");}}
        style={{background:C.red,border:"none",borderRadius:6,color:"#fff",cursor:"pointer",fontSize:11,fontWeight:700,padding:"2px 8px"}}>Sim</button>
      <button onClick={e=>{e.stopPropagation();setConfirm(false);}}
        style={{background:"rgba(255,255,255,.1)",border:"none",borderRadius:6,color:C.parch,cursor:"pointer",fontSize:11,padding:"2px 8px"}}>Não</button>
    </span>
  );
  return <button onClick={e=>{e.stopPropagation();setConfirm(true);}} style={{...S.editBtn,color:C.red,display:"inline-flex",alignItems:"center",justifyContent:"center"}} title="Excluir"><Ico k="trash" sz={2}/></button>;
}
// items = [{label, icon?, onClick, danger?, confirm?, confirmMsg?, toastLabel?}]
function KebabMenu({items}) {
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(null);
  const ref = useRef(null);
  useEffect(()=>{
    if(!open){setConfirming(null);return;}
    const h=e=>{if(ref.current&&!ref.current.contains(e.target)){setOpen(false);setConfirming(null);}};
    document.addEventListener("mousedown",h);
    return()=>document.removeEventListener("mousedown",h);
  },[open]);
  return (
    <div ref={ref} style={{position:"relative",display:"inline-flex"}}>
      <button
        onClick={e=>{e.stopPropagation();setOpen(o=>!o);setConfirming(null);}}
        style={{display:"inline-flex",alignItems:"center",justifyContent:"center",
          background:open?"rgba(255,255,255,.10)":"rgba(255,255,255,.05)",
          border:"1px solid rgba(255,255,255,.14)",borderRadius:6,
          color:C.parch,cursor:"pointer",fontSize:18,letterSpacing:0,
          padding:"2px 7px",lineHeight:1,transition:"background .15s, border-color .15s"}}
        onMouseEnter={e=>{e.currentTarget.style.background="rgba(255,255,255,.12)";e.currentTarget.style.borderColor="rgba(255,255,255,.28)";}}
        onMouseLeave={e=>{e.currentTarget.style.background=open?"rgba(255,255,255,.10)":"rgba(255,255,255,.05)";e.currentTarget.style.borderColor="rgba(255,255,255,.14)";}}
        title="Ações"
      >⋮</button>
      {open&&(
        <div style={{position:"absolute",right:0,top:"calc(100% + 4px)",zIndex:300,
          background:C.nightDark,border:"1px solid rgba(255,255,255,.14)",
          borderRadius:8,boxShadow:"0 8px 28px rgba(0,0,0,.7)",minWidth:130,overflow:"hidden"}}
          onClick={e=>e.stopPropagation()}>
          {items.map((item,i)=>(
            confirming===i
              ?<div key={i} style={{padding:"10px 12px",borderTop:i>0?"1px solid rgba(255,255,255,.06)":"none"}}>
                <p style={{fontSize:11,color:C.red,fontWeight:700,margin:"0 0 8px",whiteSpace:"nowrap"}}>{item.confirmMsg||"Tem certeza?"}</p>
                <div style={{display:"flex",gap:6}}>
                  <button onClick={()=>{item.onClick();setOpen(false);setConfirming(null);if(item.toastLabel)showToast(item.toastLabel,"warning");}}
                    style={{background:C.red,border:"none",borderRadius:6,color:"#fff",cursor:"pointer",fontSize:11,fontWeight:700,padding:"3px 0",flex:1}}>Sim</button>
                  <button onClick={()=>setConfirming(null)}
                    style={{background:"rgba(255,255,255,.1)",border:"none",borderRadius:6,color:C.parch,cursor:"pointer",fontSize:11,padding:"3px 0",flex:1}}>Não</button>
                </div>
              </div>
              :<button key={i} onClick={()=>{
                  if(item.confirm){setConfirming(i);}
                  else{item.onClick();setOpen(false);if(item.toastLabel)showToast(item.toastLabel);}
                }}
                style={{display:"flex",alignItems:"center",gap:8,width:"100%",background:"none",
                  border:"none",borderTop:i>0?"1px solid rgba(255,255,255,.06)":"none",
                  color:item.danger?C.red:C.parch,cursor:"pointer",fontSize:12,
                  padding:"10px 14px",fontFamily:BF,textAlign:"left",transition:"background .15s"}}
                onMouseEnter={e=>e.currentTarget.style.background="rgba(255,255,255,.06)"}
                onMouseLeave={e=>e.currentTarget.style.background="none"}
              >
                {item.icon&&<Ico k={item.icon} sz={2}/>}{item.label}
              </button>
          ))}
        </div>
      )}
    </div>
  );
}

// Bug15: aceitar saveLabel para mensagens de toast mais descritivas
function InlineField({label,value,onSave,multiline=false,style={},placeholder,saveLabel="Salvo"}) {
  const [editing,setEditing] = useState(false);
  const [draft,setDraft] = useState(value||"");
  // Bug14: não exibir toast se nada foi alterado
  const save = () => { setEditing(false); if(draft===(value||"")) return; onSave(draft); showToast(saveLabel); };
  if(editing) return (
    <div style={{...style}}>
      {label&&<p style={S.label}>{label}</p>}
      {multiline
        ? <textarea value={draft} onChange={e=>setDraft(e.target.value)} style={{...S.textarea,minHeight:72}} autoFocus/>
        : <input value={draft} onChange={e=>setDraft(e.target.value)} style={S.input} autoFocus onKeyDown={e=>{if(e.key==="Enter")save();if(e.key==="Escape")setEditing(false);}}/>
      }
      <div style={{display:"flex",gap:8,marginTop:8}}>
        <button onClick={save} style={{...S.btnGreen,padding:"6px 14px",fontSize:12}}>✓ Salvar</button>
        <button onClick={()=>setEditing(false)} style={{...S.btnGhost,padding:"6px 14px",fontSize:12}}>Cancelar</button>
      </div>
    </div>
  );
  return (
    <div style={{display:"flex",alignItems:"flex-start",gap:6,...style}}>
      <div style={{flex:1,minWidth:0}}>
        {label&&<p style={S.label}>{label}</p>}
        <p style={{fontSize:13,color:`${C.parch}80`,wordBreak:"break-word"}}>{value||<span style={{color:`${C.parch}30`,fontStyle:"italic"}}>—</span>}</p>
      </div>
      <button onClick={()=>{setDraft(value||"");setEditing(true);}} style={{...S.editBtn,display:"inline-flex",alignItems:"center",justifyContent:"center"}} title="Editar"><Ico k="pen" sz={2}/></button>
    </div>
  );
}

function Overlay({onClose,children}) {
  const mob=typeof window!=="undefined"&&window.innerWidth<640;
  return (
    <div onClick={onClose} style={{position:"fixed",inset:0,background:"rgba(0,0,0,.7)",backdropFilter:"blur(4px)",zIndex:50,display:"flex",alignItems:mob?"flex-end":"center",justifyContent:"center",padding:mob?0:"20px"}}>
      <div onClick={e=>e.stopPropagation()} style={{width:"100%",maxWidth:420,background:C.night,borderRadius:mob?"16px 16px 0 0":16,border:"1px solid rgba(212,166,90,.3)",boxShadow:"0 24px 80px rgba(0,0,0,.6)",maxHeight:mob?"88dvh":"78dvh",display:"flex",flexDirection:"column",overflow:"hidden",paddingBottom:mob?"env(safe-area-inset-bottom)":0}}>
        {children}
      </div>
    </div>
  );
}
function ModalBar({step,total,onClose}) {
  return (
    <>
      <div style={{height:3,background:C.nightDark}}><div style={{height:"100%",background:C.gold,width:`${step/total*100}%`,transition:"width .4s"}}/></div>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"10px 16px",borderBottom:"1px solid rgba(255,255,255,.08)"}}>
        <span style={{fontSize:11,color:`${C.gold}80`,fontWeight:700}}>Passo {step} de {total}</span>
        <button onClick={onClose} style={{background:"none",border:"none",color:`${C.parch}40`,cursor:"pointer",fontSize:20,lineHeight:1}}>×</button>
      </div>
    </>
  );
}
function NavBtn({label,icon,id,screen,char,camp,goTo,setChar}) {
  return (
    <button onClick={()=>{goTo(id);}}
      style={{display:"flex",alignItems:"center",gap:10,width:"100%",padding:"9px 12px",borderRadius:8,fontSize:12,fontFamily:"'Silkscreen',monospace",background:screen===id?"rgba(255,255,255,.1)":"transparent",color:screen===id?C.parch:`${C.parch}60`,border:"none",cursor:"pointer",fontWeight:700,textAlign:"left"}}>
      <span>{icon}</span><span>{label}</span>
    </button>
  );
}

function WizardModal({ setModal, onDone }) {
  const [d, setD] = useState(() => ({ ...WIZ0, step: 1 }));
  const isVaesen = d.sistema === "vaesen";
  const totalSteps = isVaesen ? 2 : 8;
  // For VAESEN: step 1 → step 2 (review), skipping 2-7
  const next = () => {
    if(isVaesen && d.step===1){ setD(x=>({...x,step:2})); return; }
    setD(x=>({...x,step:Math.min(x.step+1,totalSteps)}));
  };
  const prev = () => {
    if(isVaesen && d.step===2){ setD(x=>({...x,step:1})); return; }
    setD(x=>({...x,step:Math.max(x.step-1,1)}));
  };
  const finish = () => onDone(d);
  const canContinue = d.step===1 ? d.title.trim().length>0 && !!d.sistema : true;
  // ModalBar: VAESEN shows 1/2 or 2/2; YZE shows actual step/8
  const barStep = d.step;
  return (
    <Overlay onClose={()=>setModal(null)}>
      <ModalBar step={barStep} total={totalSteps} onClose={()=>setModal(null)}/>
      <div style={{flex:1,overflowY:"auto",padding:"16px 16px 4px"}}>
        {d.step===1&&<WizStep1 d={d} setD={setD}/>}
        {d.step===2&&!isVaesen&&<WizStep2 d={d} setD={setD}/>}
        {d.step===3&&<WizStep3 d={d} setD={setD}/>}
        {d.step===4&&<WizStep4 d={d} setD={setD}/>}
        {d.step===5&&<WizStep5 d={d} setD={setD}/>}
        {d.step===6&&<WizStep6 d={d} setD={setD}/>}
        {d.step===7&&<WizStep7 d={d} setD={setD}/>}
        {(d.step===8||(isVaesen&&d.step===2))&&<WizStep8 d={d}/>}
      </div>
      <div style={{display:"flex",justifyContent:"space-between",padding:"12px 16px",borderTop:"1px solid rgba(255,255,255,.08)"}}>
        {d.step>1?<button style={S.btnGhost} onClick={prev}>← Voltar</button>:<div/>}
        {d.step<totalSteps
          ?<button style={{...S.btnGold,opacity:canContinue?1:0.4}} onClick={()=>{if(!canContinue)return;next();}}>Continuar →</button>
          :<button style={S.btnGreen} onClick={finish}>✓ Criar campanha</button>
        }
      </div>
    </Overlay>
  );
}
const MESA_CATS = [
  {v:"fantasia",    l:"Fantasia",          icon:"cat_fantasia"},
  {v:"sci-fi",      l:"Ficção científica",  icon:"cat_scifi"},
  {v:"horror",      l:"Horror",             icon:"cat_horror"},
  {v:"investigacao",l:"Investigação",       icon:"cat_invest"},
  {v:"pos-apo",     l:"Pós-apocalíptico",   icon:"cat_posap"},
  {v:"historico",   l:"Histórico",          icon:"cat_historico"},
  {v:"steampunk",   l:"Steampunk",          icon:"cat_steampunk"},
  {v:"outro",       l:"Outro / Híbrido",    icon:"cat_outro"},
];
const SISTEMAS = [
  {v:"yze", l:"YZE SRD", sub:"Sistema genérico configurável (Alien, Coriolis, Mutant Year Zero…)", icon:"sistema_yze"},
  {v:"vaesen", l:"VAESEN RPG", sub:"Horror nórdico século XIX — sistema fixo, condições, arquétipos", icon:"sistema_vaesen"},
];
function WizStep1({d,setD}) {
  return (
    <>
      <p style={S.eyebrow}>Nova campanha</p>
      <h2 style={{fontSize:16,fontWeight:700,color:C.parch,margin:"3px 0"}}>Qual é o nome da sua história?</h2>
      <p style={{fontSize:13,color:`${C.parch}50`,marginBottom:14}}>Dê um título, escolha a categoria e o sistema de jogo.</p>
      <label style={S.label}>Título</label>
      <input style={S.input} placeholder="Ex: Sombras de Coriolis" value={d.title} onChange={e=>setD(x=>({...x,title:e.target.value}))} autoFocus/>
      <label style={{...S.label,marginTop:14}}>Sistema de jogo</label>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:14}}>
        {SISTEMAS.map(s=>{const sel=d.sistema===s.v;return(
          <div key={s.v} onClick={()=>setD(x=>({...x,sistema:s.v}))}
            style={{padding:"12px 14px",borderRadius:12,cursor:"pointer",border:`1.5px solid ${sel?C.gold:"rgba(255,255,255,.08)"}`,background:sel?"rgba(212,166,90,.1)":C.nightLight}}>
            <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:4}}>
              <Ico k={s.icon} sz={3}/>
              <span style={{fontSize:13,fontWeight:700,color:sel?C.gold:C.parch}}>{s.l}</span>
            </div>
            <p style={{fontSize:11,color:`${C.parch}45`,lineHeight:1.5,margin:0}}>{s.sub}</p>
          </div>
        );})}
      </div>
      <label style={{...S.label,marginTop:0}}>Categoria</label>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(130px,1fr))",gap:8,marginBottom:14}}>
        {MESA_CATS.map(c=>(
          <div key={c.v} onClick={()=>setD(x=>({...x,category:c.v}))}
            style={{display:"flex",alignItems:"center",gap:8,padding:"9px 12px",borderRadius:10,cursor:"pointer",border:`1px solid ${d.category===c.v?C.gold:"rgba(255,255,255,.08)"}`,background:d.category===c.v?"rgba(212,166,90,.1)":C.nightLight}}>
            <Ico k={c.icon} sz={3}/>
            <span style={{fontSize:12,fontWeight:600,color:d.category===c.v?C.gold:C.parch}}>{c.l}</span>
          </div>
        ))}
      </div>
      {d.category==="outro"&&(
        <div style={{marginBottom:14}}>
          <label style={S.label}>Qual categoria?</label>
          <input style={S.input} placeholder="Ex: Western espacial, Cyberpunk, Mitologia..." value={d.categoryCustom||""} onChange={e=>setD(x=>({...x,categoryCustom:e.target.value}))} autoFocus/>
        </div>
      )}
      <label style={S.label}>Descrição</label>
      <textarea style={{...S.textarea,height:64}} placeholder="Ficção científica islâmica..." value={d.desc} onChange={e=>setD(x=>({...x,desc:e.target.value}))}/>
    </>
  );
}
function WizStep2({d,setD}) {
  return (
    <>
      <p style={S.eyebrow}>Motor YZE</p>
      <h2 style={{fontSize:16,fontWeight:700,color:C.parch,margin:"3px 0 14px"}}>Como serão os dados?</h2>
      {[{v:"pool",l:"Pool de D6",d2:"Vários D6 — conta os 6 como sucessos."},{v:"step",l:"Step Dice",d2:"Um dado de atributo + um de perícia (D6–D12)."}].map(o=>(
        <div key={o.v} onClick={()=>setD(x=>({...x,dice:o.v}))} style={{...S.card,padding:14,marginBottom:8,cursor:"pointer",border:`1px solid ${d.dice===o.v?C.gold:"rgba(255,255,255,.08)"}`,background:d.dice===o.v?"rgba(212,166,90,.08)":C.nightLight}}>
          <p style={{fontWeight:600,color:C.parch,fontSize:14}}>{o.l}</p>
          <p style={{fontSize:12,color:`${C.parch}50`,marginTop:3}}>{o.d2}</p>
        </div>
      ))}
    </>
  );
}
function WizStep3({d,setD}) {
  return (
    <>
      <p style={S.eyebrow}>Motor YZE</p>
      <h2 style={{fontSize:16,fontWeight:700,color:C.parch,margin:"3px 0 14px"}}>Como funciona o dano?</h2>
      {[{v:"attr",l:"Dano em Atributo",d2:"Dano reduz diretamente os atributos."},{v:"hr",l:"Health & Resolve",d2:"Dois medidores: físico e mental."},{v:"cond",l:"Condições",d2:"Cada dano dá uma condição. Mais narrativo."},{v:"stress",l:"Estresse & Pânico",d2:"Push gera estresse e pode desencadear pânico."}].map(o=>(
        <div key={o.v} onClick={()=>setD(x=>({...x,damage:o.v}))} style={{...S.card,padding:14,marginBottom:8,cursor:"pointer",border:`1px solid ${d.damage===o.v?C.gold:"rgba(255,255,255,.08)"}`,background:d.damage===o.v?"rgba(212,166,90,.08)":C.nightLight}}>
          <p style={{fontWeight:600,color:C.parch,fontSize:14}}>{o.l}</p>
          <p style={{fontSize:12,color:`${C.parch}50`,marginTop:3}}>{o.d2}</p>
        </div>
      ))}
    </>
  );
}
function WizStep4({d,setD}) {
  return (
    <>
      <p style={S.eyebrow}>Motor YZE</p>
      <h2 style={{fontSize:16,fontWeight:700,color:C.parch,margin:"3px 0 6px"}}>Perícias da campanha</h2>
      <p style={{fontSize:12,color:`${C.gold}70`,marginBottom:14}}>ℹ Preset base do SRD — edite, renomeie ou adicione.</p>
      <div style={{display:"flex",flexDirection:"column",gap:6,marginBottom:10}}>
        {d.skills.map((s,i)=>(
          <div key={i} style={{display:"flex",alignItems:"center",gap:8,background:C.nightDark,border:"1px solid rgba(255,255,255,.08)",borderRadius:8,padding:"6px 10px"}}>
            <span style={{color:`${C.parch}30`,fontSize:12}}>⠿</span>
            <input value={s} onChange={e=>setD(x=>{const sk=[...x.skills];sk[i]=e.target.value;return{...x,skills:sk};})} style={{flex:1,background:"transparent",border:"none",color:C.parch,fontSize:14,outline:"none",fontFamily:BF}}/>
            <button onClick={()=>setD(x=>({...x,skills:x.skills.filter((_,j)=>j!==i)}))} style={{background:"none",border:"none",color:`${C.parch}30`,cursor:"pointer",fontSize:16,lineHeight:1}}>×</button>
          </div>
        ))}
      </div>
      <button onClick={()=>setD(x=>({...x,skills:[...x.skills,"Nova perícia"]}))} style={{background:"none",border:"none",color:`${C.gold}80`,cursor:"pointer",fontSize:13}}>+ Adicionar perícia</button>
    </>
  );
}
function WizStep5({d,setD}) {
  return (
    <>
      <p style={S.eyebrow}>Motor YZE</p>
      <h2 style={{fontSize:16,fontWeight:700,color:C.parch,margin:"3px 0 14px"}}>Rótulos dos atributos</h2>
      <div style={{display:"flex",flexDirection:"column",gap:10}}>
        {d.attrs.map((a,i)=>(
          <div key={i} style={{...S.card,padding:"12px 14px"}}>
            <label style={{...S.label,marginBottom:6}}>{["Força","Agilidade","Perspicácia","Empatia"][i]} (base)</label>
            <input value={a} onChange={e=>setD(x=>{const at=[...x.attrs];at[i]=e.target.value;return{...x,attrs:at};})} style={{...S.input,padding:"6px 0",background:"transparent",border:"none",borderBottom:"1px solid rgba(255,255,255,.12)",borderRadius:0,fontWeight:600}}/>
          </div>
        ))}
      </div>
    </>
  );
}
function WizStep6({d,setD}) {
  return (
    <>
      <p style={S.eyebrow}>Motor YZE</p>
      <h2 style={{fontSize:16,fontWeight:700,color:C.parch,margin:"3px 0 14px"}}>Subsistemas opcionais</h2>
      <div style={{display:"flex",flexDirection:"column",gap:8}}>
        {d.systems.map((sys,i)=>(
          <div key={sys.label} onClick={()=>setD(x=>{const s=x.systems.map((y,j)=>j===i?{...y,on:!y.on}:y);return{...x,systems:s};})} style={{display:"flex",alignItems:"flex-start",gap:10,padding:12,borderRadius:10,cursor:"pointer",border:`1px solid ${sys.on?C.gold:"rgba(255,255,255,.08)"}`,background:sys.on?"rgba(212,166,90,.08)":C.nightLight}}>
            <div style={{width:20,height:20,borderRadius:6,background:sys.on?C.gold:C.nightDark,border:`1px solid ${sys.on?C.gold:"rgba(255,255,255,.2)"}`,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,marginTop:1}}>{sys.on&&<span style={{color:C.nightDark,fontSize:12,fontWeight:900}}>✓</span>}</div>
            <div><p style={{fontWeight:600,color:C.parch,fontSize:14}}>{sys.label}</p><p style={{fontSize:12,color:`${C.parch}50`,marginTop:2}}>{sys.desc}</p></div>
          </div>
        ))}
      </div>
    </>
  );
}
function WizStep7({d,setD}) {
  return (
    <>
      <p style={S.eyebrow}>Criação de personagens</p>
      <h2 style={{fontSize:16,fontWeight:700,color:C.parch,margin:"3px 0 14px"}}>Orçamento inicial</h2>
      {[{k:"attrBudget",l:"Pontos de atributo",min:8,max:20},{k:"skillBudget",l:"Pontos de perícia",min:4,max:16}].map(f=>(
        <div key={f.k} style={{marginBottom:18}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:8}}>
            <label style={{fontSize:13,fontWeight:600,color:C.parch}}>{f.l}</label>
            <span style={{fontSize:28,fontWeight:900,color:C.gold}}>{d[f.k]}</span>
          </div>
          <input type="range" min={f.min} max={f.max} value={d[f.k]} onChange={e=>setD(x=>({...x,[f.k]:+e.target.value}))} style={{width:"100%",accentColor:C.gold}}/>
        </div>
      ))}
    </>
  );
}
function WizStep8({d}) {
  const isVaesen = d.sistema === "vaesen";
  const rows = isVaesen
    ? [["Sistema","VAESEN RPG — Horror Nórdico"],["Atributos","4 fixos: Físico, Precisão, Lógica, Empatia"],["Perícias","12 fixas canônicas"],["Dado","Pool de D6"],["Dano","Condições físicas e mentais"]]
    : [["Sistema","YZE SRD"],["Dado",d.dice==="pool"?"Pool de D6":"Step Dice"],["Dano",{attr:"Atributo",hr:"Health & Resolve",cond:"Condições",stress:"Estresse"}[d.damage]||"—"],["Perícias",`${d.skills.length} definidas`],["Orçamento",`${d.attrBudget} attr · ${d.skillBudget} perícias`]];
  return (
    <>
      <p style={S.eyebrow}>Confirmar</p>
      <h2 style={{fontSize:16,fontWeight:700,color:C.parch,margin:"3px 0 14px"}}>Revisar e criar</h2>
      {isVaesen&&(
        <div style={{background:`${C.gold}12`,border:`1px solid ${C.gold}30`,borderRadius:12,padding:12,marginBottom:14,display:"flex",gap:10,alignItems:"flex-start"}}>
          <Ico k="wand" sz={3}/>
          <p style={{fontSize:12,color:`${C.parch}70`,lineHeight:1.6,margin:0}}>Mesa VAESEN criada com atributos e perícias fixos do sistema. O orçamento de criação de personagem é definido por faixa etária na ficha.</p>
        </div>
      )}
      <div style={{...S.card,padding:16,marginBottom:16}}>
        <div style={{padding:"5px 0",borderBottom:`1px solid ${C.gold}30`,marginBottom:6,display:"flex",justifyContent:"space-between"}}>
          <span style={{fontSize:13,fontWeight:600,color:`${C.parch}50`}}>Título</span>
          <span style={{fontSize:13,fontWeight:700,color:C.parch}}>{d.title||"—"}</span>
        </div>
        {rows.map(([k,v])=>(
          <div key={k} style={{display:"flex",justifyContent:"space-between",padding:"6px 0",borderBottom:"1px solid rgba(255,255,255,.06)",fontSize:13}}>
            <span style={{color:`${C.parch}50`}}>{k}</span><span style={{color:C.parch,fontWeight:500}}>{v}</span>
          </div>
        ))}
      </div>
    </>
  );
}

// ── VAESEN ──────────────────────────────────────────────────────────────────
const VAESEN_ARCHETYPES = [
  {v:"Andarilho",    attrKey:"Físico",    skillKey:"Manipulação",           res:1, talents:[
    {n:"Caminho dos Segredos",  desc:"Em terrenos abertos ou florestas, pode rolar Furtividade com +1 dado."},
    {n:"Língua Franca",         desc:"Pode se comunicar com estrangeiros de língua desconhecida com um sucesso em Manipulação."},
    {n:"Sentido de Estrada",    desc:"Sempre encontra o caminho de volta ao último ponto seguro sem precisar rolar."},
  ]},
  {v:"Acadêmica",   attrKey:"Lógica",    skillKey:"Aprendizado",           res:4, talents:[
    {n:"Pesquisa Profunda",     desc:"Ao usar uma biblioteca ou arquivo, rola Aprendizado com +1 dado."},
    {n:"Memória Eidética",      desc:"Pode citar um fato ou texto lido anteriormente sem precisar rolar."},
    {n:"Rede de Contatos",      desc:"Tem um contato acadêmico em qualquer cidade grande que fornece informações."},
  ]},
  {v:"Caçadora",    attrKey:"Precisão",  skillKey:"Combate à Distância",   res:2, talents:[
    {n:"Cão de Caça",           desc:"Possui um cão treinado que segue rastros e avisa sobre presença sobrenatural."},
    {n:"Herbalismo",            desc:"Cria venenos e antídotos com ingredientes naturais durante uma pausa."},
    {n:"Pontaria",              desc:"Ignora penalidades de alcance ao rolar Combate à Distância."},
  ]},
  {v:"Detetive",    attrKey:"Lógica",    skillKey:"Investigação",          res:3, talents:[
    {n:"Leitura de Cena",       desc:"Ao examinar uma cena de crime, recebe uma pista extra do Narrador."},
    {n:"Disfarce",              desc:"Pode assumir uma identidade falsa crível com sucesso em Manipulação."},
    {n:"Informantes",           desc:"Obtém informações sobre criminosos locais sem precisar rolar."},
  ]},
  {v:"Escritora",   attrKey:"Empatia",   skillKey:"Inspiração",            res:3, talents:[
    {n:"Palavras que Curam",    desc:"Ao usar Inspiração para apoiar alguém em crise, cura uma Condição Mental extra."},
    {n:"Observadora Nata",      desc:"Em ambientes sociais, rola Observação com +1 dado."},
    {n:"Crônica",               desc:"Seu diário concede +1 dado em Investigação ao revisitar eventos já documentados."},
  ]},
  {v:"Médica",      attrKey:"Precisão",  skillKey:"Medicina",              res:3, talents:[
    {n:"Cirurgia de Campo",     desc:"Pode remover uma Condição Física com equipamento improvisado, sem rolar."},
    {n:"Farmacologia",          desc:"Cria poções e sedativos; +1 dado em Medicina ao tratar envenenamento."},
    {n:"Diagnóstico Rápido",    desc:"Ao examinar um ferido, sabe imediatamente quantas Condições ele possui."},
  ]},
  {v:"Ocultista",   attrKey:"Empatia",   skillKey:"Observação",            res:2, talents:[
    {n:"Sentido do Além",       desc:"Detecta presença de vaesen em um lugar sem precisar rolar."},
    {n:"Ritual de Proteção",    desc:"Cria um círculo de proteção que impede vaesen de entrar por uma noite."},
    {n:"Grimório",              desc:"+1 dado em Aprendizado ao pesquisar sobre um vaesen específico."},
  ]},
  {v:"Oficial",     attrKey:"Físico",    skillKey:"Combate Corpo a Corpo", res:4, talents:[
    {n:"Comando",               desc:"Ao usar Inspiração para coordenar aliados, +1 dado e o efeito dura a cena."},
    {n:"Resistência de Ferro",  desc:"Uma vez por cena, ignora os efeitos de uma Condição Física (não a cura)."},
    {n:"Tática Militar",        desc:"Antes de um combate, rola Vigilância para dar +1 dado a todos na primeira rodada."},
  ]},
  {v:"Pastor",      attrKey:"Empatia",   skillKey:"Manipulação",           res:2, talents:[
    {n:"Fé Inabalável",         desc:"Uma vez por cena, rerola todos os dados vazios em um teste de resistência mental."},
    {n:"Palavra Sagrada",       desc:"Invocando o sagrado, afasta vaesen menores por uma rodada."},
    {n:"Protetor do Rebanho",   desc:"Ao proteger um civil de dano, absorve o dano em seu lugar sem Condição extra."},
  ]},
  {v:"Serviçal",    attrKey:"Físico",    skillKey:"Força",                 res:1, talents:[
    {n:"Incansável",            desc:"Pode realizar trabalho físico pesado por horas extras sem penalidade."},
    {n:"Invisível",             desc:"+1 dado em Furtividade em contextos sociais com classes superiores."},
    {n:"Rede Abaixo dos Ricos", desc:"Obtém informações sobre qualquer casa aristocrática através de outros serviçais."},
  ]},
];
const VAESEN_AGE = [
  {v:"jovem",      l:"Jovem",       sub:"17–25 anos",  attrBudget:15, skillBudget:10},
  {v:"meia-idade", l:"Meia-idade",  sub:"26–50 anos",  attrBudget:14, skillBudget:12},
  {v:"idoso",      l:"Idoso",       sub:"51+ anos",    attrBudget:13, skillBudget:14},
];

function FichaModalVaesen({setModal, onDone, camp, isNpc=false}) {
  const arch0 = VAESEN_ARCHETYPES[0];
  const age0  = VAESEN_AGE[1];
  const initAttrs = ()=> VAESEN_ATTRS.map(k=>({k, cur:2, max: k===arch0.attrKey?5:4, key: k===arch0.attrKey}));
  const initSkills= ()=> VAESEN_SKILLS.map(n=>({n, lvl:0}));
  const [d, setD] = useState({
    step:1,
    char:"", aparencia:"",
    arquétipo: arch0.v, _archetypeData: arch0,
    faixaEtaria: age0.v, _ageData: age0,
    motivação:"", trauma:"", segredoSombrio:"",
    _attrs: initAttrs(), _attrLeft: age0.attrBudget - VAESEN_ATTRS.length*2,
    _skills: initSkills(), _skillLeft: age0.skillBudget,
    recursos: arch0.res,
    _talento: null,
    _vinculos: isNpc ? [] : (camp.players||[]).map(p=>({who:p.char,desc:""})),
    souvenir: {desc:"", usadoNestaSessao:false},
  });
  const total = 7;
  const canNext = ()=>{
    if(d.step===1&&!d.char.trim()) return false;
    if(d.step===5&&!d._talento) return false;
    return true;
  };
  return (
    <Overlay onClose={()=>setModal(null)}>
      <ModalBar step={d.step} total={total} onClose={()=>setModal(null)}/>
      <div style={{flex:1,overflowY:"auto",padding:"16px 16px 4px"}}>
        {d.step===1&&<VaesenStep1 d={d} setD={setD}/>}
        {d.step===2&&<VaesenStep2 d={d} setD={setD}/>}
        {d.step===3&&<VaesenStep3 d={d} setD={setD}/>}
        {d.step===4&&<VaesenStep4 d={d} setD={setD}/>}
        {d.step===5&&<VaesenStep5 d={d} setD={setD}/>}
        {d.step===6&&<VaesenStep6 d={d} setD={setD} camp={camp}/>}
        {d.step===7&&<VaesenStep7 d={d} isNpc={isNpc}/>}
      </div>
      <div style={{display:"flex",justifyContent:"space-between",padding:"12px 16px",borderTop:"1px solid rgba(255,255,255,.08)"}}>
        {d.step>1?<button style={S.btnGhost} onClick={()=>setD(x=>({...x,step:x.step-1}))}>← Voltar</button>:<div/>}
        {d.step<total
          ?<button style={{...S.btnGold,opacity:canNext()?1:0.4}} onClick={()=>{if(!canNext())return;setD(x=>({...x,step:x.step+1}));}}>Continuar →</button>
          :<button style={{...S.btnGreen,display:"inline-flex",alignItems:"center",gap:6}} onClick={()=>onDone(d)}><Ico k={isNpc?"mask_":"env"} sz={2}/> {isNpc?"Criar NPC":"Enviar rascunho"}</button>
        }
      </div>
    </Overlay>
  );
}

function VaesenStep1({d,setD}) {
  const selectArch = (arch)=>{
    setD(x=>{
      // Recalcular attrs: mudar qual atributo tem cap 5
      const attrs = x._attrs.map(a=>({...a, max: a.k===arch.attrKey?5:4}));
      return {...x, arquétipo:arch.v, _archetypeData:arch, _attrs:attrs, recursos:arch.res, _talento:null};
    });
  };
  const selectAge = (age)=>{
    setD(x=>{
      const attrLeft = age.attrBudget - VAESEN_ATTRS.length*2;
      const usedExtra = x._attrs.reduce((s,a)=>s+(a.cur-2),0);
      // Se pontos usados excedem o novo orçamento, reduzir attrs do final
      let attrs = x._attrs.map(a=>({...a}));
      let excess = usedExtra - attrLeft;
      if(excess>0){
        for(let i=attrs.length-1;i>=0&&excess>0;i--){
          const cut=Math.min(attrs[i].cur-2,excess);
          attrs[i].cur-=cut; excess-=cut;
        }
      }
      return {...x, faixaEtaria:age.v, _ageData:age,
        _attrLeft: age.attrBudget - VAESEN_ATTRS.length*2 - attrs.reduce((s,a)=>s+(a.cur-2),0),
        _skillLeft: age.skillBudget - x._skills.reduce((s,sk)=>s+sk.lvl,0) - Math.max(0,(x.recursos||1)-1),
        _attrs: attrs};
    });
  };
  return (
    <>
      <p style={S.eyebrow}>VAESEN — Identidade</p>
      <h2 style={{fontSize:16,fontWeight:700,color:C.parch,margin:"3px 0 14px"}}>Quem é você?</h2>
      <div style={{marginBottom:14}}>
        <label style={S.label}>Nome</label>
        <input style={S.input} placeholder="Nome do personagem" value={d.char} onChange={e=>setD(x=>({...x,char:e.target.value}))} autoFocus/>
      </div>
      <div style={{marginBottom:14}}>
        <label style={S.label}>Aparência</label>
        <textarea style={{...S.textarea,height:56}} placeholder="Traços físicos, vestimenta, postura..." value={d.aparencia} onChange={e=>setD(x=>({...x,aparencia:e.target.value}))}/>
      </div>
      <label style={S.label}>Arquétipo</label>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(140px,1fr))",gap:7,marginBottom:14}}>
        {VAESEN_ARCHETYPES.map(arch=>{
          const sel=d.arquétipo===arch.v;
          return (
            <div key={arch.v} onClick={()=>selectArch(arch)}
              style={{padding:"9px 11px",borderRadius:10,cursor:"pointer",border:`1.5px solid ${sel?C.gold:"rgba(255,255,255,.08)"}`,background:sel?"rgba(212,166,90,.1)":C.nightLight}}>
              <p style={{fontSize:13,fontWeight:700,color:sel?C.gold:C.parch,margin:0}}>{arch.v}</p>
              <p style={{fontSize:10,color:`${C.parch}45`,margin:"2px 0 0",lineHeight:1.4}}>{arch.attrKey} · {arch.skillKey}</p>
            </div>
          );
        })}
      </div>
      <label style={S.label}>Faixa etária</label>
      {/* Bug9: avisar que trocar faixa etária pode redistribuir pontos de atributo */}
      <p style={{fontSize:11,color:`${C.parch}40`,marginBottom:6,lineHeight:1.4}}>Mudar a faixa etária ajusta o orçamento — pontos excedentes serão redistribuídos automaticamente.</p>
      <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:7}}>
        {VAESEN_AGE.map(age=>{
          const sel=d.faixaEtaria===age.v;
          return (
            <div key={age.v} onClick={()=>selectAge(age)}
              style={{padding:"10px",borderRadius:10,cursor:"pointer",textAlign:"center",border:`1.5px solid ${sel?C.gold:"rgba(255,255,255,.08)"}`,background:sel?"rgba(212,166,90,.1)":C.nightLight}}>
              <p style={{fontSize:13,fontWeight:700,color:sel?C.gold:C.parch,margin:0}}>{age.l}</p>
              <p style={{fontSize:10,color:`${C.parch}45`,margin:"2px 0 0"}}>{age.sub}</p>
            </div>
          );
        })}
      </div>
    </>
  );
}

function VaesenStep2({d,setD}) {
  return (
    <>
      <p style={S.eyebrow}>VAESEN — Personalidade</p>
      <h2 style={{fontSize:16,fontWeight:700,color:C.parch,margin:"3px 0 14px"}}>O que te move?</h2>
      {[
        ["motivação","Motivação","Por que você arrisca a vida para combater vaesen?","Ex: Protejo minha família de uma maldição ancestral."],
        ["trauma","Trauma / Visão","O evento que lhe deu a Visão — quando você viu pela primeira vez o sobrenatural.","Ex: Vi um draugar devorar meu irmão mais velho no inverno de 1893."],
      ].map(([k,l,hint,ph])=>(
        <div key={k} style={{marginBottom:14}}>
          <label style={S.label}>{l}</label>
          <p style={{fontSize:11,color:`${C.parch}40`,marginBottom:6,lineHeight:1.5}}>{hint}</p>
          <textarea style={{...S.textarea,height:64}} placeholder={ph} value={d[k]} onChange={e=>setD(x=>({...x,[k]:e.target.value}))}/>
        </div>
      ))}
      <div>
        <label style={S.label}>Segredo Sombrio <span style={{color:`${C.parch}35`,fontWeight:400}}>(visível só ao mestre)</span></label>
        <textarea style={{...S.textarea,height:56}} placeholder="O que você esconde de todos, mesmo dos seus aliados?" value={d.segredoSombrio} onChange={e=>setD(x=>({...x,segredoSombrio:e.target.value}))}/>
      </div>
    </>
  );
}

function VaesenStep3({d,setD}) {
  const arch = d._archetypeData||VAESEN_ARCHETYPES[0];
  const age  = d._ageData||VAESEN_AGE[1];
  const incAttr=(i)=>{
    if(d._attrLeft<=0)return;
    const a=d._attrs[i]; if(a.cur>=a.max)return;
    setD(x=>{const attrs=[...x._attrs.map(a=>({...a}))];attrs[i].cur++;return{...x,_attrs:attrs,_attrLeft:x._attrLeft-1};});
  };
  const decAttr=(i)=>{
    const a=d._attrs[i]; if(a.cur<=2)return;
    setD(x=>{const attrs=[...x._attrs.map(a=>({...a}))];attrs[i].cur--;return{...x,_attrs:attrs,_attrLeft:x._attrLeft+1};});
  };
  return (
    <>
      <p style={S.eyebrow}>VAESEN — Atributos</p>
      <h2 style={{fontSize:16,fontWeight:700,color:C.parch,margin:"3px 0 4px"}}>Distribua seus atributos</h2>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:14,background:C.nightLight,borderRadius:10,padding:"8px 14px"}}>
        <span style={{fontSize:12,color:`${C.parch}60`}}>{age.l} · {age.attrBudget} pontos</span>
        <span style={{fontSize:16,fontWeight:700,color:d._attrLeft===0?`${C.parch}50`:C.gold}}>{d._attrLeft} restantes</span>
      </div>
      {d._attrs.map((a,i)=>{
        const isMain = a.k===arch.attrKey;
        return (
          <div key={a.k} style={{display:"flex",alignItems:"center",gap:10,marginBottom:10,padding:"10px 14px",borderRadius:12,background:C.nightLight,border:`1px solid ${isMain?`${C.gold}40`:"transparent"}`}}>
            <div style={{flex:1}}>
              <p style={{margin:0,fontSize:13,fontWeight:600,color:isMain?C.gold:C.parch}}>{a.k}{isMain&&<span style={{fontSize:10,color:C.gold,marginLeft:6,fontWeight:400}}>★ principal (máx {a.max})</span>}</p>
              {!isMain&&<p style={{margin:0,fontSize:10,color:`${C.parch}40`}}>máx {a.max}</p>}
            </div>
            <button onClick={()=>decAttr(i)} style={{...S.btnGhost,padding:"4px 10px",opacity:a.cur>2?1:0.3}}>−</button>
            <span style={{fontSize:18,fontWeight:700,color:C.parch,minWidth:24,textAlign:"center"}}>{a.cur}</span>
            <button onClick={()=>incAttr(i)} style={{...S.btnGhost,padding:"4px 10px",opacity:d._attrLeft>0&&a.cur<a.max?1:0.3}}>+</button>
          </div>
        );
      })}
      <p style={{fontSize:11,color:`${C.parch}35`,marginTop:4}}>Mínimo 2 · Máximo 4 · Atributo principal do arquétipo: máximo 5</p>
    </>
  );
}

function VaesenStep4({d,setD}) {
  const arch = d._archetypeData||VAESEN_ARCHETYPES[0];
  const age  = d._ageData||VAESEN_AGE[1];
  const incSkill=(i)=>{
    if(d._skillLeft<=0)return;
    const sk=d._skills[i];
    const cap=sk.n===arch.skillKey?3:2;
    if(sk.lvl>=cap)return;
    setD(x=>{const skills=[...x._skills.map(s=>({...s}))];skills[i].lvl++;return{...x,_skills:skills,_skillLeft:x._skillLeft-1};});
  };
  const decSkill=(i)=>{
    const sk=d._skills[i]; if(sk.lvl<=0)return;
    setD(x=>{const skills=[...x._skills.map(s=>({...s}))];skills[i].lvl--;return{...x,_skills:skills,_skillLeft:x._skillLeft+1};});
  };
  const incRes=()=>{
    if(d._skillLeft<=0)return;
    setD(x=>({...x,recursos:x.recursos+1,_skillLeft:x._skillLeft-1}));
  };
  const decRes=()=>{
    if(d.recursos<=1)return;
    setD(x=>({...x,recursos:x.recursos-1,_skillLeft:x._skillLeft+1}));
  };
  return (
    <>
      <p style={S.eyebrow}>VAESEN — Perícias</p>
      <h2 style={{fontSize:16,fontWeight:700,color:C.parch,margin:"3px 0 4px"}}>Distribua suas perícias</h2>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12,background:C.nightLight,borderRadius:10,padding:"8px 14px"}}>
        <span style={{fontSize:12,color:`${C.parch}60`}}>{age.l} · {age.skillBudget} pontos (perícias + recursos)</span>
        <span style={{fontSize:16,fontWeight:700,color:d._skillLeft===0?`${C.parch}50`:C.gold}}>{d._skillLeft} restantes</span>
      </div>
      {d._skills.map((sk,i)=>{
        const isMain=sk.n===arch.skillKey;
        const cap=isMain?3:2;
        const attr=VAESEN_SKILL_ATTRS[sk.n]||"";
        return (
          <div key={sk.n} style={{display:"flex",alignItems:"center",gap:8,marginBottom:7,padding:"8px 12px",borderRadius:10,background:C.nightLight,border:`1px solid ${isMain?`${C.gold}40`:"transparent"}`}}>
            <div style={{flex:1}}>
              <span style={{fontSize:13,fontWeight:600,color:isMain?C.gold:C.parch}}>{sk.n}</span>
              {isMain&&<span style={{fontSize:10,color:C.gold,marginLeft:6}}>★ principal</span>}
              <span style={{fontSize:10,color:`${C.parch}35`,marginLeft:4}}>({attr}) máx {cap}</span>
            </div>
            <button onClick={()=>decSkill(i)} style={{...S.btnGhost,padding:"3px 9px",opacity:sk.lvl>0?1:0.3}}>−</button>
            <span style={{fontSize:16,fontWeight:700,color:C.parch,minWidth:20,textAlign:"center"}}>{sk.lvl}</span>
            <button onClick={()=>incSkill(i)} style={{...S.btnGhost,padding:"3px 9px",opacity:d._skillLeft>0&&sk.lvl<cap?1:0.3}}>+</button>
          </div>
        );
      })}
      <div style={{marginTop:10,padding:"12px 14px",borderRadius:12,background:C.nightLight,border:`1px solid ${C.gold}20`}}>
        <div style={{display:"flex",alignItems:"center",gap:8}}>
          <div style={{flex:1}}>
            <p style={{margin:0,fontSize:13,fontWeight:600,color:C.parch}}>Recursos</p>
            <p style={{margin:0,fontSize:11,color:`${C.parch}40`}}>Padrão de vida · 1 ponto de perícia por nível</p>
          </div>
          <button onClick={decRes} style={{...S.btnGhost,padding:"3px 9px",opacity:d.recursos>1?1:0.3}}>−</button>
          <span style={{fontSize:16,fontWeight:700,color:C.parch,minWidth:20,textAlign:"center"}}>{d.recursos}</span>
          <button onClick={incRes} style={{...S.btnGhost,padding:"3px 9px",opacity:d._skillLeft>0?1:0.3}}>+</button>
        </div>
      </div>
    </>
  );
}

function VaesenStep5({d,setD}) {
  const arch = d._archetypeData||VAESEN_ARCHETYPES[0];
  return (
    <>
      <p style={S.eyebrow}>VAESEN — Talento inicial</p>
      <h2 style={{fontSize:16,fontWeight:700,color:C.parch,margin:"3px 0 4px"}}>Escolha seu talento</h2>
      <p style={{fontSize:12,color:`${C.parch}50`,marginBottom:14}}>Todo personagem começa com 1 talento exclusivo do seu arquétipo. Talentos adicionais custam 10 XP após o jogo começar.</p>
      {arch.talents.map((t,i)=>{
        const sel=d._talento?.n===t.n;
        return (
          <div key={i} onClick={()=>setD(x=>({...x,_talento:t}))}
            style={{padding:"14px",borderRadius:12,cursor:"pointer",marginBottom:10,border:`1.5px solid ${sel?C.gold:"rgba(255,255,255,.08)"}`,background:sel?"rgba(212,166,90,.1)":C.nightLight}}>
            <p style={{margin:"0 0 4px",fontSize:14,fontWeight:700,color:sel?C.gold:C.parch}}>{t.n}</p>
            <p style={{margin:0,fontSize:12,color:`${C.parch}60`,lineHeight:1.6}}>{t.desc}</p>
          </div>
        );
      })}
      {!d._talento&&<p style={{fontSize:11,color:`${C.parch}35`,textAlign:"center"}}>Selecione um talento para continuar.</p>}
    </>
  );
}

function VaesenStep6({d,setD,camp}) {
  const rollD66=()=>{
    const d1=Math.ceil(Math.random()*6), d2=Math.ceil(Math.random()*6);
    setD(x=>({...x,souvenir:{...x.souvenir,desc:`D66 resultado: ${d1}${d2} — `}}));
  };
  return (
    <>
      <p style={S.eyebrow}>VAESEN — Vínculos e Souvenir</p>
      <h2 style={{fontSize:16,fontWeight:700,color:C.parch,margin:"3px 0 14px"}}>Suas conexões</h2>
      {d._vinculos.length>0&&(
        <div style={{marginBottom:16}}>
          <label style={S.label}>Relacionamentos com outros PJs</label>
          <p style={{fontSize:11,color:`${C.parch}40`,marginBottom:8}}>Uma frase descrevendo sua relação com cada personagem.</p>
          {d._vinculos.map((v,i)=>(
            <div key={i} style={{marginBottom:8}}>
              <label style={{...S.label,color:`${C.parch}60`,fontWeight:500}}>{v.who}</label>
              <input style={S.input} placeholder={`Sua relação com ${v.who}…`} value={v.desc}
                onChange={e=>setD(x=>{const vv=[...x._vinculos];vv[i]={...vv[i],desc:e.target.value};return{...x,_vinculos:vv};})}/>
            </div>
          ))}
        </div>
      )}
      <label style={S.label}>Souvenir</label>
      <p style={{fontSize:11,color:`${C.parch}40`,marginBottom:8,lineHeight:1.6}}>Um objeto especial que te acompanha. Ao interagir com ele durante uma cena, pode curar 2 Condições — uma vez por sessão.</p>
      <button style={{...S.btnGhost,marginBottom:10,fontSize:12,display:"inline-flex",alignItems:"center",gap:6}} onClick={rollD66}><Ico k="dice2" sz={2}/> Rolar D66 (consulte a tabela do livro)</button>
      <textarea style={{...S.textarea,height:72}} placeholder="Descreva o souvenir (ex: um medalhão de prata que pertenceu à sua avó)..." value={d.souvenir.desc} onChange={e=>setD(x=>({...x,souvenir:{...x.souvenir,desc:e.target.value}}))}/>
    </>
  );
}

function VaesenStep7({d, isNpc=false}) {
  const arch = d._archetypeData||VAESEN_ARCHETYPES[0];
  const age  = d._ageData||VAESEN_AGE[1];
  const totalAttrUsed = VAESEN_ATTRS.length*2 + d._attrs.reduce((s,a)=>s+(a.cur-2),0);
  const totalSkillUsed = d._skills.reduce((s,sk)=>s+sk.lvl,0);
  return (
    <>
      <p style={S.eyebrow}>VAESEN — Revisar</p>
      <h2 style={{fontSize:16,fontWeight:700,color:C.parch,margin:"3px 0 14px"}}>{isNpc?"Confirmar NPC":"Confirmar personagem"}</h2>
      <div style={{...S.card,padding:14,marginBottom:12}}>
        {[["Nome",d.char||"—"],["Arquétipo",d.arquétipo],["Faixa etária",age.l],["Atributos",`${totalAttrUsed}/${age.attrBudget} pts`],["Perícias",`${totalSkillUsed}/${age.skillBudget} pts`],["Recursos",d.recursos],["Talento",d._talento?.n||"(nenhum)"]].map(([k,v])=>(
          <div key={k} style={{display:"flex",justifyContent:"space-between",padding:"5px 0",borderBottom:"1px solid rgba(255,255,255,.06)",fontSize:13}}>
            <span style={{color:`${C.parch}50`}}>{k}</span><span style={{color:C.parch,fontWeight:500}}>{v}</span>
          </div>
        ))}
      </div>
      {!isNpc&&<div style={{background:`${C.gold}10`,border:`1px solid ${C.gold}25`,borderRadius:10,padding:12}}>
        <p style={{fontSize:11,color:`${C.parch}60`,lineHeight:1.6,margin:0}}>Ao enviar, o mestre receberá o rascunho para aprovação. Depois de aprovado, a ficha completa ficará disponível para jogar.</p>
      </div>}
      {isNpc&&<div style={{background:`${C.arcane}10`,border:`1px solid ${C.arcane}25`,borderRadius:10,padding:12}}>
        <p style={{fontSize:11,color:`${C.parch}60`,lineHeight:1.6,margin:0}}>O NPC será adicionado à mesa imediatamente. NPCs não acumulam XP.</p>
      </div>}
    </>
  );
}
// ── fim VAESEN ───────────────────────────────────────────────────────────────

function FichaModal({ mode, initialData, setModal, onDone, camp, isNpc=false }) {
  const total = mode==='edit' ? 4 : 5; // S3: add specialty step
  const initData = mode==='edit' ? {...initialData} : {...CHAR0};
  // Pre-populate attributes/skills for distribution step
  if(mode!=='edit' && camp) {
    initData._attrs = camp.attrs.map((k,i)=>({k,cur:2,max:i===0?5:4,key:i===0}));
    initData._skills = camp.skills.map(n=>({n,lvl:0,arch:false,marcada:false}));
    // Desconta os 2 pontos de base por atributo do orçamento disponível
    initData._attrLeft = Math.max(0, camp.attrBudget - (camp.attrs.length * 2));
    initData._skillLeft = camp.skillBudget;
    initData._specialty = {n:"",desc:""}; // S3
  }
  const [d, setD] = useState(()=>({...initData,step:1}));
  const save = () => { onDone(d); };
  const canNext = ()=>{
    if(d.step===1&&!d.char.trim()) return false;
    return true;
  };
  return (
    <Overlay onClose={()=>setModal(null)}>
      <ModalBar step={d.step} total={total} onClose={()=>setModal(null)}/>
      <div style={{flex:1,overflowY:"auto",padding:"16px 16px 4px"}}>
        {d.step===1&&<FichaStep1 d={d} setD={setD}/>}
        {d.step===2&&<FichaStep2 d={d} setD={setD}/>}
        {d.step===3&&mode!=='edit'&&<FichaStep3Specialty d={d} setD={setD}/>}
        {d.step===3&&mode==='edit'&&<FichaStep3 d={d} setD={setD} camp={camp} editMode/>}
        {d.step===4&&mode!=='edit'&&<FichaStep3Dist d={d} setD={setD}/>}
        {d.step===4&&mode==='edit'&&<FichaStep4 d={d} editMode/>}
        {d.step===5&&mode!=='edit'&&<FichaStep4 d={d} editMode={false} isNpc={isNpc}/>}
      </div>
      <div style={{display:"flex",justifyContent:"space-between",padding:"12px 16px",borderTop:"1px solid rgba(255,255,255,.08)"}}>
        {d.step>1?<button style={S.btnGhost} onClick={()=>setD(x=>({...x,step:x.step-1}))}>← Voltar</button>:<div/>}
        {d.step<total
          ?<button style={{...S.btnGold,opacity:canNext()?1:0.4}} onClick={()=>{if(!canNext())return;setD(x=>({...x,step:x.step+1}));}}>Continuar →</button>
          :<button style={{...S.btnGreen,display:"inline-flex",alignItems:"center",gap:6}} onClick={save}>{mode==='edit'?<><Ico k="check_" sz={2}/> Salvar alterações</>:isNpc?<><Ico k="mask_" sz={2}/> Criar NPC</>:<><Ico k="env" sz={2}/> Enviar rascunho</>}</button>
        }
      </div>
    </Overlay>
  );
}
function FichaStep1({d,setD}) {
  return (
    <>
      <p style={S.eyebrow}>A pessoa</p>
      <h2 style={{fontSize:16,fontWeight:700,color:C.parch,margin:"3px 0 14px"}}>Quem é seu personagem?</h2>
      {[["char","Nome do personagem","Ex: Vesna"],["role","Arquétipo / papel","Ex: Batedora, Mecânico…"],["concept","Conceito (uma frase)",'"Fugitiva que conhece atalhos…"']].map(([k,l,p])=>(
        <div key={k} style={{marginBottom:12}}>
          <label style={S.label}>{l}</label>
          <input style={S.input} placeholder={p} value={d[k]} onChange={e=>setD(x=>({...x,[k]:e.target.value}))} autoFocus={k==="char"}/>
        </div>
      ))}
      <div style={{marginBottom:12}}>
        <label style={S.label}>Aparência</label>
        <textarea style={{...S.textarea,height:60}} placeholder="Descreva a aparência física: cabelo, olhos, marcas, como se veste..." value={d.aparencia||""} onChange={e=>setD(x=>({...x,aparencia:e.target.value}))}/>
      </div>
      <div>
        <label style={S.label}>Biografia</label>
        <textarea style={{...S.textarea,height:60}} placeholder="De onde vem, o que viveu, o que o trouxe até aqui..." value={d.bio||""} onChange={e=>setD(x=>({...x,bio:e.target.value}))}/>
      </div>
    </>
  );
}
function FichaStep2({d,setD}) {
  return (
    <>
      <p style={S.eyebrow}>Personalidade</p>
      <h2 style={{fontSize:16,fontWeight:700,color:C.parch,margin:"3px 0 14px"}}>O que o move?</h2>
      {[["pride","Orgulho","Algo que o define…"],["weakness","Fraqueza","Seu calcanhar de Aquiles…"],["dream","Grande sonho","O objetivo de longo prazo…"],["buddy","Parceiro (Buddy)","O PC mais próximo…"]].map(([k,l,p])=>(
        <div key={k} style={{marginBottom:12}}>
          <label style={S.label}>{l}</label>
          <input style={S.input} placeholder={p} value={d[k]} onChange={e=>setD(x=>({...x,[k]:e.target.value}))}/>
        </div>
      ))}
      <div style={{marginBottom:12}}>
        <label style={{...S.label,display:"flex",alignItems:"center",gap:8}}>Segredo sombrio <span style={{...S.pill,background:`${C.arcane}20`,color:C.arcane,border:`1px solid ${C.arcane}40`,fontWeight:400,textTransform:"none",letterSpacing:0,fontSize:11,display:"inline-flex",alignItems:"center",gap:3}}><Ico k="eye2" sz={2}/> só mestre</span></label>
        <input style={{...S.input,background:`${C.arcane}10`,border:`1px solid ${C.arcane}30`}} placeholder="Algo do passado que ainda assombra..." value={d.darkSecret} onChange={e=>setD(x=>({...x,darkSecret:e.target.value}))}/>
      </div>
    </>
  );
}
function FichaStep3Specialty({d,setD}) {
  const sp = d._specialty||{n:"",desc:""};
  return (
    <>
      <p style={S.eyebrow}>Especialidade inicial</p>
      <h2 style={{fontSize:16,fontWeight:700,color:C.parch,margin:"3px 0 4px"}}>Sua especialidade de origem</h2>
      <div style={{background:`${C.gold}10`,border:`1px solid ${C.gold}25`,borderRadius:12,padding:14,marginBottom:16,display:"flex",gap:10}}>
        <span style={{fontSize:18}}>✦</span>
        <p style={{fontSize:12,color:`${C.parch}60`,lineHeight:1.6}}>Todo personagem começa com uma especialidade gratuita — uma técnica, truque ou conhecimento único do seu arquétipo. Pule se não souber agora, o mestre pode definir depois.</p>
      </div>
      <div style={{marginBottom:12}}>
        <label style={S.label}>Nome da especialidade</label>
        <input style={S.input} placeholder="Ex: Reflexos rápidos, Ferreiro habilidoso…" value={sp.n} onChange={e=>setD(x=>({...x,_specialty:{...x._specialty,n:e.target.value}}))}/>
      </div>
      <div>
        <label style={S.label}>Efeito (opcional)</label>
        <textarea style={{...S.textarea,height:70}} placeholder="O que essa especialidade permite fazer?" value={sp.desc} onChange={e=>setD(x=>({...x,_specialty:{...x._specialty,desc:e.target.value}}))}/>
      </div>
    </>
  );
}
function FichaStep3Dist({d,setD}) {
  const attrLeft = d._attrLeft??0;
  const skillLeft = d._skillLeft??0;
  const attrs = d._attrs||[];
  const skills = d._skills||[];

  const adjAttr = (i,delta) => {
    const a = attrs[i];
    const newVal = (a.cur||2)+delta;
    if(newVal<1||newVal>a.max) return;
    const cost = delta; // 1 ponto por nível
    if(cost>0&&attrLeft<cost) return;
    setD(x=>{
      const na=[...x._attrs];
      na[i]={...na[i],cur:newVal}; // max permanece fixo (mecânica YZE)
      return{...x,_attrs:na,_attrLeft:x._attrLeft-cost};
    });
  };

  const archCount = skills.filter(s=>s.arch).length;
  const toggleArch = (i) => {
    const s = skills[i];
    if(!s.arch && archCount>=3) return; // max 3 archetype skills
    setD(x=>{
      const ns=[...x._skills];
      const wasArch = ns[i].arch;
      ns[i]={...ns[i],arch:!wasArch};
      // If removing arch and lvl > 1, reduce to 1
      if(wasArch && ns[i].lvl>1){
        const refund = ns[i].lvl-1;
        ns[i]={...ns[i],lvl:1};
        return{...x,_skills:ns,_skillLeft:x._skillLeft+refund};
      }
      return{...x,_skills:ns};
    });
  };

  const adjSkill = (i,delta) => {
    const s = skills[i];
    const cap = s.arch ? 3 : 1;
    const newVal = (s.lvl||0)+delta;
    if(newVal<0||newVal>cap) return;
    const cost = delta;
    if(cost>0&&skillLeft<cost) return;
    setD(x=>{
      const ns=[...x._skills];
      ns[i]={...ns[i],lvl:newVal};
      return{...x,_skills:ns,_skillLeft:x._skillLeft-cost};
    });
  };

  return (
    <>
      <p style={S.eyebrow}>Distribuição de pontos</p>
      <h2 style={{fontSize:16,fontWeight:700,color:C.parch,margin:"3px 0 4px"}}>Construa seu personagem</h2>
      <p style={{fontSize:12,color:`${C.parch}50`,marginBottom:14}}>Atrib. chave: máx 5 · Perícias de arquétipo: máx 3 · Outras perícias: máx 1</p>

      {/* Contador de pontos */}
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:16}}>
        {[["Atributos",attrLeft,C.gold],["Perícias",skillLeft,C.emerald]].map(([l,v,col])=>(
          <div key={l} style={{...S.card,padding:"10px 14px",textAlign:"center"}}>
            <p style={{fontSize:10,color:`${C.parch}40`,textTransform:"uppercase",letterSpacing:"0.08em"}}>{l} restantes</p>
            <p style={{fontSize:28,fontWeight:900,color:v<=0?C.red:col,lineHeight:1.2}}>{v}</p>
          </div>
        ))}
      </div>

      {/* Atributos */}
      <p style={{...S.label,marginBottom:8}}>Atributos <span style={{fontWeight:400,color:`${C.parch}40`,fontSize:10}}>(1º = atrib. chave, máx 5 · demais máx 4)</span></p>
      <div style={{...S.card,marginBottom:14,overflow:"hidden"}}>
        {attrs.map((a,i)=>(
          <div key={a.k} style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"10px 14px",borderBottom:i<attrs.length-1?"1px solid rgba(255,255,255,.05)":"none"}}>
            <div style={{display:"flex",alignItems:"center",gap:8}}>
              <span style={{fontSize:13,color:C.parch}}>{a.k}</span>
              {i===0&&<span style={{...S.pill,background:`${C.gold}15`,color:C.gold,fontSize:10,border:`1px solid ${C.gold}25`}}>chave · máx 5</span>}
              {i>0&&<span style={{fontSize:9,color:`${C.parch}25`}}>máx 4</span>}
            </div>
            <div style={{display:"flex",alignItems:"center",gap:10}}>
              <button onClick={()=>adjAttr(i,-1)} style={{width:28,height:28,borderRadius:8,border:"1px solid rgba(255,255,255,.12)",background:"none",color:C.parch,cursor:"pointer",fontSize:16}}>−</button>
              <span style={{fontWeight:900,color:C.gold,fontSize:18,width:20,textAlign:"center"}}>{a.cur}</span>
              <button onClick={()=>adjAttr(i,+1)} style={{width:28,height:28,borderRadius:8,border:`1px solid ${attrLeft>0?`${C.gold}40`:"rgba(255,255,255,.1)"}`,background:attrLeft>0?`${C.gold}10`:"none",color:attrLeft>0?C.gold:`${C.parch}30`,cursor:"pointer",fontSize:16}}>+</button>
            </div>
          </div>
        ))}
      </div>

      {/* Perícias */}
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:8}}>
        <p style={S.label}>Perícias</p>
        <span style={{fontSize:10,color:archCount>=3?C.gold:`${C.parch}40`}}>★ Arquétipo: {archCount}/3</span>
      </div>
      <p style={{fontSize:11,color:`${C.parch}35`,marginBottom:8}}>Clique ★ para marcar perícias do seu arquétipo (máx 3 · lvl 3). As demais ficam limitadas a lvl 1.</p>
      <div style={{...S.card,overflow:"hidden"}}>
        {skills.map((s,i)=>{
          const cap = s.arch ? 3 : 1;
          const canInc = skillLeft>0 && s.lvl<cap;
          return (
            <div key={s.n} style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"8px 14px",borderBottom:i<skills.length-1?"1px solid rgba(255,255,255,.04)":"none",background:s.arch?`${C.gold}05`:"transparent"}}>
              <div style={{display:"flex",alignItems:"center",gap:6,flex:1,minWidth:0}}>
                <button onClick={()=>toggleArch(i)} title={s.arch?"Remover do arquétipo":"Marcar como arquétipo"} style={{width:20,height:20,borderRadius:5,border:`1px solid ${s.arch?C.gold:(archCount<3?"rgba(255,255,255,.15)":"rgba(255,255,255,.05)")}`,background:s.arch?`${C.gold}30`:"none",color:s.arch?C.gold:`${C.parch}25`,cursor:!s.arch&&archCount>=3?"not-allowed":"pointer",fontSize:11,lineHeight:1,flexShrink:0}}>★</button>
                <span style={{fontSize:12,color:s.arch?C.parch:`${C.parch}70`}}>{s.n}</span>
                <span style={{fontSize:9,color:`${C.parch}25`}}>máx {cap}</span>
              </div>
              <div style={{display:"flex",alignItems:"center",gap:6}}>
                <button onClick={()=>adjSkill(i,-1)} style={{width:24,height:24,borderRadius:6,border:"1px solid rgba(255,255,255,.12)",background:"none",color:s.lvl>0?C.parch:`${C.parch}20`,cursor:"pointer",fontSize:14}}>−</button>
                <span style={{fontWeight:700,color:s.lvl>0?C.gold:`${C.parch}30`,fontSize:14,width:16,textAlign:"center"}}>{s.lvl}</span>
                <button onClick={()=>adjSkill(i,+1)} style={{width:24,height:24,borderRadius:6,border:`1px solid ${canInc?`${C.gold}40`:"rgba(255,255,255,.1)"}`,background:canInc?`${C.gold}10`:"none",color:canInc?C.gold:`${C.parch}20`,cursor:canInc?"pointer":"not-allowed",fontSize:14}}>+</button>
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}

function FichaStep3({d,setD,camp,editMode}) {
  if(editMode) return (
    <>
      <p style={S.eyebrow}>Estado</p>
      <h2 style={{fontSize:16,fontWeight:700,color:C.parch,margin:"3px 0 14px"}}>Condições & estado</h2>
      <div style={{display:"flex",flexDirection:"column",gap:12}}>
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",...S.card,padding:"12px 14px"}}>
          <span style={{fontSize:13,color:C.parch}}>Quebrado</span>
          <button onClick={()=>setD(x=>({...x,broken:!x.broken}))} style={{...S.pill,background:d.broken?`${C.red}20`:"rgba(255,255,255,.05)",color:d.broken?C.red:`${C.parch}50`,border:`1px solid ${d.broken?C.red:"rgba(255,255,255,.1)"}`,cursor:"pointer"}}>{d.broken?"Sim":"Não"}</button>
        </div>
        <div style={S.card}>
          {(d.attributes||[]).map((a,i)=>(
            <div key={a.k} style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"10px 14px",borderBottom:i<(d.attributes.length-1)?"1px solid rgba(255,255,255,.05)":"none"}}>
              <span style={{fontSize:13,color:C.parch}}>{a.k}</span>
              <div style={{display:"flex",alignItems:"center",gap:8}}>
                <button onClick={()=>setD(x=>{const at=[...x.attributes];at[i]={...at[i],cur:Math.max(0,at[i].cur-1)};return{...x,attributes:at};})} style={{...S.editBtn,fontSize:16}}>−</button>
                <span style={{fontWeight:700,color:C.parch,width:20,textAlign:"center"}}>{a.cur}<span style={{color:`${C.parch}40`,fontSize:11}}>/{a.max}</span></span>
                <button onClick={()=>setD(x=>{const at=[...x.attributes];at[i]={...at[i],cur:Math.min(at[i].max,at[i].cur+1)};return{...x,attributes:at};})} style={{...S.editBtn,fontSize:16}}>+</button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
  return (
    <>
      <p style={S.eyebrow}>Atributos</p>
      <h2 style={{fontSize:16,fontWeight:700,color:C.parch,margin:"3px 0 6px"}}>Aguardando o mestre</h2>
      <div style={{background:`${C.gold}10`,border:`1px solid ${C.gold}30`,borderRadius:12,padding:14,marginBottom:16,display:"flex",gap:10}}>
        <Ico k="lock" sz={3}/>
        <p style={{fontSize:12,color:`${C.parch}60`}}>O mestre libera o orçamento após revisar sua ficha.</p>
      </div>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
        {(camp?.attrs||["Força","Agilidade","Perspicácia","Empatia"]).map(a=>(
          <div key={a} style={{...S.card,padding:14,textAlign:"center"}}><p style={{fontSize:11,color:`${C.parch}30`,marginBottom:4}}>{a}</p><p style={{fontSize:24,fontWeight:900,color:`${C.parch}20`}}>—</p></div>
        ))}
      </div>
    </>
  );
}
function FichaStep4({d,editMode,isNpc=false}) {
  return (
    <>
      <p style={S.eyebrow}>{editMode?"Revisar edições":"Revisar"}</p>
      <h2 style={{fontSize:16,fontWeight:700,color:C.parch,margin:"3px 0 14px"}}>{editMode?"Confirmar alterações":isNpc?"Confirmar NPC":"Enviar para o mestre"}</h2>
      <div style={{...S.card,padding:16,marginBottom:14}}>
        {[["Nome",d.char||"—"],["Arquétipo",d.role||"—"],["Conceito",d.concept||"—"]].map(([k,v])=>(
          <div key={k} style={{display:"flex",justifyContent:"space-between",padding:"6px 0",borderBottom:"1px solid rgba(255,255,255,.06)",fontSize:13}}>
            <span style={{color:`${C.parch}50`}}>{k}</span>
            <span style={{color:C.parch,fontWeight:500,maxWidth:220,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{v}</span>
          </div>
        ))}
      </div>
      {!editMode&&!isNpc&&<div style={{background:`${C.arcane}10`,border:`1px solid ${C.arcane}25`,borderRadius:12,padding:14,display:"flex",gap:10,alignItems:"flex-start"}}><Ico k="bulb" sz={3}/><p style={{fontSize:12,color:`${C.parch}60`}}>O mestre verá todos os campos, incluindo seu Segredo Sombrio.</p></div>}
      {!editMode&&isNpc&&<div style={{background:`${C.arcane}10`,border:`1px solid ${C.arcane}25`,borderRadius:12,padding:14,display:"flex",gap:10,alignItems:"flex-start"}}><Ico k="mask_" sz={3}/><p style={{fontSize:12,color:`${C.parch}60`}}>O NPC será adicionado à mesa imediatamente. NPCs não acumulam XP.</p></div>}
    </>
  );
}

function EpisodioWizard({camp,setModal,onDone}) {
  const n = ((camp?.episodes||[]).reduce((m,e)=>Math.max(m,e.n||0),0))+1;
  const today = new Date().toLocaleDateString('pt-BR');
  // cenas = também são os marcos da timeline (cada cena com título vira um marco)
  const [d,setD] = useState({step:1,title:`Sessão ${n}`,when:today,mood:[],summary:"",cenas:[],arquivos:[],xp:{}});
  const liberados = (camp?.players||[]).filter(p=>p.status==="liberada");
  const fileInputRef = useRef(null);
  const MOODS=[["macao","Ação"],["mdrama","Drama"],["mmisterio","Mistério"],["mcomedia","Comédia"],["mtensao","Tensão"],["mtragedia","Tragédia"],["mvitoria","Vitória"],["mhorror","Horror"],["mrevelacao","Revelação"],["mromance","Romance"],["mexplora","Exploração"],["mpolitica","Política"]];
  const toggleMood=(v)=>setD(x=>({...x,mood:x.mood.includes(v)?x.mood.filter(m=>m!==v):[...x.mood,v]}));
  const addCena=()=>setD(x=>({...x,cenas:[...x.cenas,{id:Date.now()+Math.random(),title:"",desc:""}]}));
  const updCena=(id,field,val)=>setD(x=>({...x,cenas:x.cenas.map(c=>c.id===id?{...c,[field]:val}:c)}));
  const delCena=(id)=>setD(x=>({...x,cenas:x.cenas.filter(c=>c.id!==id)}));
  const onFilesSelected=(files)=>{
    const added=Array.from(files).map(f=>({id:Date.now()+Math.random(),name:f.name,size:f.size,ftype:f.type,
      preview:f.type.startsWith("image/")?URL.createObjectURL(f):null}));
    setD(x=>({...x,arquivos:[...x.arquivos,...added]}));
  };
  const delArquivo=(id)=>setD(x=>({...x,arquivos:x.arquivos.filter(a=>a.id!==id)}));
  const total=6;
  const rowStyle={display:"flex",justifyContent:"space-between",padding:"6px 0",borderBottom:"1px solid rgba(255,255,255,.06)",fontSize:13,gap:8};
  const fileIcon=(ftype)=>ftype?.startsWith("image/")?"image_":ftype?.includes("pdf")?"chip":ftype?.startsWith("audio/")?"music_":ftype?.startsWith("video/")?"film_":"clip_";
  const fmtSize=(b)=>b>1048576?`${(b/1048576).toFixed(1)} MB`:b>1024?`${(b/1024).toFixed(0)} KB`:`${b} B`;

  const steps=[null,
    // Passo 1: Título + Data + Atmosfera
    <>
      <p style={S.eyebrow}>Novo episódio · {n}</p>
      <h2 style={{fontSize:16,fontWeight:700,color:C.parch,margin:"3px 0 4px"}}>Qual foi o título da sessão?</h2>
      <p style={{fontSize:12,color:`${C.parch}50`,marginBottom:14}}>Dê um nome ao capítulo que acaba de ocorrer.</p>
      <label style={S.label}>Título do capítulo</label>
      <input style={S.input} value={d.title} onChange={e=>setD(x=>({...x,title:e.target.value}))} placeholder="Ex: A Fuga de Estação Ômega" autoFocus/>
      <label style={{...S.label,marginTop:14}}>Quando foi a sessão?</label>
      <input style={S.input} value={d.when} onChange={e=>setD(x=>({...x,when:e.target.value}))} placeholder="dd/mm/aaaa"/>
      <label style={{...S.label,marginTop:14}}>Atmosfera</label>
      <p style={{fontSize:12,color:`${C.parch}40`,margin:"4px 0 10px"}}>Como foi o clima da sessão? Selecione quantos quiser.</p>
      <div style={{display:"flex",flexWrap:"wrap",gap:8}}>
        {MOODS.map(([icon,label])=>{const v=label;return(
          <button key={v} onClick={()=>toggleMood(v)} style={{background:d.mood.includes(v)?`${C.gold}22`:"rgba(255,255,255,.04)",border:`1px solid ${d.mood.includes(v)?C.gold+"70":"rgba(255,255,255,.1)"}`,borderRadius:20,padding:"6px 12px",color:d.mood.includes(v)?C.gold:`${C.parch}60`,fontSize:12,cursor:"pointer",transition:"all .15s",display:"inline-flex",alignItems:"center",gap:5}}>
            <Ico k={icon} sz={2}/> {label}
          </button>
        );})}
      </div>
    </>,
    // Passo 2: Resumo narrativo
    <>
      <p style={S.eyebrow}>O Acervo</p>
      <h2 style={{fontSize:16,fontWeight:700,color:C.parch,margin:"3px 0 4px"}}>Registre o que aconteceu</h2>
      <p style={{fontSize:12,color:`${C.parch}50`,marginBottom:12}}>Escreva como se fosse um livro. Vai para o Diário do Cronista.</p>
      <textarea style={{...S.textarea,height:190}} value={d.summary} onChange={e=>setD(x=>({...x,summary:e.target.value}))} placeholder="A nave caiu pesadamente na areia, levantando uma nuvem de poeira alaranjada..."/>
    </>,
    // Passo 3: Cenas (= marcos da timeline)
    <>
      <p style={S.eyebrow}>Cenas & Linha do tempo</p>
      <h2 style={{fontSize:16,fontWeight:700,color:C.parch,margin:"3px 0 4px"}}>O que aconteceu?</h2>
      <p style={{fontSize:12,color:`${C.parch}50`,marginBottom:4}}>Cada cena com título vira automaticamente um marco na linha do tempo.</p>
      <p style={{fontSize:11,color:`${C.parch}30`,marginBottom:14,fontStyle:"italic"}}>A descrição é opcional — é só pra você lembrar os detalhes depois.</p>
      <div style={{display:"flex",flexDirection:"column",gap:10}}>
        {d.cenas.map((cena,ci)=>(
          <div key={cena.id} style={{...S.card,padding:12,borderLeft:`2px solid ${C.gold}40`}}>
            <div style={{display:"flex",gap:8,marginBottom:8,alignItems:"center"}}>
              <span style={{fontSize:11,color:`${C.gold}60`,fontWeight:700,flexShrink:0}}>◌ {ci+1}</span>
              <input style={{...S.input,flex:1,marginBottom:0}} value={cena.title} onChange={e=>updCena(cena.id,"title",e.target.value)} placeholder="O que aconteceu? (vira um marco)"/>
              <KebabMenu items={[{label:"Excluir",icon:"trash",danger:true,confirm:true,confirmMsg:"Remover cena?",onClick:()=>delCena(cena.id)}]}/>
            </div>
            <textarea style={{...S.textarea,height:56,fontSize:12}} value={cena.desc} onChange={e=>updCena(cena.id,"desc",e.target.value)} placeholder="Detalhes da cena (opcional)…"/>
          </div>
        ))}
        <button style={{...S.btnGhost,alignSelf:"flex-start",fontSize:12}} onClick={addCena}>+ Adicionar cena</button>
        {d.cenas.length===0&&<p style={{fontSize:12,color:`${C.parch}30`,fontStyle:"italic",paddingLeft:2}}>Nenhuma cena ainda — pode pular.</p>}
      </div>
    </>,
    // Passo 4: XP livre por personagem
    (()=>{
      const setXp=(char,val)=>setD(x=>({...x,xp:{...x.xp,[char]:Math.max(0,val)}}));
      const xpTotal=liberados.reduce((s,p)=>s+(d.xp[p.char]||0),0);
      // Bug16: guard para lista vazia
      const distribuirIgual=()=>{
        if(liberados.length===0) return;
        const val=d.xp[liberados[0].char]||1;
        const upd={};liberados.forEach(p=>{upd[p.char]=val;});
        setD(x=>({...x,xp:{...x.xp,...upd}}));
      };
      return (
        <>
          <p style={S.eyebrow}>Distribuição de XP</p>
          <h2 style={{fontSize:16,fontWeight:700,color:C.parch,margin:"3px 0 4px"}}>Quanto cada um ganhou?</h2>
          <p style={{fontSize:12,color:`${C.parch}50`,marginBottom:6}}>Defina livremente o XP de cada personagem.</p>
          {liberados.length>0&&(
            <button onClick={distribuirIgual} style={{...S.pill,background:`${C.gold}15`,color:C.gold,border:`1px solid ${C.gold}30`,cursor:"pointer",marginBottom:14,fontSize:12}}>Distribuir igual para todos ({d.xp[liberados[0]?.char]||1} XP)</button>
          )}
          {liberados.length===0&&<p style={{fontSize:13,color:`${C.parch}30`,fontStyle:"italic",padding:"16px 0",textAlign:"center"}}>Nenhuma ficha liberada ainda.</p>}
          {liberados.map(p=>(
            <div key={p.char} style={{...S.card,padding:"10px 14px",marginBottom:10,display:"flex",alignItems:"center",justifyContent:"space-between"}}>
              <div style={{display:"flex",alignItems:"center",gap:8}}>
                {p.avatar?<img src={p.avatar} style={{width:28,height:28,borderRadius:"50%",objectFit:"cover"}} alt={p.char}/>:<div style={{width:28,height:28,borderRadius:"50%",background:C.nightDark,border:`1px solid ${C.gold}30`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:12,fontWeight:700,color:C.gold}}>{p.char.charAt(0)}</div>}
                <span style={{fontWeight:700,color:C.parch,fontSize:13}}>{p.char}</span>
              </div>
              <div style={{display:"flex",alignItems:"center",gap:8}}>
                <button onClick={()=>setXp(p.char,(d.xp[p.char]||0)-1)} style={{background:"rgba(255,255,255,.05)",border:"none",borderRadius:6,width:28,height:28,cursor:"pointer",color:C.parch,fontSize:16}}>−</button>
                <span style={{fontSize:22,fontWeight:900,color:(d.xp[p.char]||0)>0?C.gold:`${C.parch}30`,minWidth:24,textAlign:"center"}}>{d.xp[p.char]||0}</span>
                <button onClick={()=>setXp(p.char,(d.xp[p.char]||0)+1)} style={{background:`${C.gold}15`,border:"none",borderRadius:6,width:28,height:28,cursor:"pointer",color:C.gold,fontSize:16}}>+</button>
                <span style={{fontSize:11,color:`${C.parch}30`,marginLeft:2}}>XP</span>
              </div>
            </div>
          ))}
          {liberados.length>0&&<p style={{fontSize:11,color:`${C.parch}30`,textAlign:"right",marginTop:4}}>Total: {xpTotal} XP distribuídos</p>}
        </>
      );
    })(),
    // Passo 5: Arquivos (mockup de upload)
    <>
      <p style={S.eyebrow}>Acervo visual</p>
      <h2 style={{fontSize:16,fontWeight:700,color:C.parch,margin:"3px 0 4px"}}>Imagens, mapas e arquivos</h2>
      <p style={{fontSize:12,color:`${C.parch}50`,marginBottom:16}}>Suba os arquivos usados na sessão para revisitar depois — mapas, artes, fotos da mesa, músicas.</p>
      {/* Drop zone */}
      <div
        onDragOver={e=>{e.preventDefault();e.currentTarget.dataset.hover="1";e.currentTarget.style.borderColor=C.gold;e.currentTarget.style.background=`${C.gold}08`;}}
        onDragLeave={e=>{e.currentTarget.style.borderColor="rgba(255,255,255,.12)";e.currentTarget.style.background="transparent";}}
        onDrop={e=>{e.preventDefault();e.currentTarget.style.borderColor="rgba(255,255,255,.12)";e.currentTarget.style.background="transparent";onFilesSelected(e.dataTransfer.files);}}
        onClick={()=>fileInputRef.current?.click()}
        style={{border:"2px dashed rgba(255,255,255,.12)",borderRadius:12,padding:"28px 20px",textAlign:"center",cursor:"pointer",transition:"border-color .15s, background .15s",marginBottom:16}}
      >
        <div style={{display:"flex",justifyContent:"center",marginBottom:8}}><Ico k="folder_" sz={5}/></div>
        <p style={{color:C.parch,fontWeight:600,fontSize:14,marginBottom:4}}>Arraste arquivos aqui</p>
        <p style={{color:`${C.parch}40`,fontSize:12}}>ou clique para selecionar · imagens, PDFs, áudio…</p>
        <input ref={fileInputRef} type="file" multiple accept="image/*,.pdf,audio/*,video/*" style={{display:"none"}} onChange={e=>{onFilesSelected(e.target.files);e.target.value="";}}/>
      </div>
      {/* Grid de arquivos */}
      {d.arquivos.length>0&&(
        <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(90px,1fr))",gap:8}}>
          {d.arquivos.map(a=>(
            <div key={a.id} style={{position:"relative",borderRadius:10,overflow:"hidden",background:"rgba(255,255,255,.06)",aspectRatio:"1",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center"}}>
              {a.preview
                ?<img src={a.preview} style={{width:"100%",height:"100%",objectFit:"cover",display:"block"}} alt={a.name}/>
                :<div style={{display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",padding:8,gap:4,height:"100%"}}>
                  <span style={{fontSize:26}}>{fileIcon(a.ftype)}</span>
                  <p style={{fontSize:9,color:`${C.parch}60`,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",width:"100%",textAlign:"center",padding:"0 4px"}}>{a.name}</p>
                  <p style={{fontSize:9,color:`${C.parch}30`}}>{fmtSize(a.size)}</p>
                </div>
              }
              {/* overlay com nome no hover — simplificado: sempre visível se imagem */}
              {a.preview&&<div style={{position:"absolute",bottom:0,left:0,right:0,background:"rgba(0,0,0,.55)",padding:"3px 6px"}}>
                <p style={{fontSize:9,color:"rgba(255,255,255,.7)",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{a.name}</p>
              </div>}
              <KebabMenu items={[{label:"Excluir",icon:"trash",danger:true,confirm:true,confirmMsg:"Remover?",toastLabel:"Arquivo removido",onClick:()=>delArquivo(a.id)}]}/>
            </div>
          ))}
        </div>
      )}
      {d.arquivos.length===0&&<p style={{fontSize:12,color:`${C.parch}30`,fontStyle:"italic",textAlign:"center",marginTop:4}}>Nenhum arquivo ainda — pode pular.</p>}
    </>,
    // Passo 6: Confirmar
    <>
      <p style={S.eyebrow}>Confirmar</p>
      <h2 style={{fontSize:16,fontWeight:700,color:C.parch,margin:"3px 0 14px"}}>Selar o episódio</h2>
      <div style={{...S.card,padding:16,marginBottom:12}}>
        {[
          ["Título",d.title||"—"],
          ["Data",d.when||"—"],
          ["Atmosfera",d.mood.join(", ")||"—"],
          ["Registro",d.summary?`${d.summary.slice(0,60)}…`:"(vazio)"],
          ["Cenas / marcos",`${d.cenas.filter(c=>c.title).length} registradas`],
          ["Arquivos",d.arquivos.length?`${d.arquivos.length} arquivo${d.arquivos.length>1?"s":""}`:"nenhum"],
          ["XP",(()=>liberados.map(p=>`${p.char}: ${d.xp[p.char]||0}`).join(" · ")||"nenhuma ficha")()],
        ].map(([k,v])=>(
          <div key={k} style={rowStyle}>
            <span style={{color:`${C.parch}50`,flexShrink:0}}>{k}</span>
            <span style={{color:C.parch,fontWeight:500,textAlign:"right",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",maxWidth:200}}>{v}</span>
          </div>
        ))}
      </div>
      <p style={{fontSize:12,color:`${C.parch}40`}}>Ao confirmar, o episódio é criado e selado. O registro entra no Diário e os jogadores são notificados para evoluírem.</p>
    </>
  ];

  return (
    <Overlay onClose={()=>setModal(null)}>
      <ModalBar step={d.step} total={total} onClose={()=>setModal(null)}/>
      <div style={{flex:1,overflowY:"auto",padding:"16px 16px 4px"}}>{steps[d.step]}</div>
      <div style={{display:"flex",justifyContent:"space-between",padding:"12px 16px",borderTop:"1px solid rgba(255,255,255,.08)"}}>
        {d.step>1?<button style={S.btnGhost} onClick={()=>setD(x=>({...x,step:x.step-1}))}>← Voltar</button>:<div/>}
        {d.step<total
          ?<button style={{...S.btnGold,opacity:d.step===1&&!d.title.trim()?0.4:1}} onClick={()=>{if(d.step===1&&!d.title.trim())return;setD(x=>({...x,step:x.step+1}));}}>Continuar →</button>
          :<button style={S.btnGreen} onClick={()=>onDone(d)}>✓ Selar episódio</button>
        }
      </div>
    </Overlay>
  );
}

function QuickEditModal({fields,setModal,onSave}) {
  const init=Object.fromEntries(fields.map(f=>[f.key,f.value||""]));
  const [d,setD]=useState(init);
  // Bug11: desabilitar Salvar se algum campo obrigatório estiver vazio
  const canSave=fields.filter(f=>f.required).every(f=>d[f.key]?.trim());
  return (
    <Overlay onClose={()=>setModal(null)}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"12px 16px",borderBottom:"1px solid rgba(255,255,255,.08)"}}>
        <span style={{fontWeight:700,color:C.parch,fontSize:15}}>Editar</span>
        <button onClick={()=>setModal(null)} style={{background:"none",border:"none",color:`${C.parch}40`,cursor:"pointer",fontSize:20}}>×</button>
      </div>
      <div style={{padding:"16px",display:"flex",flexDirection:"column",gap:12,overflowY:"auto",maxHeight:"60dvh"}}>
        {fields.map((f,fi)=>(
          <div key={f.key}>
            <label style={S.label}>{f.label}{f.required&&<span style={{color:C.red,marginLeft:2}}>*</span>}</label>
            {f.multiline
              ?<textarea style={{...S.textarea,height:72,border:f.required&&!d[f.key]?.trim()?`1px solid ${C.red}60`:undefined}} value={d[f.key]} placeholder={f.placeholder||""}
                  onChange={e=>setD(x=>({...x,[f.key]:e.target.value}))}
                  onKeyDown={e=>{if(e.key==="Escape")setModal(null);}}
                  autoFocus={fi===0}/>
              :<input style={{...S.input,border:f.required&&!d[f.key]?.trim()?`1px solid ${C.red}60`:undefined}} value={d[f.key]} placeholder={f.placeholder||""} autoFocus={fi===0}
                onChange={e=>setD(x=>({...x,[f.key]:e.target.value}))}
                onKeyDown={e=>{if(e.key==="Enter"&&canSave)onSave(d);if(e.key==="Escape")setModal(null);}}/>
            }
          </div>
        ))}
      </div>
      <div style={{display:"flex",justifyContent:"flex-end",gap:10,padding:"12px 16px",borderTop:"1px solid rgba(255,255,255,.08)"}}>
        <button style={S.btnGhost} onClick={()=>setModal(null)}>Cancelar</button>
        <button style={{...S.btnGold,opacity:canSave?1:.45,cursor:canSave?"pointer":"not-allowed"}} onClick={()=>{if(!canSave)return;onSave(d);showToast("Salvo");}}>✓ Salvar</button>
      </div>
    </Overlay>
  );
}


function EditCampModal({camp,setModal,onSave}) {
  const [draft,setDraft] = useState({
    title:camp?.title||"",
    desc:camp?.desc||"",
    preset:camp?.preset||"",
    attrBudget:camp?.attrBudget||14,
    skillBudget:camp?.skillBudget||10,
    attrs:[...(camp?.attrs||["Força","Agilidade","Perspicácia","Empatia"])],
    skills:[...(camp?.skills||[])]
  });
  return (
    <Overlay onClose={()=>setModal(null)}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"12px 16px",borderBottom:"1px solid rgba(255,255,255,.08)"}}>
        <span style={{fontWeight:700,color:C.parch}}>Editar campanha</span>
        <button onClick={()=>setModal(null)} style={{background:"none",border:"none",color:`${C.parch}40`,cursor:"pointer",fontSize:20}}>×</button>
      </div>
      <div style={{flex:1,overflowY:"auto",padding:"16px"}}>
        <label style={S.label}>Título</label>
        <input style={{...S.input,marginBottom:12}} value={draft.title} onChange={e=>setDraft(d=>({...d,title:e.target.value}))}/>
        <label style={S.label}>Descrição</label>
        <textarea style={{...S.textarea,height:60,marginBottom:12}} value={draft.desc} onChange={e=>setDraft(d=>({...d,desc:e.target.value}))} placeholder="Ficção científica islâmica..."/>
        <label style={S.label}>Preset (sistema)</label>
        <input style={{...S.input,marginBottom:16}} value={draft.preset} onChange={e=>setDraft(d=>({...d,preset:e.target.value}))} placeholder="Ex: Pool d6 · Dano em atributo"/>
        <p style={{...S.label,marginBottom:8}}>Orçamento</p>
        {[{k:"attrBudget",l:"Pontos de atributo",min:8,max:20},{k:"skillBudget",l:"Pontos de perícia",min:4,max:16}].map(f=>(
          <div key={f.k} style={{marginBottom:16}}>
            <div style={{display:"flex",justifyContent:"space-between",marginBottom:6}}>
              <label style={{fontSize:13,color:`${C.parch}80`}}>{f.l}</label>
              <span style={{fontWeight:900,color:C.gold,fontSize:20}}>{draft[f.k]}</span>
            </div>
            <input type="range" min={f.min} max={f.max} value={draft[f.k]} onChange={e=>setDraft(d=>({...d,[f.k]:+e.target.value}))} style={{width:"100%",accentColor:C.gold}}/>
          </div>
        ))}
        <p style={{...S.label,marginBottom:8}}>Atributos</p>
        {draft.attrs.map((a,i)=>(
          <div key={i} style={{marginBottom:8,display:"flex",gap:8}}>
            <input value={a} onChange={e=>{const at=[...draft.attrs];at[i]=e.target.value;setDraft(d=>({...d,attrs:at}));}} style={{...S.input}}/>
            <button onClick={()=>setDraft(d=>({...d,attrs:d.attrs.filter((_,j)=>j!==i)}))} style={{...S.btnGhost,padding:"6px 12px"}}>−</button>
          </div>
        ))}
        <button onClick={()=>setDraft(d=>({...d,attrs:[...d.attrs,"Novo atributo"]}))} style={{background:"none",border:"none",color:C.gold,cursor:"pointer",fontSize:12,marginBottom:16}}>+ Adicionar atributo</button>
        <p style={{...S.label,marginBottom:8}}>Perícias</p>
        {draft.skills.map((s,i)=>(
          <div key={i} style={{marginBottom:8,display:"flex",gap:8}}>
            <input value={s} onChange={e=>{const sk=[...draft.skills];sk[i]=e.target.value;setDraft(d=>({...d,skills:sk}));}} style={{...S.input}}/>
            <button onClick={()=>setDraft(d=>({...d,skills:d.skills.filter((_,j)=>j!==i)}))} style={{...S.btnGhost,padding:"6px 12px"}}>−</button>
          </div>
        ))}
        <button onClick={()=>setDraft(d=>({...d,skills:[...d.skills,"Nova perícia"]}))} style={{background:"none",border:"none",color:C.gold,cursor:"pointer",fontSize:12}}>+ Adicionar perícia</button>
      </div>
      <div style={{display:"flex",justifyContent:"flex-end",gap:10,padding:"12px 16px",borderTop:"1px solid rgba(255,255,255,.08)"}}>
        <button style={S.btnGhost} onClick={()=>setModal(null)}>Cancelar</button>
        <button style={S.btnGold} onClick={()=>onSave(draft)}>✓ Salvar</button>
      </div>
    </Overlay>
  );
}

function EditEpisodeModal({episode,setModal,onSave,onDelete}) {
  const [draft,setDraft] = useState({title:episode?.title||"",summary:episode?.summary||""});
  const [confirmDel,setConfirmDel] = useState(false);
  return (
    <Overlay onClose={()=>setModal(null)}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"12px 16px",borderBottom:"1px solid rgba(255,255,255,.08)"}}>
        <span style={{fontWeight:700,color:C.parch}}>Editar EP. {episode?.n}</span>
        <button onClick={()=>setModal(null)} style={{background:"none",border:"none",color:`${C.parch}40`,cursor:"pointer",fontSize:20}}>×</button>
      </div>
      <div style={{flex:1,overflowY:"auto",padding:"16px"}}>
        <label style={S.label}>Título do capítulo</label>
        <input style={{...S.input,marginBottom:14}} value={draft.title} onChange={e=>setDraft(d=>({...d,title:e.target.value}))}/>
        <label style={S.label}>Registro da sessão</label>
        <textarea style={{...S.textarea,height:120}} value={draft.summary} onChange={e=>setDraft(d=>({...d,summary:e.target.value}))} placeholder="Registo do episódio..."/>
        <div style={{marginTop:20,paddingTop:16,borderTop:"1px solid rgba(255,255,255,.08)"}}>
          {confirmDel
            ? <div style={{display:"flex",gap:8,alignItems:"center"}}>
                <span style={{fontSize:12,color:C.red,fontWeight:600}}>Excluir este episódio?</span>
                <button style={{...S.btnRed,padding:"6px 12px"}} onClick={onDelete}>Sim, excluir</button>
                <button style={{...S.btnGhost,padding:"6px 12px",fontSize:12}} onClick={()=>setConfirmDel(false)}>Não</button>
              </div>
            : <button style={{...S.btnRed,display:"inline-flex",alignItems:"center",gap:5}} onClick={()=>setConfirmDel(true)}><Ico k="trash" sz={2}/> Excluir episódio</button>
          }
        </div>
      </div>
      <div style={{display:"flex",justifyContent:"flex-end",gap:10,padding:"12px 16px",borderTop:"1px solid rgba(255,255,255,.08)"}}>
        <button style={S.btnGhost} onClick={()=>setModal(null)}>Cancelar</button>
        <button style={S.btnGold} onClick={()=>onSave(draft)}>✓ Salvar</button>
      </div>
    </Overlay>
  );
}

function Login({onLogin}) {
  // ── Modo local (sem Supabase configurado): demo direto ──────────────────
  if(!hasSb) {
    const linkBtn={background:"none",border:"none",color:`${C.parch}55`,fontSize:11,cursor:"pointer",padding:0,fontFamily:BF};
    return (
      <div style={{minHeight:"100dvh",background:C.night,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",padding:24}}>
        <div style={{marginBottom:8}}><Logo variant={2} height={210}/></div>
        <p style={{fontFamily:BF,fontStyle:"italic",color:`${C.parch}50`,fontSize:15,marginBottom:32,textAlign:"center"}}>"Onde campanhas ganham memória."</p>
        <button style={{...S.btnGold,fontSize:16,padding:"14px 36px",letterSpacing:"0.05em"}} onClick={()=>onLogin({email:"demo@ligalatica.app",name:"Demo"})}>
          Entrar no acervo
        </button>
        <p style={{fontFamily:BF,fontSize:10,color:`${C.parch}25`,marginTop:16,textAlign:"center"}}>Modo demo local · configure Supabase para auth real</p>
      </div>
    );
  }

  // ── Modo Supabase: Email + Senha ─────────────────────────────────────────
  const [mode,setMode]=useState("login"); // "login" | "signup" | "reset"
  const [email,setEmail]=useState("");
  const [password,setPassword]=useState("");
  const [name,setName]=useState("");
  const [loading,setLoading]=useState(false);
  const [err,setErr]=useState("");
  const [msg,setMsg]=useState("");

  const inp={
    display:"block",width:"100%",boxSizing:"border-box",
    background:"rgba(0,0,0,.35)",border:"1px solid rgba(200,160,66,.25)",
    borderRadius:6,color:C.parch,fontFamily:BF,fontSize:14,padding:"10px 12px",
    outline:"none",marginBottom:12,
  };
  const card={
    width:"100%",maxWidth:360,background:"rgba(255,255,255,.04)",
    border:"1px solid rgba(200,160,66,.18)",borderRadius:12,padding:"28px 24px",
  };
  const linkBtn={background:"none",border:"none",color:`${C.parch}55`,fontSize:11,cursor:"pointer",padding:0,fontFamily:BF};

  const switchMode=(m)=>{setMode(m);setErr("");setMsg("");};

  async function handleSubmit(e){
    e.preventDefault();
    if(!email.trim()){setErr("Informe seu e-mail.");return;}
    setLoading(true);setErr("");setMsg("");

    if(mode==="reset"){
      const {error}=await sb.auth.resetPasswordForEmail(email.trim().toLowerCase(),{
        redirectTo:`${window.location.origin}?reset=1`,
      });
      setLoading(false);
      if(error){setErr(error.message);return;}
      setMsg("E-mail de recuperação enviado! Verifique sua caixa de entrada.");
      return;
    }

    if(mode==="signup"){
      if(!password||password.length<6){setErr("Senha deve ter pelo menos 6 caracteres.");setLoading(false);return;}
      const {data,error}=await sb.auth.signUp({
        email:email.trim().toLowerCase(),
        password,
        options:{data:{name:name.trim()||email.split("@")[0]}},
      });
      setLoading(false);
      if(error){setErr(error.message);return;}
      if(data?.user?.identities?.length===0){setErr("E-mail já cadastrado. Tente fazer login.");return;}
      setMsg("Conta criada! Verifique seu e-mail para confirmar e depois faça login.");
      switchMode("login");
      return;
    }

    // login
    if(!password){setErr("Informe sua senha.");setLoading(false);return;}
    const {data,error}=await sb.auth.signInWithPassword({
      email:email.trim().toLowerCase(),
      password,
    });
    setLoading(false);
    if(error){
      if(error.message.includes("Invalid login")||error.message.includes("invalid_credentials"))
        setErr("E-mail ou senha incorretos.");
      else if(error.message.includes("Email not confirmed"))
        setErr("Confirme seu e-mail antes de entrar. Verifique sua caixa de entrada.");
      else setErr(error.message);
      return;
    }
    const u=data.user;
    onLogin({id:u.id,email:u.email,name:u.user_metadata?.name||u.email.split("@")[0]});
  }

  const titles={login:"Entrar no acervo",signup:"Criar conta",reset:"Recuperar senha"};
  const btnLabels={login:"Entrar ✦",signup:"Criar conta ✦",reset:"Enviar e-mail de recuperação"};

  return (
    <div style={{minHeight:"100dvh",background:C.night,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",padding:24}}>
      <div style={{marginBottom:8}}><Logo variant={2} height={210}/></div>
      <p style={{fontFamily:BF,fontStyle:"italic",color:`${C.parch}50`,fontSize:15,marginBottom:32,textAlign:"center"}}>"Onde campanhas ganham memória."</p>
      <div style={card}>
        <p style={{fontFamily:BF,fontWeight:700,fontSize:15,color:C.gold,marginBottom:16,textAlign:"center"}}>{titles[mode]}</p>
        <form onSubmit={handleSubmit}>
          {mode==="signup"&&<input style={inp} type="text" placeholder="Seu nome" value={name}
            onChange={e=>{setName(e.target.value);setErr("");}} autoComplete="name" autoFocus/>}
          <input style={inp} type="email" placeholder="seu@email.com" value={email}
            onChange={e=>{setEmail(e.target.value);setErr("");}} autoComplete="email" autoFocus={mode!=="signup"}/>
          {mode!=="reset"&&<input style={{...inp,marginBottom:4}} type="password" placeholder="Senha"
            value={password} onChange={e=>{setPassword(e.target.value);setErr("");}} autoComplete={mode==="login"?"current-password":"new-password"}/>}
          {mode==="login"&&<div style={{textAlign:"right",marginBottom:12}}>
            <button type="button" style={linkBtn} onClick={()=>switchMode("reset")}>Esqueci a senha</button>
          </div>}
          {err&&<p style={{color:C.red,fontSize:12,marginBottom:8,lineHeight:1.4}}>{err}</p>}
          {msg&&<p style={{color:C.emerald,fontSize:12,marginBottom:8,lineHeight:1.4}}>{msg}</p>}
          <button type="submit" disabled={loading}
            style={{...S.btnGold,width:"100%",fontSize:14,padding:"11px 0",marginTop:4,opacity:loading?.6:1}}>
            {loading?"Aguarde…":btnLabels[mode]}
          </button>
        </form>
        <div style={{textAlign:"center",marginTop:16}}>
          {mode==="login"&&<button style={linkBtn} onClick={()=>switchMode("signup")}>Não tem conta? Criar agora</button>}
          {mode==="signup"&&<button style={linkBtn} onClick={()=>switchMode("login")}>Já tem conta? Entrar</button>}
          {mode==="reset"&&<button style={linkBtn} onClick={()=>switchMode("login")}>← Voltar ao login</button>}
        </div>
      </div>
    </div>
  );
}

function Mesas({camps,goTo,setModal,setCamp,setChar,deleteCampById,user}) {
  const mestreCamps  = camps.filter(c => c.ownerEmail === user?.email);
  const jogadorCamps = camps.filter(c =>
    c.ownerEmail !== user?.email &&
    (c.players||[]).some(p => p.email === user?.email)
  );
  const outrosCamps  = camps.filter(c =>
    c.ownerEmail !== user?.email &&
    !(c.players||[]).some(p => p.email === user?.email)
  );

  function CampCard({c, myRole}) {
    const sm = SISTEMA_META[c.sistema] || SISTEMA_META._;
    const myChar = myRole==="jogador" ? (c.players||[]).find(p=>p.email===user?.email) : null;
    return (
      <div style={{...S.card,padding:0,cursor:"pointer",overflow:"hidden",position:"relative"}}
        onClick={()=>{setCamp(c);setChar(myChar||null);goTo("mesa");}}>
        {/* Banner */}
        <div style={{background:sm.grad,padding:"10px 14px 8px",display:"flex",alignItems:"flex-end",justifyContent:"space-between",borderBottom:"1px solid rgba(255,255,255,.06)"}}>
          <PixelSprite pixels={SCENES[sm.scene||'_']} size={3} style={{filter:"drop-shadow(0 2px 6px rgba(0,0,0,.6))",flexShrink:0}}/>
          <div style={{display:"flex",flexDirection:"column",alignItems:"flex-end",gap:6}}>
            {/* Badge de papel */}
            <span style={{
              fontSize:10,fontWeight:700,textTransform:"uppercase",letterSpacing:"0.08em",
              padding:"3px 8px",borderRadius:999,
              background: myRole==="mestre" ? `${C.gold}25` : `rgba(100,140,220,.25)`,
              color:       myRole==="mestre" ? C.gold         : "#90b0f0",
              border:`1px solid ${myRole==="mestre"?`${C.gold}40`:"rgba(100,140,220,.4)"}`,
            }}><Ico k={myRole==="mestre"?"shield":"gamepad"} sz={2}/> {myRole==="mestre" ? "Mestre" : "Jogador"}</span>
            {/* Ações do mestre */}
            {myRole==="mestre"&&<div onClick={e=>e.stopPropagation()}>
              <KebabMenu items={[
                {label:"Editar",icon:"pen",onClick:()=>{setCamp(c);setModal("editCamp");}},
                {label:"Excluir",icon:"trash",danger:true,confirm:true,confirmMsg:`Excluir "${c.title}"?`,toastLabel:`Mesa "${c.title}" excluída`,onClick:()=>deleteCampById(c.id)},
              ]}/>
            </div>}
          </div>
        </div>
        {/* Corpo */}
        <div style={{padding:"14px 18px 16px"}}>
          <div style={{display:"flex",alignItems:"flex-start",gap:10}}>
            {CAT_ICON[c.categoria]&&<div style={{flexShrink:0,opacity:.7,marginTop:2}}><Ico k={CAT_ICON[c.categoria]} sz={2}/></div>}
            <div style={{flex:1,minWidth:0}}>
              {c.preset&&<span style={{...S.pill,background:`${C.gold}12`,color:`${C.gold}90`,fontSize:10,marginBottom:8,display:"inline-block"}}>{c.preset}</span>}
              <h3 style={{fontSize:16,fontWeight:700,color:C.parch,margin:"0 0 6px",lineHeight:1.3}}>{c.title}</h3>
              {myChar&&<p style={{fontSize:11,color:`${C.parch}50`,marginBottom:8}}>Como {myChar.char}</p>}
              <div style={{display:"flex",gap:14,fontSize:12,color:`${C.parch}40`}}>
                <span style={{display:"flex",alignItems:"center",gap:3}}><Ico k="people" sz={2}/> {c.players.length}</span><span style={{display:"flex",alignItems:"center",gap:3}}><Ico k="book" sz={2}/> {c.journal.length}</span><span style={{display:"flex",alignItems:"center",gap:3}}><Ico k="fire" sz={2}/> {c.episodes.length}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  function Section({title, icon, camps: list, myRole, emptyMsg}) {
    if(list.length===0 && !emptyMsg) return null;
    return (
      <div style={{marginBottom:36}}>
        <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:14}}>
          <Ico k={icon} sz={3}/>
          <h2 style={{fontSize:14,fontWeight:700,color:`${C.parch}60`,margin:0}}>{title}</h2>
        </div>
        {list.length>0
          ? <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(280px,1fr))",gap:14}}>
              {list.map(c=><CampCard key={c.id} c={c} myRole={myRole}/>)}
            </div>
          : emptyMsg
            ? <p style={{fontSize:13,color:`${C.parch}25`,fontStyle:"italic",padding:"16px 0"}}>{emptyMsg}</p>
            : null
        }
      </div>
    );
  }

  return (
    <div style={{padding:"16px 16px 28px",maxWidth:800,margin:"0 auto"}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:32}}>
        <div>
          <h1 style={{fontSize:22,fontWeight:700,color:C.parch,margin:0}}>Minhas mesas</h1>
          <p style={{fontSize:13,color:`${C.parch}40`,marginTop:4}}>Todas as campanhas em que você participa.</p>
        </div>
        <button style={S.btnGold} onClick={()=>setModal("wizard")}>+ Nova mesa</button>
      </div>

      {(mestreCamps.length>0||jogadorCamps.length===0)&&
        <Section title="Você como Mestre" icon="shield" camps={mestreCamps} myRole="mestre"
          emptyMsg="Você ainda não criou nenhuma mesa."/>}
      {jogadorCamps.length>0&&
        <Section title="Você como Jogador" icon="gamepad" camps={jogadorCamps} myRole="jogador"/>}
      {outrosCamps.length>0&&
        <Section title="Outras mesas" icon="chip" camps={outrosCamps} myRole="jogador"/>}

      {!camps.length&&<div style={{padding:48,textAlign:"center",border:"2px dashed rgba(255,255,255,.08)",borderRadius:14}}>
        <p style={{color:`${C.parch}40`,fontStyle:"italic",fontFamily:BF,fontSize:16}}>"A primeira página ainda está em branco."</p>
      </div>}
    </div>
  );
}

function Mesa({camp,char,role,goTo,setChar,setUpgrade,setModal,updCamp,setEditEpisode,setEpWizard=()=>{},setNpcEdit=()=>{},user}) {
  if(!camp) return null;
  const [editTl,setEditTl]=useState(null);
  return (
    <div>
      <div style={{background:`${C.night}cc`,borderBottom:"1px solid rgba(255,255,255,.08)",padding:"16px 16px"}}>
        <div style={{maxWidth:800,margin:"0 auto"}}>
          <button onClick={()=>goTo("mesas")} style={{background:"none",border:"none",color:`${C.parch}30`,cursor:"pointer",fontSize:11,padding:0,marginBottom:8,display:"block"}}>⊞ Minhas mesas</button>
          <p style={S.eyebrow}>Campanha ativa</p>
          <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:2}}>
            <h1 style={{fontSize:22,fontWeight:700,color:C.parch,margin:0,flex:1}}>{camp?.title}</h1>
            {role==="mestre"&&<KebabMenu items={[{label:"Editar",icon:"pen",onClick:()=>setModal("editCamp")}]}/>}
          </div>
          <p style={{fontSize:13,color:`${C.parch}40`}}>{camp?.preset}</p>
          <div style={{display:"flex",gap:10,marginTop:14,flexWrap:"wrap"}}>
            {role==="mestre"&&<button style={{...S.btnGold,display:"inline-flex",alignItems:"center",gap:6}} onClick={()=>setEpWizard(true)}><Ico k="pen" sz={2}/> Registrar sessão</button>}
            {role==="mestre"&&<button style={{...S.btnGhost,fontSize:12,display:"inline-flex",alignItems:"center",gap:5}} onClick={()=>setModal("convite")}><Ico k="env" sz={2}/> Convidar jogador</button>}
            {role==="mestre"&&<button style={{...S.btnGhost,fontSize:12,display:"inline-flex",alignItems:"center",gap:5}} onClick={()=>setModal("npcFicha")}><Ico k="mask_" sz={2}/> Adicionar NPC</button>}
            {role==="jogador"&&!char&&<button style={{...S.btnGhost,fontSize:12}} onClick={()=>setModal("ficha")}>+ Criar minha ficha</button>}
          </div>
        </div>
      </div>
      <div style={{maxWidth:800,margin:"0 auto",padding:"20px",display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(300px,1fr))",gap:16}}>
        <div>
          <p style={{...S.label,marginBottom:12}}>Personagens</p>
          {(camp?.players||[]).map(p=>{
            const isMyChar = role==="mestre" || p.email===user?.email || p.name==="Você";
            const canOpenFicha = isMyChar && p.status!=="convidado";
            return (
            <div key={p.char||p.name} style={{...S.card,padding:"14px 16px",marginBottom:8,display:"flex",alignItems:"center",gap:12,opacity:p.status==="convidado"?.6:1}}>
              {p.status==="convidado"
                ?<div style={{display:"flex",alignItems:"center",gap:12,flex:1,minWidth:0}}>
                    <div style={{width:44,height:44,borderRadius:"50%",background:`rgba(120,100,200,.15)`,border:`1.5px dashed rgba(120,100,200,.4)`,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}><Ico k="person" sz={4}/></div>
                    <div style={{flex:1,minWidth:0}}>
                      <p style={{fontWeight:700,color:`${C.parch}70`,fontSize:15}}>Aguardando ficha…</p>
                      <p style={{fontSize:12,color:`${C.parch}40`}}>Convite enviado para {p.name}</p>
                    </div>
                  </div>
                :<div onClick={canOpenFicha?()=>{setChar(p);setUpgrade(null);goTo("ficha");}:undefined} style={{display:"flex",alignItems:"center",gap:12,flex:1,cursor:canOpenFicha?"pointer":"default",minWidth:0}}>
                    {p.avatar
                      ?<img src={p.avatar} style={{width:44,height:44,borderRadius:"50%",objectFit:"cover",border:`1.5px solid ${canOpenFicha?C.gold:`${C.parch}20`}30`,flexShrink:0}} alt={p.char}/>
                      :<div style={{width:44,height:44,borderRadius:"50%",background:C.night,border:`1.5px solid ${canOpenFicha?C.gold:`${C.parch}20`}30`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:18,fontWeight:700,color:canOpenFicha?C.gold:`${C.parch}30`,flexShrink:0}}>{p.char.charAt(0)}</div>
                    }
                    <div style={{flex:1,minWidth:0}}>
                      <p style={{fontWeight:700,color:canOpenFicha?C.parch:`${C.parch}60`,fontSize:15}}>{p.char}</p>
                      <p style={{fontSize:12,color:`${C.parch}50`,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{p.role} · {p.name}</p>
                    </div>
                  </div>
              }
              <div style={{display:"flex",flexDirection:"column",alignItems:"flex-end",gap:4,flexShrink:0}}>
                <StatusBadge status={p.status}/>
                {p.xp>0&&<span style={{fontSize:11,color:C.gold,fontWeight:700,display:"flex",alignItems:"center",gap:3}}><Ico k="sparkle" sz={2}/> {p.xp} XP</span>}
                {role==="mestre"&&<KebabMenu items={[{label:"Remover",icon:"trash",danger:true,confirm:true,confirmMsg:`Remover ${p.char}?`,toastLabel:`Personagem "${p.char}" removido`,onClick:()=>{ if(char?.char===p.char)setChar(null); updCamp(c=>({...c,players:c.players.filter(x=>x.char!==p.char&&x.name!==p.name)})); }}]}/>}
              </div>
            </div>
            );
          })}
          {/* Convites pendentes (mestre) */}
          {role==="mestre"&&(camp?.invites||[]).filter(i=>!i.accepted).length>0&&<>
            <p style={{...S.label,marginTop:16,marginBottom:8}}>Convites pendentes</p>
            {(camp.invites||[]).filter(i=>!i.accepted).map((inv,i)=>(
              <div key={i} style={{...S.card,padding:"10px 14px",marginBottom:6,display:"flex",alignItems:"center",gap:10,opacity:.7}}>
                <Ico k="env" sz={3}/>
                <div style={{flex:1,minWidth:0}}>
                  <p style={{fontSize:13,color:`${C.parch}70`,fontWeight:600,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{inv.email}</p>
                  <p style={{fontSize:10,color:`${C.parch}30`}}>Enviado em {inv.sentAt} · aguardando aceite</p>
                </div>
                <KebabMenu items={[{label:"Cancelar convite",icon:"trash",danger:true,confirm:true,confirmMsg:"Cancelar convite?",onClick:()=>updCamp(c=>({...c,invites:c.invites.filter((_,j)=>j!==i)}))}]}/>
              </div>
            ))}
          </>}
        </div>
        <div>
          <p style={{...S.label,marginBottom:12}}>Episódios</p>
          <div style={{...S.card,overflow:"hidden"}}>
            {(camp?.episodes||[]).map((episode,i)=>(
              <div key={episode.n} style={{padding:"12px 14px",borderBottom:i<(camp.episodes.length-1)?"1px solid rgba(255,255,255,.06)":"none"}}>
                <div style={{display:"flex",justifyContent:"space-between",marginBottom:2,alignItems:"center"}}>
                  <span onClick={()=>goTo("diario")} style={{fontSize:10,color:`${C.parch}30`,fontWeight:700,cursor:"pointer"}}>EP. {episode.n}</span>
                  <div style={{display:"flex",gap:4,alignItems:"center"}}>
                    <span style={{...S.pill,background:episode.status==="aberto"?`${C.amber}15`:"rgba(255,255,255,.05)",color:episode.status==="aberto"?C.amber:`${C.parch}40`,fontSize:10}}>{episode.status}</span>
                    {role==="mestre"&&<KebabMenu items={[
                      {label:"Editar",icon:"pen",onClick:()=>setEditEpisode(episode)},
                      {label:"Excluir",icon:"trash",danger:true,confirm:true,confirmMsg:`Excluir Ep. ${episode.n}?`,toastLabel:`Episódio "${episode.title}" excluído`,onClick:()=>updCamp(c=>({...c,episodes:c.episodes.filter(x=>x.n!==episode.n),journal:c.journal.filter(j=>j.episodeN!==episode.n)}))},
                    ]}/>}
                  </div>
                </div>
                <p onClick={()=>goTo("diario")} style={{fontWeight:600,color:C.parch,fontSize:13,cursor:"pointer"}}>{episode.title}</p>
                <p style={{fontSize:11,color:`${C.parch}30`,marginTop:1}}>{episode.when}</p>
                {(episode.mood||[]).length>0&&<div style={{display:"flex",flexWrap:"wrap",gap:4,marginTop:6}}>
                  {episode.mood.map(m=>{const label=m.includes(" ")?m.split(" ").slice(1).join(" "):m;const ik=MOOD_ICON[label]||MOOD_ICON[m];return <span key={m} style={{fontSize:10,background:`${C.gold}12`,color:`${C.gold}90`,border:`1px solid ${C.gold}25`,borderRadius:12,padding:"2px 8px",display:"inline-flex",alignItems:"center",gap:3}}>{ik&&<Ico k={ik} sz={2}/>}{label}</span>;})}

                </div>}
                {((episode.cenas||[]).length>0||(episode.arquivos||[]).length>0)&&<div style={{display:"flex",gap:10,marginTop:6}}>
                  {(episode.cenas||[]).length>0&&<span style={{fontSize:10,color:`${C.parch}40`}}>◌ {episode.cenas.length} cena{episode.cenas.length>1?"s":""}</span>}
                  {(episode.arquivos||[]).length>0&&<span style={{fontSize:10,color:`${C.parch}40`,display:"inline-flex",alignItems:"center",gap:3}}><Ico k="folder_" sz={2}/> {episode.arquivos.length} arquivo{episode.arquivos.length>1?"s":""}</span>}
                </div>}
              </div>
            ))}
            {!camp?.episodes.length&&<p style={{padding:24,textAlign:"center",color:`${C.parch}30`,fontSize:12,fontStyle:"italic"}}>Nenhum episódio ainda.</p>}
          </div>
        </div>
      </div>
      {/* ── NPCs (mestre apenas) ─────────────────────────────────────────── */}
      {role==="mestre"&&<div style={{maxWidth:800,margin:"0 auto",padding:"0 20px 28px"}}>
        <div style={{height:1,background:"rgba(255,255,255,.06)",marginBottom:20}}/>
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:12}}>
          <p style={S.label}>NPCs da mesa</p>
          <button style={{...S.btnGhost,padding:"4px 10px",fontSize:12}} onClick={()=>{setNpcEdit(null);setModal("npc");}}>+ Adicionar</button>

        </div>
        {(camp?.npcs||[]).length===0
          ?<p style={{fontSize:12,color:`${C.parch}30`,fontStyle:"italic"}}>Nenhum NPC cadastrado.</p>
          :<div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(220px,1fr))",gap:10}}>
            {(camp?.npcs||[]).map((npc,i)=>{
              const nome=npc.nome||npc.name||npc.char||"?";
              const papel=npc.papel||npc.arquétipo||"";
              const hasFullFicha=!!npc.attributes;
              return (
              <div key={npc.id||i} style={{...S.card,padding:14,cursor:"pointer"}}
                onClick={()=>{ if(hasFullFicha){setChar(npc);goTo("ficha");} else {setNpcEdit(npc);setModal("npc");} }}>
                <div style={{display:"flex",alignItems:"flex-start",justifyContent:"space-between",marginBottom:6}}>
                  <div style={{display:"flex",alignItems:"center",gap:8,flex:1,minWidth:0}}>
                    <div style={{width:34,height:34,borderRadius:"50%",background:`${C.gold}15`,border:`1.5px solid ${C.gold}30`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:14,fontWeight:700,color:C.gold,flexShrink:0}}>{nome.charAt(0)}</div>
                    <div style={{minWidth:0}}>
                      <p style={{fontWeight:700,color:C.parch,fontSize:14,margin:0,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{nome}</p>
                      {papel&&<p style={{fontSize:11,color:`${C.gold}70`,margin:0}}>{papel}</p>}
                    </div>
                  </div>
                  <div style={{display:"flex",gap:4,flexShrink:0,alignItems:"center"}} onClick={e=>e.stopPropagation()}>
                    {hasFullFicha&&<span style={{fontSize:10,color:`${C.parch}30`}}>ficha completa</span>}
                    <KebabMenu items={[
                      ...(!hasFullFicha?[{label:"Editar",icon:"pen",onClick:()=>{setNpcEdit(npc);setModal("npc");}}]:[]),
                      {label:"Excluir",icon:"trash",danger:true,confirm:true,confirmMsg:`Remover ${nome}?`,toastLabel:`NPC "${nome}" removido`,onClick:()=>updCamp(c=>({...c,npcs:c.npcs.filter(n2=>n2!==npc)}))},
                    ]}/>
                  </div>
                </div>
                {!hasFullFicha&&(npc.aparencia||npc.desc)&&<p style={{fontSize:11,color:`${C.parch}45`,lineHeight:1.4,margin:"4px 0 0",fontStyle:"italic"}}>{npc.aparencia||npc.desc}</p>}
                {!hasFullFicha&&(npc.motivacao||npc.motivation)&&<p style={{fontSize:11,color:`${C.parch}50`,lineHeight:1.4,margin:"4px 0 0",display:"flex",alignItems:"center",gap:4}}><Ico k="target" sz={2}/> {npc.motivacao||npc.motivation}</p>}
                {!hasFullFicha&&(npc.notas||npc.relation)&&<p style={{fontSize:11,color:`${C.parch}40`,lineHeight:1.4,margin:"4px 0 0",whiteSpace:"pre-wrap",display:"flex",alignItems:"center",gap:4}}><Ico k="lock" sz={2}/> {npc.notas||npc.relation}</p>}
                {hasFullFicha&&<p style={{fontSize:11,color:`${C.parch}30`,margin:"6px 0 0",fontStyle:"italic"}}>Clique para ver a ficha completa</p>}
              </div>
              );
            })}
          </div>
        }
      </div>}
      {/* ── Linha do tempo ─────────────────────────────────────────────── */}
      {(camp?.timeline||[]).length>0&&<div style={{maxWidth:800,margin:"0 auto",padding:"0 20px 28px"}}>
        <div style={{height:1,background:"rgba(255,255,255,.06)",marginBottom:20}}/>
        <p style={S.label}>Linha do tempo</p>
        <div style={{borderLeft:`2px solid ${C.gold}30`,paddingLeft:20,display:"flex",flexDirection:"column",gap:14,marginTop:12}}>
          {(camp.timeline||[]).map((ev,i)=>(
            <div key={ev.id||i} style={{position:"relative"}}>
              <div style={{position:"absolute",left:-29,top:6,width:16,height:16,borderRadius:"50%",background:C.nightDark,border:`2px solid ${C.gold}`,display:"flex",alignItems:"center",justifyContent:"center"}}>
                <div style={{width:6,height:6,borderRadius:"50%",background:C.gold}}/>
              </div>
              <div style={{...S.card,padding:12}}>
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:3}}>
                  <span style={{fontSize:10,fontWeight:700,color:`${C.gold}70`}}>{ev.date}</span>
                  {role==="mestre"&&<KebabMenu items={[
                    {label:"Editar",icon:"pen",onClick:()=>setEditTl(ev)},
                    {label:"Excluir",icon:"trash",danger:true,confirm:true,confirmMsg:"Remover evento?",toastLabel:"Evento removido",onClick:()=>updCamp(c=>({...c,timeline:c.timeline.filter((_,j)=>j!==i)}))},
                  ]}/>}
                </div>
                <p style={{fontWeight:700,color:C.parch,fontSize:13,margin:"0 0 2px"}}>{ev.title}</p>
                {ev.description&&<p style={{fontSize:11,color:`${C.parch}50`,margin:0}}>{ev.description}</p>}
              </div>
            </div>
          ))}
        </div>
      </div>}
      {editTl&&<QuickEditModal
        fields={[
          {key:"title",label:"Título",value:editTl.title,placeholder:"Ex: A queda de Arthos"},
          {key:"date",label:"Data / Marcador",value:editTl.date,placeholder:"Ex: EP. 3"},
          {key:"description",label:"Descrição",value:editTl.description,placeholder:"O que aconteceu?"},
        ]}
        setModal={()=>setEditTl(null)}
        onSave={d=>updCamp(c=>({...c,timeline:c.timeline.map(t=>t.id===editTl.id?{...t,...d}:t)}))}
      />}
    </div>
  );
}

const RECURSOS_LABEL = ["","Miserável","Pobre","Humilde","Estável","Próspero","Abastado","Rico","Opulento"];

function UpgradeVaesen({char,updChar,cancelUpgrade}) {
  const arch=VAESEN_ARCHETYPES.find(a=>a.v===char.arquétipo)||VAESEN_ARCHETYPES[0];
  const [skills,setSkills]=useState((char.skills||[]).map(s=>({...s})));
  const [talentsBought,setTalentsBought]=useState([]);
  const [recursos,setRecursos]=useState(char.recursos||2);
  const origXp=char.xp||0;
  // XP tracking
  const origSkillTotal=(char.skills||[]).reduce((s,sk)=>s+sk.lvl,0);
  const skillXp=(skills.reduce((s,sk)=>s+sk.lvl,0)-origSkillTotal)*5;
  const talentXp=talentsBought.length*10;
  const recursosXp=(recursos-(char.recursos||2))*5;
  const xpLeft=origXp-(skillXp+talentXp+recursosXp);
  const ownedNames=new Set([...(char.talents||[]).map(t=>t.n),...talentsBought.map(t=>t.n)]);
  const available=arch.talents.filter(t=>!ownedNames.has(t.n));
  const incSk=(i)=>{
    const cap=skills[i].n===arch.skillKey?3:2;
    if(xpLeft<5||skills[i].lvl>=cap)return;
    setSkills(prev=>prev.map((s,j)=>j===i?{...s,lvl:s.lvl+1}:s));
  };
  const decSk=(i)=>{
    const orig=(char.skills||[])[i]?.lvl||0;
    if(skills[i].lvl<=orig)return;
    setSkills(prev=>prev.map((s,j)=>j===i?{...s,lvl:s.lvl-1}:s));
  };
  const confirm=()=>{
    const spent=skillXp+talentXp+recursosXp;
    updChar(p=>({...p,xp:p.xp-spent,skills,talents:[...(p.talents||[]),...talentsBought],recursos}));
    cancelUpgrade();
  };
  return (
    <div style={{border:`2px solid ${C.gold}40`,borderRadius:16,padding:20,marginBottom:20,position:"relative"}}>
      <div style={{position:"absolute",top:-12,left:16,background:C.gold,color:C.nightDark,padding:"3px 12px",borderRadius:999,fontSize:11,fontWeight:700}}>EVOLUÇÃO ATIVA</div>
      <div style={{display:"flex",justifyContent:"space-between",marginBottom:20,marginTop:4}}>
        <div><h3 style={{fontWeight:700,color:C.parch,fontSize:16}}>Distribuir XP</h3><p style={{fontSize:12,color:`${C.parch}50`}}>Perícia: 5 XP/nível · Talento: 10 XP · Recurso: 5 XP/nível</p></div>
        <div style={{textAlign:"right"}}><p style={{fontSize:10,color:`${C.parch}40`}}>XP restante</p><p style={{fontSize:36,fontWeight:900,color:C.gold,lineHeight:1}}>{xpLeft}</p></div>
      </div>
      {/* Perícias */}
      <p style={{...S.label,marginBottom:8}}>Perícias</p>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(120px,1fr))",gap:8,marginBottom:20}}>
        {skills.map((s,i)=>{
          const orig=(char.skills||[])[i]?.lvl||0;
          const raised=s.lvl>orig;
          const cap=s.n===arch.skillKey?3:2;
          const canInc=xpLeft>=5&&s.lvl<cap;
          return (
            <div key={s.n} style={{...S.card,padding:12,border:`1px solid ${raised?`${C.emerald}50`:"rgba(255,255,255,.08)"}`,background:raised?`${C.emerald}08`:C.nightLight}}>
              <div style={{display:"flex",justifyContent:"space-between",marginBottom:4}}>
                <span style={{fontSize:11,fontWeight:600,color:C.parch,lineHeight:1.3}}>{s.n}</span>
                <span style={{fontSize:18,fontWeight:900,color:raised?C.emerald:`${C.parch}60`}}>{s.lvl}</span>
              </div>
              {s.n===arch.skillKey&&<span style={{...S.pill,background:`${C.gold}12`,color:C.gold,fontSize:8,border:`1px solid ${C.gold}20`,marginBottom:4,display:"inline-block"}}>★ principal</span>}
              <Pips lvl={orig} newLvl={s.lvl}/>
              <div style={{display:"flex",justifyContent:"space-between",marginTop:8,borderTop:"1px solid rgba(255,255,255,.06)",paddingTop:8}}>
                <button onClick={()=>decSk(i)} style={{background:"rgba(255,255,255,.05)",border:"none",borderRadius:6,width:28,height:28,cursor:"pointer",color:C.parch,fontSize:16}}>−</button>
                <span style={{fontSize:10,color:`${C.parch}30`,alignSelf:"center"}}>5 XP</span>
                <button onClick={()=>incSk(i)} style={{background:canInc?`${C.gold}20`:"rgba(255,255,255,.05)",border:"none",borderRadius:6,width:28,height:28,cursor:canInc?"pointer":"not-allowed",color:canInc?C.gold:`${C.parch}30`,fontSize:16}}>+</button>
              </div>
            </div>
          );
        })}
      </div>
      {/* Talentos */}
      <p style={{...S.label,marginBottom:8,display:"flex",alignItems:"center",gap:4}}><Ico k="sparkle" sz={2}/> Talentos</p>
      {talentsBought.map((t,i)=>(
        <div key={i} style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"8px 12px",background:`${C.emerald}08`,border:`1px solid ${C.emerald}30`,borderRadius:10,marginBottom:6}}>
          <span style={{fontSize:12,fontWeight:600,color:C.emerald}}>✓ {t.n} <span style={{color:`${C.parch}40`,fontWeight:400}}>−10 XP</span></span>
          <KebabMenu items={[{label:"Remover",icon:"trash",danger:true,confirm:true,confirmMsg:"Remover talento?",onClick:()=>setTalentsBought(prev=>prev.filter((_,j)=>j!==i))}]}/>
        </div>
      ))}
      {available.length>0?available.map((t,i)=>(
        <div key={i} style={{padding:12,background:C.nightLight,borderRadius:10,marginBottom:8,border:"1px solid rgba(255,255,255,.06)"}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",gap:8}}>
            <div style={{flex:1}}><p style={{margin:"0 0 3px",fontSize:13,fontWeight:700,color:C.parch}}>{t.n}</p><p style={{margin:0,fontSize:11,color:`${C.parch}50`,lineHeight:1.5}}>{t.desc}</p></div>
            <button onClick={()=>xpLeft>=10&&setTalentsBought(prev=>[...prev,t])} style={{...S.pill,background:xpLeft>=10?`${C.gold}15`:"rgba(255,255,255,.05)",color:xpLeft>=10?C.gold:`${C.parch}30`,border:`1px solid ${xpLeft>=10?C.gold:"rgba(255,255,255,.08)"}`,cursor:xpLeft>=10?"pointer":"not-allowed",flexShrink:0}}>10 XP</button>
          </div>
        </div>
      )):<p style={{fontSize:12,color:`${C.parch}30`,fontStyle:"italic",marginBottom:12}}>Todos os talentos do arquétipo já adquiridos.</p>}
      {/* Recursos */}
      <p style={{...S.label,marginBottom:8,marginTop:4,display:"flex",alignItems:"center",gap:4}}><Ico k="coin" sz={2}/> Recursos</p>
      <div style={{...S.card,padding:"10px 14px",marginBottom:20,display:"flex",alignItems:"center",justifyContent:"space-between"}}>
        <div><p style={{margin:0,fontSize:13,color:C.parch}}>Padrão de vida</p><p style={{margin:0,fontSize:10,color:`${C.parch}30`}}>{RECURSOS_LABEL[recursos]||""}</p></div>
        <div style={{display:"flex",alignItems:"center",gap:10}}>
          <button onClick={()=>{if(recursos>(char.recursos||2))setRecursos(r=>r-1);}} style={{background:"rgba(255,255,255,.05)",border:"none",borderRadius:6,width:28,height:28,cursor:"pointer",color:C.parch,fontSize:16}}>−</button>
          <span style={{fontSize:22,fontWeight:900,color:recursos>(char.recursos||2)?C.emerald:C.parch}}>{recursos}</span>
          <button onClick={()=>{if(xpLeft>=5&&recursos<8)setRecursos(r=>r+1);}} style={{background:xpLeft>=5&&recursos<8?`${C.gold}20`:"rgba(255,255,255,.05)",border:"none",borderRadius:6,width:28,height:28,cursor:xpLeft>=5&&recursos<8?"pointer":"not-allowed",color:xpLeft>=5&&recursos<8?C.gold:`${C.parch}30`,fontSize:16}}>+</button>
          <span style={{fontSize:10,color:`${C.parch}30`}}>5 XP/nível</span>
        </div>
      </div>
      <div style={{display:"flex",justifyContent:"flex-end",gap:10}}>
        <button style={S.btnGhost} onClick={cancelUpgrade}>Cancelar</button>
        <button style={S.btnGold} onClick={confirm}>✓ Confirmar evolução</button>
      </div>
    </div>
  );
}

function CondicoesBlock({char,canEdit,updChar}) {
  const fisicas=char.condicoesFisicas||[false,false,false,false];
  const mentais=char.condicoesMentais||[false,false,false,false];
  const arrasadaFis=fisicas.every(Boolean);
  const arrasadaMen=mentais.every(Boolean);
  const toggle=(tipo,i)=>{
    if(!canEdit)return;
    updChar(p=>{const arr=[...(p[tipo]||[false,false,false,false])];arr[i]=!arr[i];return{...p,[tipo]:arr};});
  };
  const Box=({checked,color,onClick})=>(
    <button onClick={onClick} style={{width:38,height:38,borderRadius:8,border:`2px solid ${checked?color:"rgba(255,255,255,.15)"}`,background:checked?`${color}25`:"none",cursor:canEdit?"pointer":"default",color:checked?color:`${C.parch}20`,fontSize:17,lineHeight:1,flexShrink:0}}>{checked?"✕":"○"}</button>
  );
  return (
    <div><p style={{...S.label,display:"flex",alignItems:"center",gap:4}}><Ico k="heart" sz={2}/> Condições</p>
      <div style={S.card}>
        <div style={{padding:"10px 12px",borderBottom:"1px solid rgba(255,255,255,.05)"}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:8}}>
            <span style={{fontSize:11,fontWeight:700,color:`${C.parch}50`}}>Físicas</span>
            {arrasadaFis&&<span style={{...S.pill,background:`${C.red}20`,color:C.red,border:`1px solid ${C.red}30`,fontSize:10}}>ARRASADA</span>}
          </div>
          <div style={{display:"flex",gap:8}}>{fisicas.map((c,i)=><Box key={i} checked={c} color={C.red} onClick={()=>toggle("condicoesFisicas",i)}/>)}</div>
        </div>
        <div style={{padding:"10px 12px"}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:8}}>
            <span style={{fontSize:11,fontWeight:700,color:`${C.parch}50`}}>Mentais</span>
            {arrasadaMen&&<span style={{...S.pill,background:`${C.arcane}20`,color:C.arcane,border:`1px solid ${C.arcane}30`,fontSize:10}}>ARRASADA</span>}
          </div>
          <div style={{display:"flex",gap:8}}>{mentais.map((c,i)=><Box key={i} checked={c} color={C.arcane} onClick={()=>toggle("condicoesMentais",i)}/>)}</div>
        </div>
      </div>
    </div>
  );
}

function SouvenirBlock({char,canEdit,updChar}) {
  const sv=char.souvenir||{desc:"",usadoNestaSessao:false};
  return (
    <div><p style={{...S.label,display:"flex",alignItems:"center",gap:4}}><Ico k="sparkle" sz={2}/> Souvenir</p>
      <div style={S.card}>
        <div style={{padding:"10px 12px",borderBottom:"1px solid rgba(255,255,255,.05)"}}>
          {canEdit
            ?<InlineField value={sv.desc} onSave={v=>updChar(p=>({...p,souvenir:{...(p.souvenir||{}),desc:v}}))} multiline placeholder="Descreva o souvenir…"/>
            :<p style={{fontSize:13,color:`${C.parch}70`,fontStyle:"italic",lineHeight:1.6}}>{sv.desc||"Nenhum souvenir ainda."}</p>
          }
        </div>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"10px 12px",fontSize:13}}>
          <div><p style={{margin:0,color:`${C.parch}50`}}>Usado nesta sessão</p><p style={{margin:0,fontSize:10,color:`${C.parch}25`}}>Cura 2 Condições ao interagir</p></div>
          <button onClick={()=>canEdit&&updChar(p=>({...p,souvenir:{...(p.souvenir||{}),usadoNestaSessao:!sv.usadoNestaSessao}}))}
            style={{...S.pill,background:sv.usadoNestaSessao?`${C.gold}20`:"rgba(255,255,255,.05)",color:sv.usadoNestaSessao?C.gold:`${C.parch}40`,border:`1px solid ${sv.usadoNestaSessao?C.gold:"rgba(255,255,255,.1)"}`,cursor:canEdit?"pointer":"default"}}
          >{sv.usadoNestaSessao?"✓ Usado":"○ Disponível"}</button>
        </div>
      </div>
    </div>
  );
}

function RecursosBlock({char,canEdit,updChar}) {
  const rec=char.recursos||2; const cap=char.capital||0;
  return (
    <div><p style={{...S.label,display:"flex",alignItems:"center",gap:4}}><Ico k="coin" sz={2}/> Recursos</p>
      <div style={S.card}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"10px 12px",borderBottom:"1px solid rgba(255,255,255,.05)"}}>
          <div><p style={{margin:0,fontSize:13,color:`${C.parch}50`}}>Padrão de vida</p><p style={{margin:0,fontSize:10,color:`${C.parch}30`}}>{RECURSOS_LABEL[rec]||""}</p></div>
          <div style={{display:"flex",alignItems:"center",gap:8}}>
            {canEdit&&<button onClick={()=>updChar(p=>({...p,recursos:Math.max(1,(p.recursos||2)-1)}))} style={{...S.editBtn,fontSize:14}}>−</button>}
            <span style={{fontSize:24,fontWeight:900,color:C.gold}}>{rec}</span>
            {canEdit&&<button onClick={()=>updChar(p=>({...p,recursos:Math.min(8,(p.recursos||2)+1)}))} style={{...S.editBtn,fontSize:14}}>+</button>}
          </div>
        </div>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"10px 12px",fontSize:13}}>
          <span style={{color:`${C.parch}50`}}>Capital disponível</span>
          <div style={{display:"flex",alignItems:"center",gap:8}}>
            {canEdit&&<button onClick={()=>updChar(p=>({...p,capital:Math.max(0,(p.capital||0)-1)}))} style={{...S.editBtn,fontSize:14}}>−</button>}
            <span style={{fontWeight:700,color:C.parch}}>{cap}</span>
            {canEdit&&<button onClick={()=>updChar(p=>({...p,capital:(p.capital||0)+1}))} style={{...S.editBtn,fontSize:14}}>+</button>}
          </div>
        </div>
      </div>
    </div>
  );
}

function DefeitosRevelacoesBlock({char,role,updChar,setQuickEdit}) {
  const defeitos=char.defeitos||[]; const revelacoes=char.revelacoes||[];
  const isMestre=role==="mestre";
  return (
    <div><p style={{...S.label,display:"flex",alignItems:"center",gap:4}}><Ico k="chip" sz={2}/> Defeitos & Revelações</p>
      <div style={S.card}>
        {/* Defeitos */}
        <div style={{padding:"10px 12px",borderBottom:"1px solid rgba(255,255,255,.05)"}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:8}}>
            <span style={{fontSize:11,fontWeight:700,color:C.red}}>Defeitos</span>
            {isMestre&&<button onClick={()=>setQuickEdit({fields:[{key:"n",label:"Nome",placeholder:"Ex: Dedos tortos"},{key:"pericia",label:"Perícia afetada",placeholder:"Ex: Combate"},{key:"mod",label:"Mod (ex: -1)",placeholder:"-1"}],onSave:d=>{if(d.n?.trim())updChar(p=>({...p,defeitos:[...(p.defeitos||[]),{id:Date.now(),n:d.n,pericia:d.pericia||"",mod:parseInt(d.mod)||0,ativoNestaSessao:false}]}));}})} style={{background:"none",border:"none",color:`${C.red}70`,cursor:"pointer",fontSize:12,fontWeight:600}}>+ Defeito</button>}
          </div>
          {defeitos.map((df,i)=>(
            <div key={df.id||i} style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"6px 0",borderBottom:"1px solid rgba(255,255,255,.04)",fontSize:12}}>
              <div><span style={{color:C.red,fontWeight:600}}>{df.n}</span>{df.pericia&&<span style={{color:`${C.parch}40`}}> · {df.pericia} {df.mod!==0?(df.mod<0?df.mod:`+${df.mod}`):""}  </span>}</div>
              <div style={{display:"flex",gap:5}}>
                <button onClick={()=>updChar(p=>{const d=[...p.defeitos];d[i]={...d[i],ativoNestaSessao:!d[i].ativoNestaSessao};return{...p,defeitos:d};})} style={{...S.pill,fontSize:9,background:df.ativoNestaSessao?`${C.red}20`:"rgba(255,255,255,.04)",color:df.ativoNestaSessao?C.red:`${C.parch}30`,border:`1px solid ${df.ativoNestaSessao?C.red:"rgba(255,255,255,.08)"}`,cursor:"pointer"}}>{df.ativoNestaSessao?"ativo":"inativo"}</button>
                {isMestre&&<KebabMenu items={[{label:"Excluir",icon:"trash",danger:true,confirm:true,confirmMsg:"Remover defeito?",onClick:()=>updChar(p=>({...p,defeitos:p.defeitos.filter((_,j)=>j!==i)}))}]}/>}
              </div>
            </div>
          ))}
          {!defeitos.length&&<p style={{fontSize:11,color:`${C.parch}25`,fontStyle:"italic"}}>Nenhum defeito.</p>}
        </div>
        {/* Revelações */}
        <div style={{padding:"10px 12px"}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:8}}>
            <span style={{fontSize:11,fontWeight:700,color:C.emerald}}>Revelações</span>
            {isMestre&&<button onClick={()=>setQuickEdit({fields:[{key:"n",label:"Nome",placeholder:"Ex: Visão profética"},{key:"pericia",label:"Perícia afetada",placeholder:"Ex: Investigação"},{key:"mod",label:"Mod (ex: +3)",placeholder:"+3"}],onSave:d=>{if(d.n?.trim())updChar(p=>({...p,revelacoes:[...(p.revelacoes||[]),{id:Date.now(),n:d.n,pericia:d.pericia||"",mod:parseInt(d.mod)||0,usadoNestaSessao:false}]}));}})} style={{background:"none",border:"none",color:`${C.emerald}70`,cursor:"pointer",fontSize:12,fontWeight:600}}>+ Revelação</button>}
          </div>
          {revelacoes.map((rv,i)=>(
            <div key={rv.id||i} style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"6px 0",borderBottom:"1px solid rgba(255,255,255,.04)",fontSize:12}}>
              <div><span style={{color:C.emerald,fontWeight:600}}>{rv.n}</span>{rv.pericia&&<span style={{color:`${C.parch}40`}}> · {rv.pericia} +{rv.mod}</span>}</div>
              <div style={{display:"flex",gap:5}}>
                <button onClick={()=>updChar(p=>{const r=[...p.revelacoes];r[i]={...r[i],usadoNestaSessao:!r[i].usadoNestaSessao};return{...p,revelacoes:r};})} style={{...S.pill,fontSize:9,background:rv.usadoNestaSessao?`${C.emerald}15`:"rgba(255,255,255,.04)",color:rv.usadoNestaSessao?C.emerald:`${C.parch}30`,border:`1px solid ${rv.usadoNestaSessao?C.emerald:"rgba(255,255,255,.08)"}`,cursor:"pointer"}}>{rv.usadoNestaSessao?"✓ usado":"○ disponível"}</button>
                {isMestre&&<KebabMenu items={[{label:"Excluir",icon:"trash",danger:true,confirm:true,confirmMsg:"Remover revelação?",onClick:()=>updChar(p=>({...p,revelacoes:p.revelacoes.filter((_,j)=>j!==i)}))}]}/>}
              </div>
            </div>
          ))}
          {!revelacoes.length&&<p style={{fontSize:11,color:`${C.parch}25`,fontStyle:"italic"}}>Nenhuma revelação.</p>}
        </div>
      </div>
    </div>
  );
}

function Ficha({camp,char,role,upgrade,goTo,setChar,setUpgrade,setModal,liberarFicha,startUpgrade,cancelUpgrade,incSkill,decSkill,incAttr=()=>{},decAttr=()=>{},confirmUpgrade,updChar,CHAR0,setQuickEdit=()=>{},user,isKeyAttr=()=>false}) {
  if(!char) return (
    <div style={{maxWidth:600,margin:"0 auto",padding:"28px 20px"}}>
      <button onClick={()=>goTo("mesa")} style={{background:"none",border:"none",color:`${C.parch}50`,cursor:"pointer",fontSize:13,marginBottom:16,padding:0}}>← Mesa</button>
      {role==="jogador"
        ?<div style={{textAlign:"center",padding:"32px 0"}}>
            <p style={{fontSize:32,marginBottom:12}}>◉</p>
            <h2 style={{fontSize:18,fontWeight:700,color:C.parch,marginBottom:8}}>Você ainda não tem uma ficha</h2>
            <p style={{fontSize:13,color:`${C.parch}40`,marginBottom:24}}>Crie seu personagem para participar da mesa.</p>
            <button style={S.btnGold} onClick={()=>setModal("ficha")}>+ Criar minha ficha</button>
          </div>
        :<>
          <h2 style={{fontSize:18,fontWeight:700,color:C.parch,marginBottom:16}}>Selecionar personagem</h2>
          <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(200px,1fr))",gap:10}}>
            {(camp?.players||[]).filter(p=>p.status!=="convidado").map(p=><div key={p.char} onClick={()=>{setChar(p);setUpgrade(null);}} style={{...S.card,padding:16,cursor:"pointer"}}><p style={{fontWeight:700,color:C.parch}}>{p.char}</p><p style={{fontSize:12,color:`${C.parch}50`}}>{p.role} · {p.name}</p></div>)}
          </div>
        </>
      }
    </div>
  );
  const isMyChar = char.email===user?.email || char.name==="Você";
  const canEdit = (role==="jogador"&&isMyChar) || role==="mestre";
  const isVaesen = char?.sistema==="vaesen";
  return (
    <div style={{maxWidth:800,margin:"0 auto",padding:"20px"}}>
      {/* breadcrumb */}
      <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:16,flexWrap:"wrap"}}>
        <button onClick={()=>goTo("mesa")} style={{background:"none",border:"none",color:`${C.parch}40`,cursor:"pointer",fontSize:12,padding:0}}>← Mesa</button>
        <span style={{color:`${C.parch}20`,fontSize:12}}>/</span>
        {role==="mestre"&&<><button onClick={()=>{setChar(null);setUpgrade(null);}} style={{background:"none",border:"none",color:`${C.parch}40`,cursor:"pointer",fontSize:12,padding:0}}>Personagens</button><span style={{color:`${C.parch}20`,fontSize:12}}>/</span></>}
        <span style={{fontSize:12,color:`${C.parch}70`,fontWeight:600}}>{char.char}</span>
        {canEdit&&!upgrade&&<button onClick={()=>setModal("editFicha")} style={{...S.btnGhost,padding:"4px 10px",fontSize:11,marginLeft:"auto",display:"inline-flex",alignItems:"center",gap:5}}><Ico k="pen" sz={2}/> Editar ficha</button>}
      </div>
      {/* banners */}
      {char.isNpc&&(
        <div style={{background:`${C.gold}10`,border:`1px solid ${C.gold}25`,borderRadius:12,padding:"14px 16px",marginBottom:16,display:"flex",alignItems:"center",gap:12}}>
          <Ico k="mask_" sz={4}/>
          <div><p style={{fontWeight:700,color:C.gold,fontSize:13}}>Ficha de NPC</p><p style={{fontSize:12,color:`${C.parch}50`,marginTop:2}}>Visível apenas para o mestre. Não pontua XP.</p></div>
        </div>
      )}
      {!char.isNpc&&role==="mestre"&&char.status==="rascunho"&&(
        <div style={{background:`${C.amber}10`,border:`1px solid ${C.amber}25`,borderRadius:12,padding:"14px 16px",marginBottom:16,display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,flexWrap:"wrap"}}>
          <div><p style={{fontWeight:700,color:C.amber,fontSize:13}}>Ficha aguardando aprovação</p><p style={{fontSize:12,color:`${C.parch}50`,marginTop:2}}>Revise e libere as pontuações.</p></div>
          <button style={S.btnGreen} onClick={liberarFicha}>✓ Aprovar & liberar</button>
        </div>
      )}
      {!char.isNpc&&role==="mestre"&&char.status==="liberada"&&(
        <div style={{...S.card,padding:"12px 14px",marginBottom:16,display:"flex",alignItems:"center",gap:8}}>
          <Ico k="bell" sz={3}/><p style={{fontSize:12,color:`${C.parch}50`}}>Visão do mestre — você é avisado a cada alteração da ficha.</p>
        </div>
      )}
      {!char.isNpc&&role==="jogador"&&char.xp>0&&!upgrade&&(
        <div style={{background:`${C.gold}10`,border:`1px solid ${C.gold}30`,borderRadius:12,padding:"14px 16px",marginBottom:16,display:"flex",flexDirection:"column",gap:12}}>
          <div style={{display:"flex",gap:12,alignItems:"center"}}>
            <div style={{width:40,height:40,borderRadius:"50%",background:`${C.gold}20`,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}><Ico k="sparkle" sz={4}/></div>
            <div><p style={{fontWeight:700,color:C.gold,fontSize:13}}>A sessão deixou sua marca.</p><p style={{fontSize:12,color:`${C.parch}60`}}>Você tem <strong style={{color:C.gold}}>{char.xp} XP</strong> para gastar.</p></div>
          </div>
          <button style={{...S.btnGold,width:"100%"}} onClick={startUpgrade}>Evoluir personagem</button>
        </div>
      )}
      {/* modo evolução */}
      {upgrade&&(isVaesen
        ?<UpgradeVaesen char={char} updChar={updChar} cancelUpgrade={cancelUpgrade}/>
        :(
        <div style={{border:`2px solid ${C.gold}40`,borderRadius:16,padding:20,marginBottom:20,position:"relative"}}>
          <div style={{position:"absolute",top:-12,left:16,background:C.gold,color:C.nightDark,padding:"3px 12px",borderRadius:999,fontSize:11,fontWeight:700}}>EVOLUÇÃO ATIVA</div>
          <div style={{display:"flex",justifyContent:"space-between",marginBottom:20,marginTop:4}}>
            <div><h3 style={{fontWeight:700,color:C.parch,fontSize:16}}>Distribuir XP</h3><p style={{fontSize:12,color:`${C.parch}50`}}>Atributo: 5 XP/nível · Perícia: nível×5 XP · Usar para evoluir.</p></div>
            <div style={{textAlign:"right"}}><p style={{fontSize:10,color:`${C.parch}40`}}>XP restante</p><p style={{fontSize:36,fontWeight:900,color:C.gold,lineHeight:1}}>{upgrade.xp}</p></div>
          </div>
          {/* Atributos */}
          <p style={{...S.label,marginBottom:8,display:"flex",alignItems:"center",gap:4}}><Ico k="bolt" sz={2}/> Atributos</p>
          <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(140px,1fr))",gap:8,marginBottom:20}}>
            {(upgrade.attrs||[]).map((a,i)=>{
              const origMax=upgrade.origAttrs?.[i]?.max??2;
              const raised=a.max>origMax;
              const cap=isKeyAttr(i)?5:4;
              const canInc=upgrade.xp>=5&&a.max<cap;
              return (
                <div key={a.k} style={{...S.card,padding:12,border:`1px solid ${raised?`${C.gold}50`:"rgba(255,255,255,.08)"}`,background:raised?`${C.gold}06`:C.nightLight}}>
                  <div style={{display:"flex",justifyContent:"space-between",marginBottom:4}}>
                    <span style={{fontSize:12,fontWeight:600,color:C.parch}}>{a.k}</span>
                    <span style={{fontSize:18,fontWeight:900,color:raised?C.gold:`${C.parch}60`}}>{a.max}</span>
                  </div>
                  <div style={{marginBottom:6}}>
                    {isKeyAttr(i)&&<span style={{...S.pill,background:`${C.gold}15`,color:C.gold,fontSize:9,border:`1px solid ${C.gold}25`}}>chave · máx 5</span>}
                    {!isKeyAttr(i)&&<span style={{fontSize:9,color:`${C.parch}30`}}>máx 4</span>}
                  </div>
                  <Pips lvl={origMax} newLvl={a.max}/>
                  <div style={{display:"flex",justifyContent:"space-between",marginTop:10,borderTop:"1px solid rgba(255,255,255,.06)",paddingTop:8}}>
                    <button onClick={()=>decAttr(i)} style={{background:"rgba(255,255,255,.05)",border:"none",borderRadius:6,width:28,height:28,cursor:"pointer",color:C.parch,fontSize:16}}>−</button>
                    <span style={{fontSize:11,color:`${C.parch}30`,alignSelf:"center"}}>5 XP</span>
                    <button onClick={()=>incAttr(i)} style={{background:canInc?`${C.gold}20`:"rgba(255,255,255,.05)",border:"none",borderRadius:6,width:28,height:28,cursor:"pointer",color:canInc?C.gold:`${C.parch}30`,fontSize:16}}>+</button>
                  </div>
                </div>
              );
            })}
          </div>
          {/* Perícias */}
          <p style={{...S.label,marginBottom:8}}>Perícias</p>
          <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(120px,1fr))",gap:8,marginBottom:16}}>
            {upgrade.skills.map((s,i)=>{
              const origLvl=upgrade.origSkills?.[i]?.lvl??0;
              const raised=s.lvl>origLvl;
              const nextCost=(s.lvl+1)*5;
              const needsUse=s.lvl>0&&!s.marcada;
              const canInc=upgrade.xp>=nextCost&&s.lvl<5&&!needsUse;
              return (
                <div key={s.n} style={{...S.card,padding:12,border:`1px solid ${raised?`${C.emerald}50`:needsUse?`${C.arcane}25`:"rgba(255,255,255,.08)"}`,background:raised?`${C.emerald}08`:needsUse?`${C.arcane}06`:C.nightLight}}>
                  <div style={{display:"flex",justifyContent:"space-between",marginBottom:4}}>
                    <span style={{fontSize:12,fontWeight:600,color:C.parch}}>{s.n}</span>
                    <span style={{fontSize:20,fontWeight:900,color:raised?C.emerald:`${C.parch}60`}}>{s.lvl}</span>
                  </div>
                  {s.arch&&<span style={{...S.pill,background:`${C.gold}12`,color:C.gold,fontSize:9,border:`1px solid ${C.gold}20`,marginBottom:4}}>★ arquétipo</span>}
                  {needsUse&&<p style={{fontSize:9,color:C.arcane,marginBottom:4,display:"flex",alignItems:"center",gap:2}}><Ico k="warn" sz={1}/> use antes de evoluir</p>}
                  <Pips lvl={origLvl} newLvl={s.lvl}/>
                  <div style={{display:"flex",justifyContent:"space-between",marginTop:8,borderTop:"1px solid rgba(255,255,255,.06)",paddingTop:8}}>
                    <button onClick={()=>decSkill(i)} style={{background:"rgba(255,255,255,.05)",border:"none",borderRadius:6,width:28,height:28,cursor:"pointer",color:C.parch,fontSize:16}}>−</button>
                    <span style={{fontSize:10,color:`${C.parch}30`,alignSelf:"center"}}>{nextCost} XP</span>
                    <button onClick={()=>incSkill(i)} style={{background:canInc?`${C.gold}20`:"rgba(255,255,255,.05)",border:"none",borderRadius:6,width:28,height:28,cursor:canInc?"pointer":"not-allowed",color:canInc?C.gold:`${C.parch}30`,fontSize:16}}>+</button>
                  </div>
                </div>
              );
            })}
          </div>
          <div style={{display:"flex",justifyContent:"flex-end",gap:10}}>
            <button style={S.btnGhost} onClick={cancelUpgrade}>Cancelar</button>
            <button style={S.btnGold} onClick={confirmUpgrade}>✓ Confirmar evolução</button>
          </div>
        </div>
      ))}
      {/* ficha completa */}
      {!upgrade&&(
        <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(300px,1fr))",gap:16,alignItems:"start"}}>
          {/* coluna mecânica */}
          <div style={{display:"flex",flexDirection:"column",gap:16}}>
            <div style={{display:"flex",alignItems:"center",gap:14,paddingBottom:16,borderBottom:"1px solid rgba(255,255,255,.08)"}}>
              {(()=>{
                const avatarInputRef2 = {current:null};
                const uploadAvatar = (file) => {
                  if(!file||!file.type.startsWith("image/"))return;
                  const reader=new FileReader();
                  reader.onload=(e)=>{
                    const img=new Image();
                    img.onload=()=>{
                      const canvas=document.createElement("canvas");
                      canvas.width=120;canvas.height=120;
                      const ctx=canvas.getContext("2d");
                      const min=Math.min(img.width,img.height);
                      const sx=(img.width-min)/2,sy=(img.height-min)/2;
                      ctx.drawImage(img,sx,sy,min,min,0,0,120,120);
                      updChar(p=>({...p,avatar:canvas.toDataURL("image/jpeg",.85)}));
                    };
                    img.src=e.target.result;
                  };
                  reader.readAsDataURL(file);
                };
                return (
                  <div style={{position:"relative",flexShrink:0,cursor:canEdit?"pointer":"default"}}
                    onClick={()=>canEdit&&avatarInputRef2.current?.click()}>
                    {char.avatar
                      ?<img src={char.avatar} style={{width:64,height:64,borderRadius:"50%",objectFit:"cover",border:`2px solid ${C.gold}40`,display:"block"}} alt={char.char}/>
                      :<div style={{width:64,height:64,borderRadius:"50%",background:C.nightLight,border:`2px solid ${C.gold}40`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:26,fontWeight:900,color:C.gold}}>{char.char.charAt(0)}</div>
                    }
                    {canEdit&&<span style={{position:"absolute",bottom:1,right:1,width:20,height:20,borderRadius:"50%",background:C.nightDark,border:`1px solid ${C.gold}30`,display:"flex",alignItems:"center",justifyContent:"center"}}><Ico k="camera" sz={2}/></span>}
                    <input ref={el=>avatarInputRef2.current=el} type="file" accept="image/*" style={{display:"none"}} onChange={e=>{if(e.target.files[0])uploadAvatar(e.target.files[0]);e.target.value="";}}/>
                  </div>
                );
              })()}
              <div><h2 style={{fontSize:20,fontWeight:700,color:C.parch,margin:0}}>{char.char}</h2><p style={{fontSize:12,color:`${C.parch}50`}}>{char.role} · {char.name}</p>{char.concept&&<p style={{fontSize:11,color:`${C.parch}30`,fontStyle:"italic",marginTop:2}}>{char.concept}</p>}</div>
            </div>
            {/* atributos */}
            <div><p style={{...S.label,display:"flex",alignItems:"center",gap:4}}><Ico k="bolt" sz={2}/> Atributos</p>
              {/* M3: broken banner */}
              {(char.attributes||[]).some(a=>a.cur===0)&&(
                <div style={{background:`${C.red}12`,border:`1px solid ${C.red}30`,borderRadius:8,padding:"8px 12px",marginBottom:8,display:"flex",gap:8,alignItems:"center"}}>
                  <Ico k="skull" sz={3}/>
                  <p style={{fontSize:11,color:C.red}}>Personagem <strong>Quebrado</strong> — registre o ferimento crítico na seção Estado.</p>
                </div>
              )}
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
                {(char.attributes||[]).map((a,i)=>(
                  <div key={a.k} style={{...S.card,padding:"10px 12px",textAlign:"center",position:"relative",border:a.cur===0?`1px solid ${C.red}40`:"1px solid rgba(255,255,255,.06)"}}>
                    <p style={{fontSize:10,color:`${C.parch}40`,fontWeight:700}}>{a.k}</p>
                    <p style={{fontSize:24,fontWeight:900,color:a.cur===0?C.red:C.parch}}>{a.cur}<span style={{fontSize:13,color:`${C.parch}30`}}>/{a.max}</span></p>
                    {a.key&&<span style={{position:"absolute",top:-6,right:-6,background:C.gold,color:C.nightDark,fontSize:8,fontWeight:900,padding:"2px 5px",borderRadius:999}}>KEY</span>}
                    {role==="mestre"&&(
                      <div style={{display:"flex",justifyContent:"center",gap:12,marginTop:4}}>
                        <button onClick={()=>updChar(p=>{const at=[...p.attributes];at[i]={...at[i],cur:Math.max(0,at[i].cur-1)};return{...p,attributes:at};})} style={{...S.editBtn,fontSize:14}}>−</button>
                        <button onClick={()=>updChar(p=>{const at=[...p.attributes];at[i]={...at[i],cur:Math.min(at[i].max,at[i].cur+1)};return{...p,attributes:at};})} style={{...S.editBtn,fontSize:14}}>+</button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
            {/* perícias */}
            <div><p style={S.label}>Perícias</p>
              <div style={{...S.card,overflow:"hidden"}}>
                {(char.skills||[]).filter(s=>s.lvl>0||role==="mestre").map((s)=>{
                  const realIdx=(char.skills||[]).indexOf(s);
                  const linkedAttr=camp?.skillAttrs?.[s.n];
                  return (
                    <div key={s.n} style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"9px 12px",borderBottom:"1px solid rgba(255,255,255,.05)",background:s.arch?`${C.gold}04`:"transparent"}}>
                      <div style={{flex:1,minWidth:0}}>
                        <div style={{display:"flex",alignItems:"center",gap:5}}>
                          {s.arch&&<span style={{fontSize:9,color:C.gold,fontWeight:700}}>★</span>}
                          {isVaesen&&(char.arquétipo)&&VAESEN_ARCHETYPES.find(a=>a.v===char.arquétipo)?.skillKey===s.n&&<span style={{fontSize:9,color:C.gold,fontWeight:700}} title="Perícia principal do arquétipo">★</span>}
                          <span style={{fontSize:13,color:s.lvl>0?C.parch:`${C.parch}40`}}>{s.n}</span>
                        </div>
                        {linkedAttr&&<p style={{fontSize:9,color:`${C.parch}30`,marginTop:1}}>↳ {linkedAttr}</p>}
                      </div>
                      <div style={{display:"flex",alignItems:"center",gap:5}}>
                        {/* C4: marcada checkbox — YZE only */}
                        {!isVaesen&&(role==="jogador"||role==="mestre")&&s.lvl>0&&(
                          <button onClick={()=>updChar(p=>{const sk=[...p.skills];sk[realIdx]={...sk[realIdx],marcada:!sk[realIdx].marcada};return{...p,skills:sk};})}
                            title={s.marcada?"Usou nesta sessão (clique para desmarcar)":"Marcar que usou nesta sessão"}
                            style={{width:20,height:20,borderRadius:5,border:`1px solid ${s.marcada?C.emerald:"rgba(255,255,255,.15)"}`,background:s.marcada?`${C.emerald}20`:"none",color:s.marcada?C.emerald:`${C.parch}20`,cursor:"pointer",fontSize:10,lineHeight:1,flexShrink:0}}
                          >✓</button>
                        )}
                        {role==="mestre"&&(
                          <button onClick={()=>updChar(p=>{const sk=[...p.skills];sk[realIdx]={...sk[realIdx],lvl:Math.max(0,(sk[realIdx].lvl||0)-1)};return{...p,skills:sk};})} style={{width:22,height:22,borderRadius:6,border:"1px solid rgba(255,255,255,.12)",background:"none",color:`${C.parch}60`,cursor:"pointer",fontSize:14,lineHeight:1}}>−</button>
                        )}
                        <Pips lvl={s.lvl}/>
                        <span style={{fontSize:12,fontWeight:700,color:s.lvl>0?C.gold:`${C.parch}25`,width:14,textAlign:"right"}}>{s.lvl}</span>
                        {role==="mestre"&&(
                          <button onClick={()=>updChar(p=>{const sk=[...p.skills];sk[realIdx]={...sk[realIdx],lvl:Math.min(5,(sk[realIdx].lvl||0)+1)};return{...p,skills:sk};})} style={{width:22,height:22,borderRadius:6,border:`1px solid ${C.gold}30`,background:`${C.gold}10`,color:C.gold,cursor:"pointer",fontSize:14,lineHeight:1}}>+</button>
                        )}
                      </div>
                    </div>
                  );
                })}
                {(char.skills||[]).filter(s=>s.lvl>0).length===0&&role!=="mestre"&&(
                  <p style={{padding:14,fontSize:12,color:`${C.parch}30`,fontStyle:"italic",textAlign:"center"}}>Nenhuma perícia treinada ainda.</p>
                )}
                {!isVaesen&&role!=="mestre"&&(char.skills||[]).some(s=>s.lvl>0)&&<p style={{padding:"6px 12px 8px",fontSize:10,color:`${C.parch}25`}}>✓ = usou nesta sessão · necessário para evoluir</p>}
              </div>
            </div>
            {/* estado — condicional YZE / VAESEN */}
            {isVaesen
              ?<CondicoesBlock char={char} canEdit={canEdit} updChar={updChar}/>
              :<div><p style={{...S.label,display:"flex",alignItems:"center",gap:4}}><Ico k="heart" sz={2}/> Estado</p>
                <div style={S.card}>
                  {/* Quebrado */}
                  <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"10px 12px",borderBottom:"1px solid rgba(255,255,255,.05)",fontSize:13}}>
                    <span style={{color:`${C.parch}50`}}>Quebrado</span>
                    <div style={{display:"flex",alignItems:"center",gap:8}}>
                      <span style={{fontWeight:600,color:char.broken?C.red:C.parch}}>{char.broken?"Sim":"Não"}</span>
                      {canEdit&&<button onClick={()=>updChar(p=>({...p,broken:!p.broken}))} style={{...S.editBtn,display:"inline-flex",alignItems:"center",justifyContent:"center"}}><Ico k="pen" sz={2}/></button>}
                    </div>
                  </div>
                  {/* Ferimentos críticos */}
                  <div style={{padding:"10px 12px",borderBottom:"1px solid rgba(255,255,255,.05)",fontSize:13}}>
                    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:char.crits&&char.crits!=="Nenhum"?6:0}}>
                      <span style={{color:`${C.parch}50`}}>Ferimentos críticos</span>
                      {role==="mestre"&&<KebabMenu items={[{label:"Editar",icon:"pen",onClick:()=>setQuickEdit({fields:[{key:"crits",label:"Ferimentos críticos",value:char.crits||"",placeholder:"Ex: Braço fraturado, visão comprometida..."}],onSave:d=>updChar(p=>({...p,crits:d.crits||null}))})}]}/>}
                    </div>
                    {char.crits&&char.crits!=="Nenhum"
                      ?<p style={{fontSize:12,color:C.red,lineHeight:1.5}}>{char.crits}</p>
                      :<span style={{fontSize:12,color:`${C.parch}40`,fontStyle:"italic"}}>{role==="mestre"?"Clique em ⋮ para registrar":"Nenhum"}</span>
                    }
                  </div>
                  {/* Willpower — R2: note about Push */}
                  <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"10px 12px",fontSize:13}}>
                    <div>
                      <span style={{color:`${C.parch}50`}}>Willpower</span>
                      <p style={{fontSize:9,color:`${C.parch}25`,marginTop:2}}>Ganho ao sofrer dano em Push</p>
                    </div>
                    <div style={{display:"flex",alignItems:"center",gap:8}}>
                      <span style={{fontWeight:600,color:C.gold,display:"flex",alignItems:"center",gap:4}}><Ico k="bolt" sz={2}/> {char.willpower||0}</span>
                      {canEdit&&<><button onClick={()=>updChar(p=>({...p,willpower:Math.max(0,(p.willpower||0)-1)}))} style={{...S.editBtn,fontSize:14}}>−</button><button onClick={()=>updChar(p=>({...p,willpower:(p.willpower||0)+1}))} style={{...S.editBtn,fontSize:14}}>+</button></>}
                    </div>
                  </div>
                </div>
              </div>
            }
            {isVaesen&&<SouvenirBlock char={char} canEdit={canEdit} updChar={updChar}/>}
            {isVaesen&&<RecursosBlock char={char} canEdit={canEdit} updChar={updChar}/>}
            {isVaesen&&<DefeitosRevelacoesBlock char={char} role={role} updChar={updChar} setQuickEdit={setQuickEdit}/>}
            {/* equipamento */}
            <div><p style={{...S.label,display:"flex",alignItems:"center",gap:4}}><Ico k="box" sz={2}/> Equipamento</p>
              {(()=>{
                // Bug3: buscar por nome "Força"/"Físico" em vez de assumir [0]
                const strAttr=(char.attributes||[]).find(a=>a.k==="Força"||a.k==="Físico");
                const strAttrName=strAttr?.k||"Força";
                const dynCarryMax=strAttr?(strAttr.cur*2):8;
                // S2: carryUsed = sum of gear weights (armor.worn excluded per M4)
                const gearWeight=(char.gear||[]).reduce((s,g)=>s+(g.w||1),0);
                const armorWeight=(char.armor&&!char.armor.worn)?(char.armor.w||0):0;
                const dynCarryUsed=Math.round((gearWeight+armorWeight)*10)/10;
                // S4: effective armor rating
                const effRating=char.armor?Math.max(0,(char.armor.rating||0)-(char.armor.degraded||0)):0;
                return (
                  <div style={S.card}>
                    {/* Carga — S1 dynamic */}
                    <div style={{padding:"10px 12px",borderBottom:"1px solid rgba(255,255,255,.05)",fontSize:13}}>
                      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:4}}>
                        <div>
                          <span style={{color:`${C.parch}50`,display:"flex",alignItems:"center",gap:4}}><Ico k="box" sz={2}/> Carga</span>
                          {strAttr&&<p style={{fontSize:9,color:`${C.parch}30`,marginTop:1}}>{strAttrName} ({strAttr.cur}) × 2 = {dynCarryMax}</p>}
                        </div>
                        <span style={{fontSize:11,color:dynCarryUsed>dynCarryMax?C.red:`${C.parch}40`,fontWeight:600}}>{dynCarryUsed}/{dynCarryMax}</span>
                      </div>
                      <div style={{display:"flex",gap:2,flexWrap:"wrap"}}>
                        {Array.from({length:dynCarryMax}).map((_,i)=><div key={i} style={{width:9,height:9,borderRadius:2,background:i<dynCarryUsed?C.gold:"rgba(255,255,255,.1)",border:`1.5px solid ${i<dynCarryUsed?C.gold:"rgba(255,255,255,.15)"}`}}/>)}
                      </div>
                    </div>
                    {/* Armadura — S4 degraded, M4 worn */}
                    <div style={{padding:"10px 12px",borderBottom:"1px solid rgba(255,255,255,.05)",fontSize:13}}>
                      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                        <span style={{color:`${C.parch}50`,display:"flex",alignItems:"center",gap:4}}><Ico k="shield" sz={2}/> Armadura</span>
                        <div style={{display:"flex",gap:6,alignItems:"center"}}>
                          {char.armor?.name&&(
                            <>
                              {/* M4: worn toggle */}
                              <button onClick={()=>canEdit&&updChar(p=>({...p,armor:{...p.armor,worn:!p.armor?.worn}}))}
                                title={char.armor?.worn?"Vestida (não conta na carga)":"Não vestida (conta na carga)"}
                                style={{fontSize:10,padding:"2px 7px",borderRadius:6,border:`1px solid ${char.armor?.worn?C.emerald:"rgba(255,255,255,.2)"}`,background:char.armor?.worn?`${C.emerald}15`:"none",color:char.armor?.worn?C.emerald:`${C.parch}40`,cursor:canEdit?"pointer":"default"}}>
                                {char.armor?.worn?"vestida":"guardar"}
                              </button>
                              {/* S4: effective rating */}
                              <span style={{...S.pill,background:`${C.gold}15`,color:C.gold,border:`1px solid ${C.gold}25`,fontSize:11}}>
                                {(char.armor.degraded||0)>0?<span style={{textDecoration:"line-through",color:`${C.parch}30`,fontSize:9,marginRight:3}}>{char.armor.rating}</span>:null}
                                RA {effRating}
                              </span>
                            </>
                          )}
                          <span style={{color:char.armor?.name?C.parch:`${C.parch}40`,fontStyle:char.armor?.name?"normal":"italic"}}>{char.armor?.name||"Sem armadura"}</span>
                          {canEdit&&<EditBtn onClick={()=>setQuickEdit({fields:[{key:"name",label:"Nome da armadura",value:char.armor?.name||""},{key:"rating",label:"Rating (RA)",value:String(char.armor?.rating||""),placeholder:"2"},{key:"degraded",label:"Degradação (0–3)",value:String(char.armor?.degraded||0),placeholder:"0"},{key:"w",label:"Peso",value:String(char.armor?.w||1),placeholder:"1"}],onSave:d=>updChar(p=>({...p,armor:d.name.trim()?{...p.armor,name:d.name,rating:Number(d.rating)||0,degraded:Math.max(0,Math.min(3,Number(d.degraded)||0)),worn:p.armor?.worn||false,w:parseFloat(String(d.w).replace(",","."))||1}:null}))})}/>}
                        </div>
                      </div>
                      {char.armor&&(char.armor.degraded||0)>0&&(
                        <p style={{fontSize:9,color:C.red,marginTop:4,display:"flex",alignItems:"center",gap:3}}><Ico k="warn" sz={2}/> Degradada {char.armor.degraded}/3 — repare com Ofício</p>
                      )}
                    </div>
                    {/* Gear items — S2 weight shown, M6 type/dmg/range */}
                    {(char.gear||[]).map((g,i)=>(
                      <div key={g.n+i} style={{padding:"9px 12px",borderBottom:"1px solid rgba(255,255,255,.05)",fontSize:13}}>
                        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                          <div style={{flex:1,minWidth:0}}>
                            <span style={{color:C.parch}}>{g.n}</span>
                            <div style={{display:"flex",gap:4,flexWrap:"wrap",marginTop:3}}>
                              {g.type&&g.type!=="ferramenta"&&<span style={{...S.pill,background:`${C.arcane}10`,color:C.arcane,fontSize:9,border:`1px solid ${C.arcane}20`}}>{g.type}</span>}
                              {g.b&&g.b!=="—"&&<span style={{...S.pill,background:`${C.gold}12`,color:C.gold,fontSize:9,border:`1px solid ${C.gold}20`}}>bônus {g.b}</span>}
                              {g.dmg&&g.dmg!=="—"&&<span style={{...S.pill,background:`${C.red}10`,color:C.red,fontSize:9,border:`1px solid ${C.red}20`}}>dano {g.dmg}</span>}
                              {g.range&&g.range!=="—"&&<span style={{...S.pill,background:"rgba(255,255,255,.06)",color:`${C.parch}50`,fontSize:9}}>alcance {g.range}</span>}
                              {g.w&&<span style={{fontSize:9,color:`${C.parch}25`}}>⚖ {g.w}</span>}
                            </div>
                          </div>
                          {canEdit&&<KebabMenu items={[
                            {label:"Editar",icon:"pen",onClick:()=>setQuickEdit({fields:[{key:"n",label:"Nome",value:g.n},{key:"type",label:"Tipo",value:g.type||"ferramenta",placeholder:"arma/ferramenta/proteção"},{key:"b",label:"Bônus",value:g.b||"—",placeholder:"+1"},{key:"dmg",label:"Dano",value:g.dmg||"—",placeholder:"+2"},{key:"range",label:"Alcance",value:g.range||"—",placeholder:"curto/médio/longo"},{key:"w",label:"Peso (0.5/1/2/3)",value:String(g.w||1),placeholder:"1"}],onSave:d=>updChar(p=>{const gs=[...p.gear];gs[i]={n:d.n||g.n,type:d.type||"ferramenta",b:d.b||"—",dmg:d.dmg||"—",range:d.range||"—",w:parseFloat(d.w)||1};return{...p,gear:gs};})})},
                            {label:"Excluir",icon:"trash",danger:true,confirm:true,confirmMsg:"Remover item?",onClick:()=>updChar(p=>({...p,gear:p.gear.filter((_,j)=>j!==i)}))},
                          ]}/>}
                        </div>
                      </div>
                    ))}
                    {canEdit&&<button onClick={()=>setQuickEdit({fields:[{key:"n",label:"Nome",placeholder:"Ex: Espada"},{key:"type",label:"Tipo",placeholder:"arma/ferramenta/proteção"},{key:"b",label:"Bônus",placeholder:"+1"},{key:"dmg",label:"Dano",placeholder:"+2"},{key:"range",label:"Alcance",placeholder:"curto/médio/longo"},{key:"w",label:"Peso (0.5/1/2/3)",placeholder:"1"}],onSave:d=>{if(d.n.trim())updChar(p=>({...p,gear:[...p.gear,{n:d.n,type:d.type||"ferramenta",b:d.b||"—",dmg:d.dmg||"—",range:d.range||"—",w:toNum(d.w,1)}]}));}})} style={{display:"block",width:"100%",padding:"10px 12px",background:"none",border:"none",borderTop:"1px solid rgba(255,255,255,.05)",color:`${C.gold}70`,cursor:"pointer",fontSize:12,textAlign:"left"}}>+ Adicionar item</button>}
                  </div>
                );
              })()}
            </div>
            {/* talentos / especialidades */}
            <div><p style={{...S.label,display:"flex",alignItems:"center",gap:4}}><Ico k="wand" sz={2}/> Especialidades</p>
              <div style={S.card}>
                {(char.talents||[]).map((t,i)=>(
                  <div key={t.n+i} style={{padding:"12px 14px",borderBottom:"1px solid rgba(255,255,255,.05)",display:"flex",justifyContent:"space-between",alignItems:"flex-start",gap:8}}>
                    <div style={{flex:1}}>
                      <p style={{fontWeight:700,color:C.parch,fontSize:13}}>{t.n}</p>
                      <p style={{fontSize:12,color:`${C.parch}50`,marginTop:2}}>{t.desc}</p>
                      {t.instructor&&<p style={{fontSize:10,color:`${C.parch}30`,marginTop:2}}>Instrutor: {t.instructor}</p>}
                    </div>
                    {canEdit&&<KebabMenu items={[
                      {label:"Editar",icon:"pen",onClick:()=>setQuickEdit({fields:[{key:"n",label:"Nome",value:t.n},{key:"desc",label:"Descrição",value:t.desc},{key:"instructor",label:"Instrutor",value:t.instructor||""}],onSave:d=>updChar(p=>{const ts=[...p.talents];ts[i]={...ts[i],n:d.n||t.n,desc:d.desc||t.desc,instructor:d.instructor||t.instructor};return{...p,talents:ts};})})},
                      {label:"Excluir",icon:"trash",danger:true,confirm:true,confirmMsg:"Remover especialidade?",onClick:()=>updChar(p=>({...p,talents:p.talents.filter((_,j)=>j!==i)}))},
                    ]}/>}
                  </div>
                ))}
                {!char.talents?.length&&<p style={{padding:"12px 14px",fontSize:12,color:`${C.parch}30`,fontStyle:"italic"}}>Nenhuma especialidade.</p>}
                {/* R3: 10 XP + instructor */}
                {canEdit&&(()=>{
                  const hasXp=(char.xp||0)>=10;
                  return (
                    <button onClick={()=>{if(!hasXp){alert("Especialidade requer 10 XP.");return;}setQuickEdit({fields:[{key:"n",label:"Nome da especialidade",placeholder:"Ex: Reflexos rápidos"},{key:"desc",label:"Descrição",placeholder:"Efeito..."},{key:"instructor",label:"Instrutor (obrigatório)",placeholder:"Quem ensinou?"}],onSave:d=>{if(d.n.trim()&&d.instructor?.trim())updChar(p=>({...p,xp:Math.max(0,(p.xp||0)-10),talents:[...p.talents,{n:d.n,desc:d.desc||"",instructor:d.instructor}]}));}});}}
                      style={{display:"block",width:"100%",padding:"10px 12px",background:"none",border:"none",borderTop:"1px solid rgba(255,255,255,.05)",color:hasXp?`${C.gold}70`:`${C.parch}20`,cursor:hasXp?"pointer":"not-allowed",fontSize:12,textAlign:"left"}}
                    >+ Aprender especialidade <span style={{color:`${C.parch}30`}}>(10 XP + instrutor)</span></button>
                  );
                })()}
              </div>
            </div>
            <div style={{...S.card,padding:"12px 14px",display:"flex",justifyContent:"space-between",alignItems:"center"}}><span style={{fontSize:13,color:`${C.parch}50`}}>Experiência</span><span style={{fontSize:26,fontWeight:900,color:C.gold}}>{char.xp||0} XP</span></div>
          </div>
          {/* coluna narrativa */}
          <div style={{display:"flex",flexDirection:"column",gap:16}}>
            <div style={{...S.card,padding:16}}>
              <p style={{...S.label,display:"flex",alignItems:"center",gap:4}}><Ico k="person" sz={2}/> Aparência</p>
              {canEdit?<InlineField value={char.aparencia} onSave={v=>updChar(p=>({...p,aparencia:v}))} multiline/>:<p style={{fontSize:15,color:`${C.parch}80`,fontFamily:BF,lineHeight:1.7}}>{char.aparencia||<span style={{fontStyle:"italic",color:`${C.parch}30`}}>Sem descrição ainda.</span>}</p>}
            </div>
            <div style={{...S.card,padding:16}}>
              <p style={{...S.label,display:"flex",alignItems:"center",gap:4}}><Ico k="book" sz={2}/> Biografia</p>
              {canEdit?<InlineField value={char.bio} onSave={v=>updChar(p=>({...p,bio:v}))} multiline/>:<p style={{fontSize:15,color:`${C.parch}80`,fontFamily:BF,lineHeight:1.7}}>{char.bio||<span style={{fontStyle:"italic",color:`${C.parch}30`}}>Sem descrição ainda.</span>}</p>}
            </div>
            <div style={{...S.goldCard,padding:16}}>
              <p style={{...S.label,color:`${C.gold}60`,display:"flex",alignItems:"center",gap:4}}><Ico k="scroll_" sz={2}/> {isVaesen?"Motivação & Trauma":"Personalidade"}</p>
              {isVaesen&&[["Motivação","motivação"],["Trauma / Visão","trauma"]].map(([l,k])=>(
                <div key={k} style={{marginBottom:10,paddingBottom:10,borderBottom:"1px solid rgba(255,255,255,.05)"}}>
                  {canEdit?<InlineField label={l} value={char[k]} onSave={v=>updChar(p=>({...p,[k]:v}))} multiline/>:<><p style={{fontSize:10,fontWeight:700,color:`${C.parch}30`}}>{l}</p><p style={{fontSize:15,color:`${C.parch}80`,marginTop:3,fontFamily:BF,lineHeight:1.6}}>{char[k]||"—"}</p></>}
                </div>
              ))}
              {!isVaesen&&[["Orgulho","pride"],["Fraqueza","weakness"],["Grande sonho","dream"],["Parceiro (Buddy)","buddy"]].map(([l,k])=>(
                <div key={k} style={{marginBottom:10,paddingBottom:10,borderBottom:"1px solid rgba(255,255,255,.05)"}}>
                  {k==="pride"?(
                    canEdit?<InlineField label={l} value={char[k]} onSave={v=>updChar(p=>({...p,[k]:v}))}/>:<div><p style={{fontSize:10,fontWeight:700,color:`${C.parch}30`}}>{l}</p><p style={{fontSize:13,color:`${C.parch}80`,marginTop:3}}>{char[k]||"—"}</p></div>
                  ):(
                    canEdit?<InlineField label={l} value={char[k]} onSave={v=>updChar(p=>({...p,[k]:v}))}/>:<><p style={{fontSize:10,fontWeight:700,color:`${C.parch}30`}}>{l}</p><p style={{fontSize:13,color:`${C.parch}80`,marginTop:3}}>{char[k]||"—"}</p></>
                  )}
                </div>
              ))}
              <div>
                <p style={{fontSize:10,fontWeight:700,color:`${C.parch}30`,textTransform:"uppercase",letterSpacing:"0.08em",marginBottom:6}}>Segredo sombrio</p>
                {(()=>{const sKey=isVaesen?"segredoSombrio":"darkSecret";const sVal=char[sKey];return(
                  (role==="mestre"||isMyChar)
                    ?canEdit?<InlineField value={sVal} onSave={v=>updChar(p=>({...p,[sKey]:v}))}/>:<div style={{background:`${C.arcane}15`,border:`1px solid ${C.arcane}30`,borderRadius:8,padding:"8px 12px",display:"flex",gap:8,alignItems:"center"}}><Ico k="wand" sz={2}/><p style={{fontSize:13,color:`${C.arcane}ee`}}>{sVal||"—"}</p></div>
                    // Bug17: só mostrar "Restrito" se há um segredo de verdade
                    :sVal?<p style={{fontSize:12,fontStyle:"italic",color:`${C.parch}30`}}>Restrito — apenas mestre e o próprio jogador</p>:null
                );})()}
              </div>
            </div>
            {/* vínculos */}
            <div>
              <p style={{...S.label,display:"flex",alignItems:"center",gap:4}}><Ico k="vinculos" sz={2}/> Vínculos</p>
              <div style={S.card}>
                {(char.vinculos||[]).map((v,i)=>(
                  <div key={i} style={{display:"flex",alignItems:"center",gap:10,padding:"10px 12px",borderBottom:"1px solid rgba(255,255,255,.05)"}}>
                    <div style={{width:30,height:30,borderRadius:"50%",background:C.nightDark,border:"1px solid rgba(255,255,255,.1)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:12,fontWeight:700,color:`${C.parch}60`,flexShrink:0}}>{v.who.charAt(0)}</div>
                    <div style={{flex:1,minWidth:0}}>
                      <div style={{display:"flex",alignItems:"center",gap:6}}>
                        <span style={{fontWeight:700,fontSize:13,color:C.parch}}>{v.who}</span>
                        {!isVaesen&&v.tipo&&<span style={{...S.pill,background:`${VC[v.tipo]||C.parch}20`,color:VC[v.tipo]||C.parch,fontSize:10,border:`1px solid ${VC[v.tipo]||C.parch}35`}}>{v.tipo}</span>}
                      </div>
                      <p style={{fontSize:11,color:`${C.parch}40`,marginTop:1,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{v.desc}</p>
                    </div>
                    {canEdit&&<KebabMenu items={[
                      {label:"Editar",icon:"pen",onClick:()=>setQuickEdit(isVaesen
                        ?{fields:[{key:"who",label:"Quem",value:v.who},{key:"desc",label:"Descrição",value:v.desc}],onSave:d=>updChar(p=>{const vs=[...p.vinculos];vs[i]={...vs[i],who:d.who||v.who,desc:d.desc||v.desc};return{...p,vinculos:vs};})}
                        :{fields:[{key:"who",label:"Quem",value:v.who},{key:"tipo",label:"Tipo",value:v.tipo,placeholder:"ama/odeia/desconfia/deve/teme/admira"},{key:"desc",label:"Descrição",value:v.desc}],onSave:d=>updChar(p=>{const vs=[...p.vinculos];vs[i]={who:d.who||v.who,tipo:d.tipo||v.tipo,desc:d.desc||v.desc};return{...p,vinculos:vs};})})},
                      {label:"Excluir",icon:"trash",danger:true,confirm:true,confirmMsg:"Remover vínculo?",onClick:()=>updChar(p=>({...p,vinculos:p.vinculos.filter((_,j)=>j!==i)}))},
                    ]}/>}
                  </div>
                ))}
                {canEdit&&<button onClick={()=>setQuickEdit(isVaesen
                  ?{fields:[{key:"who",label:"Quem",placeholder:"Nome do personagem"},{key:"desc",label:"Relacionamento",placeholder:"Uma frase descrevendo a relação…"}],onSave:d=>{if(d.who.trim())updChar(p=>({...p,vinculos:[...(p.vinculos||[]),{who:d.who,desc:d.desc||""}]}));}}
                  :{fields:[{key:"who",label:"Quem",placeholder:"Nome do personagem"},{key:"tipo",label:"Tipo",placeholder:"ama/odeia/desconfia/deve/teme/admira"},{key:"desc",label:"Descrição",placeholder:""}],onSave:d=>{if(d.who.trim())updChar(p=>({...p,vinculos:[...(p.vinculos||[]),{who:d.who,tipo:d.tipo||"admira",desc:d.desc||""}]}));}}
                )} style={{display:"block",width:"100%",padding:"10px 12px",background:"none",border:"none",borderTop:"1px solid rgba(255,255,255,.05)",color:`${C.gold}70`,cursor:"pointer",fontSize:12,textAlign:"left"}}>+ Adicionar vínculo</button>}
                {!char.vinculos?.length&&<p style={{padding:16,fontSize:12,color:`${C.parch}30`,fontStyle:"italic",textAlign:"center"}}>Nenhum vínculo ainda.</p>}
              </div>
            </div>
            {/* Campos customizados pelo mestre */}
            {((char.customFields||[]).length>0||role==="mestre")&&(
              <div>
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:8}}>
                  <p style={{...S.label,display:"flex",alignItems:"center",gap:4}}><Ico k="folder2" sz={2}/> Campos extras</p>
                  {role==="mestre"&&<button onClick={()=>setQuickEdit({fields:[{key:"label",label:"Nome da seção",placeholder:"Ex: Notas do Mestre"},{key:"value",label:"Conteúdo",placeholder:""}],onSave:d=>{if(d.label.trim())updChar(p=>({...p,customFields:[...(p.customFields||[]),{id:Date.now(),label:d.label,value:d.value}]}));}})} style={{background:"none",border:"none",color:`${C.gold}70`,cursor:"pointer",fontSize:12,fontWeight:600}}>+ Adicionar</button>}
                </div>
                <div style={{display:"flex",flexDirection:"column",gap:8}}>
                  {(char.customFields||[]).map((cf,i)=>(
                    <div key={cf.id} style={{...S.card,padding:"12px 14px"}}>
                      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:6}}>
                        <p style={{fontSize:11,fontWeight:700,color:`${C.gold}70`,textTransform:"uppercase",letterSpacing:"0.08em"}}>{cf.label}</p>
                        {role==="mestre"&&<KebabMenu items={[
                          {label:"Editar",icon:"pen",onClick:()=>setQuickEdit({fields:[{key:"label",label:"Nome",value:cf.label},{key:"value",label:"Conteúdo",value:cf.value}],onSave:d=>updChar(p=>{const cfs=[...(p.customFields||[])];cfs[i]={...cfs[i],...d};return{...p,customFields:cfs};})})},
                          {label:"Excluir",icon:"trash",danger:true,confirm:true,confirmMsg:"Remover campo?",onClick:()=>updChar(p=>({...p,customFields:(p.customFields||[]).filter((_,j)=>j!==i)}))},
                        ]}/>}
                      </div>
                      {role==="mestre"
                        ?<InlineField value={cf.value} onSave={v=>updChar(p=>{const cfs=[...(p.customFields||[])];cfs[i]={...cfs[i],value:v};return{...p,customFields:cfs};})} multiline/>
                        :<p style={{fontSize:13,color:`${C.parch}70`,lineHeight:1.6}}>{cf.value||"—"}</p>
                      }
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function Celebracao({lastEp,role,char,goTo,camp,updCamp}) {
  const [bonusXp, setBonusXp] = useState("");
  const distributed = camp?.xpDistributedForEp === lastEp;
  const distribuirXp = () => {
    const n = parseInt(bonusXp,10);
    if(!n||n<=0) return;
    updCamp(c=>({...c,players:c.players.map(p=>p.status==="liberada"?{...p,xp:(p.xp||0)+n}:p),xpDistributedForEp:lastEp}));
  };
  return (
    <div style={{minHeight:"80dvh",background:`radial-gradient(ellipse at center,${C.nightLight} 0%,${C.nightDark} 100%)`,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",padding:24,textAlign:"center"}}>
      <div style={{marginBottom:24}}><Logo variant={2} height={177}/></div>
      <p style={{fontSize:11,fontWeight:700,textTransform:"uppercase",letterSpacing:"0.15em",color:`${C.gold}70`,marginBottom:8}}>Sessão registrada</p>
      <h1 style={{fontSize:20,fontWeight:700,color:C.parch,marginBottom:6,maxWidth:360}}>{lastEp||"Capítulo encerrado"}</h1>
      <p style={{fontSize:18,fontFamily:BF,fontStyle:"italic",color:`${C.parch}70`,marginBottom:6}}>"Este capítulo agora faz parte do acervo."</p>
      <p style={{fontSize:13,color:`${C.parch}40`,marginBottom:24}}>O registro e as cenas estão no Diário do Cronista.</p>

      {role==="mestre"&&camp&&(
        <div style={{width:"100%",maxWidth:300,background:"rgba(255,255,255,.04)",border:"1px solid rgba(255,255,255,.08)",borderRadius:14,padding:16,marginBottom:24,textAlign:"left"}}>
          <p style={{...S.eyebrow,marginBottom:10}}>Bônus de XP ao grupo</p>
          {distributed
            ? <p style={{fontSize:13,color:C.emerald,fontWeight:600,textAlign:"center"}}>✓ +{bonusXp} XP distribuído para todos</p>
            : <>
                <div style={{display:"flex",gap:8,alignItems:"center"}}>
                  <input type="number" min="1" max="20" value={bonusXp} onChange={e=>setBonusXp(e.target.value)} placeholder="XP" style={{...S.input,width:72,textAlign:"center",padding:"8px 10px"}}/>
                  <span style={{fontSize:12,color:`${C.parch}50`,flex:1}}>para cada personagem</span>
                  <button onClick={distribuirXp} style={{...S.btnGold,padding:"8px 14px",fontSize:12,opacity:bonusXp?1:.4}}>Dar</button>
                </div>
                {(camp.players||[]).length>0&&<p style={{fontSize:10,color:`${C.parch}30`,marginTop:8}}>{(camp.players||[]).map(p=>p.char).join(", ")}</p>}
              </>
          }
        </div>
      )}

      <div style={{display:"flex",flexDirection:"column",gap:10,width:"100%",maxWidth:280,alignItems:"stretch"}}>
        <button style={{...S.btnGhost,display:"inline-flex",alignItems:"center",justifyContent:"center",gap:6}} onClick={()=>goTo("diario")}><Ico k="book" sz={2}/> Ler o diário</button>
        {role==="jogador"&&char&&<button style={{...S.btnGreen,display:"inline-flex",alignItems:"center",justifyContent:"center",gap:6}} onClick={()=>goTo("ficha")}><Ico k="sparkle" sz={2}/> Evoluir personagem</button>}
        <button style={S.btnGold} onClick={()=>goTo("mesa")}>Voltar à mesa →</button>
      </div>
    </div>
  );
}

function Diario({camp,goTo,role,updCamp}) {
  if(!camp) return null;
  const episodes=[...(camp.episodes||[])].sort((a,b)=>a.n-b.n);
  const updEp=(n,fn)=>updCamp(c=>({...c,episodes:c.episodes.map(e=>e.n===n?fn(e):e)}));
  return (
    <div style={{maxWidth:680,margin:"0 auto",padding:"28px 20px"}}>
      <button onClick={()=>goTo("mesa")} style={{background:"none",border:"none",color:`${C.parch}40`,cursor:"pointer",fontSize:12,padding:0,marginBottom:12}}>← Mesa</button>
      <p style={S.eyebrow}>O Acervo</p>
      <h1 style={{fontSize:20,fontWeight:700,color:C.parch,margin:"4px 0 24px"}}>Diário do Cronista</h1>
      {episodes.map(ep=>(
        <div key={ep.n} style={{...S.card,padding:20,marginBottom:16}}>
          {/* cabeçalho */}
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:10,gap:12}}>
            <div style={{flex:1}}>
              <span style={{...S.eyebrow,display:"block",marginBottom:4}}>EP. {ep.n} · {ep.when}</span>
              {role==="mestre"
                ?<InlineField value={ep.title} onSave={v=>updEp(ep.n,e=>({...e,title:v}))}/>
                :<h3 style={{fontSize:17,fontWeight:700,color:C.parch,margin:0}}>{ep.title}</h3>
              }
            </div>
            <span style={{...S.pill,background:ep.status==="aberto"?`${C.amber}15`:`${C.emerald}15`,color:ep.status==="aberto"?C.amber:C.emerald,fontSize:10,border:`1px solid ${ep.status==="aberto"?`${C.amber}30`:`${C.emerald}30`}`,flexShrink:0}}>{ep.status||"encerrado"}</span>
          </div>
          {/* mood */}
          {(ep.mood||[]).length>0&&<div style={{display:"flex",flexWrap:"wrap",gap:4,marginBottom:12}}>
            {ep.mood.map(m=>{const label=m.includes(" ")?m.split(" ").slice(1).join(" "):m;const ik=MOOD_ICON[label]||MOOD_ICON[m];return <span key={m} style={{fontSize:10,background:`${C.gold}12`,color:`${C.gold}90`,border:`1px solid ${C.gold}25`,borderRadius:12,padding:"2px 8px",display:"inline-flex",alignItems:"center",gap:3}}>{ik&&<Ico k={ik} sz={2}/>}{label}</span>;})}

          </div>}
          {/* resumo narrativo */}
          {role==="mestre"
            ?<InlineField value={ep.summary||""} onSave={v=>updEp(ep.n,e=>({...e,summary:v}))} multiline placeholder="Registre o que aconteceu nesta sessão…"/>
            :<p style={{fontSize:16,color:`${C.parch}80`,fontFamily:BF,lineHeight:1.8,fontStyle:ep.summary?"normal":"italic"}}>{ep.summary||"Sem registro narrativo ainda."}</p>
          }
          {/* cenas */}
          {(ep.cenas||[]).length>0&&(
            <div style={{marginTop:16,paddingTop:16,borderTop:"1px solid rgba(255,255,255,.07)"}}>
              <div style={{borderLeft:`2px solid ${C.gold}25`,paddingLeft:14,display:"flex",flexDirection:"column",gap:10}}>
                {ep.cenas.map(cena=>(
                  <div key={cena.id} style={{position:"relative"}}>
                    <div style={{position:"absolute",left:-19,top:5,width:8,height:8,borderRadius:"50%",background:C.gold,opacity:.6}}/>
                    <p style={{fontWeight:600,color:C.parch,fontSize:13,margin:0}}>{cena.title}</p>
                    {cena.desc&&<p style={{fontSize:12,color:`${C.parch}40`,margin:"2px 0 0"}}>{cena.desc}</p>}
                  </div>
                ))}
              </div>
            </div>
          )}
          {/* arquivos */}
          {(ep.arquivos||[]).length>0&&(
            <button onClick={()=>goTo("arquivos")} style={{background:"none",border:"none",cursor:"pointer",padding:0,fontSize:11,color:`${C.gold}60`,marginTop:12,display:"flex",alignItems:"center",gap:4}}><Ico k="folder_" sz={2}/> {ep.arquivos.length} arquivo{ep.arquivos.length>1?"s":""} anexado{ep.arquivos.length>1?"s":""} · ver todos →</button>
          )}
        </div>
      ))}
      {!episodes.length&&<div style={{padding:48,textAlign:"center",border:"2px dashed rgba(255,255,255,.08)",borderRadius:14}}><p style={{color:`${C.parch}40`,fontStyle:"italic"}}>"A primeira página ainda está em branco. Toda lenda começa assim."</p></div>}

    </div>
  );
}

function Vinculos({camp,goTo,setChar,role="mestre",char=null}) {
  if(!camp) return null;
  const goFicha = (name) => {
    if(role!=="mestre") return; // jogador não navega para fichas alheias
    const p = (camp.players||[]).find(x=>x.char===name);
    if(p) { setChar(p); goTo("ficha"); }
  };
  // Jogador vê apenas os próprios vínculos; mestre vê todos
  const vinculoPlayers = role==="mestre"
    ? (camp?.players||[])
    : (camp?.players||[]).filter(p=>p.char===char?.char);
  return (
    <div style={{maxWidth:800,margin:"0 auto",padding:"28px 20px"}}>
      <button onClick={()=>goTo("mesa")} style={{background:"none",border:"none",color:`${C.parch}40`,cursor:"pointer",fontSize:12,padding:0,marginBottom:12}}>← Mesa</button>
      <p style={S.eyebrow}>O Acervo</p>
      <h1 style={{fontSize:20,fontWeight:700,color:C.parch,margin:"4px 0 4px"}}>
        {role==="jogador"?"Meus Vínculos":"Vínculos & Conquistas"}
      </h1>
      {role==="jogador"&&<p style={{fontSize:12,color:`${C.parch}40`,marginBottom:24}}>Suas relações com os outros personagens da mesa.</p>}
      {role==="mestre"&&<p style={{fontSize:12,color:`${C.parch}40`,marginBottom:24}}>Relações entre todos os personagens da mesa.</p>}
      {role==="jogador"&&vinculoPlayers.length===0&&(
        <div style={{textAlign:"center",padding:"40px 0",color:`${C.parch}40`}}>
          <p style={{fontSize:13}}>Você ainda não tem um personagem nesta mesa.</p>
        </div>
      )}
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(280px,1fr))",gap:20}}>
        <div style={{background:"#0a0e1a",border:"1px solid rgba(255,255,255,.08)",borderRadius:16,padding:16,backgroundImage:"radial-gradient(circle,rgba(255,255,255,.04) 1px,transparent 1px)",backgroundSize:"24px 24px"}}>
          <p style={{...S.label,color:`${C.gold}60`,display:"flex",alignItems:"center",gap:4}}><Ico k="vinculos" sz={2}/> {role==="jogador"?"Seus vínculos":"Grafo de relações"}</p>
          <div style={{display:"flex",flexDirection:"column",gap:8}}>
            {vinculoPlayers.flatMap(p=>(p.vinculos||[]).map(v=>{
              const whoIsPlayer = (camp.players||[]).some(x=>x.char===v.who);
              return (
              <div key={`${p.char}-${v.who}`} style={{background:"rgba(30,42,68,.8)",border:"1px solid rgba(255,255,255,.08)",borderRadius:10,padding:"10px 12px",display:"flex",alignItems:"center",gap:8}}>
                <div onClick={()=>goFicha(p.char)} style={{display:"flex",alignItems:"center",gap:6,flex:1,cursor:role==="mestre"?"pointer":"default"}}>
                  {p.avatar?<img src={p.avatar} style={{width:28,height:28,borderRadius:"50%",objectFit:"cover",border:`1px solid ${C.gold}30`,flexShrink:0}} alt={p.char}/>:<div style={{width:28,height:28,borderRadius:"50%",background:C.night,border:`1px solid ${C.gold}30`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:11,fontWeight:700,color:C.gold}}>{p.char.charAt(0)}</div>}
                  <span style={{fontWeight:700,color:C.parch,fontSize:12}}>{p.char}</span></div>
                <div style={{flex:1,textAlign:"center"}}><p style={{fontSize:9,fontWeight:700,textTransform:"uppercase",letterSpacing:"0.1em",color:VC[v.tipo]||C.parch}}>{v.tipo}</p><div style={{height:1,background:"rgba(255,255,255,.1)"}}/></div>
                <div onClick={()=>whoIsPlayer&&goFicha(v.who)} style={{display:"flex",alignItems:"center",gap:6,flex:1,justifyContent:"flex-end",cursor:whoIsPlayer&&role==="mestre"?"pointer":"default"}}><span style={{fontWeight:700,color:whoIsPlayer?C.parch:`${C.parch}60`,fontSize:12}}>{v.who}</span><div style={{width:28,height:28,borderRadius:"50%",background:C.night,border:`1px solid ${whoIsPlayer?"rgba(255,255,255,.2)":"rgba(255,255,255,.08)"}`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:11,fontWeight:700,color:`${C.parch}60`}}>{v.who.charAt(0)}</div></div>
              </div>
            );}))})
            {!vinculoPlayers.some(p=>p.vinculos?.length)&&<p style={{textAlign:"center",color:`${C.parch}30`,fontSize:12,padding:20,fontStyle:"italic"}}>Nenhum vínculo registrado ainda.</p>}
          </div>
        </div>
        <div>
          <p style={{...S.label,color:`${C.gold}60`,display:"flex",alignItems:"center",gap:4}}><Ico k="trophy" sz={2}/> Relicário de conquistas</p>
          <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(130px,1fr))",gap:8}}>
            {(()=>{
              const allVinculos=(camp?.players||[]).flatMap(p=>p.vinculos||[]);
              const epCount=(camp?.episodes||[]).filter(e=>e.status==="encerrado").length;
              const badges=[
                {label:"Sobrevivente",desc:"5 episódios encerrados.",icon:"badge_sobrev",unlocked:epCount>=5},
                {label:"Sacrifício",desc:"Agiu contra si pelo parceiro.",icon:"badge_sacr",unlocked:false},
                {label:"Primeiro Romance",desc:"Vínculo 'ama' registrado.",icon:"badge_romance",unlocked:allVinculos.some(v=>v.tipo==="ama")},
                {label:"Traição",desc:"Vínculo 'odeia' registrado.",icon:"badge_traicao",unlocked:allVinculos.some(v=>v.tipo==="odeia")},
                {label:"Artefato Épico",desc:"Item épico encontrado.",icon:"badge_artepico",unlocked:(camp?.players||[]).some(p=>(p.gear||[]).some(g=>g.b&&g.b.startsWith("+")))},
                {label:"Lenda Viva",desc:"10 cenas registradas.",icon:"badge_lenda",unlocked:(camp?.episodes||[]).reduce((s,e)=>s+(e.cenas||[]).length,0)>=10},
                {label:"5 Episódios",desc:"Mesa chegou ao 5º episódio.",icon:"badge_5ep",unlocked:epCount>=5},
                {label:"NPCs Marcantes",desc:"3+ NPCs registrados na mesa.",icon:"badge_npc",unlocked:(camp?.npcs||[]).length>=3},
              ];
              return badges.map(b=><div key={b.label} style={{...S.card,padding:14,textAlign:"center",opacity:b.unlocked?1:.4,border:`1px solid ${b.unlocked?`${C.gold}30`:"rgba(255,255,255,.08)"}`}}><div style={{display:"flex",justifyContent:"center",marginBottom:8}}><Ico k={b.icon} sz={5}/></div><p style={{fontWeight:700,color:b.unlocked?C.parch:`${C.parch}50`,fontSize:12}}>{b.label}</p><p style={{fontSize:11,color:`${C.parch}40`,marginTop:3}}>{b.desc}</p>{!b.unlocked&&<div style={{display:"flex",justifyContent:"center",marginTop:4}}><Ico k="lock" sz={2}/></div>}</div>);
            })()}
          </div>
        </div>
      </div>
    </div>
  );
}

function Arquivos({camp, role, updCamp, goTo, user}) {
  const fileInputRef = useRef(null);
  const [fileModal, setFileModal]   = useState(null);   // {file, url}
  const [sbFiles, setSbFiles]       = useState(null);   // null = não carregado ainda
  const [uploading, setUploading]   = useState(false);
  const [signedUrls, setSignedUrls] = useState({});     // {storage_path: signedUrl}
  if (!camp) return null;

  const usingSb = hasSb && !!user?.id;

  // Carrega arquivos do Supabase ao montar
  useEffect(() => {
    if (!usingSb || !camp?.id) return;
    fetchArquivos(camp.id)
      .then(rows => setSbFiles(rows))
      .catch(e => console.warn('[arquivos] fetch falhou:', e.message));
  }, [camp?.id, usingSb]);

  // Biblioteca: Supabase quando disponível, localStorage como fallback
  const biblioteca = usingSb ? (sbFiles || []) : (camp.biblioteca || []);

  const fileIcon = (ftype) =>
    ftype?.startsWith("image/") ? "image_"
    : ftype?.includes("pdf")   ? "chip"
    : ftype?.startsWith("audio/") ? "music_"
    : ftype?.startsWith("video/") ? "film_"
    : "clip_";

  const fmtSize = (b) =>
    b > 1048576 ? `${(b/1048576).toFixed(1)} MB`
    : b > 1024   ? `${(b/1024).toFixed(0)} KB`
    : `${b} B`;

  const handleUpload = async (files) => {
    if (!files || !files.length) return;
    if (usingSb) {
      // Supabase Storage
      setUploading(true);
      const uploaded = [];
      for (const f of Array.from(files)) {
        if (f.size > 10 * 1024 * 1024) { showToast(`"${f.name}" é grande demais (máx 10 MB)`, "warning"); continue; }
        try {
          const row = await uploadArquivo(f, camp.id, user.id);
          if (row) uploaded.push(row);
        } catch(e) {
          showToast(`Erro ao enviar "${f.name}": ${e.message}`, "error");
        }
      }
      setUploading(false);
      if (uploaded.length) {
        setSbFiles(prev => [...uploaded, ...(prev || [])]);
        showToast(`${uploaded.length} arquivo${uploaded.length>1?"s":""} enviado${uploaded.length>1?"s":""}`);
      }
    } else {
      // Fallback localStorage + blob
      const newFiles = Array.from(files).map(f => {
        const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
        _blobStore.set(id, URL.createObjectURL(f));
        return {id, name:f.name, size:f.size, ftype:f.type, uploadedAt:new Date().toLocaleDateString('pt-BR')};
      });
      if (newFiles.length) {
        updCamp(c=>({...c, biblioteca:[...(c.biblioteca||[]), ...newFiles]}));
        showToast(`${newFiles.length} arquivo${newFiles.length>1?"s":""} adicionado${newFiles.length>1?"s":""}`);
      }
    }
  };

  const handleDelete = async (file) => {
    if (usingSb && file.storage_path) {
      try {
        await deleteArquivo(file.id, file.storage_path);
        setSbFiles(prev => (prev||[]).filter(f => f.id !== file.id));
        setSignedUrls(prev => { const n={...prev}; delete n[file.storage_path]; return n; });
        showToast("Arquivo removido");
      } catch(e) {
        showToast("Erro ao remover arquivo", "error");
      }
    } else {
      const url = _blobStore.get(file.id);
      if (url) { URL.revokeObjectURL(url); _blobStore.delete(file.id); }
      updCamp(c=>({...c, biblioteca:(c.biblioteca||[]).filter(f=>f.id!==file.id)}));
    }
  };

  const getUrl = async (file) => {
    if (usingSb && file.storage_path) {
      if (signedUrls[file.storage_path]) return signedUrls[file.storage_path];
      try {
        const url = await getSignedUrl(file.storage_path);
        if (url) setSignedUrls(prev => ({...prev, [file.storage_path]: url}));
        return url;
      } catch(e) { return null; }
    }
    return file.mock ? null : _blobStore.get(file.id);
  };

  const openFileModal = async (file) => {
    const url = await getUrl(file);
    if (url) setFileModal({file, url});
  };

  function FileCard({file}) {
    const localUrl = file.mock ? null : _blobStore.get(file.id);
    const cachedUrl = file.storage_path ? signedUrls[file.storage_path] : localUrl;
    const hasUrl = !!cachedUrl;
    const isImg = file.ftype?.startsWith("image/");
    const thumbKey = file.mock ? fileIcon(file.ftype) : (isImg&&hasUrl ? null : fileIcon(file.ftype));
    const dateStr = file.uploadedAt || (file.created_at ? new Date(file.created_at).toLocaleDateString('pt-BR') : '');
    return (
      <div style={{...S.card, overflow:"hidden", display:"flex", flexDirection:"column"}}>
        <div
          onClick={()=>!file.mock&&openFileModal(file)}
          style={{height:90, background:"rgba(255,255,255,.04)", display:"flex", alignItems:"center", justifyContent:"center", cursor:!file.mock?"pointer":"default", overflow:"hidden", flexShrink:0, position:"relative"}}
        >
          {!thumbKey&&cachedUrl
            ? <img src={cachedUrl} style={{width:"100%",height:"100%",objectFit:"cover"}} alt={file.name}/>
            : <Ico k={thumbKey||"clip_"} sz={6}/>
          }
          {file.mock&&<span style={{position:"absolute",top:4,right:6,fontSize:9,fontWeight:700,textTransform:"uppercase",letterSpacing:"0.08em",color:`${C.gold}70`,background:`${C.gold}10`,border:`1px solid ${C.gold}20`,borderRadius:4,padding:"1px 5px"}}>exemplo</span>}
        </div>
        <div style={{padding:"10px 12px", flex:1, display:"flex", flexDirection:"column", gap:4}}>
          <p style={{fontSize:12,fontWeight:600,color:C.parch,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}} title={file.name}>{file.name}</p>
          <p style={{fontSize:10,color:`${C.parch}30`}}>{fmtSize(file.size)} · {dateStr}</p>
          <div style={{display:"flex",gap:6,marginTop:6,alignItems:"center"}}>
            {file.mock
              ? <span style={{fontSize:10,color:`${C.parch}25`,fontStyle:"italic",flex:1}}>arquivo de exemplo</span>
              : <button onClick={()=>openFileModal(file)} style={{...S.btnGhost,padding:"4px 10px",fontSize:11,flex:1,display:"inline-flex",alignItems:"center",gap:4}}><Ico k="folder_" sz={2}/> Ver arquivo</button>
            }
            {role==="mestre"&&!file.mock&&<KebabMenu items={[{label:"Excluir",icon:"trash",danger:true,confirm:true,confirmMsg:`Remover "${file.name}"?`,toastLabel:"Arquivo removido",onClick:()=>handleDelete(file)}]}/>}
          </div>
        </div>
      </div>
    );
  }

  const episodesWithFiles = (camp.episodes||[]).filter(e=>(e.arquivos||[]).length>0).sort((a,b)=>b.n-a.n);

  return (
    <div style={{maxWidth:800, margin:"0 auto", padding:"28px 20px"}}>
      <button onClick={()=>goTo("mesa")} style={{background:"none",border:"none",color:`${C.parch}40`,cursor:"pointer",fontSize:12,padding:0,marginBottom:12}}>← Mesa</button>
      <p style={S.eyebrow}>O Acervo</p>
      <h1 style={{fontSize:20,fontWeight:700,color:C.parch,margin:"4px 0 24px"}}>Arquivos da Mesa</h1>

      {/* Zona de upload — só para o mestre */}
      {role==="mestre"&&(
        <div
          onDragOver={e=>{if(uploading)return;e.preventDefault();e.currentTarget.style.borderColor=C.gold;e.currentTarget.style.background=`${C.gold}08`;}}
          onDragLeave={e=>{e.currentTarget.style.borderColor="rgba(255,255,255,.12)";e.currentTarget.style.background="transparent";}}
          onDrop={e=>{e.preventDefault();e.currentTarget.style.borderColor="rgba(255,255,255,.12)";e.currentTarget.style.background="transparent";if(!uploading)handleUpload(e.dataTransfer.files);}}
          onClick={()=>!uploading&&fileInputRef.current?.click()}
          style={{border:`2px dashed ${uploading?C.gold:"rgba(255,255,255,.12)"}`,borderRadius:14,padding:"28px 20px",textAlign:"center",cursor:uploading?"wait":"pointer",transition:"border-color .15s,background .15s",marginBottom:28,background:uploading?`${C.gold}06`:"transparent"}}
        >
          <div style={{display:"flex",justifyContent:"center",marginBottom:8}}><Ico k="folder_" sz={5}/></div>
          {uploading
            ? <p style={{color:C.gold,fontWeight:600,fontSize:14,marginBottom:4}}>Enviando arquivos…</p>
            : <p style={{color:C.parch,fontWeight:600,fontSize:14,marginBottom:4}}>Arraste arquivos aqui</p>
          }
          <p style={{color:`${C.parch}40`,fontSize:12}}>ou clique para selecionar · imagens, PDFs, áudio, mapas · máx 10 MB</p>
          <input ref={fileInputRef} type="file" multiple style={{display:"none"}} onChange={e=>{handleUpload(e.target.files);e.target.value="";}}/>
        </div>
      )}

      {/* Biblioteca global */}
      {biblioteca.length>0&&(
        <>
          <p style={{...S.label,marginBottom:12}}>Biblioteca da mesa</p>
          <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(148px,1fr))",gap:12,marginBottom:36}}>
            {biblioteca.map(f=><FileCard key={f.id} file={f}/>)}
          </div>
        </>
      )}
      {biblioteca.length===0&&role!=="mestre"&&(
        <div style={{padding:48,textAlign:"center",border:"2px dashed rgba(255,255,255,.07)",borderRadius:14,marginBottom:32}}>
          <div style={{marginBottom:8,display:"flex",justifyContent:"center"}}><Ico k="env" sz={5}/></div>
          <p style={{color:`${C.parch}40`,fontStyle:"italic",fontSize:13}}>Nenhum arquivo disponível ainda.</p>
        </div>
      )}
      {role==="jogador"&&biblioteca.some(f=>f.mock)&&(
        <div style={{background:`${C.gold}08`,border:`1px solid ${C.gold}20`,borderRadius:10,padding:"10px 14px",marginBottom:20,display:"flex",alignItems:"center",gap:8}}>
          <Ico k="bulb" sz={3}/>
          <p style={{fontSize:12,color:`${C.gold}80`,margin:0}}>O mestre da mesa compartilha arquivos aqui — mapas, imagens e documentos que todos os jogadores podem acessar.</p>
        </div>
      )}

      {/* Por episódio */}
      {episodesWithFiles.length>0&&(
        <>
          <p style={{...S.label,marginBottom:12}}>Por episódio</p>
          <div style={{display:"flex",flexDirection:"column",gap:12,marginBottom:32}}>
            {episodesWithFiles.map(ep=>(
              <div key={ep.n} style={{...S.card,overflow:"hidden"}}>
                <div style={{padding:"12px 16px",borderBottom:"1px solid rgba(255,255,255,.06)",display:"flex",alignItems:"center",gap:8}}>
                  <span style={S.eyebrow}>EP. {ep.n}</span>
                  <span style={{fontSize:13,fontWeight:600,color:C.parch,flex:1,marginLeft:6}}>{ep.title}</span>
                  <span style={{fontSize:11,color:`${C.parch}40`,marginRight:8}}>{ep.arquivos.length} arquivo{ep.arquivos.length>1?"s":""}</span>
                  <button onClick={()=>goTo("diario")} style={{background:"none",border:"none",cursor:"pointer",fontSize:11,color:`${C.gold}60`,padding:0,whiteSpace:"nowrap",display:"inline-flex",alignItems:"center",gap:4}}><Ico k="book" sz={2}/> ver episódio</button>
                </div>
                <div style={{padding:12,display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(148px,1fr))",gap:10}}>
                  {ep.arquivos.map(f=>{
                    const epUrl = f.preview || _blobStore.get(f.id);
                    return (
                    <div key={f.id} onClick={()=>epUrl&&openFileModal(f, epUrl)} style={{...S.card,padding:12,display:"flex",alignItems:"center",gap:10,cursor:epUrl?"pointer":"default"}}>
                      <div style={{flexShrink:0,display:"flex",alignItems:"center"}}><Ico k={fileIcon(f.ftype)} sz={4}/></div>
                      <div style={{flex:1,minWidth:0}}>
                        <p style={{fontSize:12,fontWeight:600,color:C.parch,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{f.name}</p>
                        <p style={{fontSize:10,color:epUrl?`${C.gold}60`:`${C.parch}30`}}>{epUrl?"Baixar":"—"}</p>
                      </div>
                    </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {biblioteca.length===0&&episodesWithFiles.length===0&&role==="mestre"&&(
        <p style={{textAlign:"center",color:`${C.parch}30`,fontSize:12,fontStyle:"italic",marginTop:8}}>Nenhum arquivo adicionado ainda — arraste algo acima para começar.</p>
      )}

      {/* Modal de arquivo */}
      {fileModal&&(()=>{
        const {file,url}=fileModal;
        const isImg=file.ftype?.startsWith("image/");
        const doDownload=()=>{const a=document.createElement('a');a.href=url;a.download=file.name;document.body.appendChild(a);a.click();document.body.removeChild(a);};
        const ftypeLabel=file.ftype?.startsWith("image/")?"Imagem":file.ftype?.includes("pdf")?"PDF":file.ftype?.startsWith("audio/")?"Áudio":file.ftype?.startsWith("video/")?"Vídeo":"Arquivo";
        return (
        <Overlay onClose={()=>setFileModal(null)}>
          {/* Header */}
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"14px 16px",borderBottom:"1px solid rgba(255,255,255,.08)",gap:12}}>
            <div style={{display:"flex",alignItems:"center",gap:10,flex:1,minWidth:0}}>
              <Ico k={fileIcon(file.ftype)} sz={4}/>
              <div style={{minWidth:0}}>
                <p style={{fontWeight:700,color:C.parch,fontSize:14,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{file.name}</p>
                <p style={{fontSize:11,color:`${C.parch}40`,marginTop:1}}>{ftypeLabel}{file.size?` · ${fmtSize(file.size)}`:""}{file.uploadedAt?` · ${file.uploadedAt}`:""}</p>
              </div>
            </div>
            <button onClick={()=>setFileModal(null)} style={{background:"none",border:"none",color:`${C.parch}40`,cursor:"pointer",fontSize:22,lineHeight:1,flexShrink:0,padding:"0 2px"}}>×</button>
          </div>
          {/* Preview (imagem) */}
          {isImg&&url&&(
            <div style={{flex:1,overflow:"auto",display:"flex",alignItems:"center",justifyContent:"center",padding:16,background:"rgba(0,0,0,.3)"}}>
              <img src={url} style={{maxWidth:"100%",maxHeight:"55dvh",borderRadius:8,objectFit:"contain",boxShadow:"0 4px 24px rgba(0,0,0,.5)"}} alt={file.name}/>
            </div>
          )}
          {/* Preview placeholder (não-imagem) */}
          {!isImg&&(
            <div style={{flex:1,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:12,padding:32,opacity:.5}}>
              <Ico k={fileIcon(file.ftype)} sz={8}/>
              <p style={{fontSize:13,color:`${C.parch}50`,textAlign:"center"}}>Pré-visualização não disponível para este tipo de arquivo.</p>
            </div>
          )}
          {/* Footer */}
          <div style={{padding:"14px 16px",borderTop:"1px solid rgba(255,255,255,.08)",display:"flex",gap:10,justifyContent:"flex-end",alignItems:"center"}}>
            <button onClick={()=>setFileModal(null)} style={{...S.btnGhost,padding:"8px 16px"}}>Fechar</button>
            <button onClick={doDownload} style={{...S.btnGold,padding:"8px 20px",display:"inline-flex",alignItems:"center",gap:6}}><Ico k="folder_" sz={2}/> Baixar arquivo</button>
          </div>
        </Overlay>
        );
      })()}
    </div>
  );
}

// ── Notas do Jogador ─────────────────────────────────────────────────────────
function NotasJogador({char, updChar, goTo, camp}) {
  const [noteForm, setNoteForm] = useState(null); // null | {id?,label,content}
  if(!camp) return null;

  const notes = char?.notasJogador || [];

  const saveNote = (f) => {
    if(!f.label.trim()&&!f.content.trim()) return;
    const entry = {id:f.id||Date.now(), label:f.label.trim()||"Nota", content:f.content||""};
    if(f.id) updChar(p=>({...p, notasJogador:(p.notasJogador||[]).map(n=>n.id===f.id?entry:n)}));
    else     updChar(p=>({...p, notasJogador:[...(p.notasJogador||[]), entry]}));
    setNoteForm(null);
    showToast("Nota salva");
  };
  const deleteNote = (id) => { updChar(p=>({...p, notasJogador:(p.notasJogador||[]).filter(n=>n.id!==id)})); showToast("Nota removida","warning"); };

  function NoteFormOverlay({f, onClose}) {
    const [d, setD] = useState({label:"",content:"",...f});
    return (
      <Overlay onClose={onClose}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"12px 16px",borderBottom:"1px solid rgba(255,255,255,.08)"}}>
          <span style={{fontWeight:700,color:C.parch,fontSize:15}}>{f.id?"Editar nota":"Nova nota"}</span>
          <button onClick={onClose} style={{background:"none",border:"none",color:`${C.parch}40`,cursor:"pointer",fontSize:20}}>×</button>
        </div>
        <div style={{padding:16,display:"flex",flexDirection:"column",gap:12,overflowY:"auto",maxHeight:"60dvh"}}>
          <div>
            <label style={S.label}>Título</label>
            <input style={S.input} value={d.label} onChange={e=>setD(x=>({...x,label:e.target.value}))} placeholder='Ex: Pistas, Planos, Segredos…' autoFocus/>
          </div>
          <div>
            <label style={S.label}>Conteúdo</label>
            <textarea style={{...S.textarea,minHeight:140}} value={d.content} onChange={e=>setD(x=>({...x,content:e.target.value}))} placeholder="Escreva livremente…"/>
          </div>
        </div>
        <div style={{display:"flex",justifyContent:"flex-end",gap:10,padding:"12px 16px",borderTop:"1px solid rgba(255,255,255,.08)"}}>
          <button style={S.btnGhost} onClick={onClose}>Cancelar</button>
          <button style={S.btnGold} onClick={()=>saveNote(d)}>✓ Salvar</button>
        </div>
      </Overlay>
    );
  }

  return (
    <div style={{maxWidth:700, margin:"0 auto", padding:"28px 20px 48px"}}>
      <button onClick={()=>goTo("mesa")} style={{background:"none",border:"none",color:`${C.parch}40`,cursor:"pointer",fontSize:12,padding:0,marginBottom:12}}>← Mesa</button>
      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:4,flexWrap:"wrap",gap:8}}>
        <div>
          <p style={S.eyebrow}>Privado · só você vê</p>
          <h1 style={{fontSize:20,fontWeight:700,color:C.parch,margin:"3px 0 0",display:"flex",alignItems:"center",gap:8}}><Ico k="lock" sz={4}/> Minhas Notas</h1>
        </div>
        {char&&<button onClick={()=>setNoteForm({label:"",content:""})} style={{...S.btnGold,display:"inline-flex",alignItems:"center",gap:6}}><Ico k="pen" sz={2}/> Nova nota</button>}
      </div>

      {!char&&(
        <div style={{padding:48,textAlign:"center",border:"2px dashed rgba(255,255,255,.07)",borderRadius:14,marginTop:24}}>
          <div style={{display:"flex",justifyContent:"center",marginBottom:10}}><Ico k="lock" sz={6}/></div>
          <p style={{color:`${C.parch}40`,fontStyle:"italic",fontSize:13}}>Crie sua ficha para ter acesso às notas privadas.</p>
        </div>
      )}

      {char&&notes.length===0&&(
        <div style={{padding:48,textAlign:"center",border:"2px dashed rgba(255,255,255,.07)",borderRadius:14,marginTop:24}}>
          <div style={{display:"flex",justifyContent:"center",marginBottom:10}}><Ico k="notas" sz={6}/></div>
          <p style={{color:`${C.parch}40`,fontStyle:"italic",fontSize:13}}>Nenhuma nota ainda. Crie a primeira!</p>
          <button onClick={()=>setNoteForm({label:"",content:""})} style={{...S.btnGhost,marginTop:14,display:"inline-flex",alignItems:"center",gap:6}}>+ Adicionar nota</button>
        </div>
      )}

      {char&&notes.length>0&&(
        <div style={{display:"flex",flexDirection:"column",gap:12,marginTop:20}}>
          {notes.map(n=>(
            <div key={n.id} style={{...S.card,padding:"14px 16px"}}>
              <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:n.content?10:0,gap:8}}>
                <p style={{fontWeight:700,color:C.parch,fontSize:14,display:"flex",alignItems:"center",gap:6}}><Ico k="notas" sz={2}/> {n.label}</p>
                <KebabMenu items={[
                  {label:"Editar",icon:"pen",onClick:()=>setNoteForm({...n})},
                  {label:"Excluir",icon:"trash",danger:true,confirm:true,confirmMsg:"Remover nota?",toastLabel:"Nota removida",onClick:()=>deleteNote(n.id)},
                ]}/>
              </div>
              {n.content&&<p style={{fontSize:13,color:`${C.parch}65`,lineHeight:1.7,whiteSpace:"pre-wrap"}}>{n.content}</p>}
            </div>
          ))}
        </div>
      )}

      {noteForm&&<NoteFormOverlay f={noteForm} onClose={()=>setNoteForm(null)}/>}
    </div>
  );
}

function NotasMestre({camp, updCamp, goTo}) {
  const [npcForm, setNpcForm]   = useState(null); // null | {id?,nome,aparencia,motivacao,relacao}
  const [hookForm, setHookForm] = useState(null); // null | {id?,title,desc,status}
  if (!camp) return null;

  const npcs        = camp.npcs        || [];
  const hooks       = camp.hooks       || [];
  const playerNotes = camp.playerNotes || {};

  /* ── NPC ── */
  const saveNpc = (f) => {
    if (!(f.nome||f.name||"").trim()) return;
    // C3: merge instead of replace to preserve full-ficha NPC fields
    if (f.id) updCamp(c=>({...c, npcs:c.npcs.map(n=>n.id===f.id?{...n,...f}:n)}));
    else      updCamp(c=>({...c, npcs:[...(c.npcs||[]), {...f, id:Date.now()}]}));
    setNpcForm(null);
  };
  const deleteNpc = (id) => updCamp(c=>({...c, npcs:(c.npcs||[]).filter(n=>n.id!==id)}));

  /* ── Hooks ── */
  const HOOK_CYCLE = {latente:"ativo", ativo:"resolvido", resolvido:"latente"};
  const HOOK_META  = {
    latente:  {label:"Latente",  icon:"moon",  color:C.arcane},
    ativo:    {label:"Ativo",    icon:"fire",  color:C.amber},
    resolvido:{label:"Resolvido",icon:"check_",color:C.emerald},
  };
  const saveHook = (f) => {
    if (!f.title.trim()) return;
    if (f.id) updCamp(c=>({...c, hooks:c.hooks.map(h=>h.id===f.id?f:h)}));
    else      updCamp(c=>({...c, hooks:[...(c.hooks||[]), {...f, id:Date.now(), status:f.status||"latente"}]}));
    setHookForm(null);
  };
  const deleteHook  = (id) => updCamp(c=>({...c, hooks:(c.hooks||[]).filter(h=>h.id!==id)}));
  const cycleStatus = (id) => updCamp(c=>({...c, hooks:c.hooks.map(h=>h.id===id?{...h,status:HOOK_CYCLE[h.status]||"latente"}:h)}));

  /* ── Player notes ── */
  const saveNote = (char, v) => updCamp(c=>({...c, playerNotes:{...(c.playerNotes||{}), [char]:v}}));

  /* ── NPC form overlay ── */
  function NpcFormOverlay({f, setF, onSave}) {
    // B4: standardize on Portuguese keys {nome,aparencia,motivacao,relacao}
    // Backwards-compat: seed old English-key NPCs into Portuguese keys
    const init = {nome:f.nome||f.name||"",aparencia:f.aparencia||f.desc||"",motivacao:f.motivacao||f.motivation||"",relacao:f.relacao||f.relation||""};
    const [d, setD] = useState({...f,...init});
    const field = (k,label,ph,multi=false) => (
      <div>
        <label style={S.label}>{label}</label>
        {multi
          ? <textarea value={d[k]||""} onChange={e=>setD(x=>({...x,[k]:e.target.value}))} placeholder={ph} style={{...S.textarea,minHeight:72}}/>
          : <input value={d[k]||""} onChange={e=>setD(x=>({...x,[k]:e.target.value}))} placeholder={ph} style={S.input} autoFocus={k==="nome"}/>
        }
      </div>
    );
    return (
      <Overlay onClose={()=>setF(null)}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"12px 16px",borderBottom:"1px solid rgba(255,255,255,.08)"}}>
          <span style={{fontWeight:700,color:C.parch,fontSize:15}}>{f.id?"Editar NPC":"Novo NPC"}</span>
          <button onClick={()=>setF(null)} style={{background:"none",border:"none",color:`${C.parch}40`,cursor:"pointer",fontSize:20}}>×</button>
        </div>
        <div style={{padding:16,display:"flex",flexDirection:"column",gap:12,overflowY:"auto",maxHeight:"60dvh"}}>
          {field("nome","Nome","Ex: Capitã Dara")}
          {field("aparencia","Aparência / descrição","Como ele aparece, o que chama atenção…",true)}
          {field("motivacao","Motivação","O que ele quer, o que teme…",true)}
          {field("relacao","Relação com os PJs","Como se conecta com o grupo…",true)}
        </div>
        <div style={{display:"flex",justifyContent:"flex-end",gap:10,padding:"12px 16px",borderTop:"1px solid rgba(255,255,255,.08)"}}>
          <button style={S.btnGhost} onClick={()=>setF(null)}>Cancelar</button>
          <button style={S.btnGold} onClick={()=>onSave(d)}>✓ Salvar</button>
        </div>
      </Overlay>
    );
  }

  /* ── Hook form overlay ── */
  function HookFormOverlay({f, setF, onSave}) {
    const [d, setD] = useState({title:"",desc:"",status:"latente",...f});
    return (
      <Overlay onClose={()=>setF(null)}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"12px 16px",borderBottom:"1px solid rgba(255,255,255,.08)"}}>
          <span style={{fontWeight:700,color:C.parch,fontSize:15}}>{f.id?"Editar gancho":"Novo gancho"}</span>
          <button onClick={()=>setF(null)} style={{background:"none",border:"none",color:`${C.parch}40`,cursor:"pointer",fontSize:20}}>×</button>
        </div>
        <div style={{padding:16,display:"flex",flexDirection:"column",gap:12,overflowY:"auto",maxHeight:"60dvh"}}>
          <div>
            <label style={S.label}>Título</label>
            <input value={d.title} onChange={e=>setD(x=>({...x,title:e.target.value}))} placeholder="Ex: A Carga Proibida" style={S.input} autoFocus/>
          </div>
          <div>
            <label style={S.label}>Descrição</label>
            <textarea value={d.desc} onChange={e=>setD(x=>({...x,desc:e.target.value}))} placeholder="O que o mestre sabe sobre esse gancho…" style={{...S.textarea,minHeight:80}}/>
          </div>
          <div>
            <label style={S.label}>Estado inicial</label>
            <div style={{display:"flex",gap:8}}>
              {Object.entries(HOOK_META).map(([k,m])=>(
                <button key={k} onClick={()=>setD(x=>({...x,status:k}))}
                  style={{flex:1,padding:"8px 0",borderRadius:8,border:`1px solid ${d.status===k?m.color:"rgba(255,255,255,.1)"}`,background:d.status===k?`${m.color}18`:"transparent",color:d.status===k?m.color:`${C.parch}50`,cursor:"pointer",fontSize:12,fontWeight:600}}>
                  <Ico k={m.icon} sz={2}/> {m.label}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div style={{display:"flex",justifyContent:"flex-end",gap:10,padding:"12px 16px",borderTop:"1px solid rgba(255,255,255,.08)"}}>
          <button style={S.btnGhost} onClick={()=>setF(null)}>Cancelar</button>
          <button style={S.btnGold} onClick={()=>onSave(d)}>✓ Salvar</button>
        </div>
      </Overlay>
    );
  }

  const SectionHeader = ({label, onAdd, addLabel}) => (
    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12}}>
      <p style={S.label}>{label}</p>
      <button onClick={onAdd} style={{...S.btnGhost,padding:"5px 12px",fontSize:12}}>{addLabel}</button>
    </div>
  );
  const EmptyNote = ({text}) => (
    <div style={{padding:"20px 0",textAlign:"center",border:"1px dashed rgba(255,255,255,.07)",borderRadius:12,marginBottom:24}}>
      <p style={{color:`${C.parch}30`,fontSize:12,fontStyle:"italic"}}>{text}</p>
    </div>
  );

  return (
    <div style={{maxWidth:740,margin:"0 auto",padding:"28px 20px"}}>
      <button onClick={()=>goTo("mesa")} style={{background:"none",border:"none",color:`${C.parch}40`,cursor:"pointer",fontSize:12,padding:0,marginBottom:12}}>← Mesa</button>
      <p style={S.eyebrow}>Mestre · privado</p>
      <div style={{display:"flex",alignItems:"center",gap:10,margin:"4px 0 4px"}}>
        <h1 style={{fontSize:20,fontWeight:700,color:C.parch,margin:0}}>Caderno do Mestre</h1>
        <span style={{...S.pill,background:`${C.arcane}20`,color:C.arcane,border:`1px solid ${C.arcane}30`,fontSize:10,display:"inline-flex",alignItems:"center",gap:3}}><Ico k="lock" sz={2}/> Só você vê</span>
      </div>
      <p style={{fontSize:12,color:`${C.parch}30`,marginBottom:28}}>NPCs, ganchos e observações sobre os personagens.</p>

      {/* ── NPCs ── */}
      <SectionHeader label="Personagens não-jogadores" onAdd={()=>setNpcForm({nome:"",aparencia:"",motivacao:"",relacao:""})} addLabel="+ NPC"/>
      {npcs.length===0&&<EmptyNote text="Nenhum NPC registrado ainda."/>}
      <div style={{display:"flex",flexDirection:"column",gap:12,marginBottom:32}}>
        {npcs.map(npc=>(
          <div key={npc.id} style={{...S.card,padding:18}}>
            <div style={{display:"flex",alignItems:"flex-start",gap:10,marginBottom:(npc.aparencia||npc.desc||npc.motivacao||npc.motivation||npc.relacao||npc.relation)?12:0}}>
              <div style={{width:38,height:38,borderRadius:"50%",background:C.nightDark,border:`1.5px solid ${C.gold}30`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:15,fontWeight:700,color:C.gold,flexShrink:0}}>{(npc.nome||npc.name||"?").charAt(0)}</div>
              <div style={{flex:1}}>
                <p style={{fontWeight:700,color:C.parch,fontSize:15,margin:0}}>{npc.nome||npc.name}</p>
                {(npc.aparencia||npc.desc)&&<p style={{fontSize:12,color:`${C.parch}50`,marginTop:3,lineHeight:1.5}}>{npc.aparencia||npc.desc}</p>}
              </div>
              <div style={{flexShrink:0}}>
                <KebabMenu items={[
                  {label:"Editar",icon:"pen",onClick:()=>setNpcForm(npc)},
                  {label:"Excluir",icon:"trash",danger:true,confirm:true,confirmMsg:`Remover ${npc.name}?`,toastLabel:`NPC "${npc.name}" removido`,onClick:()=>deleteNpc(npc.id)},
                ]}/>
              </div>
            </div>
            {((npc.motivacao||npc.motivation)||(npc.relacao||npc.relation))&&(
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,paddingTop:12,borderTop:"1px solid rgba(255,255,255,.06)"}}>
                {(npc.motivacao||npc.motivation)&&(
                  <div>
                    <p style={{...S.eyebrow,marginBottom:4}}>Motivação</p>
                    <p style={{fontSize:12,color:`${C.parch}60`,lineHeight:1.5}}>{npc.motivacao||npc.motivation}</p>
                  </div>
                )}
                {(npc.relacao||npc.relation)&&(
                  <div>
                    <p style={{...S.eyebrow,marginBottom:4}}>Relação c/ PJs</p>
                    <p style={{fontSize:12,color:`${C.parch}60`,lineHeight:1.5}}>{npc.relacao||npc.relation}</p>
                  </div>
                )}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* ── Ganchos ── */}
      <SectionHeader label="Ganchos narrativos" onAdd={()=>setHookForm({title:"",desc:"",status:"latente"})} addLabel="+ Gancho"/>
      {hooks.length===0&&<EmptyNote text="Nenhum gancho registrado ainda."/>}
      <div style={{display:"flex",flexDirection:"column",gap:10,marginBottom:32}}>
        {hooks.map(h=>{
          const m=HOOK_META[h.status]||HOOK_META.latente;
          return (
            <div key={h.id} style={{...S.card,padding:16,borderLeft:`3px solid ${m.color}50`}}>
              <div style={{display:"flex",alignItems:"flex-start",gap:8}}>
                <div style={{flex:1}}>
                  <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:6}}>
                    <button onClick={()=>cycleStatus(h.id)}
                      style={{...S.pill,background:`${m.color}18`,color:m.color,border:`1px solid ${m.color}40`,cursor:"pointer",fontSize:10,userSelect:"none"}}>
                      <Ico k={m.icon} sz={2}/> {m.label}
                    </button>
                  </div>
                  <p style={{fontWeight:700,color:C.parch,fontSize:14,margin:"0 0 4px"}}>{h.title}</p>
                  {h.desc&&<p style={{fontSize:12,color:`${C.parch}55`,lineHeight:1.6}}>{h.desc}</p>}
                </div>
                <div style={{flexShrink:0}}>
                  <KebabMenu items={[
                    {label:"Editar",icon:"pen",onClick:()=>setHookForm(h)},
                    {label:"Excluir",icon:"trash",danger:true,confirm:true,confirmMsg:`Remover "${h.title}"?`,toastLabel:`Gancho "${h.title}" removido`,onClick:()=>deleteHook(h.id)},
                  ]}/>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* ── Notas por personagem ── */}
      <p style={{...S.label,marginBottom:12}}>Notas por personagem</p>
      {!(camp.players||[]).length&&<EmptyNote text="Nenhum personagem na campanha ainda."/>}
      <div style={{display:"flex",flexDirection:"column",gap:12,marginBottom:32}}>
        {(camp.players||[]).map(p=>(
          <div key={p.char} style={{...S.card,padding:16}}>
            <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:12}}>
              {p.avatar?<img src={p.avatar} style={{width:36,height:36,borderRadius:"50%",objectFit:"cover",border:`1.5px solid ${C.gold}30`,flexShrink:0}} alt={p.char}/>:<div style={{width:36,height:36,borderRadius:"50%",background:C.nightDark,border:`1.5px solid ${C.gold}30`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:14,fontWeight:700,color:C.gold,flexShrink:0}}>{p.char.charAt(0)}</div>}
              <div>
                <p style={{fontWeight:700,color:C.parch,fontSize:14,margin:0}}>{p.char}</p>
                <p style={{fontSize:11,color:`${C.parch}40`}}>{p.role} · {p.name}</p>
              </div>
            </div>
            <InlineField
              multiline
              value={playerNotes[p.char]||""}
              onSave={v=>saveNote(p.char,v)}
              placeholder="Observações, comportamento, arcos pessoais, o que explorar…"
            />
          </div>
        ))}
      </div>

      {npcForm  && <NpcFormOverlay  f={npcForm}  setF={setNpcForm}  onSave={saveNpc}/>}
      {hookForm && <HookFormOverlay f={hookForm} setF={setHookForm} onSave={saveHook}/>}
    </div>
  );
}

const AVATARS = [
  {id:0, label:"Guerreiro", render:(s=40)=>(
    <svg width={s} height={s} viewBox="0 0 60 60" xmlns="http://www.w3.org/2000/svg" style={{display:"block",overflow:"hidden"}}>
      <circle cx="30" cy="30" r="30" fill="#2a1515"/>
      <ellipse cx="30" cy="57" rx="19" ry="10" fill="#374151"/>
      <rect x="26" y="40" width="8" height="8" fill="#c8956c"/>
      <ellipse cx="30" cy="22" rx="14" ry="13" fill="#6b7280"/>
      <rect x="17" y="23" width="26" height="9" rx="4" fill="#4b5563"/>
      <rect x="19" y="25" width="22" height="3" rx="1.5" fill="#1f2937"/>
      <circle cx="25" cy="26.5" r="1.5" fill="#93c5fd"/>
      <circle cx="35" cy="26.5" r="1.5" fill="#93c5fd"/>
      <rect x="13" y="26" width="5" height="11" rx="2.5" fill="#6b7280"/>
      <rect x="42" y="26" width="5" height="11" rx="2.5" fill="#6b7280"/>
      <rect x="27" y="9" width="6" height="14" rx="3" fill="#dc2626"/>
      <rect x="12" y="49" width="36" height="14" rx="3" fill="#374151"/>
      <path d="M20 51 L30 47 L40 51" stroke="#6b7280" strokeWidth="2" fill="none"/>
    </svg>
  )},
  {id:1, label:"Maga", render:(s=40)=>(
    <svg width={s} height={s} viewBox="0 0 60 60" xmlns="http://www.w3.org/2000/svg" style={{display:"block",overflow:"hidden"}}>
      <circle cx="30" cy="30" r="30" fill="#1a0a2e"/>
      <ellipse cx="30" cy="57" rx="19" ry="10" fill="#5b21b6"/>
      <ellipse cx="30" cy="34" rx="11" ry="12" fill="#e8c9a0"/>
      <ellipse cx="30" cy="27" rx="11" ry="7" fill="#1a1a1a"/>
      <ellipse cx="30" cy="22" rx="17" ry="4" fill="#4c1d95"/>
      <polygon points="30,2 15,22 45,22" fill="#5b21b6"/>
      <polygon points="30,7 31.5,11.5 36,11.5 32.5,14 34,18.5 30,15.5 26,18.5 27.5,14 24,11.5 28.5,11.5" fill="#fbbf24"/>
      <ellipse cx="25.5" cy="34" rx="2.5" ry="2" fill="#7c3aed"/>
      <ellipse cx="34.5" cy="34" rx="2.5" ry="2" fill="#7c3aed"/>
      <path d="M27,38 Q30,40 33,38" stroke="#b08060" strokeWidth="1.2" fill="none"/>
      <circle cx="9" cy="14" r="1.5" fill="#a78bfa" opacity=".7"/>
      <circle cx="51" cy="19" r="1" fill="#fbbf24" opacity=".7"/>
      <circle cx="48" cy="9" r="1.5" fill="#a78bfa" opacity=".5"/>
    </svg>
  )},
  {id:2, label:"Arqueira", render:(s=40)=>(
    <svg width={s} height={s} viewBox="0 0 60 60" xmlns="http://www.w3.org/2000/svg" style={{display:"block",overflow:"hidden"}}>
      <circle cx="30" cy="30" r="30" fill="#071a07"/>
      <ellipse cx="30" cy="57" rx="19" ry="10" fill="#14532d"/>
      <ellipse cx="30" cy="25" rx="16" ry="19" fill="#15803d"/>
      <circle cx="30" cy="32" r="11" fill="#d4a574"/>
      <path d="M14,18 Q30,8 46,18 L46,25 Q30,15 14,25 Z" fill="#16a34a"/>
      <ellipse cx="26" cy="31" rx="2.5" ry="2" fill="#1f2937"/>
      <ellipse cx="34" cy="31" rx="2.5" ry="2" fill="#1f2937"/>
      <circle cx="26.8" cy="30.2" r=".8" fill="#4ade80" opacity=".5"/>
      <circle cx="34.8" cy="30.2" r=".8" fill="#4ade80" opacity=".5"/>
      <path d="M27,36 Q30,38 33,36" stroke="#a0724a" strokeWidth="1.2" fill="none"/>
      <ellipse cx="14" cy="20" rx="3" ry="5" fill="#166534" transform="rotate(-30 14 20)"/>
      <ellipse cx="46" cy="20" rx="3" ry="5" fill="#166534" transform="rotate(30 46 20)"/>
    </svg>
  )},
  {id:3, label:"Curandeira", render:(s=40)=>(
    <svg width={s} height={s} viewBox="0 0 60 60" xmlns="http://www.w3.org/2000/svg" style={{display:"block",overflow:"hidden"}}>
      <circle cx="30" cy="30" r="30" fill="#120f00"/>
      <ellipse cx="30" cy="57" rx="19" ry="10" fill="#e8e0d0"/>
      <circle cx="30" cy="16" r="14" fill="none" stroke="#fbbf24" strokeWidth="2.5" opacity=".9"/>
      <circle cx="30" cy="16" r="10" fill="none" stroke="#fef3c7" strokeWidth="1" opacity=".4"/>
      <ellipse cx="30" cy="26" rx="11" ry="8" fill="#7c5c3a"/>
      <circle cx="30" cy="33" r="11" fill="#f0c090"/>
      <path d="M24,32 Q26.5,30 29,32" stroke="#7c5c3a" strokeWidth="1.5" fill="none"/>
      <path d="M31,32 Q33.5,30 36,32" stroke="#7c5c3a" strokeWidth="1.5" fill="none"/>
      <path d="M26.5,36.5 Q30,39 33.5,36.5" stroke="#c49070" strokeWidth="1.2" fill="none"/>
      <rect x="28.5" y="45" width="3" height="9" fill="#fbbf24" opacity=".75"/>
      <rect x="24.5" y="48" width="11" height="3" fill="#fbbf24" opacity=".75"/>
    </svg>
  )},
  {id:4, label:"Ladino", render:(s=40)=>(
    <svg width={s} height={s} viewBox="0 0 60 60" xmlns="http://www.w3.org/2000/svg" style={{display:"block",overflow:"hidden"}}>
      <circle cx="30" cy="30" r="30" fill="#060606"/>
      <ellipse cx="30" cy="22" rx="17" ry="19" fill="#111827"/>
      <circle cx="30" cy="32" r="11" fill="#b87a5a"/>
      <path d="M19,32 Q19,21 30,21 L30,43 Q19,43 19,32" fill="#1f2937" opacity=".85"/>
      <ellipse cx="34" cy="31" rx="2.5" ry="2" fill="#111827"/>
      <circle cx="34.6" cy="30.4" r=".9" fill="#f59e0b"/>
      <rect x="13" y="28" width="34" height="5" rx="2.5" fill="#0f172a" opacity=".9"/>
      <path d="M27,36.5 Q31,38.5 35,36.5" stroke="#8a5a3a" strokeWidth="1" fill="none"/>
      <ellipse cx="30" cy="13" rx="12" ry="5" fill="#111827"/>
    </svg>
  )},
  {id:5, label:"Erudita", render:(s=40)=>(
    <svg width={s} height={s} viewBox="0 0 60 60" xmlns="http://www.w3.org/2000/svg" style={{display:"block",overflow:"hidden"}}>
      <circle cx="30" cy="30" r="30" fill="#061020"/>
      <ellipse cx="30" cy="57" rx="19" ry="10" fill="#1e3a5f"/>
      <ellipse cx="30" cy="24" rx="12" ry="9" fill="#1a1a1a"/>
      <circle cx="30" cy="32" r="11" fill="#e8c9a0"/>
      <circle cx="25" cy="32" r="3.8" fill="none" stroke="#d4a65a" strokeWidth="1.5"/>
      <circle cx="35" cy="32" r="3.8" fill="none" stroke="#d4a65a" strokeWidth="1.5"/>
      <line x1="28.8" y1="32" x2="31.2" y2="32" stroke="#d4a65a" strokeWidth="1.5"/>
      <line x1="21.2" y1="32" x2="18" y2="31" stroke="#d4a65a" strokeWidth="1.5"/>
      <line x1="38.8" y1="32" x2="42" y2="31" stroke="#d4a65a" strokeWidth="1.5"/>
      <ellipse cx="25" cy="32" rx="1.8" ry="1.5" fill="#1f2937"/>
      <ellipse cx="35" cy="32" rx="1.8" ry="1.5" fill="#1f2937"/>
      <line x1="27" y1="37" x2="33" y2="37" stroke="#b0906a" strokeWidth="1.2"/>
      <line x1="46" y1="10" x2="51" y2="36" stroke="#e8e0c0" strokeWidth="1"/>
      <ellipse cx="46.5" cy="9" rx="4" ry="6.5" fill="#f0e8d0" transform="rotate(-22 46.5 9)"/>
    </svg>
  )},
  {id:6, label:"Engenheiro", render:(s=40)=>(
    <svg width={s} height={s} viewBox="0 0 60 60" xmlns="http://www.w3.org/2000/svg" style={{display:"block",overflow:"hidden"}}>
      <circle cx="30" cy="30" r="30" fill="#1a0f00"/>
      <ellipse cx="30" cy="57" rx="19" ry="10" fill="#78350f"/>
      <ellipse cx="30" cy="23" rx="13" ry="9" fill="#3d2b1a"/>
      <circle cx="30" cy="33" r="11" fill="#c8956c"/>
      <ellipse cx="30" cy="38" rx="7" ry="4" fill="#5a3d28" opacity=".4"/>
      <rect x="16" y="20" width="28" height="9" rx="4.5" fill="#92400e"/>
      <circle cx="25" cy="24" r="3.8" fill="#164e63" stroke="#b45309" strokeWidth="1.5"/>
      <circle cx="35" cy="24" r="3.8" fill="#164e63" stroke="#b45309" strokeWidth="1.5"/>
      <line x1="28.8" y1="24" x2="31.2" y2="24" stroke="#b45309" strokeWidth="2"/>
      <circle cx="23.5" cy="22.5" r="1.2" fill="white" opacity=".3"/>
      <circle cx="33.5" cy="22.5" r="1.2" fill="white" opacity=".3"/>
      <ellipse cx="26" cy="33" rx="2.2" ry="1.8" fill="#1f2937"/>
      <ellipse cx="34" cy="33" rx="2.2" ry="1.8" fill="#1f2937"/>
      <path d="M25.5,37.5 Q30,40.5 34.5,37.5" stroke="#8a5a3a" strokeWidth="1.5" fill="none"/>
      <circle cx="50" cy="12" r="4.5" fill="none" stroke="#b45309" strokeWidth="2"/>
      <circle cx="50" cy="12" r="2" fill="#b45309"/>
      <line x1="50" y1="7" x2="50" y2="4" stroke="#b45309" strokeWidth="1.5"/>
      <line x1="50" y1="17" x2="50" y2="20" stroke="#b45309" strokeWidth="1.5"/>
      <line x1="45" y1="12" x2="42" y2="12" stroke="#b45309" strokeWidth="1.5"/>
      <line x1="55" y1="12" x2="58" y2="12" stroke="#b45309" strokeWidth="1.5"/>
    </svg>
  )},
  {id:7, label:"Druida", render:(s=40)=>(
    <svg width={s} height={s} viewBox="0 0 60 60" xmlns="http://www.w3.org/2000/svg" style={{display:"block",overflow:"hidden"}}>
      <circle cx="30" cy="30" r="30" fill="#060f04"/>
      <ellipse cx="30" cy="57" rx="19" ry="10" fill="#365314"/>
      <ellipse cx="30" cy="26" rx="12" ry="8" fill="#4a3728"/>
      <circle cx="30" cy="33" r="11" fill="#d4a080"/>
      <path d="M18,22 L12,11 M12,11 L9,5 M12,11 L8,9 M18,22 L15,14" stroke="#6b4226" strokeWidth="2" fill="none" strokeLinecap="round"/>
      <path d="M42,22 L48,11 M48,11 L51,5 M48,11 L52,9 M42,22 L45,14" stroke="#6b4226" strokeWidth="2" fill="none" strokeLinecap="round"/>
      <ellipse cx="10" cy="7" rx="3" ry="5" fill="#16a34a" transform="rotate(-40 10 7)" opacity=".9"/>
      <ellipse cx="50" cy="7" rx="3" ry="5" fill="#16a34a" transform="rotate(40 50 7)" opacity=".9"/>
      <path d="M23,32 Q26,29.5 29,32 Q26,34.5 23,32" fill="#14532d"/>
      <path d="M31,32 Q34,29.5 37,32 Q34,34.5 31,32" fill="#14532d"/>
      <path d="M27,37 Q30,39.5 33,37" stroke="#a06040" strokeWidth="1.2" fill="none"/>
      <ellipse cx="22" cy="23" rx="3" ry="4.5" fill="#15803d" transform="rotate(-20 22 23)" opacity=".85"/>
      <ellipse cx="38" cy="23" rx="3" ry="4.5" fill="#15803d" transform="rotate(20 38 23)" opacity=".85"/>
    </svg>
  )},
];

function AvatarPickerModal({current, onSelect, onClose}) {
  return (
    <div onClick={onClose} style={{position:"fixed",inset:0,background:"rgba(0,0,0,.7)",zIndex:100,display:"flex",alignItems:"center",justifyContent:"center",padding:16}}>
      <div onClick={e=>e.stopPropagation()} style={{background:C.night,border:`1px solid rgba(255,255,255,.1)`,borderRadius:16,width:"100%",maxWidth:360,boxShadow:"0 24px 64px rgba(0,0,0,.6)"}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"14px 18px",borderBottom:"1px solid rgba(255,255,255,.08)"}}>
          <span style={{fontWeight:700,color:C.parch,fontSize:15}}>Escolher avatar</span>
          <button onClick={onClose} style={{background:"none",border:"none",color:`${C.parch}40`,cursor:"pointer",fontSize:22,lineHeight:1,padding:"0 2px"}}>×</button>
        </div>
        <div style={{padding:16,display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:8}}>
          {AVATARS.map(av=>{
            const sel=current===av.id;
            return (
              <div key={av.id} onClick={()=>{onSelect(av.id);onClose();showToast("Avatar atualizado");}}
                style={{boxSizing:"border-box",display:"flex",flexDirection:"column",alignItems:"center",gap:4,cursor:"pointer",padding:5,borderRadius:10,border:`2px solid ${sel?C.gold:"transparent"}`,background:sel?`${C.gold}12`:"rgba(255,255,255,.03)",transition:"border-color .15s, background .15s"}}
                onMouseEnter={e=>{if(!sel){e.currentTarget.style.background="rgba(255,255,255,.07)";e.currentTarget.style.borderColor="rgba(255,255,255,.2)";}}}
                onMouseLeave={e=>{if(!sel){e.currentTarget.style.background="rgba(255,255,255,.03)";e.currentTarget.style.borderColor="transparent";}}}>
                <div style={{width:48,height:48,borderRadius:"50%",overflow:"hidden",boxShadow:`0 0 0 2px ${sel?C.gold:"rgba(255,255,255,.08)"}`,flexShrink:0,display:"flex",alignItems:"center",justifyContent:"center",background:C.nightDark}}>
                  {av.render(48)}
                </div>
                <span style={{fontSize:9,fontWeight:600,color:sel?C.gold:`${C.parch}45`,textAlign:"center",letterSpacing:"0.03em"}}>{av.label}</span>
              </div>
            );
          })}
        </div>
        <div style={{padding:"10px 18px 14px",borderTop:"1px solid rgba(255,255,255,.06)",textAlign:"center"}}>
          <p style={{fontSize:10,color:`${C.parch}25`,fontStyle:"italic"}}>Mais opções em breve.</p>
        </div>
      </div>
    </div>
  );
}

// ── Settings ─────────────────────────────────────────────────────────────────
function ContaSettings({user, setUser, logout, goTo, setAvatarModal, camps}) {
  const [editingName, setEditingName] = useState(false);
  const [nameDraft,   setNameDraft]   = useState(user?.name||"");
  if(!user) return null;

  const mestreCamps  = (camps||[]).filter(c=>c.ownerEmail===user.email);
  const jogadorCamps = (camps||[]).filter(c=>c.ownerEmail!==user.email&&(c.players||[]).some(p=>p.email===user.email));
  const totalEps     = [...mestreCamps,...jogadorCamps].reduce((s,c)=>s+(c.episodes||[]).filter(e=>e.status==="encerrado").length,0);
  const totalXp      = jogadorCamps.reduce((s,c)=>s+((c.players||[]).find(p=>p.email===user.email)?.xp||0),0);

  const avatarEl = user.avatarId!=null
    ? <div style={{width:72,height:72,borderRadius:"50%",overflow:"hidden",border:`2.5px solid ${C.gold}`,flexShrink:0}}>{AVATARS[user.avatarId]?.render(72)}</div>
    : <div style={{width:72,height:72,borderRadius:"50%",background:`${C.gold}20`,border:`2.5px solid ${C.gold}40`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:28,fontWeight:700,color:C.gold,flexShrink:0}}>{user.name.charAt(0).toUpperCase()}</div>;

  return (
    <div style={{maxWidth:560,margin:"0 auto",padding:"28px 20px 48px"}}>
      <button onClick={()=>goTo("mesas")} style={{background:"none",border:"none",color:`${C.parch}40`,cursor:"pointer",fontSize:12,padding:0,marginBottom:16}}>← Voltar</button>
      <p style={S.eyebrow}>Conta</p>
      <h1 style={{fontSize:22,fontWeight:700,color:C.parch,margin:"3px 0 24px"}}>Configurações</h1>

      {/* ── Perfil ─────────────────────────────────── */}
      <div style={{...S.card,padding:"18px 16px",marginBottom:14}}>
        <p style={{...S.label,marginBottom:14,display:"flex",alignItems:"center",gap:4}}><Ico k="person" sz={2}/> Perfil</p>
        <div style={{display:"flex",alignItems:"center",gap:16,marginBottom:18}}>
          <div style={{position:"relative",flexShrink:0,cursor:"pointer"}} onClick={()=>setAvatarModal(true)} title="Alterar avatar">
            {avatarEl}
            <div style={{position:"absolute",bottom:0,right:0,width:22,height:22,borderRadius:"50%",background:C.nightDark,border:`1.5px solid ${C.gold}50`,display:"flex",alignItems:"center",justifyContent:"center"}}>
              <Ico k="camera" sz={2}/>
            </div>
          </div>
          <div style={{flex:1,minWidth:0}}>
            <p style={{fontSize:11,color:`${C.parch}40`,marginBottom:4}}>Clique no avatar para alterar</p>
            <p style={{fontSize:13,fontWeight:600,color:C.parch,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{user.name}</p>
            <p style={{fontSize:11,color:`${C.parch}40`,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{user.email}</p>
          </div>
        </div>
        {/* Nome */}
        <div style={{borderTop:"1px solid rgba(255,255,255,.06)",paddingTop:14}}>
          <p style={{...S.label,marginBottom:6}}>Nome de exibição</p>
          {editingName
            ? <div>
                <input style={{...S.input,marginBottom:8}} value={nameDraft} onChange={e=>setNameDraft(e.target.value)} autoFocus onKeyDown={e=>{if(e.key==="Enter"){setUser(u=>({...u,name:nameDraft.trim()||u.name}));setEditingName(false);}if(e.key==="Escape")setEditingName(false);}}/>
                <div style={{display:"flex",gap:8}}>
                  <button onClick={()=>{if(nameDraft.trim()){setUser(u=>({...u,name:nameDraft.trim()}));showToast("Nome atualizado");}setEditingName(false);}} style={{...S.btnGreen,padding:"6px 14px",fontSize:12}}>✓ Salvar</button>
                  <button onClick={()=>setEditingName(false)} style={{...S.btnGhost,padding:"6px 14px",fontSize:12}}>Cancelar</button>
                </div>
              </div>
            : <div style={{display:"flex",alignItems:"center",gap:8}}>
                <span style={{fontSize:14,color:C.parch,flex:1}}>{user.name}</span>
                <button onClick={()=>{setNameDraft(user.name);setEditingName(true);}} style={{...S.btnGhost,padding:"5px 12px",fontSize:12,display:"inline-flex",alignItems:"center",gap:4}}><Ico k="pen" sz={2}/> Editar</button>
              </div>
          }
        </div>
        {/* E-mail (read-only) */}
        <div style={{borderTop:"1px solid rgba(255,255,255,.06)",paddingTop:14,marginTop:14}}>
          <p style={{...S.label,marginBottom:6}}>E-mail</p>
          <p style={{fontSize:14,color:`${C.parch}60`}}>{user.email}</p>
          <p style={{fontSize:11,color:`${C.parch}25`,marginTop:3}}>O e-mail não pode ser alterado nesta versão.</p>
        </div>
      </div>

      {/* ── Estatísticas ───────────────────────────── */}
      <div style={{...S.card,padding:"18px 16px",marginBottom:14}}>
        <p style={{...S.label,marginBottom:14,display:"flex",alignItems:"center",gap:4}}><Ico k="trophy" sz={2}/> Resumo</p>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10}}>
          {[
            {label:"Mesas como mestre",value:mestreCamps.length,icon:"shield"},
            {label:"Mesas como jogador",value:jogadorCamps.length,icon:"gamepad"},
            {label:"Episódios encerrados",value:totalEps,icon:"book"},
            {label:"XP acumulado",value:totalXp,icon:"sparkle"},
          ].map(({label,value,icon})=>(
            <div key={label} style={{background:"rgba(255,255,255,.03)",borderRadius:12,padding:"12px 14px",border:"1px solid rgba(255,255,255,.06)"}}>
              <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:6}}><Ico k={icon} sz={2}/><span style={{fontSize:10,color:`${C.parch}40`,fontWeight:600,textTransform:"uppercase",letterSpacing:"0.08em"}}>{label}</span></div>
              <p style={{fontSize:26,fontWeight:900,color:C.parch,lineHeight:1}}>{value}</p>
            </div>
          ))}
        </div>
      </div>

      {/* ── Conta ──────────────────────────────────── */}
      <div style={{...S.card,padding:"18px 16px"}}>
        <p style={{...S.label,marginBottom:14,display:"flex",alignItems:"center",gap:4}}><Ico k="lock" sz={2}/> Conta</p>
        <button onClick={logout} style={{width:"100%",padding:"12px 16px",background:`${C.red}12`,border:`1px solid ${C.red}30`,borderRadius:12,color:C.red,cursor:"pointer",fontSize:14,fontWeight:700,display:"flex",alignItems:"center",justifyContent:"center",gap:8}}>
          <Ico k="warn" sz={3}/> Sair da conta
        </button>
        <p style={{fontSize:11,color:`${C.parch}25`,marginTop:10,textAlign:"center"}}>Você voltará para a tela de login.</p>
      </div>
    </div>
  );
}

// ── Seed de notificações mockadas ─────────────────────────────────────────────
const MESTRE_EMAIL = "aldric@ligalatica.app";
const JOGADOR_EMAIL = "vesna@ligalatica.app";
const SEED_NOTIFS = [
  // ── Como Mestre — Sombras de Coriolis ──
  {id:101, for:MESTRE_EMAIL, type:"ficha_criada",    read:false, createdAt:"15/06/2026", campTitle:"Sombras de Coriolis", message:`Lucas criou a ficha de Rho e aguarda sua aprovação na mesa "Sombras de Coriolis".`},
  {id:102, for:MESTRE_EMAIL, type:"convite_aceito",  read:false, createdAt:"12/06/2026", campTitle:"Sombras de Coriolis", message:`Ana aceitou o convite para "Sombras de Coriolis" e vai criar sua ficha!`},
  {id:103, for:MESTRE_EMAIL, type:"convite_recusado",read:true,  createdAt:"08/06/2026", campTitle:"Sombras de Coriolis", message:`tarn@ligalatica.app recusou o convite para a mesa "Sombras de Coriolis".`},
  // ── Como Jogador — Brumas de Ygdraheim ──
  {id:201, for:MESTRE_EMAIL, type:"ep_registrado",   read:false, createdAt:"14/06/2026", campId:2, campTitle:"Brumas de Ygdraheim", message:`"A Noite do Solstício" foi registrado pela Narradora Astrid! Você ganhou 3 XP em "Brumas de Ygdraheim".`},
  {id:202, for:MESTRE_EMAIL, type:"ficha_aprovada",  read:false, createdAt:"04/06/2026", campId:2, campTitle:"Brumas de Ygdraheim", message:`Sua ficha "Elspeth Voss" foi aprovada pela Narradora Astrid! Bem-vinda à mesa "Brumas de Ygdraheim".`},
  {id:203, for:MESTRE_EMAIL, type:"convite",         read:true,  createdAt:"02/06/2026", campId:2, campTitle:"Brumas de Ygdraheim", message:`Astrid convidou você para a mesa "Brumas de Ygdraheim". Aceite para criar seu personagem!`},
];

export default function App() {
  // fontes carregadas no nível do módulo
  // Bug20: persistir user (inclui avatarId) no localStorage
  const [user, setUser] = useState(()=>{try{const u=localStorage.getItem('ligalatica_user');return u?JSON.parse(u):null;}catch{return null;}}); // {email, name, avatarId}
  const [screen,     setScreen]     = useState("login");
  const [camps,      setCamps]      = useState(()=>{
    try{
      const s=localStorage.getItem('ligalatica_camps');
      const stored=s?JSON.parse(s):[];
      // Seeds fixos (id 1 e 2) são sempre substituídos pela definição atual
      // para que mudanças nos mocks sejam refletidas sem precisar limpar localStorage.
      // Camps criados pelo usuário (id != 1 e 2) são preservados.
      const userCamps=stored.filter(c=>c.id!==1&&c.id!==2);
      const merged=[SEED, SEED_VAESEN, ...userCamps];
      return normalizeCamps(merged);
    }
    catch{return normalizeCamps([SEED,SEED_VAESEN]);}
  });
  const [camp,       setCamp]       = useState(null);
  // Role é derivado por mesa: mestre se o usuário é dono, jogador caso contrário
  const role = camp?.ownerEmail === user?.email ? "mestre" : "jogador";
  const [char,       setChar]       = useState(null);
  const [modal,      setModal]      = useState(null);
  const [upgrade,    setUpgrade]    = useState(null);
  const [lastEp,     setLastEp]     = useState("");
  const [editEp,     setEditEp]     = useState(null);
  const [quickEdit,  setQuickEdit]  = useState(null);
  const [epWizard,   setEpWizard]   = useState(false);
  const [npcEdit,    setNpcEdit]    = useState(null); // null | npc object
  const [avatarModal,setAvatarModal]= useState(false);
  const [notifications,setNotifications]=useState(()=>{
    try{
      const s=localStorage.getItem('ligalatica_notifs');
      const stored=s?JSON.parse(s):[];
      // Seed notifs (id < 1000) são sempre mantidos frescos; notifs geradas pelo app (id > 1000) são preservadas
      const userNotifs=stored.filter(n=>typeof n.id==="number"&&n.id>=1000);
      return [...SEED_NOTIFS,...userNotifs];
    }catch{return SEED_NOTIFS;}
  });
  const [notifPanel, setNotifPanel] = useState(false);
  const mobile = useMobile();
  const [drawer,     setDrawer]     = useState(false);
  const syncTimerRef  = useRef(null);
  const fichaTimerRef = useRef(null);

  useEffect(()=>{
    try{localStorage.setItem('ligalatica_camps',JSON.stringify(camps));}catch{}
    if(!camp)return;
    const fc=camps.find(c=>c.id===camp.id);
    if(!fc)return;
    setCamp(fc);
    if(char){const fc2=fc.players.find(p=>p.char===char.char);if(fc2)setChar(fc2);}
  },[camps]); // eslint-disable-line

  // persist notifications
  useEffect(()=>{try{localStorage.setItem('ligalatica_notifs',JSON.stringify(notifications));}catch{}},[notifications]);
  // Bug20: persist user (incluindo avatarId) no localStorage
  useEffect(()=>{try{if(user)localStorage.setItem('ligalatica_user',JSON.stringify(user));else localStorage.removeItem('ligalatica_user');}catch{}},[user]);

  // ── Supabase Auth: sessão existente + listener ───────────────────────────
  useEffect(()=>{
    if(!hasSb) return;

    // Ao entrar: busca camps remotos e faz merge com localStorage
    const syncCamps = async (uid)=>{
      if(!uid) return;
      try{
        const remote = await fetchCampanhas(uid);
        if(remote.length>0) setCamps(prev=>mergeCamps(prev,remote,normalizeCamps));
      }catch(e){ console.warn('[ligalatica] sync remoto falhou:',e.message); }
    };

    // Processa token de convite na URL (?invite=TOKEN)
    const processInviteToken=async(uid)=>{
      const params=new URLSearchParams(window.location.search);
      const token=params.get("invite");
      if(!token) return;
      // Limpa URL sem reload
      window.history.replaceState({},"",window.location.pathname);
      try{
        const {invite,camp:row}=await acceptInviteByToken(token);
        if(!row) return;
        // Converte row Supabase → camp local e adiciona
        const newCamp={id:parseInt(row.local_id,10)||row.id,title:row.title,sistema:row.sistema,status:row.status,_supabaseId:row.id,...(row.data||{})};
        setCamps(prev=>{
          if(prev.some(c=>c.id===newCamp.id)) return prev;
          return normalizeCamps([...prev,newCamp]);
        });
        showToast(`Você entrou em "${invite.camp_title}"!`,"success");
      }catch(e){
        console.warn('[ligalatica] aceite de convite falhou:',e.message);
        showToast("Link de convite inválido ou expirado","error");
      }
    };

    // Rehydrate sessão existente (ex: volta após clicar no magic link)
    sb.auth.getSession().then(({data:{session}})=>{
      if(session){
        const u={
          id:session.user.id,
          email:session.user.email,
          name:session.user.user_metadata?.name||session.user.email.split("@")[0],
        };
        setUser(prev=>prev?.id?prev:u);
        setScreen(s=>s==="login"?"mesas":s);
        syncCamps(session.user.id);
        processInviteToken(session.user.id);
      }
    });

    // Listener em tempo real
    const {data:{subscription}}=sb.auth.onAuthStateChange((event,session)=>{
      if(event==="SIGNED_IN"&&session){
        setUser(u=>({
          id:session.user.id,
          email:session.user.email,
          name:u?.name||session.user.user_metadata?.name||session.user.email.split("@")[0],
          avatarId:u?.avatarId||null,
        }));
        setScreen(s=>s==="login"?"mesas":s);
        syncCamps(session.user.id);
        processInviteToken(session.user.id);
      }
      if(event==="SIGNED_OUT"){
        setUser(null);
        setCamp(null);setChar(null);setUpgrade(null);
        setScreen("login");
      }
    });
    return ()=>subscription.unsubscribe();
  },[]); // eslint-disable-line

  // ── Dual-write: sincroniza camps do usuário com Supabase (debounced 3s) ──
  useEffect(()=>{
    if(!hasSb||!user?.id) return;
    clearTimeout(syncTimerRef.current);
    syncTimerRef.current=setTimeout(async()=>{
      const userCamps=camps.filter(c=>c.id!==1&&c.id!==2&&c.ownerEmail===user.email);
      for(const camp of userCamps){
        try{
          const sbId=await upsertCampanha(camp,user.id);
          // Salva _supabaseId no estado local se ainda não existia
          if(sbId&&!camp._supabaseId){
            setCamps(prev=>prev.map(c=>c.id===camp.id?{...c,_supabaseId:sbId}:c));
          }
        }
        catch(e){ console.warn('[ligalatica] upsert falhou para camp',camp.id,e.message); }
      }
    },3000);
    return()=>clearTimeout(syncTimerRef.current);
  },[camps,user?.id]); // eslint-disable-line

  // ── Mantém camp sincronizado com camps (ex: _supabaseId populado pelo dual-write) ──
  useEffect(()=>{
    if(!camp?.id) return;
    const updated=camps.find(c=>c.id===camp.id);
    if(updated&&JSON.stringify(updated)!==JSON.stringify(camp)) setCamp(updated);
  },[camps]); // eslint-disable-line

  // ── Realtime: fichas da campanha atual ────────────────────────────────────
  useEffect(()=>{
    if(!hasSb||!camp?.id) return;
    const ch=sb.channel(`fichas:${camp.id}`)
      .on('postgres_changes',{event:'*',schema:'public',table:'fichas',filter:`local_camp_id=eq.${camp.id}`},
        (payload)=>{
          if(payload.eventType==='DELETE') return;
          const updated=payload.new?.data;
          if(!updated?.char) return;
          setCamps(prev=>prev.map(c=>{
            if(c.id!==camp.id) return c;
            const exists=c.players.some(p=>p.char===updated.char);
            return {...c,players:exists
              ?c.players.map(p=>p.char===updated.char?{...p,...updated}:p)
              :[...c.players,updated]};
          }));
        })
      .subscribe();
    return()=>sb.removeChannel(ch);
  },[camp?.id]); // eslint-disable-line

  // ── Realtime: atualizações de campanha (mestre edita → jogador vê) ───────
  useEffect(()=>{
    if(!hasSb||!camp?.id) return;
    const ch=sb.channel(`campanhas:${camp.id}`)
      .on('postgres_changes',{event:'UPDATE',schema:'public',table:'campanhas',filter:`local_id=eq.${camp.id}`},
        (payload)=>{
          const row=payload.new;
          if(!row) return;
          const updated={id:parseInt(row.local_id,10)||row.id,title:row.title,sistema:row.sistema,status:row.status,...(row.data||{})};
          setCamps(prev=>prev.map(c=>c.id===updated.id?{...c,...updated}:c));
        })
      .subscribe();
    return()=>sb.removeChannel(ch);
  },[camp?.id]); // eslint-disable-line

  const addNotification=(n)=>setNotifications(prev=>[...prev,{id:Date.now()+Math.random(),read:false,createdAt:new Date().toLocaleDateString('pt-BR'),...n}]);
  const markAllRead=(email)=>setNotifications(prev=>prev.map(n=>n.for===email?{...n,read:true}:n));
  const myNotifs=(email)=>notifications.filter(n=>n.for===email);
  const unreadCount=(email)=>notifications.filter(n=>n.for===email&&!n.read).length;

  const goTo=(s)=>{setScreen(s);setDrawer(false);if(s==="mesas"){setCamp(null);setChar(null);setUpgrade(null);}};
  const logout=async()=>{if(hasSb)await sb.auth.signOut();setUser(null);setCamp(null);setChar(null);setUpgrade(null);goTo("login");};
  const updCamp=(fn)=>setCamps(prev=>prev.map(c=>c.id===camp?.id?fn(c):c));
  const deleteCampById=(id)=>{
    setCamps(prev=>prev.filter(c=>c.id!==id));
    if(camp?.id===id){setCamp(null);setChar(null);setUpgrade(null);goTo('mesas');}
    if(hasSb&&user?.id) deleteCampanha(id,user.id).catch(e=>console.warn('[ligalatica] delete remoto falhou:',e.message));
  };
  const updChar=(fn)=>{
    if(char?.isNpc){
      updCamp(c=>({...c,npcs:(c.npcs||[]).map(n=>n.id===char?.id?fn(n):n)}));
    } else {
      let updated=null;
      updCamp(c=>{
        const players=c.players.map(p=>{
          if(p.char!==char?.char) return p;
          updated=fn(p); return updated;
        });
        return {...c,players};
      });
      // Dual-write: sincroniza ficha do jogador no Supabase (debounced 2s)
      if(hasSb&&user?.id&&updated&&camp?.id){
        clearTimeout(fichaTimerRef.current);
        fichaTimerRef.current=setTimeout(()=>{
          upsertFicha(updated,camp.id,user.id)
            .catch(e=>console.warn('[ligalatica] ficha upsert falhou:',e.message));
        },2000);
      }
    }
  };

  const createCamp=(data)=>{
    if(!data.title.trim())return;
    const isVaesen = data.sistema==="vaesen";
    const attrs = isVaesen ? [...VAESEN_ATTRS] : [...data.attrs];
    const skills = isVaesen ? [...VAESEN_SKILLS] : [...data.skills];
    const skillAttrs = isVaesen ? {...VAESEN_SKILL_ATTRS} : {};
    const preset = isVaesen
      ? "VAESEN RPG — Horror Nórdico"
      : (data.dice==="pool"?"Pool d6":"Step dice")+" · "+({attr:"Dano em atributo",hr:"Health & Resolve",cond:"Condições",stress:"Estresse"}[data.damage]);
    const c={id:Date.now(),title:data.title,desc:data.desc,sistema:data.sistema||"yze",preset,attrs,skills,skillAttrs,attrBudget:isVaesen?0:data.attrBudget,skillBudget:isVaesen?0:data.skillBudget,owner:"Você",ownerEmail:user?.email||null,players:[],episodes:[],journal:[],timeline:[],biblioteca:[],npcs:[],hooks:[],playerNotes:{},invites:[]};
    setCamps(prev=>[...prev,c]);setCamp(c);setChar(null);setModal(null);goTo("mesa");
  };
  const submitFicha=(data)=>{
    if(!data.char.trim()||!camp)return;
    // Use distributed attrs/skills if available, else defaults
    const attributes = data._attrs
      ? data._attrs.map(a=>({...a}))
      : (camp.attrs||[]).map((k,i)=>({k,cur:2,max:2,key:i===0}));
    const skills = data._skills
      ? data._skills.map(s=>({n:s.n,lvl:s.lvl||0,marcada:false,arch:s.arch||false}))
      : (camp.skills||[]).map(sk=>({n:sk,lvl:0,marcada:false,arch:false}));
    const {step:_,_attrs:__,_skills:___,_attrLeft:____,_skillLeft:_____,_specialty:______,...rest}=data;
    // S3: initial specialty
    const initTalents=(data._specialty?.n?.trim())
      ?[{n:data._specialty.n,desc:data._specialty.desc||"",instructor:data._specialty.instructor||"Mestre"}]
      :[];
    // Auto-populate vinculos with existing camp players
    const autoVinculos=(camp.players||[]).map(op=>({who:op.char,tipo:"neutro",desc:""}));
    const dynCarry=(attributes.find(a=>a.k==="Força"||a.k==="Físico")?.cur||4)*2;
    // Bug18: usar nome do usuário logado
    const p={...rest,email:user?.email||null,name:user?.name||"Você",status:"rascunho",xp:0,broken:false,crits:null,willpower:0,prideUsed:false,armor:null,carryUsed:0,carryMax:dynCarry,attributes,skills,gear:[],talents:initTalents,vinculos:autoVinculos};
    updCamp(c=>({...c,players:[...c.players,p]}));setChar(p);setModal(null);goTo("ficha");
    showToast("Ficha enviada para aprovação","info");
    if(camp.ownerEmail&&camp.ownerEmail!==user?.email) addNotification({for:camp.ownerEmail,type:"ficha_criada",campId:camp.id,campTitle:camp.title,charName:rest.char,message:`${rest.char} criou a ficha e aguarda sua aprovação na mesa "${camp.title}".`});
  };
  const submitFichaVaesen=(data)=>{
    if(!data.char.trim()||!camp)return;
    const attrs = data._attrs || VAESEN_ATTRS.map(k=>({k,cur:2,max:4}));
    const skills = data._skills || VAESEN_SKILLS.map(n=>({n,lvl:0}));
    const autoVinculos = (camp.players||[]).map(op=>({who:op.char,desc:""}));
    const vinculos = data._vinculos?.length>0 ? data._vinculos : autoVinculos;
    const p = {
      sistema:"vaesen",
      char: data.char,
      name: user?.name||"Você",  // Bug18
      status: "rascunho",
      arquétipo: data.arquétipo||"",
      faixaEtaria: data.faixaEtaria||"meia-idade",
      aparencia: data.aparencia||"",
      motivação: data.motivação||"",
      trauma: data.trauma||"",
      segredoSombrio: data.segredoSombrio||"",
      attributes: attrs,
      skills: skills,
      talents: data._talento ? [data._talento] : [],
      souvenir: {desc:data.souvenir?.desc||"", usadoNestaSessao:false},
      recursos: data.recursos||2,
      capital: 0,
      condicoesFisicas: [false,false,false,false],
      condicoesMentais: [false,false,false,false],
      defeitos: [],
      revelacoes: [],
      vinculos,
      gear: [],
      armor: null,
      carryUsed: 0,
      carryMax: (attrs.find(a=>a.k==="Físico")?.cur||2)*2,
      xp: 0,
      broken: false,
      prideUsed: false,
      email: user?.email||null,
    };
    updCamp(c=>({...c,players:[...c.players,p]}));setChar(p);setModal(null);goTo("ficha");
    showToast("Ficha enviada para aprovação","info");
    if(camp.ownerEmail&&camp.ownerEmail!==user?.email) addNotification({for:camp.ownerEmail,type:"ficha_criada",campId:camp.id,campTitle:camp.title,charName:data.char,message:`${data.char} criou a ficha e aguarda sua aprovação na mesa "${camp.title}".`});
  };

  // ── NPCs com ficha completa ────────────────────────────────────────────────
  const submitNpcFicha=(data)=>{
    if(!data.char.trim()||!camp)return;
    const attributes = data._attrs
      ? data._attrs.map(a=>({...a}))
      : (camp.attrs||[]).map((k,i)=>({k,cur:2,max:2,key:i===0}));
    const skills = data._skills
      ? data._skills.map(s=>({n:s.n,lvl:s.lvl||0,marcada:false,arch:s.arch||false}))
      : (camp.skills||[]).map(sk=>({n:sk,lvl:0,marcada:false,arch:false}));
    const {step:_,_attrs:__,_skills:___,_attrLeft:____,_skillLeft:_____,_specialty:______,...rest}=data;
    const initTalents=(data._specialty?.n?.trim())?[{n:data._specialty.n,desc:data._specialty.desc||"",instructor:data._specialty.instructor||"Mestre"}]:[];
    const dynCarry=(attributes.find(a=>a.k==="Força"||a.k==="Físico")?.cur||4)*2;
    // Bug12: usar o nome real do personagem em vez de "NPC"
    const npc={...rest,isNpc:true,id:Date.now(),status:"npc",name:data.char||"NPC",xp:0,broken:false,crits:null,willpower:0,prideUsed:false,armor:null,carryUsed:0,carryMax:dynCarry,attributes,skills,gear:[],talents:initTalents,vinculos:[]};
    updCamp(c=>({...c,npcs:[...(c.npcs||[]),npc]}));setChar(npc);setModal(null);goTo("ficha");
    showToast("NPC criado");
  };
  const submitNpcFichaVaesen=(data)=>{
    if(!data.char.trim()||!camp)return;
    const attrs = data._attrs || VAESEN_ATTRS.map(k=>({k,cur:2,max:4}));
    const skills = data._skills || VAESEN_SKILLS.map(n=>({n,lvl:0}));
    const npc={
      sistema:"vaesen",isNpc:true,id:Date.now(),status:"npc",name:"NPC",
      char:data.char,arquétipo:data.arquétipo||"",faixaEtaria:data.faixaEtaria||"meia-idade",
      aparencia:data.aparencia||"",motivação:data.motivação||"",trauma:data.trauma||"",segredoSombrio:data.segredoSombrio||"",
      attributes:attrs,skills,talents:data._talento?[data._talento]:[],
      souvenir:{desc:data.souvenir?.desc||"",usadoNestaSessao:false},
      recursos:data.recursos||2,capital:0,
      condicoesFisicas:[false,false,false,false],condicoesMentais:[false,false,false,false],
      defeitos:[],revelacoes:[],vinculos:[],gear:[],armor:null,carryUsed:0,carryMax:(attrs.find(a=>a.k==="Físico")?.cur||2)*2,xp:0,broken:false,prideUsed:false,
    };
    updCamp(c=>({...c,npcs:[...(c.npcs||[]),npc]}));setChar(npc);setModal(null);goTo("ficha");
    showToast("NPC criado");
  };

  const saveEditFicha=(data)=>{
    if(!data.char.trim())return;
    const {step:_,...rest}=data;
    if(char?.isNpc){
      const updated={...char,...rest};
      updCamp(c=>({...c,npcs:(c.npcs||[]).map(n=>n.id===char.id?updated:n)}));
      setChar(updated);
    } else {
      const currentCharName = char ? char.char : null;
      updCamp(c=>({...c,players:c.players.map(p=>{ if(p.char!==currentCharName)return p; return{...p,...rest}; })}));
    }
    setModal(null);showToast("Ficha atualizada");
  };
  const submitConvite=async(email)=>{
    if(!camp)return;
    if((camp.players||[]).some(p=>p.email===email)){alert("Este jogador já está na mesa.");return;}
    if((camp.invites||[]).some(i=>i.email===email)){alert("Este e-mail já recebeu um convite.");return;}
    // Atualiza estado local imediatamente
    updCamp(c=>({...c,invites:[...(c.invites||[]),{email,sentAt:new Date().toLocaleDateString('pt-BR'),accepted:false}]}));
    setModal(null);
    if(hasSb&&user?.id){
      try{
        // Cria invite no Supabase e obtém token
        const sbCampId=camp._supabaseId;
        const token=sbCampId
          ?await createInvite(sbCampId,camp.id,camp.title,user.id,email)
          :null;
        if(token){
          // Chama Edge Function para enviar email real
          const {data:{session}}=await sb.auth.getSession();
          await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/send-invite`,{
            method:"POST",
            headers:{"Content-Type":"application/json","Authorization":`Bearer ${session?.access_token}`},
            body:JSON.stringify({campanha_id:sbCampId,local_camp_id:camp.id,camp_title:camp.title,invitee_email:email,token}),
          });
          showToast("Convite enviado por e-mail!","info");
        } else {
          // Campanha ainda não foi sincronizada — avisa
          showToast("Convite salvo. E-mail será enviado após sync.","info");
        }
      }catch(e){
        console.warn('[ligalatica] envio de convite falhou:',e.message);
        showToast("Convite salvo localmente","info");
      }
    } else {
      addNotification({for:email,type:"convite",campId:camp.id,campTitle:camp.title,message:`Você foi convidado para participar da mesa "${camp.title}". Aceite para criar seu personagem!`});
      showToast("Convite enviado","info");
    }
  };
  const submitNpc=(d)=>{
    if(!camp)return;
    const entry={id:d.id||Date.now(),nome:d.nome.trim(),papel:(d.papel||"").trim(),aparencia:(d.aparencia||"").trim(),motivacao:(d.motivacao||"").trim(),notas:(d.notas||"").trim()};
    if(d.id){
      updCamp(c=>({...c,npcs:(c.npcs||[]).map(n=>n.id===d.id?entry:n)}));
    } else {
      updCamp(c=>({...c,npcs:[...(c.npcs||[]),entry]}));
    }
    setModal(null);
  };
  const liberarFicha=()=>{
    if(!char) return;
    updChar(p=>({...p, status:"liberada"}));
    showToast("Ficha aprovada e liberada!");
    if(char.email) addNotification({for:char.email,type:"ficha_aprovada",campId:camp?.id,campTitle:camp?.title,message:`Sua ficha "${char.char}" foi aprovada pelo mestre! Bem-vindo à mesa "${camp?.title}".`});
  };
  const acceptInvite=(notif)=>{
    const target=camps.find(c=>c.id===notif.campId);
    if(!target){alert("Mesa não encontrada. Peça ao mestre para reenviar o convite.");return;}
    // Bug2: adicionar jogador ao array players como "convidado" se ainda não estiver
    const alreadyPlayer=(target.players||[]).some(p=>p.email===user?.email);
    setCamps(prev=>prev.map(c=>{
      if(c.id!==notif.campId) return c;
      const updatedInvites=(c.invites||[]).map(i=>i.email===user?.email?{...i,accepted:true}:i);
      if(alreadyPlayer) return {...c,invites:updatedInvites};
      const newPlayer={name:user?.name||user?.email?.split("@")[0]||"Jogador",char:"",role:"",status:"convidado",email:user?.email,xp:0};
      return {...c,invites:updatedInvites,players:[...(c.players||[]),newPlayer]};
    }));
    // marcar notif como lida
    setNotifications(prev=>prev.map(n=>n.id===notif.id?{...n,read:true}:n));
    // notificar mestre
    if(target.ownerEmail) addNotification({for:target.ownerEmail,type:"convite_aceito",campId:target.id,campTitle:target.title,message:`${user?.name||user?.email} aceitou o convite para a mesa "${target.title}" e vai criar sua ficha!`});
    // entrar na mesa como jogador
    setCamp(prev=>camps.find(c=>c.id===notif.campId)||target);setChar(null);setNotifPanel(false);goTo("mesa");
    setTimeout(()=>setModal("ficha"),50);
  };
  const declineInvite=(notif)=>{
    const target=camps.find(c=>c.id===notif.campId);
    setNotifications(prev=>prev.map(n=>n.id===notif.id?{...n,read:true}:n));
    if(target?.ownerEmail) addNotification({for:target.ownerEmail,type:"convite_recusado",campId:target?.id,campTitle:target?.title,message:`${user?.name||user?.email} recusou o convite para a mesa "${target?.title}".`});
    setNotifPanel(false);
  };

  const startUpgrade=()=>{
    const fc=camps.find(c=>c.id===camp?.id);const fc2=fc?.players.find(p=>p.char===char?.char)||char;
    if(!fc2)return;
    setUpgrade({xp:fc2.xp,skills:fc2.skills.map(s=>({...s})),origSkills:fc2.skills.map(s=>({...s})),attrs:(fc2.attributes||[]).map(a=>({...a})),origAttrs:(fc2.attributes||[]).map(a=>({...a})),charName:fc2.char});
  };
  const cancelUpgrade=()=>setUpgrade(null);
  // Bug7: basear no campo key real, não na posição do array
  const isKeyAttr=(i)=>upgrade?.attrs[i]?.key===true;
  const attrCap=(i)=>isKeyAttr(i)?5:4;
  const incSkill=(i)=>{
    if(!upgrade||upgrade.skills[i].lvl>=5)return;
    const cost=(upgrade.skills[i].lvl+1)*5;
    if(upgrade.xp<cost)return;
    if(upgrade.skills[i].lvl>0&&!upgrade.skills[i].marcada)return; // C4: must have used
    setUpgrade(u=>{const s=u.skills.map(x=>({...x}));s[i].lvl++;return{...u,xp:u.xp-cost,skills:s};});
  };
  const decSkill=(i)=>{
    if(!upgrade)return;
    const orig=upgrade.origSkills?.[i]?.lvl??0;
    if(upgrade.skills[i].lvl<=orig)return;
    const refund=upgrade.skills[i].lvl*5;
    setUpgrade(u=>{const s=u.skills.map(x=>({...x}));s[i].lvl--;return{...u,xp:u.xp+refund,skills:s};});
  };
  const incAttr=(i)=>{if(!upgrade||upgrade.xp<5||upgrade.attrs[i].max>=attrCap(i))return;setUpgrade(u=>{const a=u.attrs.map(x=>({...x}));a[i].max++;a[i].cur++;return{...u,xp:u.xp-5,attrs:a};});};
  const decAttr=(i)=>{if(!upgrade)return;const orig=Math.max(1,upgrade.origAttrs?.[i]?.max??2);if(upgrade.attrs[i].max<=orig)return;setUpgrade(u=>{const a=u.attrs.map(x=>({...x}));if(a[i].cur>u.origAttrs[i].cur)a[i].cur--;a[i].max--;return{...u,xp:u.xp+5,attrs:a};});};
  const confirmUpgrade=()=>{
    const name=upgrade?.charName||char?.char;
    const finalSkills=upgrade.skills.map((s,i)=>{
      const orig=upgrade.origSkills?.[i]?.lvl??0;
      return s.lvl>orig?{...s,marcada:false}:s;
    });
    const newStr=(upgrade.attrs.find(a=>a.k==="Força"||a.k==="Físico")?.max||4)*2;
    updCamp(c=>({...c,players:c.players.map(p=>p.char===name?{...p,skills:finalSkills,attributes:upgrade.attrs,xp:upgrade.xp,carryMax:newStr}:p)}));
    setUpgrade(null);
  };
  const nav={screen,char,camp,goTo,setChar};
  const sharedFicha={camp,char,role,upgrade,goTo,setChar,setUpgrade,setModal,liberarFicha,startUpgrade,cancelUpgrade,incSkill,decSkill,incAttr,decAttr,confirmUpgrade,updChar,CHAR0,setQuickEdit,user,isKeyAttr}; // setNc removido — FichaModal usa initialData

  // A2: editor completo de ficha VAESEN (texto + atributos + perícias)
  function VaesenEditFichaModal({char, setModal, onSave}) {
    const [d, setD] = useState({
      char:char?.char||"",aparencia:char?.aparencia||"",motivação:char?.motivação||"",
      trauma:char?.trauma||"",segredoSombrio:char?.segredoSombrio||"",
      attributes:(char?.attributes||[]).map(a=>({...a})),
      skills:(char?.skills||[]).map(s=>({...s})),
    });
    const setAttr=(i,fn)=>setD(x=>{const a=x.attributes.map(a=>({...a}));a[i]=fn(a[i]);return{...x,attributes:a};});
    const setSkill=(i,fn)=>setD(x=>{const s=x.skills.map(s=>({...s}));s[i]=fn(s[i]);return{...x,skills:s};});
    return (
      <Overlay onClose={()=>setModal(null)}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"12px 16px",borderBottom:"1px solid rgba(255,255,255,.08)"}}>
          <span style={{fontWeight:700,color:C.parch,fontSize:15}}>Editar ficha VAESEN</span>
          <button onClick={()=>setModal(null)} style={{background:"none",border:"none",color:`${C.parch}40`,cursor:"pointer",fontSize:20}}>×</button>
        </div>
        <div style={{flex:1,overflowY:"auto",padding:16,display:"flex",flexDirection:"column",gap:12}}>
          {[["char","Nome do personagem"],["aparencia","Aparência"],["motivação","Motivação"],["trauma","Trauma / Visão"],["segredoSombrio","Segredo Sombrio"]].map(([k,l])=>(
            <div key={k}>
              <label style={S.label}>{l}</label>
              {k==="char"
                ?<input value={d[k]} onChange={e=>setD(x=>({...x,[k]:e.target.value}))} style={S.input}/>
                :<textarea value={d[k]} onChange={e=>setD(x=>({...x,[k]:e.target.value}))} style={{...S.textarea,minHeight:56}}/>
              }
            </div>
          ))}
          {d.attributes.length>0&&<>
            <p style={S.label}>Atributos</p>
            {d.attributes.map((a,i)=>(
              <div key={i} style={{display:"flex",alignItems:"center",gap:8,marginBottom:6}}>
                <span style={{flex:1,fontSize:13,color:C.parch}}>{a.k}</span>
                <button onClick={()=>setAttr(i,a=>({...a,cur:Math.max(1,a.cur-1)}))} style={{...S.btnGhost,padding:"2px 8px"}}>−</button>
                <span style={{minWidth:20,textAlign:"center",fontSize:14,fontWeight:700,color:C.parch}}>{a.cur}/{a.max}</span>
                <button onClick={()=>setAttr(i,a=>({...a,cur:Math.min(a.max,a.cur+1)}))} style={{...S.btnGhost,padding:"2px 8px"}}>+</button>
                <button onClick={()=>setAttr(i,a=>({...a,max:Math.max(a.cur,a.max-1)}))} style={{...S.btnGhost,padding:"2px 8px",fontSize:10,color:C.amber}}>max−</button>
                <button onClick={()=>setAttr(i,a=>({...a,max:Math.min(5,a.max+1)}))} style={{...S.btnGhost,padding:"2px 8px",fontSize:10,color:C.amber}}>max+</button>
              </div>
            ))}
          </>}
          {d.skills.length>0&&<>
            <p style={S.label}>Perícias</p>
            {d.skills.map((s,i)=>(
              <div key={i} style={{display:"flex",alignItems:"center",gap:8,marginBottom:4}}>
                <span style={{flex:1,fontSize:12,color:`${C.parch}80`}}>{s.n}</span>
                <button onClick={()=>setSkill(i,s=>({...s,lvl:Math.max(0,s.lvl-1)}))} style={{...S.btnGhost,padding:"2px 8px"}}>−</button>
                <span style={{minWidth:16,textAlign:"center",fontSize:13,fontWeight:700,color:C.parch}}>{s.lvl}</span>
                <button onClick={()=>setSkill(i,s=>({...s,lvl:Math.min(3,s.lvl+1)}))} style={{...S.btnGhost,padding:"2px 8px"}}>+</button>
              </div>
            ))}
          </>}
        </div>
        <div style={{display:"flex",justifyContent:"flex-end",gap:10,padding:"12px 16px",borderTop:"1px solid rgba(255,255,255,.08)"}}>
          <button style={S.btnGhost} onClick={()=>setModal(null)}>Cancelar</button>
          <button style={S.btnGold} onClick={()=>onSave(d)}>✓ Salvar</button>
        </div>
      </Overlay>
    );
  }

  const modalsJSX = (<>
    {avatarModal&&user&&<AvatarPickerModal current={user.avatarId} onSelect={id=>setUser(u=>({...u,avatarId:id}))} onClose={()=>setAvatarModal(false)}/>}
    {modal==="wizard"&&<WizardModal setModal={setModal} onDone={createCamp}/>}
    {modal==="convite"&&<ConviteModal setModal={setModal} onDone={submitConvite} camp={camp}/>}
    {modal==="npc"&&<NpcModal setModal={v=>{setModal(v);if(!v)setNpcEdit(null);}} onDone={submitNpc} initial={npcEdit}/>}
    {modal==="npcFicha"&&(camp?.sistema==="vaesen"
      ?<FichaModalVaesen setModal={setModal} onDone={submitNpcFichaVaesen} camp={camp} isNpc/>
      :<FichaModal mode="create" initialData={null} setModal={setModal} onDone={submitNpcFicha} camp={camp} isNpc/>
    )}
    {modal==="ficha"&&(camp?.sistema==="vaesen"
      ?<FichaModalVaesen setModal={setModal} onDone={submitFichaVaesen} camp={camp}/>
      :<FichaModal mode="create" initialData={null} setModal={setModal} onDone={submitFicha} camp={camp}/>
    )}
    {modal==="editFicha"&&(char?.sistema==="vaesen"
      ?<VaesenEditFichaModal char={char} setModal={setModal} onSave={d=>{updChar(p=>({...p,...d}));setModal(null);showToast("Ficha atualizada");}}/>
      :<FichaModal mode="edit" initialData={char} setModal={setModal} onDone={saveEditFicha} camp={camp}/>
    )}
    {modal==="editCamp"&&<EditCampModal camp={camp} setModal={setModal} onSave={d=>{
      updCamp(c=>{
        // Remapeia nomes de atributos nas fichas existentes
        const oldAttrs=c.attrs||[];
        const newAttrs=d.attrs||[];
        const oldSkills=c.skills||[];
        const newSkills=d.skills||[];
        // Remapeia skills existentes para novos nomes, depois normaliza (adiciona skills novos com lvl:0)
        // M4: usa identidade (posição original) não índice corrente para remapear
        const remapped=c.players.map(p=>({
          ...p,
          attributes:(p.attributes||[]).map((a,i)=>({...a,k:newAttrs[i]??a.k})),
          skills:newSkills.map((newName,ni)=>{
            const oldName=oldSkills[ni];
            const existing=(p.skills||[]).find(s=>s.n===oldName);
            return existing?{...existing,n:newName}:{n:newName,lvl:0,arch:false,marcada:false};
          }),
        }));
        const newCamp={...c,...d,attrs:d.attrs,skills:d.skills,players:remapped};
        const [normalized]=normalizeCamps([newCamp]);
        return normalized;
      });
      setModal(null);
    }}/>}
    {epWizard&&<EpisodioWizard camp={camp} setModal={()=>setEpWizard(false)} onDone={data=>{
      const n=((camp?.episodes||[]).reduce((m,e)=>Math.max(m,e.n||0),0))+1;
      const title=data.title||`Sessão ${n}`;
      const when=data.when||new Date().toLocaleDateString('pt-BR');
      updCamp(c=>{
        const cenas=(data.cenas||[]).filter(c=>c.title.trim());
        // arquivos: só metadata (sem conteúdo binário — mockup)
        const arquivos=(data.arquivos||[]).map(({id,name,size,ftype})=>({id,name,size,ftype}));
        const ep={n,title,when,status:"encerrado",summary:data.summary,mood:data.mood||[],cenas,arquivos};
        const eps=[...c.episodes,ep];
        const jrnl=data.summary?[...c.journal,{id:Date.now(),title,date:when,content:data.summary,episodeN:n}]:c.journal;
        // cada cena com título vira um marco na linha do tempo
        const tl=[...c.timeline,...cenas.map((cena,i)=>({id:Date.now()*100+i,title:cena.title,description:cena.desc||`Registrado em ${title}`,date:`EP. ${n}`}))];
        const players=c.players.map(p=>{
          if(p.status!=="liberada")return p;
          const xpEarned=data.xp[p.char]??0;
          // M5: reset prideUsed; VAESEN: reset souvenir + revelacoes + defeitos
          const base={...p,xp:(p.xp||0)+xpEarned,prideUsed:false};
          if(p.sistema==="vaesen"){
            return{...base,
              souvenir:{...(p.souvenir||{}),usadoNestaSessao:false},
              revelacoes:(p.revelacoes||[]).map(r=>({...r,usadoNestaSessao:false})),
              defeitos:(p.defeitos||[]).map(df=>({...df,ativoNestaSessao:false})),
            };
          }
          return base;
        });
        // notificar jogadores com e-mail cadastrado
        players.forEach(p=>{
          if(p.status==="liberada"&&p.email){
            const xpGanho=data.xp[p.char]??0;
            addNotification({for:p.email,type:"ep_registrado",campId:c.id,campTitle:c.title,message:`"${title}" foi registrado! Você ganhou ${xpGanho} XP na mesa "${c.title}".`});
          }
        });
        return{...c,episodes:eps,journal:jrnl,timeline:tl,players};
      });
      setLastEp(title);setEpWizard(false);goTo('celebracao');
    }}/> }
    {quickEdit&&<QuickEditModal fields={quickEdit.fields} setModal={()=>setQuickEdit(null)} onSave={d=>{quickEdit.onSave(d);setQuickEdit(null);}}/> }
    {editEp&&<EditEpisodeModal episode={editEp} setModal={()=>setEditEp(null)} onSave={d=>{updCamp(c=>{
  const eps=c.episodes.map(e=>e.n===editEp.n?{...e,...d}:e);
  const hasEntry=c.journal.some(j=>j.episodeN===editEp.n);
  const jrnl=hasEntry
    ?c.journal.map(j=>j.episodeN===editEp.n?{...j,title:d.title||j.title,content:d.summary||j.content}:j)
    :d.summary?[...c.journal,{id:Date.now(),title:d.title||editEp.title,date:editEp.when||"—",content:d.summary,episodeN:editEp.n}]:c.journal;
  // Bug10: sincronizar timeline — remover marcos órfãos e atualizar títulos
  const epDateTag=`EP. ${editEp.n}`;
  const newCenaTitles=(d.cenas||[]).map(cs=>cs.title);
  const tl=(c.timeline||[]).filter(t=>{
    if(t.date!==epDateTag) return true; // outros episódios: manter
    return newCenaTitles.includes(t.title);  // manter apenas cenas que ainda existem
  });
  return{...c,episodes:eps,journal:jrnl,timeline:tl};
});setEditEp(null);}} onDelete={()=>{updCamp(c=>({...c,episodes:c.episodes.filter(e=>e.n!==editEp.n),journal:c.journal.filter(j=>j.episodeN!==editEp.n)}));setEditEp(null);}}/>}
  </>);

  const screenMap={
    login:    <Login onLogin={(u)=>{setUser(u);goTo("mesas");}}/>,
    mesas:    <Mesas camps={camps} goTo={goTo} setModal={setModal} setCamp={setCamp} setChar={setChar} deleteCampById={deleteCampById} user={user}/>,
    mesa:     <Mesa camp={camp} char={char} role={role} goTo={goTo} setChar={setChar} setUpgrade={setUpgrade} setModal={setModal} updCamp={updCamp} setEditEpisode={setEditEp} setEpWizard={setEpWizard} setNpcEdit={setNpcEdit} user={user}/>,
    ficha:    <Ficha {...sharedFicha}/>,
    celebracao:<Celebracao lastEp={lastEp} role={role} char={char} goTo={goTo} camp={camp} updCamp={updCamp}/>,
    diario:   <Diario camp={camp} goTo={goTo} role={role} updCamp={updCamp}/>,
    arquivos: <Arquivos camp={camp} role={role} updCamp={updCamp} goTo={goTo} user={user}/>,
    vinculos: <Vinculos camp={camp} goTo={goTo} setChar={setChar} role={role} char={char}/>,
    notas:          <NotasMestre camp={camp} updCamp={updCamp} goTo={goTo}/>,
    notasjogador:   <NotasJogador char={char} updChar={updChar} goTo={goTo} camp={camp}/>,
    settings:       <ContaSettings user={user} setUser={setUser} logout={logout} goTo={goTo} setAvatarModal={setAvatarModal} camps={camps}/>,
  };
  const ActiveScreen=screenMap[screen]||screenMap.mesas;

  if(screen==="login") return <div style={{background:C.nightDark,color:C.parch,minHeight:"100dvh"}}>{ActiveScreen}{modalsJSX}</div>;

  const myNotifList = user ? myNotifs(user.email) : [];
  const myUnread = user ? unreadCount(user.email) : 0;
  // A3: navega para a ficha certa ao clicar em notificação ficha_criada
  const goToFicha = (campId, charName) => {
    const targetCamp = camps.find(c=>c.id===campId);
    if(targetCamp){
      setCamp(targetCamp);
      const targetChar=(targetCamp.players||[]).find(p=>p.char===charName);
      if(targetChar)setChar(targetChar);
    }
    setNotifPanel(false);
    goTo("ficha");
  };
  const notifPanelJSX = notifPanel&&user&&<NotificationsPanel
    notifs={myNotifList}
    onClose={()=>{setNotifPanel(false);markAllRead(user.email);}}
    onAcceptInvite={acceptInvite}
    onDeclineInvite={declineInvite}
    onMarkRead={()=>markAllRead(user.email)}
    onGoTo={goTo}
    onGoToFicha={goToFicha}
  />;
  const BellBtn = ()=>(
    <button onClick={()=>setNotifPanel(p=>!p)} title="Notificações"
      style={{position:"relative",background:"none",border:"none",cursor:"pointer",color:myUnread>0?C.gold:`${C.parch}40`,fontSize:18,lineHeight:1,padding:"4px",borderRadius:6}}>
      <Ico k="bell" sz={3}/>
      {myUnread>0&&<span style={{position:"absolute",top:-2,right:-2,background:C.red,color:"#fff",borderRadius:"50%",fontSize:9,fontWeight:700,minWidth:16,height:16,display:"flex",alignItems:"center",justifyContent:"center",lineHeight:1,padding:"0 3px"}}>{myUnread>9?"9+":myUnread}</span>}
    </button>
  );

  const PI=(k,sz=3)=><Ico k={k} sz={sz}/>;
  const bottomTabs=camp?[
    {id:"mesa",   icon:PI("mesa"),     label:"Mesa"},
    ...(role==="jogador"?[{id:"ficha", icon:PI("ficha"),   label:"Minha Ficha"}]:[]),
    {id:"diario", icon:PI("diario"),   label:"Diário"},
    {id:"vinculos",icon:PI("vinculos"),label:"Vínculos"},
    {id:"arquivos",icon:PI("arquivos"),label:"Arquivos"},
    ...(role==="mestre"?[{id:"notas",icon:PI("notas"),label:"Notas"}]:[{id:"notasjogador",icon:PI("notas"),label:"Notas"}]),
  ]:[{id:"mesas",icon:PI("mesas"),label:"Mesas"}];

  if(mobile) return (
    <div style={{background:C.nightDark,color:C.parch,minHeight:"100dvh",display:"flex",flexDirection:"column"}}>
      <div style={{background:C.night,borderBottom:"1px solid rgba(255,255,255,.08)",padding:"12px 16px",display:"flex",alignItems:"center",justifyContent:"space-between",flexShrink:0,paddingTop:"max(12px,env(safe-area-inset-top))"}}>
        <Logo variant={1} size={44}/>
        <div style={{display:"flex",alignItems:"center",gap:4}}>
          <BellBtn/>
          <button onClick={()=>goTo("settings")} title="Configurações" style={{background:"none",border:"none",color:`${C.parch}40`,cursor:"pointer",padding:"4px",borderRadius:6,display:"flex",alignItems:"center"}}><Ico k="gear" sz={3}/></button>
          <button onClick={()=>setDrawer(d=>!d)} style={{background:"none",border:"none",color:C.parch,cursor:"pointer",padding:"4px 6px",display:"flex",alignItems:"center"}}><Ico k="menu_" sz={3}/></button>
        </div>
      </div>
      {drawer&&<div onClick={()=>setDrawer(false)} style={{position:"fixed",inset:0,background:"rgba(0,0,0,.6)",zIndex:40}}>
        <div onClick={e=>e.stopPropagation()} style={{position:"absolute",top:0,right:0,bottom:0,width:260,background:C.night,display:"flex",flexDirection:"column",boxShadow:"-4px 0 24px rgba(0,0,0,.5)"}}>
          <div style={{padding:"10px 12px 8px 6px",borderBottom:"1px solid rgba(255,255,255,.08)",paddingTop:"max(10px,env(safe-area-inset-top))"}}><Logo variant={3} style={{width:"100%",height:"auto"}}/></div>
          <div style={{flex:1,overflowY:"auto",padding:"12px"}}>
            <div style={{marginBottom:16}}>
              {camp&&<div style={{marginBottom:12,padding:"6px 10px",background:role==="mestre"?`${C.gold}10`:`rgba(100,140,220,.12)`,border:`1px solid ${role==="mestre"?`${C.gold}25`:"rgba(100,140,220,.3)"}`,borderRadius:8}}>
                <p style={{fontSize:10,fontWeight:700,textTransform:"uppercase",letterSpacing:"0.1em",color:role==="mestre"?C.gold:"#90b0f0",margin:"0 0 1px",display:"flex",alignItems:"center",gap:4}}><Ico k={role==="mestre"?"shield":"gamepad"} sz={2}/> {role==="mestre"?"Mestre de mesa":"Jogador"}</p>
                <p style={{fontSize:11,color:`${C.parch}50`,margin:0,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{camp.title}</p>
              </div>}
              {user&&(
                <div style={{marginTop:12,paddingTop:12,borderTop:"1px solid rgba(255,255,255,.06)",display:"flex",alignItems:"center",gap:8,cursor:"pointer"}} onClick={()=>{goTo("settings");setDrawer(false);}}>
                  <div style={{width:38,height:38,borderRadius:"50%",background:`${C.gold}20`,border:`1.5px solid ${C.gold}40`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:14,fontWeight:700,color:C.gold,flexShrink:0,position:"relative",overflow:user?.avatarId!=null?"hidden":"visible"}}>
                    {user?.avatarId!=null
                      ? AVATARS[user.avatarId]?.render(38)
                      : user.name.charAt(0).toUpperCase()}
                  </div>
                  <div style={{flex:1,minWidth:0}}>
                    <p style={{fontSize:12,fontWeight:600,color:C.parch,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{user.name}</p>
                    <p style={{fontSize:9,color:`${C.parch}25`,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>Configurações</p>
                  </div>
                  <span style={{color:`${C.parch}30`,fontSize:14}}>›</span>
                </div>
              )}
            </div>
            <div style={{borderTop:"1px solid rgba(255,255,255,.06)",paddingTop:12}}>
              <NavBtn label="Minhas mesas" icon={<Ico k="mesas" sz={2}/>} id="mesas" {...nav} goTo={s=>{goTo(s);setDrawer(false);}}/>
              {camp&&<><div style={{padding:"12px 12px 4px",fontSize:10,fontWeight:700,textTransform:"uppercase",letterSpacing:"0.12em",color:`${C.gold}50`,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{camp.title}</div>
                {[{id:"mesa",l:"Mesa",i:<Ico k="mesa" sz={2}/>},{id:"diario",l:"Diário",i:<Ico k="diario" sz={2}/>},{id:"vinculos",l:"Vínculos",i:<Ico k="vinculos" sz={2}/>},{id:"arquivos",l:"Arquivos",i:<Ico k="arquivos" sz={2}/>}].map(t=><NavBtn key={t.id} label={t.l} icon={t.i} id={t.id} {...nav} goTo={s=>{goTo(s);setDrawer(false);}}/>)}
                {role==="jogador"&&<NavBtn label="Minha Ficha" icon={<Ico k="ficha" sz={2}/>} id="ficha" {...nav} goTo={s=>{const mine=(camp?.players||[]).find(p=>p.email===user?.email||p.name==="Você");if(mine){setChar(mine);setUpgrade(null);}goTo(s);setDrawer(false);}}/>}
                {role==="mestre"&&<><div style={{margin:"8px 4px 4px",borderTop:"1px solid rgba(255,255,255,.07)",paddingTop:8}}><span style={{fontSize:9,fontWeight:700,textTransform:"uppercase",letterSpacing:"0.12em",color:`${C.arcane}60`,paddingLeft:12}}>Mestre</span></div><NavBtn label="Notas" icon={<Ico k="notas" sz={2}/>} id="notas" {...nav} goTo={s=>{goTo(s);setDrawer(false);}}/></>}
                {role==="jogador"&&<NavBtn label="Minhas Notas" icon={<Ico k="notas" sz={2}/>} id="notasjogador" {...nav} goTo={s=>{goTo(s);setDrawer(false);}}/>}
              </>}
            </div>
          </div>
        </div>
      </div>}
      <div style={{flex:1,overflowY:"auto",paddingBottom:56}}>{ActiveScreen}</div>
      <div style={{position:"fixed",bottom:0,left:0,right:0,background:C.night,borderTop:"1px solid rgba(255,255,255,.08)",display:"flex",paddingBottom:"env(safe-area-inset-bottom)",zIndex:30}}>
        {(()=>{
          const activeTab=screen==="celebracao"?"diario":screen;
          const goFicha=()=>{
            if(camp&&role==="jogador"){
              const mine=(camp.players||[]).find(p=>p.email===user?.email||p.name==="Você");
              if(mine){setChar(mine);setUpgrade(null);}
            }
            goTo("ficha");
          };
          return bottomTabs.map(t=><button key={t.id}
            onClick={()=>t.id==="ficha"?goFicha():goTo(t.id)}
            style={{flex:1,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:3,padding:"8px 4px",border:"none",cursor:"pointer",background:"none",color:activeTab===t.id?C.gold:`${C.parch}50`}}>
            <span style={{opacity:activeTab===t.id?1:0.45,transition:"opacity .15s",transform:activeTab===t.id?"scale(1.1)":"scale(1)",display:"block"}}>{t.icon}</span>
            <span style={{fontSize:9,fontWeight:700,fontFamily:"'Silkscreen',monospace",letterSpacing:"0.05em"}}>{t.label}</span>
          </button>);
        })()}
      </div>
      {modalsJSX}
      {notifPanelJSX}
      <ToastContainer/>
    </div>
  );

  return (
    <div style={{background:C.nightDark,color:C.parch,height:"100dvh",overflow:"hidden",display:"flex",flexDirection:"row"}}>
      <aside style={{width:220,minWidth:220,background:C.night,borderRight:"1px solid rgba(255,255,255,.08)",display:"flex",flexDirection:"column",flexShrink:0}}>
        <div style={{padding:"10px 12px 8px 6px",borderBottom:"1px solid rgba(255,255,255,.08)"}}><Logo variant={3} style={{width:"100%",height:"auto"}}/></div>
        <nav style={{flex:1,overflowY:"auto",padding:"10px"}}>
          <NavBtn label="Minhas mesas" icon={<Ico k="mesas" sz={2}/>} id="mesas" {...nav}/>
          {camp&&<><div style={{padding:"14px 12px 6px",fontSize:10,fontWeight:700,textTransform:"uppercase",letterSpacing:"0.12em",color:`${C.gold}50`,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{camp.title}</div>
            <NavBtn label="Mesa" icon={<Ico k="mesa" sz={2}/>} id="mesa" {...nav}/>
            {role==="jogador"&&<NavBtn label="Minha Ficha" icon={<Ico k="ficha" sz={2}/>} id="ficha" {...nav} goTo={s=>{const mine=(camp?.players||[]).find(p=>p.email===user?.email||p.name==="Você");if(mine){setChar(mine);setUpgrade(null);}goTo(s);}}/>}
            <NavBtn label="Diário" icon={<Ico k="diario" sz={2}/>} id="diario" {...nav}/>
            <NavBtn label="Vínculos" icon={<Ico k="vinculos" sz={2}/>} id="vinculos" {...nav}/>
            <NavBtn label="Arquivos" icon={<Ico k="arquivos" sz={2}/>} id="arquivos" {...nav}/>
            {role==="mestre"&&<><div style={{margin:"8px 4px 4px",borderTop:"1px solid rgba(255,255,255,.07)",paddingTop:8}}><span style={{fontSize:9,fontWeight:700,textTransform:"uppercase",letterSpacing:"0.12em",color:`${C.arcane}60`,paddingLeft:4}}>Mestre</span></div><NavBtn label="Notas" icon={<Ico k="notas" sz={2}/>} id="notas" {...nav}/></>}
            {role==="jogador"&&<NavBtn label="Minhas Notas" icon={<Ico k="notas" sz={2}/>} id="notasjogador" {...nav}/>}
          </>}
        </nav>
        <div style={{borderTop:"1px solid rgba(255,255,255,.08)",padding:"12px",display:"flex",flexDirection:"column",gap:10}}>
          {camp&&<div style={{padding:"6px 10px",background:role==="mestre"?`${C.gold}10`:`rgba(100,140,220,.12)`,border:`1px solid ${role==="mestre"?`${C.gold}25`:"rgba(100,140,220,.3)"}`,borderRadius:8}}>
            <p style={{fontSize:10,fontWeight:700,textTransform:"uppercase",letterSpacing:"0.08em",color:role==="mestre"?C.gold:"#90b0f0",margin:0,display:"flex",alignItems:"center",gap:4}}><Ico k={role==="mestre"?"shield":"gamepad"} sz={2}/> {role==="mestre"?"Mestre":"Jogador"} · {camp.title}</p>
          </div>}
          {user&&(
            <div style={{marginTop:4,paddingTop:10,borderTop:"1px solid rgba(255,255,255,.06)",display:"flex",alignItems:"center",gap:8}}>
              <div onClick={()=>setAvatarModal(true)} title="Alterar avatar" style={{width:32,height:32,borderRadius:"50%",background:`${C.gold}20`,border:`1.5px solid ${C.gold}40`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:12,fontWeight:700,color:C.gold,flexShrink:0,cursor:"pointer",position:"relative",overflow:user?.avatarId!=null?"hidden":"visible"}}>
                {user?.avatarId!=null
                  ? AVATARS[user.avatarId]?.render(32)
                  : user.name.charAt(0).toUpperCase()}
              </div>
              <span title={user.name} style={{flex:1,minWidth:0,fontSize:12,fontWeight:600,color:C.parch,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",cursor:"default"}}>
                {user.name.split(" ")[0]}
              </span>
              <BellBtn/>
              <button onClick={()=>goTo("settings")} title="Configurações" style={{background:"none",border:"none",color:`${C.parch}30`,cursor:"pointer",padding:"4px",borderRadius:6,display:"flex",alignItems:"center"}} onMouseEnter={e=>e.currentTarget.style.color=C.parch} onMouseLeave={e=>e.currentTarget.style.color=`${C.parch}30`}><Ico k="gear" sz={3}/></button>
              <button onClick={logout} title="Sair" style={{background:"none",border:"none",color:`${C.parch}30`,cursor:"pointer",fontSize:14,padding:"4px",borderRadius:6}} onMouseEnter={e=>e.currentTarget.style.color=C.red} onMouseLeave={e=>e.currentTarget.style.color=`${C.parch}30`}>⏏</button>
            </div>
          )}
        </div>
      </aside>
      <div style={{flex:1,overflowY:"auto",background:C.nightDark}}>{ActiveScreen}</div>
      {modalsJSX}
      {notifPanelJSX}
      <ToastContainer/>
    </div>
  );
}