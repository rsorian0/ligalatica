import { useState } from "react";
import { C, S, BF } from "../../constants/theme.js";
import { Ico } from "../ui/Ico.jsx";
import { Logo } from "../ui/Logo.jsx";
import { showToast } from "../ui/Toast.jsx";
import { sb, hasSb } from "../../lib/supabase.js";
import { subscribePush } from "../../lib/push.js";
import { AVATARS } from "../modals/AvatarPickerModal.jsx";

// ── Settings ─────────────────────────────────────────────────────────────────
export default function ContaSettings({user, setUser, logout, goTo, setAvatarModal, camps, onClearData}) {
  const [editingName, setEditingName] = useState(false);
  const [nameDraft,   setNameDraft]   = useState(user?.name||"");
  if(!user) return null;

  const mestreCamps  = (camps||[]).filter(c=>c.ownerEmail===user.email);
  const jogadorCamps = (camps||[]).filter(c=>c.ownerEmail!==user.email&&(c.players||[]).some(p=>p.email===user.email));
  const totalEps     = [...mestreCamps,...jogadorCamps].reduce((s,c)=>s+(c.episodes||[]).filter(e=>e.status==="encerrado").length,0);
  const totalXp      = jogadorCamps.reduce((s,c)=>s+((c.players||[]).find(p=>p.email===user.email)?.xp||0),0);

  const avatarEl = user.avatarId!=null
    ? <div style={{width:72,height:72,borderRadius:"50%",overflow:"hidden",border:`2.5px solid ${C.gold}`,flexShrink:0}}>{AVATARS[user.avatarId]?.render(72)}</div>
    : <div style={{width:72,height:72,borderRadius:"50%",background:`${C.gold}20`,border:`2.5px solid ${C.gold}40`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:28,fontWeight:700,color:C.gold,flexShrink:0}}>{user.name.charAt(0).toUpperCase()}</div>;

  return (
    <div style={{maxWidth:560,margin:"0 auto",padding:"28px 20px 48px"}}>
      <button onClick={()=>goTo("mesas")} style={{background:"none",border:"none",color:`${C.parch}40`,cursor:"pointer",fontSize:12,padding:0,marginBottom:16}}>← Voltar</button>
      <p style={S.eyebrow}>Conta</p>
      <h1 style={{fontSize:22,fontWeight:700,color:C.parch,margin:"3px 0 24px"}}>Configurações</h1>

      {/* ── Perfil ─────────────────────────────────── */}
      <div style={{...S.card,padding:"18px 16px",marginBottom:14}}>
        <p style={{...S.label,marginBottom:14,display:"flex",alignItems:"center",gap:4}}><Ico k="person" sz={2}/> Perfil</p>
        <div style={{display:"flex",alignItems:"center",gap:16,marginBottom:18}}>
          <div style={{position:"relative",flexShrink:0,cursor:"pointer"}} onClick={()=>setAvatarModal(true)} title="Alterar avatar">
            {avatarEl}
            <div style={{position:"absolute",bottom:0,right:0,width:22,height:22,borderRadius:"50%",background:C.nightDark,border:`1.5px solid ${C.gold}50`,display:"flex",alignItems:"center",justifyContent:"center"}}>
              <Ico k="camera" sz={2}/>
            </div>
          </div>
          <div style={{flex:1,minWidth:0}}>
            <p style={{fontSize:11,color:`${C.parch}40`,marginBottom:4}}>Clique no avatar para alterar</p>
            <p style={{fontSize:13,fontWeight:600,color:C.parch,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{user.name}</p>
            <p style={{fontSize:11,color:`${C.parch}40`,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{user.email}</p>
          </div>
        </div>
        {/* Nome */}
        <div style={{borderTop:"1px solid rgba(255,255,255,.06)",paddingTop:14}}>
          <p style={{...S.label,marginBottom:6}}>Nome de exibição</p>
          {editingName
            ? <div>
                <input style={{...S.input,marginBottom:8}} value={nameDraft} onChange={e=>setNameDraft(e.target.value)} autoFocus onKeyDown={e=>{if(e.key==="Enter"){setUser(u=>({...u,name:nameDraft.trim()||u.name}));setEditingName(false);}if(e.key==="Escape")setEditingName(false);}}/>
                <div style={{display:"flex",gap:8}}>
                  <button onClick={()=>{if(nameDraft.trim()){const n=nameDraft.trim();setUser(u=>({...u,name:n}));showToast("Nome atualizado");if(hasSb&&sb&&user?.id)sb.from('profiles').update({name:n}).eq('id',user.id).catch(()=>{});}setEditingName(false);}} style={{...S.btnGreen,padding:"6px 14px",fontSize:12}}>✓ Salvar</button>
                  <button onClick={()=>setEditingName(false)} style={{...S.btnGhost,padding:"6px 14px",fontSize:12}}>Cancelar</button>
                </div>
              </div>
            : <div style={{display:"flex",alignItems:"center",gap:8}}>
                <span style={{fontSize:14,color:C.parch,flex:1}}>{user.name}</span>
                <button onClick={()=>{setNameDraft(user.name);setEditingName(true);}} style={{...S.btnGhost,padding:"5px 12px",fontSize:12,display:"inline-flex",alignItems:"center",gap:4}}><Ico k="pen" sz={2}/> Editar</button>
              </div>
          }
        </div>
        {/* E-mail (read-only) */}
        <div style={{borderTop:"1px solid rgba(255,255,255,.06)",paddingTop:14,marginTop:14}}>
          <p style={{...S.label,marginBottom:6}}>E-mail</p>
          <p style={{fontSize:14,color:`${C.parch}60`}}>{user.email}</p>
          <p style={{fontSize:11,color:`${C.parch}25`,marginTop:3}}>O e-mail não pode ser alterado nesta versão.</p>
        </div>
      </div>

      {/* ── Estatísticas ───────────────────────────── */}
      <div style={{...S.card,padding:"18px 16px",marginBottom:14}}>
        <p style={{...S.label,marginBottom:14,display:"flex",alignItems:"center",gap:4}}><Ico k="trophy" sz={2}/> Resumo</p>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10}}>
          {[
            {label:"Mesas como mestre",value:mestreCamps.length,icon:"shield"},
            {label:"Mesas como jogador",value:jogadorCamps.length,icon:"gamepad"},
            {label:"Episódios encerrados",value:totalEps,icon:"book"},
            {label:"XP acumulado",value:totalXp,icon:"sparkle"},
          ].map(({label,value,icon})=>(
            <div key={label} style={{background:"rgba(255,255,255,.03)",borderRadius:12,padding:"12px 14px",border:"1px solid rgba(255,255,255,.06)"}}>
              <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:6}}><Ico k={icon} sz={2}/><span style={{fontSize:10,color:`${C.parch}40`,fontWeight:600,textTransform:"uppercase",letterSpacing:"0.08em"}}>{label}</span></div>
              <p style={{fontSize:26,fontWeight:900,color:C.parch,lineHeight:1}}>{value}</p>
            </div>
          ))}
        </div>
      </div>

      {/* ── Dados e cache ──────────────────────────── */}
      {onClearData&&<div style={{...S.card,padding:"18px 16px",marginBottom:14}}>
        <p style={{...S.label,marginBottom:14,display:"flex",alignItems:"center",gap:4}}><Ico k="folder_" sz={2}/> Dados locais</p>
        <button onClick={async()=>{await onClearData();showToast("Cache limpo e dados sincronizados","success");}} style={{width:"100%",padding:"10px 16px",background:"rgba(255,255,255,.04)",border:"1px solid rgba(255,255,255,.12)",borderRadius:12,color:`${C.parch}70`,cursor:"pointer",fontSize:13,fontWeight:600,display:"flex",alignItems:"center",justifyContent:"center",gap:8}}>
          <Ico k="refresh" sz={2}/> Limpar cache e sincronizar
        </button>
        <p style={{fontSize:11,color:`${C.parch}25`,marginTop:8,textAlign:"center"}}>Remove dados locais e recarrega tudo do servidor. Use após problemas de sincronização.</p>
      </div>}

      {/* ── Conta ──────────────────────────────────── */}
      <div style={{...S.card,padding:"18px 16px"}}>
        <p style={{...S.label,marginBottom:14,display:"flex",alignItems:"center",gap:4}}><Ico k="lock" sz={2}/> Conta</p>
        <button onClick={logout} style={{width:"100%",padding:"12px 16px",background:`${C.red}12`,border:`1px solid ${C.red}30`,borderRadius:12,color:C.red,cursor:"pointer",fontSize:14,fontWeight:700,display:"flex",alignItems:"center",justifyContent:"center",gap:8}}>
          <Ico k="warn" sz={3}/> Sair da conta
        </button>
        <p style={{fontSize:11,color:`${C.parch}25`,marginTop:10,textAlign:"center"}}>Você voltará para a tela de login.</p>
      </div>
    </div>
  );
}


