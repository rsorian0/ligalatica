import { useState } from "react";
import { C, S } from "../../constants/theme.js";

export function NpcModal({setModal,onDone,initial=null}) {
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
