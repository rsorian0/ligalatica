import { C } from "../../constants/theme.js";
import { showToast } from "../ui/Toast.jsx";

export const AVATARS = [
  {id:0, label:"Guerreiro", render:(s=40)=>(
    <svg width={s} height={s} viewBox="0 0 60 60" xmlns="http://www.w3.org/2000/svg" style={{display:"block",overflow:"hidden"}}>
      <circle cx="30" cy="30" r="30" fill="#2a1515"/>
      <ellipse cx="30" cy="57" rx="19" ry="10" fill="#374151"/>
      <rect x="26" y="40" width="8" height="8" fill="#c8956c"/>
      <ellipse cx="30" cy="22" rx="14" ry="13" fill="#6b7280"/>
      <rect x="17" y="23" width="26" height="9" rx="4" fill="#4b5563"/>
      <rect x="19" y="25" width="22" height="3" rx="1.5" fill="#1f2937"/>
      <circle cx="25" cy="26.5" r="1.5" fill="#93c5fd"/>
      <circle cx="35" cy="26.5" r="1.5" fill="#93c5fd"/>
      <rect x="13" y="26" width="5" height="11" rx="2.5" fill="#6b7280"/>
      <rect x="42" y="26" width="5" height="11" rx="2.5" fill="#6b7280"/>
      <rect x="27" y="9" width="6" height="14" rx="3" fill="#dc2626"/>
      <rect x="12" y="49" width="36" height="14" rx="3" fill="#374151"/>
      <path d="M20 51 L30 47 L40 51" stroke="#6b7280" strokeWidth="2" fill="none"/>
    </svg>
  )},
  {id:1, label:"Maga", render:(s=40)=>(
    <svg width={s} height={s} viewBox="0 0 60 60" xmlns="http://www.w3.org/2000/svg" style={{display:"block",overflow:"hidden"}}>
      <circle cx="30" cy="30" r="30" fill="#1a0a2e"/>
      <ellipse cx="30" cy="57" rx="19" ry="10" fill="#5b21b6"/>
      <ellipse cx="30" cy="34" rx="11" ry="12" fill="#e8c9a0"/>
      <ellipse cx="30" cy="27" rx="11" ry="7" fill="#1a1a1a"/>
      <ellipse cx="30" cy="22" rx="17" ry="4" fill="#4c1d95"/>
      <polygon points="30,2 15,22 45,22" fill="#5b21b6"/>
      <polygon points="30,7 31.5,11.5 36,11.5 32.5,14 34,18.5 30,15.5 26,18.5 27.5,14 24,11.5 28.5,11.5" fill="#fbbf24"/>
      <ellipse cx="25.5" cy="34" rx="2.5" ry="2" fill="#7c3aed"/>
      <ellipse cx="34.5" cy="34" rx="2.5" ry="2" fill="#7c3aed"/>
      <path d="M27,38 Q30,40 33,38" stroke="#b08060" strokeWidth="1.2" fill="none"/>
      <circle cx="9" cy="14" r="1.5" fill="#a78bfa" opacity=".7"/>
      <circle cx="51" cy="19" r="1" fill="#fbbf24" opacity=".7"/>
      <circle cx="48" cy="9" r="1.5" fill="#a78bfa" opacity=".5"/>
    </svg>
  )},
  {id:2, label:"Arqueira", render:(s=40)=>(
    <svg width={s} height={s} viewBox="0 0 60 60" xmlns="http://www.w3.org/2000/svg" style={{display:"block",overflow:"hidden"}}>
      <circle cx="30" cy="30" r="30" fill="#071a07"/>
      <ellipse cx="30" cy="57" rx="19" ry="10" fill="#14532d"/>
      <ellipse cx="30" cy="25" rx="16" ry="19" fill="#15803d"/>
      <circle cx="30" cy="32" r="11" fill="#d4a574"/>
      <path d="M14,18 Q30,8 46,18 L46,25 Q30,15 14,25 Z" fill="#16a34a"/>
      <ellipse cx="26" cy="31" rx="2.5" ry="2" fill="#1f2937"/>
      <ellipse cx="34" cy="31" rx="2.5" ry="2" fill="#1f2937"/>
      <circle cx="26.8" cy="30.2" r=".8" fill="#4ade80" opacity=".5"/>
      <circle cx="34.8" cy="30.2" r=".8" fill="#4ade80" opacity=".5"/>
      <path d="M27,36 Q30,38 33,36" stroke="#a0724a" strokeWidth="1.2" fill="none"/>
      <ellipse cx="14" cy="20" rx="3" ry="5" fill="#166534" transform="rotate(-30 14 20)"/>
      <ellipse cx="46" cy="20" rx="3" ry="5" fill="#166534" transform="rotate(30 46 20)"/>
    </svg>
  )},
  {id:3, label:"Curandeira", render:(s=40)=>(
    <svg width={s} height={s} viewBox="0 0 60 60" xmlns="http://www.w3.org/2000/svg" style={{display:"block",overflow:"hidden"}}>
      <circle cx="30" cy="30" r="30" fill="#120f00"/>
      <ellipse cx="30" cy="57" rx="19" ry="10" fill="#e8e0d0"/>
      <circle cx="30" cy="16" r="14" fill="none" stroke="#fbbf24" strokeWidth="2.5" opacity=".9"/>
      <circle cx="30" cy="16" r="10" fill="none" stroke="#fef3c7" strokeWidth="1" opacity=".4"/>
      <ellipse cx="30" cy="26" rx="11" ry="8" fill="#7c5c3a"/>
      <circle cx="30" cy="33" r="11" fill="#f0c090"/>
      <path d="M24,32 Q26.5,30 29,32" stroke="#7c5c3a" strokeWidth="1.5" fill="none"/>
      <path d="M31,32 Q33.5,30 36,32" stroke="#7c5c3a" strokeWidth="1.5" fill="none"/>
      <path d="M26.5,36.5 Q30,39 33.5,36.5" stroke="#c49070" strokeWidth="1.2" fill="none"/>
      <rect x="28.5" y="45" width="3" height="9" fill="#fbbf24" opacity=".75"/>
      <rect x="24.5" y="48" width="11" height="3" fill="#fbbf24" opacity=".75"/>
    </svg>
  )},
  {id:4, label:"Ladino", render:(s=40)=>(
    <svg width={s} height={s} viewBox="0 0 60 60" xmlns="http://www.w3.org/2000/svg" style={{display:"block",overflow:"hidden"}}>
      <circle cx="30" cy="30" r="30" fill="#060606"/>
      <ellipse cx="30" cy="22" rx="17" ry="19" fill="#111827"/>
      <circle cx="30" cy="32" r="11" fill="#b87a5a"/>
      <path d="M19,32 Q19,21 30,21 L30,43 Q19,43 19,32" fill="#1f2937" opacity=".85"/>
      <ellipse cx="34" cy="31" rx="2.5" ry="2" fill="#111827"/>
      <circle cx="34.6" cy="30.4" r=".9" fill="#f59e0b"/>
      <rect x="13" y="28" width="34" height="5" rx="2.5" fill="#0f172a" opacity=".9"/>
      <path d="M27,36.5 Q31,38.5 35,36.5" stroke="#8a5a3a" strokeWidth="1" fill="none"/>
      <ellipse cx="30" cy="13" rx="12" ry="5" fill="#111827"/>
    </svg>
  )},
  {id:5, label:"Erudita", render:(s=40)=>(
    <svg width={s} height={s} viewBox="0 0 60 60" xmlns="http://www.w3.org/2000/svg" style={{display:"block",overflow:"hidden"}}>
      <circle cx="30" cy="30" r="30" fill="#061020"/>
      <ellipse cx="30" cy="57" rx="19" ry="10" fill="#1e3a5f"/>
      <ellipse cx="30" cy="24" rx="12" ry="9" fill="#1a1a1a"/>
      <circle cx="30" cy="32" r="11" fill="#e8c9a0"/>
      <circle cx="25" cy="32" r="3.8" fill="none" stroke="#d4a65a" strokeWidth="1.5"/>
      <circle cx="35" cy="32" r="3.8" fill="none" stroke="#d4a65a" strokeWidth="1.5"/>
      <line x1="28.8" y1="32" x2="31.2" y2="32" stroke="#d4a65a" strokeWidth="1.5"/>
      <line x1="21.2" y1="32" x2="18" y2="31" stroke="#d4a65a" strokeWidth="1.5"/>
      <line x1="38.8" y1="32" x2="42" y2="31" stroke="#d4a65a" strokeWidth="1.5"/>
      <ellipse cx="25" cy="32" rx="1.8" ry="1.5" fill="#1f2937"/>
      <ellipse cx="35" cy="32" rx="1.8" ry="1.5" fill="#1f2937"/>
      <line x1="27" y1="37" x2="33" y2="37" stroke="#b0906a" strokeWidth="1.2"/>
      <line x1="46" y1="10" x2="51" y2="36" stroke="#e8e0c0" strokeWidth="1"/>
      <ellipse cx="46.5" cy="9" rx="4" ry="6.5" fill="#f0e8d0" transform="rotate(-22 46.5 9)"/>
    </svg>
  )},
  {id:6, label:"Engenheiro", render:(s=40)=>(
    <svg width={s} height={s} viewBox="0 0 60 60" xmlns="http://www.w3.org/2000/svg" style={{display:"block",overflow:"hidden"}}>
      <circle cx="30" cy="30" r="30" fill="#1a0f00"/>
      <ellipse cx="30" cy="57" rx="19" ry="10" fill="#78350f"/>
      <ellipse cx="30" cy="23" rx="13" ry="9" fill="#3d2b1a"/>
      <circle cx="30" cy="33" r="11" fill="#c8956c"/>
      <ellipse cx="30" cy="38" rx="7" ry="4" fill="#5a3d28" opacity=".4"/>
      <rect x="16" y="20" width="28" height="9" rx="4.5" fill="#92400e"/>
      <circle cx="25" cy="24" r="3.8" fill="#164e63" stroke="#b45309" strokeWidth="1.5"/>
      <circle cx="35" cy="24" r="3.8" fill="#164e63" stroke="#b45309" strokeWidth="1.5"/>
      <line x1="28.8" y1="24" x2="31.2" y2="24" stroke="#b45309" strokeWidth="2"/>
      <circle cx="23.5" cy="22.5" r="1.2" fill="white" opacity=".3"/>
      <circle cx="33.5" cy="22.5" r="1.2" fill="white" opacity=".3"/>
      <ellipse cx="26" cy="33" rx="2.2" ry="1.8" fill="#1f2937"/>
      <ellipse cx="34" cy="33" rx="2.2" ry="1.8" fill="#1f2937"/>
      <path d="M25.5,37.5 Q30,40.5 34.5,37.5" stroke="#8a5a3a" strokeWidth="1.5" fill="none"/>
      <circle cx="50" cy="12" r="4.5" fill="none" stroke="#b45309" strokeWidth="2"/>
      <circle cx="50" cy="12" r="2" fill="#b45309"/>
      <line x1="50" y1="7" x2="50" y2="4" stroke="#b45309" strokeWidth="1.5"/>
      <line x1="50" y1="17" x2="50" y2="20" stroke="#b45309" strokeWidth="1.5"/>
      <line x1="45" y1="12" x2="42" y2="12" stroke="#b45309" strokeWidth="1.5"/>
      <line x1="55" y1="12" x2="58" y2="12" stroke="#b45309" strokeWidth="1.5"/>
    </svg>
  )},
  {id:7, label:"Druida", render:(s=40)=>(
    <svg width={s} height={s} viewBox="0 0 60 60" xmlns="http://www.w3.org/2000/svg" style={{display:"block",overflow:"hidden"}}>
      <circle cx="30" cy="30" r="30" fill="#060f04"/>
      <ellipse cx="30" cy="57" rx="19" ry="10" fill="#365314"/>
      <ellipse cx="30" cy="26" rx="12" ry="8" fill="#4a3728"/>
      <circle cx="30" cy="33" r="11" fill="#d4a080"/>
      <path d="M18,22 L12,11 M12,11 L9,5 M12,11 L8,9 M18,22 L15,14" stroke="#6b4226" strokeWidth="2" fill="none" strokeLinecap="round"/>
      <path d="M42,22 L48,11 M48,11 L51,5 M48,11 L52,9 M42,22 L45,14" stroke="#6b4226" strokeWidth="2" fill="none" strokeLinecap="round"/>
      <ellipse cx="10" cy="7" rx="3" ry="5" fill="#16a34a" transform="rotate(-40 10 7)" opacity=".9"/>
      <ellipse cx="50" cy="7" rx="3" ry="5" fill="#16a34a" transform="rotate(40 50 7)" opacity=".9"/>
      <path d="M23,32 Q26,29.5 29,32 Q26,34.5 23,32" fill="#14532d"/>
      <path d="M31,32 Q34,29.5 37,32 Q34,34.5 31,32" fill="#14532d"/>
      <path d="M27,37 Q30,39.5 33,37" stroke="#a06040" strokeWidth="1.2" fill="none"/>
      <ellipse cx="22" cy="23" rx="3" ry="4.5" fill="#15803d" transform="rotate(-20 22 23)" opacity=".85"/>
      <ellipse cx="38" cy="23" rx="3" ry="4.5" fill="#15803d" transform="rotate(20 38 23)" opacity=".85"/>
    </svg>
  )},
];

export function AvatarPickerModal({current, onSelect, onClose}) {
  return (
    <div onClick={onClose} style={{position:"fixed",inset:0,background:"rgba(0,0,0,.7)",zIndex:100,display:"flex",alignItems:"center",justifyContent:"center",padding:16,boxSizing:"border-box"}}>
      <div onClick={e=>e.stopPropagation()} style={{background:C.night,border:`1px solid rgba(255,255,255,.1)`,borderRadius:16,width:"min(360px,calc(100vw - 32px))",boxSizing:"border-box",boxShadow:"0 24px 64px rgba(0,0,0,.6)",overflow:"hidden"}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"14px 18px",borderBottom:"1px solid rgba(255,255,255,.08)"}}>
          <span style={{fontWeight:700,color:C.parch,fontSize:15}}>Escolher avatar</span>
          <button onClick={onClose} style={{background:"none",border:"none",color:`${C.parch}40`,cursor:"pointer",fontSize:22,lineHeight:1,padding:"0 2px"}}>×</button>
        </div>
        <div style={{padding:12,display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:6,boxSizing:"border-box"}}>
          {AVATARS.map(av=>{
            const sel=current===av.id;
            return (
              <div key={av.id} onClick={()=>{onSelect(av.id);onClose();showToast("Avatar atualizado");}}
                style={{boxSizing:"border-box",display:"flex",flexDirection:"column",alignItems:"center",gap:4,cursor:"pointer",padding:4,borderRadius:10,border:`2px solid ${sel?C.gold:"transparent"}`,background:sel?`${C.gold}12`:"rgba(255,255,255,.03)",transition:"border-color .15s, background .15s",minWidth:0}}
                onMouseEnter={e=>{if(!sel){e.currentTarget.style.background="rgba(255,255,255,.07)";e.currentTarget.style.borderColor="rgba(255,255,255,.2)";}}}
                onMouseLeave={e=>{if(!sel){e.currentTarget.style.background="rgba(255,255,255,.03)";e.currentTarget.style.borderColor="transparent";}}}>
                <div style={{width:40,height:40,borderRadius:"50%",overflow:"hidden",boxShadow:`0 0 0 2px ${sel?C.gold:"rgba(255,255,255,.08)"}`,flexShrink:0,display:"flex",alignItems:"center",justifyContent:"center",background:C.nightDark}}>
                  {av.render(40)}
                </div>
                <span style={{fontSize:8,fontWeight:600,color:sel?C.gold:`${C.parch}45`,textAlign:"center",letterSpacing:"0.03em",width:"100%",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{av.label}</span>
              </div>
            );
          })}
        </div>
        <div style={{padding:"10px 18px 14px",borderTop:"1px solid rgba(255,255,255,.06)",textAlign:"center"}}>
          <p style={{fontSize:10,color:`${C.parch}25`,fontStyle:"italic"}}>Mais opções em breve.</p>
        </div>
      </div>
    </div>
  );
}

