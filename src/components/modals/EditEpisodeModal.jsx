import { useState } from "react";
import { C, S } from "../../constants/theme.js";
import { Ico } from "../ui/Ico.jsx";
import { Overlay } from "../ui/Overlay.jsx";

export function EditEpisodeModal({episode,setModal,onSave,onDelete}) {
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
