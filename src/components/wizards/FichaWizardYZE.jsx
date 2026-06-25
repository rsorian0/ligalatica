import { useState } from "react";
import { C, S } from "../../constants/theme.js";
import { CHAR0, WIZ0 } from "../../constants/vaesen.js";
import { Ico } from "../ui/Ico.jsx";
import { Overlay, ModalBar } from "../ui/Overlay.jsx";

export function FichaModal({ mode, initialData, setModal, onDone, camp, isNpc=false }) {
  const total = mode==='edit' ? 4 : 5; // S3: add specialty step
  const initData = mode==='edit' ? {...initialData} : {...CHAR0};
  // Pre-populate attributes/skills for distribution step
  if(mode!=='edit' && camp) {
    // Fallback para camps criados sem attrs/skills (ex: seed de CI ou campanha antiga).
    // WIZ0 tem os defaults canônicos do sistema YZE: attrs, skills, attrBudget, skillBudget.
    const campAttrs = camp.attrs?.length ? camp.attrs : WIZ0.attrs;
    const campSkills = camp.skills?.length ? camp.skills : WIZ0.skills;
    const campAttrBudget = camp.attrBudget ?? WIZ0.attrBudget;
    const campSkillBudget = camp.skillBudget ?? WIZ0.skillBudget;
    // NPC: sem limite de pontos — mestre define livremente
    initData._attrs = campAttrs.map((k,i)=>({k,cur:2,max:isNpc?20:(i===0?5:4),key:i===0}));
    initData._skills = campSkills.map(n=>({n,lvl:0,arch:false,marcada:false}));
    initData._attrLeft = isNpc ? Infinity : Math.max(0, campAttrBudget - (campAttrs.length * 2));
    initData._skillLeft = isNpc ? Infinity : campSkillBudget;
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
        {d.step===4&&mode!=='edit'&&<FichaStep3Dist d={d} setD={setD} isNpc={isNpc}/>}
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
function FichaStep3Dist({d,setD,isNpc=false}) {
  const attrLeft = d._attrLeft??0;
  const skillLeft = d._skillLeft??0;
  const fmt = v => v===Infinity ? '∞' : v; // exibe ∞ para NPC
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
    if(!isNpc && !s.arch && archCount>=3) return; // max 3 archetype skills (jogador)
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
    const cap = isNpc ? 5 : (s.arch ? 3 : 1); // NPC: todas as perícias até 5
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
      <p style={{fontSize:12,color:`${C.parch}50`,marginBottom:14}}>{isNpc?"NPC livre — sem limite de pontos":("Atrib. chave: máx 5 · Perícias de arquétipo: máx 3 · Outras perícias: máx 1")}</p>

      {/* Contador de pontos */}
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:16}}>
        {[["Atributos",attrLeft,C.gold],["Perícias",skillLeft,C.emerald]].map(([l,v,col])=>(
          <div key={l} style={{...S.card,padding:"10px 14px",textAlign:"center"}}>
            <p style={{fontSize:10,color:`${C.parch}40`,textTransform:"uppercase",letterSpacing:"0.08em"}}>{l} restantes</p>
            <p style={{fontSize:28,fontWeight:900,color:(!isNpc&&v<=0)?C.red:col,lineHeight:1.2}}>{fmt(v)}</p>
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
        {!isNpc&&<span style={{fontSize:10,color:archCount>=3?C.gold:`${C.parch}40`}}>★ Arquétipo: {archCount}/3</span>}
      </div>
      <p style={{fontSize:11,color:`${C.parch}35`,marginBottom:8}}>{isNpc?"Clique ★ para destacar perícias principais do NPC (opcional). Todas as perícias vão até lvl 5.":"Clique ★ para marcar perícias do seu arquétipo (máx 3 · lvl 3). As demais ficam limitadas a lvl 1."}</p>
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

