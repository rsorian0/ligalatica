import { useState } from "react";
import { C, S } from "../../constants/theme.js";
import { Ico } from "../ui/Ico.jsx";

export function ConviteModal({setModal,onDone,camp}) {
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
