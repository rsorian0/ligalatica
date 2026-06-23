import { useState } from "react";
import { C, S } from "../../constants/theme.js";
import { Overlay } from "../ui/Overlay.jsx";

export function EditCampModal({camp,setModal,onSave}) {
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
        <textarea style={{...S.textarea,height:60,marginBottom:2}} maxLength={300} value={draft.desc} onChange={e=>setDraft(d=>({...d,desc:e.target.value}))} placeholder="Ficção científica islâmica..."/>
        <p style={{fontSize:11,color:`${C.parch}${draft.desc.length>270?"90":"30"}`,textAlign:"right",marginBottom:12}}>{draft.desc.length}/300</p>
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
