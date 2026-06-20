import { useState } from "react";
import { C, S } from "../../constants/theme.js";
import { Ico } from "./Ico.jsx";
import { showToast } from "./Toast.jsx";

export function InlineField({label,value,onSave,multiline=false,style={},placeholder,saveLabel="Salvo"}) {
  const [editing,setEditing] = useState(false);
  const [draft,setDraft] = useState(value||"");
  const save = () => { setEditing(false); if(draft===(value||"")) return; onSave(draft); showToast(saveLabel); };
  if(editing) return (
    <div style={{...style}}>
      {label&&<p style={S.label}>{label}</p>}
      {multiline
        ? <textarea value={draft} onChange={e=>setDraft(e.target.value)} onBlur={save} style={{...S.textarea,minHeight:72}} autoFocus/>
        : <input value={draft} onChange={e=>setDraft(e.target.value)} onBlur={save} style={S.input} autoFocus onKeyDown={e=>{if(e.key==="Enter")save();if(e.key==="Escape")setEditing(false);}}/>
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
