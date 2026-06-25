import { useState } from "react";
import { C, S, BF } from "../../constants/theme.js";
import { MOOD_ICON } from "../../constants/scenes.js";
import { Ico } from "../ui/Ico.jsx";
import { EditBtn } from "../ui/Buttons.jsx";
import { InlineField } from "../ui/InlineField.jsx";

export default function Diario({camp,goTo,role,updCamp}) {
  if(!camp) return null;
  const episodes=[...(camp.episodes||[])].sort((a,b)=>a.n-b.n);
  const updEp=(n,fn)=>updCamp(c=>({...c,episodes:c.episodes.map(e=>e.n===n?fn(e):e)}));
  return (
    <div style={{maxWidth:680,margin:"0 auto",padding:"28px 20px"}}>
      <button onClick={()=>goTo("mesa")} style={{background:"none",border:"none",color:`${C.parch}40`,cursor:"pointer",fontSize:12,padding:0,marginBottom:12}}>← Mesa</button>
      <p style={S.eyebrow}>O Acervo</p>
      <h1 style={{fontSize:20,fontWeight:700,color:C.parch,margin:"4px 0 24px"}}>Diário do Cronista</h1>
      {episodes.map(ep=>(
        <div key={ep.n} data-episode-row style={{...S.card,padding:20,marginBottom:16}}>
          {/* cabeçalho */}
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:10,gap:12}}>
            <div style={{flex:1}}>
              <span style={{...S.eyebrow,display:"block",marginBottom:4}}>EP. {ep.n} · {ep.when}</span>
              {role==="mestre"
                ?<InlineField value={ep.title} onSave={v=>updEp(ep.n,e=>({...e,title:v}))}/>
                :<h3 style={{fontSize:17,fontWeight:700,color:C.parch,margin:0}}>{ep.title}</h3>
              }
            </div>
            <span style={{...S.pill,background:ep.status==="aberto"?`${C.amber}15`:`${C.emerald}15`,color:ep.status==="aberto"?C.amber:C.emerald,fontSize:10,border:`1px solid ${ep.status==="aberto"?`${C.amber}30`:`${C.emerald}30`}`,flexShrink:0}}>{ep.status||"encerrado"}</span>
          </div>
          {/* mood */}
          {(ep.mood||[]).length>0&&<div style={{display:"flex",flexWrap:"wrap",gap:4,marginBottom:12}}>
            {ep.mood.map(m=>{const label=m.includes(" ")?m.split(" ").slice(1).join(" "):m;const ik=MOOD_ICON[label]||MOOD_ICON[m];return <span key={m} style={{fontSize:10,background:`${C.gold}12`,color:`${C.gold}90`,border:`1px solid ${C.gold}25`,borderRadius:12,padding:"2px 8px",display:"inline-flex",alignItems:"center",gap:3}}>{ik&&<Ico k={ik} sz={2}/>}{label}</span>;})}

          </div>}
          {/* resumo narrativo */}
          {role==="mestre"
            ?<InlineField value={ep.summary||""} onSave={v=>updEp(ep.n,e=>({...e,summary:v}))} multiline placeholder="Registre o que aconteceu nesta sessão…"/>
            :<p style={{fontSize:16,color:`${C.parch}80`,fontFamily:BF,lineHeight:1.8,fontStyle:ep.summary?"normal":"italic"}}>{ep.summary||"Sem registro narrativo ainda."}</p>
          }
          {/* cenas */}
          {(ep.cenas||[]).length>0&&(
            <div style={{marginTop:16,paddingTop:16,borderTop:"1px solid rgba(255,255,255,.07)"}}>
              <div style={{borderLeft:`2px solid ${C.gold}25`,paddingLeft:14,display:"flex",flexDirection:"column",gap:10}}>
                {ep.cenas.map(cena=>(
                  <div key={cena.id} style={{position:"relative"}}>
                    <div style={{position:"absolute",left:-19,top:5,width:8,height:8,borderRadius:"50%",background:C.gold,opacity:.6}}/>
                    <p style={{fontWeight:600,color:C.parch,fontSize:13,margin:0}}>{cena.title}</p>
                    {cena.desc&&<p style={{fontSize:12,color:`${C.parch}40`,margin:"2px 0 0"}}>{cena.desc}</p>}
                  </div>
                ))}
              </div>
            </div>
          )}
          {/* arquivos */}
          {(ep.arquivos||[]).length>0&&(
            <button onClick={()=>goTo("arquivos")} style={{background:"none",border:"none",cursor:"pointer",padding:0,fontSize:11,color:`${C.gold}60`,marginTop:12,display:"flex",alignItems:"center",gap:4}}><Ico k="folder_" sz={2}/> {(ep.arquivos||[]).length} arquivo{(ep.arquivos||[]).length>1?"s":""} anexado{(ep.arquivos||[]).length>1?"s":""} · ver todos →</button>
          )}
        </div>
      ))}
      {!episodes.length&&<div style={{padding:48,textAlign:"center",border:"2px dashed rgba(255,255,255,.08)",borderRadius:14}}><p style={{color:`${C.parch}40`,fontStyle:"italic"}}>"A primeira página ainda está em branco. Toda lenda começa assim."</p></div>}

    </div>
  );
}

