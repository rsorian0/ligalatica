export const C = {
  night:"#1E2A44", nightLight:"#26355a", nightDark:"#141d30",
  gold:"#D4A65A", goldLight:"#e8c07a", parch:"#F3EAD8",
  emerald:"#3FA36C", arcane:"#7158B5", red:"#e05252", amber:"#f59e0b",
};
export const BF = "'Courier Prime',Georgia,serif";
export const toNum=(v,def=0)=>{if(typeof v==="number")return v;const n=parseFloat(String(v||"").replace(",","."));return isNaN(n)?def:n;};
export const px = {
  press:  (col) => ({ borderBottom:`3px solid ${col}`, borderRight:`3px solid ${col}`, borderTop:"1px solid rgba(255,255,255,.18)", borderLeft:"1px solid rgba(255,255,255,.18)" }),
  ghost:  { borderBottom:"3px solid rgba(0,0,0,.5)", borderRight:"3px solid rgba(0,0,0,.5)", borderTop:"1px solid rgba(255,255,255,.15)", borderLeft:"1px solid rgba(255,255,255,.15)" },
};
export const S = {
  card:    { background:C.nightLight, border:"2px solid rgba(255,255,255,.10)", borderRadius:0 },
  goldCard:{ background:"rgba(212,166,90,.06)", border:"2px solid rgba(212,166,90,.25)", borderRadius:0 },
  input:   { background:C.nightDark, border:"2px solid rgba(255,255,255,.15)", borderRadius:0, color:C.parch, padding:"10px 14px", fontSize:15, width:"100%", outline:"none", fontFamily:BF, boxSizing:"border-box" },
  textarea:{ background:C.nightDark, border:"2px solid rgba(255,255,255,.15)", borderRadius:0, color:C.parch, padding:"12px 14px", fontSize:15, width:"100%", outline:"none", resize:"none", fontFamily:BF, boxSizing:"border-box", lineHeight:1.8 },
  btnGold: { background:C.gold, color:C.nightDark, border:"none", borderRadius:0, padding:"10px 20px", fontSize:14, fontWeight:700, cursor:"pointer", fontFamily:"'Silkscreen',monospace", letterSpacing:"0.03em" },
  btnGhost:{ background:`${C.nightDark}cc`, color:`${C.parch}90`, border:"1px solid rgba(255,255,255,.12)", borderRadius:0, padding:"10px 20px", fontSize:14, fontWeight:700, cursor:"pointer", fontFamily:"'Silkscreen',monospace" },
  btnGreen:{ background:C.emerald, color:"#fff", border:"none", borderRadius:0, padding:"10px 20px", fontSize:14, fontWeight:700, cursor:"pointer", fontFamily:"'Silkscreen',monospace" },
  btnAmber:{ background:C.amber, color:"#fff", border:"none", borderRadius:0, padding:"10px 20px", fontSize:14, fontWeight:700, cursor:"pointer", fontFamily:"'Silkscreen',monospace" },
  btnRed:  { background:"rgba(224,82,82,.15)", color:C.red, border:`1px solid ${C.red}40`, borderRadius:0, padding:"8px 14px", fontSize:12, fontWeight:700, cursor:"pointer", fontFamily:"'Silkscreen',monospace" },
  label:   { fontSize:12, fontWeight:700, color:`${C.parch}55`, display:"block", marginBottom:6, fontFamily:BF },
  eyebrow: { fontSize:10, fontWeight:700, textTransform:"uppercase", letterSpacing:"0.14em", color:`${C.gold}90`, fontFamily:"'Silkscreen',monospace" },
  pill:    { display:"inline-flex", alignItems:"center", gap:4, borderRadius:0, padding:"2px 8px", fontSize:11, fontWeight:700, fontFamily:"'Silkscreen',monospace" },
  editBtn: { background:"none", border:"none", color:`${C.parch}40`, cursor:"pointer", fontSize:13, padding:"2px 6px", borderRadius:0, fontFamily:BF },
};
export const VC = { ama:C.emerald, odeia:C.red, desconfia:C.amber, deve:C.gold, teme:C.arcane, admira:C.gold };
