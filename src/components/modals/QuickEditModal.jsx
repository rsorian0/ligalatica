import { useState } from "react";
import { C, S } from "../../constants/theme.js";
import { Overlay } from "../ui/Overlay.jsx";
import { showToast } from "../ui/Toast.jsx";

export function QuickEditModal({fields,setModal,onSave}) {
  const init=Object.fromEntries(fields.map(f=>[f.key,f.value||""]));
  const [d,setD]=useState(init);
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
