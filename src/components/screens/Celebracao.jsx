import { useState } from "react";
import { C, S, BF } from "../../constants/theme.js";
import { Ico } from "../ui/Ico.jsx";
import { Logo } from "../ui/Logo.jsx";

export default function Celebracao({lastEp,role,char,goTo,camp,updCamp}) {
  const [bonusXp, setBonusXp] = useState("");
  const distributed = camp?.xpDistributedForEp === lastEp;
  const distribuirXp = () => {
    const n = parseInt(bonusXp,10);
    if(!n||n<=0) return;
    updCamp(c=>({...c,players:c.players.map(p=>p.status==="liberada"?{...p,xp:(p.xp||0)+n}:p),xpDistributedForEp:lastEp}));
  };
  return (
    <div style={{minHeight:"80dvh",background:`radial-gradient(ellipse at center,${C.nightLight} 0%,${C.nightDark} 100%)`,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",padding:24,textAlign:"center"}}>
      <div style={{marginBottom:24}}><Logo variant={2} height={177}/></div>
      <p style={{fontSize:11,fontWeight:700,textTransform:"uppercase",letterSpacing:"0.15em",color:`${C.gold}70`,marginBottom:8}}>Sessão registrada</p>
      <h1 style={{fontSize:20,fontWeight:700,color:C.parch,marginBottom:6,maxWidth:360}}>{lastEp||"Capítulo encerrado"}</h1>
      <p style={{fontSize:18,fontFamily:BF,fontStyle:"italic",color:`${C.parch}70`,marginBottom:6}}>"Este capítulo agora faz parte do acervo."</p>
      <p style={{fontSize:13,color:`${C.parch}40`,marginBottom:24}}>O registro e as cenas estão no Diário do Cronista.</p>

      {role==="mestre"&&camp&&(
        <div style={{width:"100%",maxWidth:300,background:"rgba(255,255,255,.04)",border:"1px solid rgba(255,255,255,.08)",borderRadius:14,padding:16,marginBottom:24,textAlign:"left"}}>
          <p style={{...S.eyebrow,marginBottom:10}}>Bônus de XP ao grupo</p>
          {distributed
            ? <p style={{fontSize:13,color:C.emerald,fontWeight:600,textAlign:"center"}}>✓ +{bonusXp} XP distribuído para todos</p>
            : <>
                <div style={{display:"flex",gap:8,alignItems:"center"}}>
                  <input type="number" min="1" max="20" value={bonusXp} onChange={e=>setBonusXp(e.target.value)} placeholder="XP" style={{...S.input,width:72,textAlign:"center",padding:"8px 10px"}}/>
                  <span style={{fontSize:12,color:`${C.parch}50`,flex:1}}>para cada personagem</span>
                  <button onClick={distribuirXp} style={{...S.btnGold,padding:"8px 14px",fontSize:12,opacity:bonusXp?1:.4}}>Dar</button>
                </div>
                {(camp.players||[]).length>0&&<p style={{fontSize:10,color:`${C.parch}30`,marginTop:8}}>{(camp.players||[]).map(p=>p.char).join(", ")}</p>}
              </>
          }
        </div>
      )}

      <div style={{display:"flex",flexDirection:"column",gap:10,width:"100%",maxWidth:280,alignItems:"stretch"}}>
        <button style={{...S.btnGhost,display:"inline-flex",alignItems:"center",justifyContent:"center",gap:6}} onClick={()=>goTo("diario")}><Ico k="book" sz={2}/> Ler o diário</button>
        {role==="jogador"&&char&&<button style={{...S.btnGreen,display:"inline-flex",alignItems:"center",justifyContent:"center",gap:6}} onClick={()=>goTo("ficha")}><Ico k="sparkle" sz={2}/> Evoluir personagem</button>}
        <button style={S.btnGold} onClick={()=>goTo("mesa")}>Voltar à mesa →</button>
      </div>
    </div>
  );
}

