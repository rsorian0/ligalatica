import { useState } from "react";
import { C, S } from "../../constants/theme.js";
import { MESA_CATS, SISTEMAS } from "../../constants/sistemas.js";
import { WIZ0 } from "../../constants/vaesen.js";
import { Ico } from "../ui/Ico.jsx";
import { Overlay, ModalBar } from "../ui/Overlay.jsx";

export function WizardModal({ setModal, onDone }) {
  const [d, setD] = useState(() => ({ ...WIZ0, step: 1 }));
  const isVaesen = d.sistema === "vaesen";
  const totalSteps = isVaesen ? 2 : 8;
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
      <textarea style={{...S.textarea,height:64}} placeholder="Ficção científica islâmica..." maxLength={300} value={d.desc} onChange={e=>setD(x=>({...x,desc:e.target.value}))}/>
      <p style={{fontSize:11,color:`${C.parch}${(d.desc||"").length>270?"90":"30"}`,textAlign:"right",marginTop:2}}>{(d.desc||"").length}/300</p>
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
            <input value={s} onChange={e=>setD(x=>{const sk=[...x.skills];sk[i]=e.target.value;return{...x,skills:sk};})} style={{flex:1,background:"transparent",border:"none",color:C.parch,fontSize:14,outline:"none",fontFamily:"'Courier Prime',Georgia,serif"}}/>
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
