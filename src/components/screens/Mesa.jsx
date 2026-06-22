import { useState } from "react";
import { C, S } from "../../constants/theme.js";
import { SISTEMA_META } from "../../constants/sistemas.js";
import { MOOD_ICON, CAT_ICON, SCENES } from "../../constants/scenes.js";
import { Ico } from "../ui/Ico.jsx";
import { PixelSprite } from "../ui/PixelArt.jsx";
import { StatusBadge } from "../ui/Pips.jsx";
import { EditBtn, DelBtn, KebabMenu } from "../ui/Buttons.jsx";
import { showToast } from "../ui/Toast.jsx";
import { QuickEditModal } from "../modals/QuickEditModal.jsx";
import { hasSb, sb } from "../../lib/supabase.js";
import { cancelInvite, removePlayerFromCamp } from "../../lib/fichas.js";

export default function Mesa({camp,char,role,goTo,setChar,setUpgrade,setModal,updCamp,setEditEpisode,setEpWizard=()=>{},setNpcEdit=()=>{},user,liberarFichaFor=()=>{},onCancelInvite=null}) {
  if(!camp) return null;
  const [editTl,setEditTl]=useState(null);
  return (
    <div>
      <div style={{background:`${C.night}cc`,borderBottom:"1px solid rgba(255,255,255,.08)",padding:"16px 16px"}}>
        <div style={{maxWidth:800,margin:"0 auto"}}>
          <button onClick={()=>goTo("mesas")} style={{background:"none",border:"none",color:`${C.parch}30`,cursor:"pointer",fontSize:11,padding:0,marginBottom:8,display:"block"}}>⊞ Minhas mesas</button>
          <p style={S.eyebrow}>Campanha ativa</p>
          <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:2}}>
            <h1 style={{fontSize:22,fontWeight:700,color:C.parch,margin:0,flex:1}}>{camp?.title}</h1>
            {role==="mestre"&&<KebabMenu items={[{label:"Editar",icon:"pen",onClick:()=>setModal("editCamp")}]}/>}
          </div>
          <p style={{fontSize:13,color:`${C.parch}40`}}>{camp?.preset}</p>
          <div style={{display:"flex",gap:10,marginTop:14,flexWrap:"wrap"}}>
            {role==="mestre"&&<button style={{...S.btnGold,display:"inline-flex",alignItems:"center",gap:6}} onClick={()=>setEpWizard(true)}><Ico k="pen" sz={2}/> Registrar sessão</button>}
            {role==="mestre"&&<button style={{...S.btnGhost,fontSize:12,display:"inline-flex",alignItems:"center",gap:5}} onClick={()=>setModal("convite")}><Ico k="env" sz={2}/> Convidar jogador</button>}
            {role==="mestre"&&<button style={{...S.btnGhost,fontSize:12,display:"inline-flex",alignItems:"center",gap:5}} onClick={()=>setModal("npcFicha")}><Ico k="mask_" sz={2}/> Adicionar NPC</button>}
            {role==="jogador"&&!char&&<button style={{...S.btnGhost,fontSize:12}} onClick={()=>setModal("ficha")}>+ Criar minha ficha</button>}
          </div>
        </div>
      </div>
      <div style={{maxWidth:800,margin:"0 auto",padding:"20px",display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(300px,1fr))",gap:16}}>
        <div>
          <p style={{...S.label,marginBottom:12}}>Personagens</p>
          {(camp?.players||[]).filter(p=>!p.isNpc&&p.status!=="npc").map(p=>{
            const isMyChar = role==="mestre" || p.email===user?.email || p.name==="Você";
            const canOpenFicha = isMyChar && p.status!=="convidado";
            return (
            <div key={p.char||p.name} style={{...S.card,padding:"14px 16px",marginBottom:8,display:"flex",alignItems:"center",gap:12,opacity:p.status==="convidado"?.6:1}}>
              {p.status==="convidado"
                ?<div style={{display:"flex",alignItems:"center",gap:12,flex:1,minWidth:0}}>
                    <div style={{width:44,height:44,borderRadius:"50%",background:`rgba(120,100,200,.15)`,border:`1.5px dashed rgba(120,100,200,.4)`,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}><Ico k="person" sz={4}/></div>
                    <div style={{flex:1,minWidth:0}}>
                      <p style={{fontWeight:700,color:`${C.parch}70`,fontSize:15}}>{p.char||"Aguardando ficha…"}</p>
                      <p style={{fontSize:12,color:`${C.parch}40`}}>{p.email}</p>
                    </div>
                  </div>
                :<div onClick={canOpenFicha?()=>{setChar(p);setUpgrade(null);goTo("ficha");}:undefined} style={{display:"flex",alignItems:"center",gap:12,flex:1,cursor:canOpenFicha?"pointer":"default",minWidth:0}}>
                    {p.avatar
                      ?<img src={p.avatar} style={{width:44,height:44,borderRadius:"50%",objectFit:"cover",border:`1.5px solid ${canOpenFicha?C.gold:`${C.parch}20`}30`,flexShrink:0}} alt={p.char}/>
                      :<div style={{width:44,height:44,borderRadius:"50%",background:C.night,border:`1.5px solid ${canOpenFicha?C.gold:`${C.parch}20`}30`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:18,fontWeight:700,color:canOpenFicha?C.gold:`${C.parch}30`,flexShrink:0}}>{p.char.charAt(0)}</div>
                    }
                    <div style={{flex:1,minWidth:0}}>
                      <p style={{fontWeight:700,color:canOpenFicha?C.parch:`${C.parch}60`,fontSize:15}}>{p.char}</p>
                      <p style={{fontSize:12,color:`${C.parch}50`,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{p.role} · {p.name}</p>
                    </div>
                  </div>
              }
              <div style={{display:"flex",flexDirection:"column",alignItems:"flex-end",gap:4,flexShrink:0}}>
                <StatusBadge status={p.status}/>
                {p.xp>0&&<span style={{fontSize:11,color:C.gold,fontWeight:700,display:"flex",alignItems:"center",gap:3}}><Ico k="sparkle" sz={2}/> {p.xp} XP</span>}
                {role==="mestre"&&<KebabMenu items={[{label:"Remover",icon:"trash",danger:true,confirm:true,confirmMsg:`Remover ${p.char}?`,toastLabel:`Personagem "${p.char}" removido`,onClick:()=>{ if(char?.char===p.char)setChar(null); updCamp(c=>({...c,players:c.players.filter(x=>x.char!==p.char&&x.name!==p.name)})); if(hasSb&&camp._supabaseId&&p.email) removePlayerFromCamp(camp._supabaseId,p.email).catch(e=>console.warn('[Mesa] removePlayerFromCamp falhou:',e.message)); }}]}/>}
              </div>
            </div>
            );
          })}
          {/* Convites pendentes (mestre) */}
          {role==="mestre"&&(camp?.invites||[]).filter(i=>!i.accepted&&!(camp.players||[]).some(p=>p.email===i.email)).length>0&&<>
            <p style={{...S.label,marginTop:16,marginBottom:8}}>Convites pendentes</p>
            {(camp.invites||[]).filter(i=>!i.accepted&&!(camp.players||[]).some(p=>p.email===i.email)).map((inv,i)=>(
              <div key={i} style={{...S.card,padding:"10px 14px",marginBottom:6,display:"flex",alignItems:"center",gap:10,opacity:.7}}>
                <Ico k="env" sz={3}/>
                <div style={{flex:1,minWidth:0}}>
                  <p style={{fontSize:13,color:`${C.parch}70`,fontWeight:600,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{inv.email}</p>
                  <p style={{fontSize:10,color:`${C.parch}30`}}>Enviado em {inv.sentAt} · aguardando aceite</p>
                </div>
                <KebabMenu items={[{label:"Cancelar convite",icon:"trash",danger:true,confirm:true,confirmMsg:"Cancelar convite?",onClick:()=>{updCamp(c=>({...c,invites:c.invites.filter((_,j)=>j!==i)}));if(hasSb&&camp._supabaseId&&inv.email)cancelInvite(camp._supabaseId,inv.email).catch(e=>console.warn('[Mesa] cancelInvite falhou id='+camp._supabaseId,'email='+inv.email,'erro:',e.message));if(onCancelInvite)onCancelInvite(inv.email,camp.id,camp.title);}}]}/>
              </div>
            ))}
          </>}
        </div>
        <div>
          <p style={{...S.label,marginBottom:12}}>Episódios</p>
          <div style={{...S.card,overflow:"hidden"}}>
            {(camp?.episodes||[]).map((episode,i)=>(
              <div key={episode.n} style={{padding:"12px 14px",borderBottom:i<(camp.episodes.length-1)?"1px solid rgba(255,255,255,.06)":"none"}}>
                <div style={{display:"flex",justifyContent:"space-between",marginBottom:2,alignItems:"center"}}>
                  <span onClick={()=>goTo("diario")} style={{fontSize:10,color:`${C.parch}30`,fontWeight:700,cursor:"pointer"}}>EP. {episode.n}</span>
                  <div style={{display:"flex",gap:4,alignItems:"center"}}>
                    <span style={{...S.pill,background:episode.status==="aberto"?`${C.amber}15`:"rgba(255,255,255,.05)",color:episode.status==="aberto"?C.amber:`${C.parch}40`,fontSize:10}}>{episode.status}</span>
                    {role==="mestre"&&<KebabMenu items={[
                      {label:"Editar",icon:"pen",onClick:()=>setEditEpisode(episode)},
                      {label:"Excluir",icon:"trash",danger:true,confirm:true,confirmMsg:`Excluir Ep. ${episode.n}?`,toastLabel:`Episódio "${episode.title}" excluído`,onClick:()=>updCamp(c=>({...c,episodes:c.episodes.filter(x=>x.n!==episode.n),journal:c.journal.filter(j=>j.episodeN!==episode.n)}))},
                    ]}/>}
                  </div>
                </div>
                <p onClick={()=>goTo("diario")} style={{fontWeight:600,color:C.parch,fontSize:13,cursor:"pointer"}}>{episode.title}</p>
                <p style={{fontSize:11,color:`${C.parch}30`,marginTop:1}}>{episode.when}</p>
                {(episode.mood||[]).length>0&&<div style={{display:"flex",flexWrap:"wrap",gap:4,marginTop:6}}>
                  {episode.mood.map(m=>{const label=m.includes(" ")?m.split(" ").slice(1).join(" "):m;const ik=MOOD_ICON[label]||MOOD_ICON[m];return <span key={m} style={{fontSize:10,background:`${C.gold}12`,color:`${C.gold}90`,border:`1px solid ${C.gold}25`,borderRadius:12,padding:"2px 8px",display:"inline-flex",alignItems:"center",gap:3}}>{ik&&<Ico k={ik} sz={2}/>}{label}</span>;})}

                </div>}
                {((episode.cenas||[]).length>0||(episode.arquivos||[]).length>0)&&<div style={{display:"flex",gap:10,marginTop:6}}>
                  {(episode.cenas||[]).length>0&&<span style={{fontSize:10,color:`${C.parch}40`}}>◌ {episode.cenas.length} cena{episode.cenas.length>1?"s":""}</span>}
                  {(episode.arquivos||[]).length>0&&<span style={{fontSize:10,color:`${C.parch}40`,display:"inline-flex",alignItems:"center",gap:3}}><Ico k="folder_" sz={2}/> {episode.arquivos.length} arquivo{episode.arquivos.length>1?"s":""}</span>}
                </div>}
              </div>
            ))}
            {!camp?.episodes.length&&<p style={{padding:24,textAlign:"center",color:`${C.parch}30`,fontSize:12,fontStyle:"italic"}}>Nenhum episódio ainda.</p>}
          </div>
        </div>
      </div>
      {/* ── NPCs (mestre apenas) ─────────────────────────────────────────── */}
      {role==="mestre"&&<div style={{maxWidth:800,margin:"0 auto",padding:"0 20px 28px"}}>
        <div style={{height:1,background:"rgba(255,255,255,.06)",marginBottom:20}}/>
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:12}}>
          <p style={S.label}>NPCs da mesa</p>
          <button style={{...S.btnGhost,padding:"4px 10px",fontSize:12}} onClick={()=>{setNpcEdit(null);setModal("npc");}}>+ Adicionar</button>

        </div>
        {(camp?.npcs||[]).length===0
          ?<p style={{fontSize:12,color:`${C.parch}30`,fontStyle:"italic"}}>Nenhum NPC cadastrado.</p>
          :<div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(220px,1fr))",gap:10}}>
            {(camp?.npcs||[]).map((npc,i)=>{
              const nome=npc.nome||npc.name||npc.char||"?";
              const papel=npc.papel||npc.arquétipo||"";
              const hasFullFicha=!!npc.attributes;
              return (
              <div key={npc.id||i} style={{...S.card,padding:14,cursor:"pointer"}}
                onClick={()=>{ if(hasFullFicha){setChar(npc);goTo("ficha");} else {setNpcEdit(npc);setModal("npc");} }}>
                <div style={{display:"flex",alignItems:"flex-start",justifyContent:"space-between",marginBottom:6}}>
                  <div style={{display:"flex",alignItems:"center",gap:8,flex:1,minWidth:0}}>
                    <div style={{width:34,height:34,borderRadius:"50%",background:`${C.gold}15`,border:`1.5px solid ${C.gold}30`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:14,fontWeight:700,color:C.gold,flexShrink:0}}>{nome.charAt(0)}</div>
                    <div style={{minWidth:0}}>
                      <p style={{fontWeight:700,color:C.parch,fontSize:14,margin:0,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{nome}</p>
                      {papel&&<p style={{fontSize:11,color:`${C.gold}70`,margin:0}}>{papel}</p>}
                    </div>
                  </div>
                  <div style={{display:"flex",gap:4,flexShrink:0,alignItems:"center"}} onClick={e=>e.stopPropagation()}>
                    {hasFullFicha&&<span style={{fontSize:10,color:`${C.parch}30`}}>ficha completa</span>}
                    <KebabMenu items={[
                      ...(!hasFullFicha?[{label:"Editar",icon:"pen",onClick:()=>{setNpcEdit(npc);setModal("npc");}}]:[]),
                      {label:"Excluir",icon:"trash",danger:true,confirm:true,confirmMsg:`Remover ${nome}?`,toastLabel:`NPC "${nome}" removido`,onClick:()=>updCamp(c=>({...c,npcs:c.npcs.filter(n2=>n2!==npc)}))},
                    ]}/>
                  </div>
                </div>
                {!hasFullFicha&&(npc.aparencia||npc.desc)&&<p style={{fontSize:11,color:`${C.parch}45`,lineHeight:1.4,margin:"4px 0 0",fontStyle:"italic"}}>{npc.aparencia||npc.desc}</p>}
                {!hasFullFicha&&(npc.motivacao||npc.motivation)&&<p style={{fontSize:11,color:`${C.parch}50`,lineHeight:1.4,margin:"4px 0 0",display:"flex",alignItems:"center",gap:4}}><Ico k="target" sz={2}/> {npc.motivacao||npc.motivation}</p>}
                {!hasFullFicha&&(npc.notas||npc.relation)&&<p style={{fontSize:11,color:`${C.parch}40`,lineHeight:1.4,margin:"4px 0 0",whiteSpace:"pre-wrap",display:"flex",alignItems:"center",gap:4}}><Ico k="lock" sz={2}/> {npc.notas||npc.relation}</p>}
                {hasFullFicha&&<p style={{fontSize:11,color:`${C.parch}30`,margin:"6px 0 0",fontStyle:"italic"}}>Clique para ver a ficha completa</p>}
              </div>
              );
            })}
          </div>
        }
      </div>}
      {/* ── Linha do tempo ─────────────────────────────────────────────── */}
      {(camp?.timeline||[]).length>0&&<div style={{maxWidth:800,margin:"0 auto",padding:"0 20px 28px"}}>
        <div style={{height:1,background:"rgba(255,255,255,.06)",marginBottom:20}}/>
        <p style={S.label}>Linha do tempo</p>
        <div style={{borderLeft:`2px solid ${C.gold}30`,paddingLeft:20,display:"flex",flexDirection:"column",gap:14,marginTop:12}}>
          {(camp.timeline||[]).map((ev,i)=>(
            <div key={ev.id||i} style={{position:"relative"}}>
              <div style={{position:"absolute",left:-29,top:6,width:16,height:16,borderRadius:"50%",background:C.nightDark,border:`2px solid ${C.gold}`,display:"flex",alignItems:"center",justifyContent:"center"}}>
                <div style={{width:6,height:6,borderRadius:"50%",background:C.gold}}/>
              </div>
              <div style={{...S.card,padding:12}}>
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:3}}>
                  <span style={{fontSize:10,fontWeight:700,color:`${C.gold}70`}}>{ev.date}</span>
                  {role==="mestre"&&<KebabMenu items={[
                    {label:"Editar",icon:"pen",onClick:()=>setEditTl(ev)},
                    {label:"Excluir",icon:"trash",danger:true,confirm:true,confirmMsg:"Remover evento?",toastLabel:"Evento removido",onClick:()=>updCamp(c=>({...c,timeline:c.timeline.filter((_,j)=>j!==i)}))},
                  ]}/>}
                </div>
                <p style={{fontWeight:700,color:C.parch,fontSize:13,margin:"0 0 2px"}}>{ev.title}</p>
                {ev.description&&<p style={{fontSize:11,color:`${C.parch}50`,margin:0}}>{ev.description}</p>}
              </div>
            </div>
          ))}
        </div>
      </div>}
      {editTl&&<QuickEditModal
        fields={[
          {key:"title",label:"Título",value:editTl.title,placeholder:"Ex: A queda de Arthos"},
          {key:"date",label:"Data / Marcador",value:editTl.date,placeholder:"Ex: EP. 3"},
          {key:"description",label:"Descrição",value:editTl.description,placeholder:"O que aconteceu?"},
        ]}
        setModal={()=>setEditTl(null)}
        onSave={d=>updCamp(c=>({...c,timeline:c.timeline.map(t=>t.id===editTl.id?{...t,...d}:t)}))}
      />}
    </div>
  );
}

const RECURSOS_LABEL = ["","Miserável","Pobre","Humilde","Estável","Próspero","Abastado","Rico","Opulento"];
