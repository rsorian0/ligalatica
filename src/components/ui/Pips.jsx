import { C, S } from "../../constants/theme.js";
import { Ico } from "./Ico.jsx";

export function Pips({lvl,newLvl}) {
  return <div style={{display:"flex",gap:3}}>{[1,2,3,4,5].map(i=>{const filled=i<=(newLvl??lvl),isNew=newLvl!=null&&i>lvl&&i<=newLvl;return <div key={i} style={{width:10,height:10,borderRadius:2,background:filled?(isNew?C.emerald:C.gold):"rgba(255,255,255,.1)",border:`1.5px solid ${filled?(isNew?C.emerald:C.gold):"rgba(255,255,255,.15)"}`}}/>;})}</div>;
}
export function StatusBadge({status}) {
  if(status==="liberada")   return <span style={{...S.pill,background:`${C.emerald}20`,color:C.emerald,border:`1px solid ${C.emerald}40`}}>✓ Ativa</span>;
  if(status==="convidado")  return <span style={{...S.pill,background:`rgba(120,100,200,.15)`,color:"#a090f0",border:`1px solid rgba(120,100,200,.3)`,display:"inline-flex",alignItems:"center",gap:4}}><Ico k="env" sz={2}/> Convidado</span>;
  if(status==="npc")        return <span style={{...S.pill,background:`${C.gold}15`,color:C.gold,border:`1px solid ${C.gold}30`,display:"inline-flex",alignItems:"center",gap:4}}><Ico k="mask_" sz={2}/> NPC</span>;
  return <span style={{...S.pill,background:`${C.amber}15`,color:C.amber,border:`1px solid ${C.amber}30`,display:"inline-flex",alignItems:"center",gap:4}}><Ico k="warn" sz={2}/> Rascunho</span>;
}
