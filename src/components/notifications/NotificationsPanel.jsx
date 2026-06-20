import { C, S } from "../../constants/theme.js";
import { Ico } from "../ui/Ico.jsx";

export const NOTIF_META={
  convite:           {icon:"env",     bg:"rgba(127,119,221,.18)", accent:"#7F77DD"},
  ficha_criada:      {icon:"chip",    bg:"rgba(55,138,221,.18)",  accent:"#378ADD"},
  ficha_aprovada:    {icon:"shield",  bg:"rgba(99,153,34,.18)",   accent:"#639922"},
  ep_registrado:     {icon:"star",    bg:"rgba(186,117,23,.18)",  accent:"#BA7517"},
  convite_aceito:    {icon:"sparkle", bg:"rgba(99,153,34,.18)",   accent:"#639922"},
  convite_recusado:  {icon:"xmark",   bg:"rgba(226,75,74,.18)",   accent:"#E24B4A"},
  convite_cancelado: {icon:"xmark",   bg:"rgba(226,75,74,.18)",   accent:"#E24B4A"},
  ficha_atualizada:  {icon:"pen",     bg:"rgba(55,138,221,.18)",  accent:"#378ADD"},
  ficha_evoluida:    {icon:"sparkle", bg:"rgba(186,117,23,.18)",  accent:"#BA7517"},
};
export function NotificationsPanel({notifs,onClose,onAcceptInvite,onDeclineInvite,onMarkRead,onClearRead,onGoTo,onGoToFicha,onGoToCamp}) {
  const unread=notifs.filter(n=>!n.read).length;
  const hasRead=notifs.some(n=>n.read);
  return (
    <div style={{position:"fixed",inset:0,zIndex:300,display:"flex",justifyContent:"flex-end"}} onClick={onClose}>
      <div onClick={e=>e.stopPropagation()} style={{width:"100%",maxWidth:380,background:C.nightDark,height:"100%",display:"flex",flexDirection:"column",boxShadow:"-4px 0 40px rgba(0,0,0,.7)",borderLeft:`1px solid rgba(255,255,255,.08)`}}>
        <div style={{padding:"20px 20px 14px",borderBottom:"1px solid rgba(255,255,255,.08)",display:"flex",alignItems:"center",justifyContent:"space-between",flexShrink:0}}>
          <div>
            <h2 style={{fontSize:16,fontWeight:700,color:C.parch,margin:0}}>Notificações</h2>
            {unread>0
              ?<p style={{fontSize:11,color:C.amber,marginTop:2,fontWeight:600}}>{unread} nova{unread>1?"s":""}</p>
              :<p style={{fontSize:11,color:`${C.parch}30`,marginTop:2}}>Tudo em dia</p>
            }
          </div>
          <div style={{display:"flex",gap:8,alignItems:"center"}}>
            {unread>0&&<button onClick={onMarkRead} style={{...S.btnGhost,padding:"4px 10px",fontSize:11}}>Marcar todas</button>}
            {hasRead&&unread===0&&onClearRead&&<button onClick={onClearRead} style={{...S.btnGhost,padding:"4px 10px",fontSize:11,color:`${C.parch}50`}}>Limpar</button>}
            <button onClick={onClose} style={{background:"none",border:"none",color:`${C.parch}40`,cursor:"pointer",fontSize:20,lineHeight:1,padding:4}}>✕</button>
          </div>
        </div>
        <div style={{flex:1,overflowY:"auto",padding:"12px 14px",display:"flex",flexDirection:"column",gap:8}}>
          {notifs.length===0&&(
            <div style={{textAlign:"center",padding:"48px 20px"}}>
              <div style={{display:"flex",justifyContent:"center",marginBottom:10}}><Ico k="bell" sz={5}/></div>
              <p style={{fontSize:13,color:`${C.parch}30`}}>Sem notificações por enquanto.</p>
            </div>
          )}
          {[...notifs].reverse().map(n=>{
            const m=NOTIF_META[n.type]||{icon:"bell",bg:`rgba(255,255,255,.06)`,accent:C.gold};
            return (
              <div key={n.id} style={{
                background:C.night,
                border:`1px solid rgba(255,255,255,.07)`,
                borderLeft:`3px solid ${n.read?"rgba(255,255,255,.08)":m.accent}`,
                borderRadius:10,
                padding:"12px 14px",
                opacity:n.read?.55:1,
                transition:"opacity .2s",
              }}>
                <div style={{display:"flex",gap:10,alignItems:"flex-start"}}>
                  <div style={{width:34,height:34,borderRadius:"50%",background:m.bg,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>
                    <Ico k={m.icon} sz={3}/>
                  </div>
                  <div style={{flex:1,minWidth:0}}>
                    <p style={{fontSize:12.5,color:C.parch,lineHeight:1.5,margin:0}}>{n.message}</p>
                    <p style={{fontSize:10,color:`${C.parch}30`,marginTop:4}}>{n.campTitle&&<span style={{color:`${C.parch}40`,fontWeight:600}}>{n.campTitle} · </span>}{n.createdAt}</p>
                    {n.type==="convite"&&!n.read&&(
                      <div style={{display:"flex",gap:8,marginTop:10}}>
                        <button onClick={()=>onAcceptInvite(n)} style={{...S.btnGreen,padding:"5px 14px",fontSize:12}}>✓ Aceitar</button>
                        <button onClick={()=>onDeclineInvite(n)} style={{...S.btnGhost,padding:"5px 12px",fontSize:12,color:C.red,border:`1px solid ${C.red}40`}}>Recusar</button>
                      </div>
                    )}
                    {n.type==="ficha_criada"&&(
                      // charName vem do banco (char_name) ou do estado local (charName)
                      <button onClick={()=>{const cn=n.charName||n.char_name;if(onGoToFicha&&n.campId&&cn)onGoToFicha(n.campId,cn);else if(onGoToCamp&&n.campId)onGoToCamp(n.campId);else onGoTo("ficha");onClose();}} style={{...S.btnGhost,marginTop:8,padding:"5px 12px",fontSize:12}}>Ver ficha →</button>
                    )}
                    {n.type==="ficha_aprovada"&&(
                      // Navega para a mesa correta antes de abrir a ficha
                      <button onClick={()=>{if(onGoToCamp&&n.campId)onGoToCamp(n.campId,()=>onGoTo("ficha"));else onGoTo("ficha");onClose();}} style={{...S.btnGhost,marginTop:8,padding:"5px 12px",fontSize:12}}>Ver ficha →</button>
                    )}
                    {n.type==="convite_aceito"&&(
                      // Mestre navega para a mesa onde o jogador aceitou
                      <button onClick={()=>{if(onGoToCamp&&n.campId)onGoToCamp(n.campId);else onGoTo("mesa");onClose();}} style={{...S.btnGhost,marginTop:8,padding:"5px 12px",fontSize:12}}>Ver mesa →</button>
                    )}
                    {n.type==="ep_registrado"&&(
                      <button onClick={()=>{if(onGoToCamp&&n.campId)onGoToCamp(n.campId,()=>onGoTo("diario"));else onGoTo("diario");onClose();}} style={{...S.btnGhost,marginTop:8,padding:"5px 12px",fontSize:12}}>Ver episódio →</button>
                    )}
                    {(n.type==="ficha_atualizada"||n.type==="ficha_evoluida")&&(
                      <button onClick={()=>{const cn=n.charName||n.char_name;if(onGoToFicha&&n.campId&&cn)onGoToFicha(n.campId,cn);else if(onGoToCamp&&n.campId)onGoToCamp(n.campId);else onGoTo("ficha");onClose();}} style={{...S.btnGhost,marginTop:8,padding:"5px 12px",fontSize:12}}>Ver ficha →</button>
                    )}
                  </div>
                  {!n.read&&<div style={{width:7,height:7,borderRadius:"50%",background:m.accent,flexShrink:0,marginTop:4}}/>}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
