import { useState } from "react";
import { C, S } from "../../constants/theme.js";
import { VAESEN_ATTRS, VAESEN_SKILLS, VAESEN_SKILL_ATTRS } from "../../constants/vaesen.js";
import { Ico } from "../ui/Ico.jsx";
import { Overlay, ModalBar } from "../ui/Overlay.jsx";
// ── VAESEN ──────────────────────────────────────────────────────────────────
export const VAESEN_ARCHETYPES = [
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
export const VAESEN_AGE = [
  {v:"jovem",      l:"Jovem",       sub:"17–25 anos",  attrBudget:15, skillBudget:10},
  {v:"meia-idade", l:"Meia-idade",  sub:"26–50 anos",  attrBudget:14, skillBudget:12},
  {v:"idoso",      l:"Idoso",       sub:"51+ anos",    attrBudget:13, skillBudget:14},
];

export function FichaModalVaesen({setModal, onDone, camp, isNpc=false}) {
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
