import { useState } from "react";
import { sb } from '../../lib/supabase.js';
import { C } from '../../constants/theme.js';
import { showToast } from '../ui/Toast.jsx';
import { Overlay } from '../ui/Overlay.jsx';

export function ResetPasswordModal({ onClose }) {
  const [pw,   setPw]   = useState("");
  const [pw2,  setPw2]  = useState("");
  const [busy, setBusy] = useState(false);

  const inp = {
    width:"100%", boxSizing:"border-box",
    padding:"10px 14px", borderRadius:8,
    border:`1px solid ${C.gold}30`,
    background:"rgba(255,255,255,0.04)",
    color:C.parch, fontSize:15,
    fontFamily:"Georgia,serif", outline:"none",
    marginBottom:12,
  };

  async function handleSubmit(e){
    e.preventDefault();
    if(pw.length < 6){ showToast("Mínimo 6 caracteres"); return; }
    if(pw !== pw2){ showToast("As senhas não coincidem"); return; }
    setBusy(true);
    const { error } = await sb.auth.updateUser({ password: pw });
    setBusy(false);
    if(error){ showToast("Erro: " + error.message); return; }
    showToast("Senha atualizada com sucesso!");
    onClose();
  }

  return (
    <Overlay onClick={()=>{}}>
      <div onClick={e=>e.stopPropagation()} style={{
        background:"#13111f",
        border:`1px solid ${C.gold}30`,
        borderRadius:16, padding:"36px 32px",
        width:"100%", maxWidth:400,
        boxSizing:"border-box",
      }}>
        <h2 style={{margin:"0 0 6px",fontSize:22,fontWeight:700,color:C.parch,fontFamily:"Georgia,serif"}}>
          Nova senha
        </h2>
        <p style={{margin:"0 0 24px",fontSize:13,color:`${C.parch}60`,fontFamily:"Georgia,serif"}}>
          Escolha uma senha segura para sua conta.
        </p>

        <form onSubmit={handleSubmit}>
          <input
            style={inp} type="password"
            placeholder="Nova senha" value={pw}
            onChange={e=>setPw(e.target.value)}
            autoFocus
          />
          <input
            style={inp} type="password"
            placeholder="Confirmar senha" value={pw2}
            onChange={e=>setPw2(e.target.value)}
          />
          <button type="submit" disabled={busy} style={{
            width:"100%", padding:"13px 0",
            background:C.gold, color:"#0a0917",
            border:"none", borderRadius:10,
            fontWeight:700, fontSize:15,
            fontFamily:"Georgia,serif",
            cursor:busy?"not-allowed":"pointer",
            opacity:busy?0.7:1,
          }}>
            {busy ? "Salvando…" : "Salvar senha →"}
          </button>
        </form>
      </div>
    </Overlay>
  );
}
