import { useState } from "react";
import { C, S, VC, BF } from "../../constants/theme.js";
import { Ico } from "../ui/Ico.jsx";
import { EditBtn, DelBtn, KebabMenu } from "../ui/Buttons.jsx";
import { showToast } from "../ui/Toast.jsx";

export default function Vinculos({camp,goTo,setChar,role="mestre",char=null}) {
  if(!camp) return null;
  const goFicha = (name) => {
    if(role!=="mestre") return; // jogador não navega para fichas alheias
    const p = (camp.players||[]).find(x=>x.char===name);
    if(p) { setChar(p); goTo("ficha"); }
  };
  // Jogador vê apenas os próprios vínculos; mestre vê todos
  const vinculoPlayers = role==="mestre"
    ? (camp?.players||[])
    : (camp?.players||[]).filter(p=>p.char===char?.char);
  return (
    <div style={{maxWidth:800,margin:"0 auto",padding:"28px 20px"}}>
      <button onClick={()=>goTo("mesa")} style={{background:"none",border:"none",color:`${C.parch}40`,cursor:"pointer",fontSize:12,padding:0,marginBottom:12}}>← Mesa</button>
      <p style={S.eyebrow}>O Acervo</p>
      <h1 style={{fontSize:20,fontWeight:700,color:C.parch,margin:"4px 0 4px"}}>
        {role==="jogador"?"Meus Vínculos":"Vínculos & Conquistas"}
      </h1>
      {role==="jogador"&&<p style={{fontSize:12,color:`${C.parch}40`,marginBottom:24}}>Suas relações com os outros personagens da mesa.</p>}
      {role==="mestre"&&<p style={{fontSize:12,color:`${C.parch}40`,marginBottom:24}}>Relações entre todos os personagens da mesa.</p>}
      {role==="jogador"&&vinculoPlayers.length===0&&(
        <div style={{textAlign:"center",padding:"40px 0",color:`${C.parch}40`}}>
          <p style={{fontSize:13}}>Você ainda não tem um personagem nesta mesa.</p>
        </div>
      )}
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(280px,1fr))",gap:20}}>
        <div style={{background:"#0a0e1a",border:"1px solid rgba(255,255,255,.08)",borderRadius:16,padding:16,backgroundImage:"radial-gradient(circle,rgba(255,255,255,.04) 1px,transparent 1px)",backgroundSize:"24px 24px"}}>
          <p style={{...S.label,color:`${C.gold}60`,display:"flex",alignItems:"center",gap:4}}><Ico k="vinculos" sz={2}/> {role==="jogador"?"Seus vínculos":"Grafo de relações"}</p>
          <div style={{display:"flex",flexDirection:"column",gap:8}}>
            {vinculoPlayers.flatMap(p=>(p.vinculos||[]).map(v=>{
              const whoIsPlayer = (camp.players||[]).some(x=>x.char===v.who);
              return (
              <div key={`${p.char}-${v.who}`} style={{background:"rgba(30,42,68,.8)",border:"1px solid rgba(255,255,255,.08)",borderRadius:10,padding:"10px 12px",display:"flex",alignItems:"center",gap:8}}>
                <div onClick={()=>goFicha(p.char)} style={{display:"flex",alignItems:"center",gap:6,flex:1,cursor:role==="mestre"?"pointer":"default"}}>
                  {p.avatar?<img src={p.avatar} style={{width:28,height:28,borderRadius:"50%",objectFit:"cover",border:`1px solid ${C.gold}30`,flexShrink:0}} alt={p.char}/>:<div style={{width:28,height:28,borderRadius:"50%",background:C.night,border:`1px solid ${C.gold}30`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:11,fontWeight:700,color:C.gold}}>{p.char.charAt(0)}</div>}
                  <span style={{fontWeight:700,color:C.parch,fontSize:12}}>{p.char}</span></div>
                <div style={{flex:1,textAlign:"center"}}><p style={{fontSize:9,fontWeight:700,textTransform:"uppercase",letterSpacing:"0.1em",color:VC[v.tipo]||C.parch}}>{v.tipo}</p><div style={{height:1,background:"rgba(255,255,255,.1)"}}/></div>
                <div onClick={()=>whoIsPlayer&&goFicha(v.who)} style={{display:"flex",alignItems:"center",gap:6,flex:1,justifyContent:"flex-end",cursor:whoIsPlayer&&role==="mestre"?"pointer":"default"}}><span style={{fontWeight:700,color:whoIsPlayer?C.parch:`${C.parch}60`,fontSize:12}}>{v.who}</span><div style={{width:28,height:28,borderRadius:"50%",background:C.night,border:`1px solid ${whoIsPlayer?"rgba(255,255,255,.2)":"rgba(255,255,255,.08)"}`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:11,fontWeight:700,color:`${C.parch}60`}}>{v.who.charAt(0)}</div></div>
              </div>
            );}))})
            {!vinculoPlayers.some(p=>p.vinculos?.length)&&<p style={{textAlign:"center",color:`${C.parch}30`,fontSize:12,padding:20,fontStyle:"italic"}}>Nenhum vínculo registrado ainda.</p>}
          </div>
        </div>
        <div>
          <p style={{...S.label,color:`${C.gold}60`,display:"flex",alignItems:"center",gap:4}}><Ico k="trophy" sz={2}/> Relicário de conquistas</p>
          <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(130px,1fr))",gap:8}}>
            {(()=>{
              const allVinculos=(camp?.players||[]).flatMap(p=>p.vinculos||[]);
              const epCount=(camp?.episodes||[]).filter(e=>e.status==="encerrado").length;
              const badges=[
                {label:"Sobrevivente",desc:"5 episódios encerrados.",icon:"badge_sobrev",unlocked:epCount>=5},
                {label:"Sacrifício",desc:"Agiu contra si pelo parceiro.",icon:"badge_sacr",unlocked:false},
                {label:"Primeiro Romance",desc:"Vínculo 'ama' registrado.",icon:"badge_romance",unlocked:allVinculos.some(v=>v.tipo==="ama")},
                {label:"Traição",desc:"Vínculo 'odeia' registrado.",icon:"badge_traicao",unlocked:allVinculos.some(v=>v.tipo==="odeia")},
                {label:"Artefato Épico",desc:"Item épico encontrado.",icon:"badge_artepico",unlocked:(camp?.players||[]).some(p=>(p.gear||[]).some(g=>g.b&&g.b.startsWith("+")))},
                {label:"Lenda Viva",desc:"10 cenas registradas.",icon:"badge_lenda",unlocked:(camp?.episodes||[]).reduce((s,e)=>s+(e.cenas||[]).length,0)>=10},
                {label:"5 Episódios",desc:"Mesa chegou ao 5º episódio.",icon:"badge_5ep",unlocked:epCount>=5},
                {label:"NPCs Marcantes",desc:"3+ NPCs registrados na mesa.",icon:"badge_npc",unlocked:(camp?.npcs||[]).length>=3},
              ];
              return badges.map(b=><div key={b.label} style={{...S.card,padding:14,textAlign:"center",opacity:b.unlocked?1:.4,border:`1px solid ${b.unlocked?`${C.gold}30`:"rgba(255,255,255,.08)"}`}}><div style={{display:"flex",justifyContent:"center",marginBottom:8}}><Ico k={b.icon} sz={5}/></div><p style={{fontWeight:700,color:b.unlocked?C.parch:`${C.parch}50`,fontSize:12}}>{b.label}</p><p style={{fontSize:11,color:`${C.parch}40`,marginTop:3}}>{b.desc}</p>{!b.unlocked&&<div style={{display:"flex",justifyContent:"center",marginTop:4}}><Ico k="lock" sz={2}/></div>}</div>);
            })()}
          </div>
        </div>
      </div>
    </div>
  );
}

