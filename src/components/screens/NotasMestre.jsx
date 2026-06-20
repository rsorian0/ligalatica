import { useState } from "react";
import { C, S, BF } from "../../constants/theme.js";
import { Ico } from "../ui/Ico.jsx";
import { EditBtn, DelBtn, KebabMenu } from "../ui/Buttons.jsx";
import { showToast } from "../ui/Toast.jsx";
import { Overlay } from "../ui/Overlay.jsx";
import { InlineField } from "../ui/InlineField.jsx";

export default function NotasMestre({camp, updCamp, goTo}) {
  const [npcForm, setNpcForm]   = useState(null); // null | {id?,nome,aparencia,motivacao,relacao}
  const [hookForm, setHookForm] = useState(null); // null | {id?,title,desc,status}
  if (!camp) return null;

  const npcs        = camp.npcs        || [];
  const hooks       = camp.hooks       || [];
  const playerNotes = camp.playerNotes || {};

  /* ── NPC ── */
  const saveNpc = (f) => {
    if (!(f.nome||f.name||"").trim()) return;
    // C3: merge instead of replace to preserve full-ficha NPC fields
    if (f.id) updCamp(c=>({...c, npcs:c.npcs.map(n=>n.id===f.id?{...n,...f}:n)}));
    else      updCamp(c=>({...c, npcs:[...(c.npcs||[]), {...f, id:Date.now()}]}));
    setNpcForm(null);
  };
  const deleteNpc = (id) => updCamp(c=>({...c, npcs:(c.npcs||[]).filter(n=>n.id!==id)}));

  /* ── Hooks ── */
  const HOOK_CYCLE = {latente:"ativo", ativo:"resolvido", resolvido:"latente"};
  const HOOK_META  = {
    latente:  {label:"Latente",  icon:"moon",  color:C.arcane},
    ativo:    {label:"Ativo",    icon:"fire",  color:C.amber},
    resolvido:{label:"Resolvido",icon:"check_",color:C.emerald},
  };
  const saveHook = (f) => {
    if (!f.title.trim()) return;
    if (f.id) updCamp(c=>({...c, hooks:c.hooks.map(h=>h.id===f.id?f:h)}));
    else      updCamp(c=>({...c, hooks:[...(c.hooks||[]), {...f, id:Date.now(), status:f.status||"latente"}]}));
    setHookForm(null);
  };
  const deleteHook  = (id) => updCamp(c=>({...c, hooks:(c.hooks||[]).filter(h=>h.id!==id)}));
  const cycleStatus = (id) => updCamp(c=>({...c, hooks:c.hooks.map(h=>h.id===id?{...h,status:HOOK_CYCLE[h.status]||"latente"}:h)}));

  /* ── Player notes ── */
  const saveNote = (char, v) => updCamp(c=>({...c, playerNotes:{...(c.playerNotes||{}), [char]:v}}));

  /* ── NPC form overlay ── */
  function NpcFormOverlay({f, setF, onSave}) {
    // B4: standardize on Portuguese keys {nome,aparencia,motivacao,relacao}
    // Backwards-compat: seed old English-key NPCs into Portuguese keys
    const init = {nome:f.nome||f.name||"",aparencia:f.aparencia||f.desc||"",motivacao:f.motivacao||f.motivation||"",relacao:f.relacao||f.relation||""};
    const [d, setD] = useState({...f,...init});
    const field = (k,label,ph,multi=false) => (
      <div>
        <label style={S.label}>{label}</label>
        {multi
          ? <textarea value={d[k]||""} onChange={e=>setD(x=>({...x,[k]:e.target.value}))} placeholder={ph} style={{...S.textarea,minHeight:72}}/>
          : <input value={d[k]||""} onChange={e=>setD(x=>({...x,[k]:e.target.value}))} placeholder={ph} style={S.input} autoFocus={k==="nome"}/>
        }
      </div>
    );
    return (
      <Overlay onClose={()=>setF(null)}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"12px 16px",borderBottom:"1px solid rgba(255,255,255,.08)"}}>
          <span style={{fontWeight:700,color:C.parch,fontSize:15}}>{f.id?"Editar NPC":"Novo NPC"}</span>
          <button onClick={()=>setF(null)} style={{background:"none",border:"none",color:`${C.parch}40`,cursor:"pointer",fontSize:20}}>×</button>
        </div>
        <div style={{padding:16,display:"flex",flexDirection:"column",gap:12,overflowY:"auto",maxHeight:"60dvh"}}>
          {field("nome","Nome","Ex: Capitã Dara")}
          {field("aparencia","Aparência / descrição","Como ele aparece, o que chama atenção…",true)}
          {field("motivacao","Motivação","O que ele quer, o que teme…",true)}
          {field("relacao","Relação com os PJs","Como se conecta com o grupo…",true)}
        </div>
        <div style={{display:"flex",justifyContent:"flex-end",gap:10,padding:"12px 16px",borderTop:"1px solid rgba(255,255,255,.08)"}}>
          <button style={S.btnGhost} onClick={()=>setF(null)}>Cancelar</button>
          <button style={S.btnGold} onClick={()=>onSave(d)}>✓ Salvar</button>
        </div>
      </Overlay>
    );
  }

  /* ── Hook form overlay ── */
  function HookFormOverlay({f, setF, onSave}) {
    const [d, setD] = useState({title:"",desc:"",status:"latente",...f});
    return (
      <Overlay onClose={()=>setF(null)}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"12px 16px",borderBottom:"1px solid rgba(255,255,255,.08)"}}>
          <span style={{fontWeight:700,color:C.parch,fontSize:15}}>{f.id?"Editar gancho":"Novo gancho"}</span>
          <button onClick={()=>setF(null)} style={{background:"none",border:"none",color:`${C.parch}40`,cursor:"pointer",fontSize:20}}>×</button>
        </div>
        <div style={{padding:16,display:"flex",flexDirection:"column",gap:12,overflowY:"auto",maxHeight:"60dvh"}}>
          <div>
            <label style={S.label}>Título</label>
            <input value={d.title} onChange={e=>setD(x=>({...x,title:e.target.value}))} placeholder="Ex: A Carga Proibida" style={S.input} autoFocus/>
          </div>
          <div>
            <label style={S.label}>Descrição</label>
            <textarea value={d.desc} onChange={e=>setD(x=>({...x,desc:e.target.value}))} placeholder="O que o mestre sabe sobre esse gancho…" style={{...S.textarea,minHeight:80}}/>
          </div>
          <div>
            <label style={S.label}>Estado inicial</label>
            <div style={{display:"flex",gap:8}}>
              {Object.entries(HOOK_META).map(([k,m])=>(
                <button key={k} onClick={()=>setD(x=>({...x,status:k}))}
                  style={{flex:1,padding:"8px 0",borderRadius:8,border:`1px solid ${d.status===k?m.color:"rgba(255,255,255,.1)"}`,background:d.status===k?`${m.color}18`:"transparent",color:d.status===k?m.color:`${C.parch}50`,cursor:"pointer",fontSize:12,fontWeight:600}}>
                  <Ico k={m.icon} sz={2}/> {m.label}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div style={{display:"flex",justifyContent:"flex-end",gap:10,padding:"12px 16px",borderTop:"1px solid rgba(255,255,255,.08)"}}>
          <button style={S.btnGhost} onClick={()=>setF(null)}>Cancelar</button>
          <button style={S.btnGold} onClick={()=>onSave(d)}>✓ Salvar</button>
        </div>
      </Overlay>
    );
  }

  const SectionHeader = ({label, onAdd, addLabel}) => (
    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12}}>
      <p style={S.label}>{label}</p>
      <button onClick={onAdd} style={{...S.btnGhost,padding:"5px 12px",fontSize:12}}>{addLabel}</button>
    </div>
  );
  const EmptyNote = ({text}) => (
    <div style={{padding:"20px 0",textAlign:"center",border:"1px dashed rgba(255,255,255,.07)",borderRadius:12,marginBottom:24}}>
      <p style={{color:`${C.parch}30`,fontSize:12,fontStyle:"italic"}}>{text}</p>
    </div>
  );

  return (
    <div style={{maxWidth:740,margin:"0 auto",padding:"28px 20px"}}>
      <button onClick={()=>goTo("mesa")} style={{background:"none",border:"none",color:`${C.parch}40`,cursor:"pointer",fontSize:12,padding:0,marginBottom:12}}>← Mesa</button>
      <p style={S.eyebrow}>Mestre · privado</p>
      <div style={{display:"flex",alignItems:"center",gap:10,margin:"4px 0 4px"}}>
        <h1 style={{fontSize:20,fontWeight:700,color:C.parch,margin:0}}>Caderno do Mestre</h1>
        <span style={{...S.pill,background:`${C.arcane}20`,color:C.arcane,border:`1px solid ${C.arcane}30`,fontSize:10,display:"inline-flex",alignItems:"center",gap:3}}><Ico k="lock" sz={2}/> Só você vê</span>
      </div>
      <p style={{fontSize:12,color:`${C.parch}30`,marginBottom:28}}>NPCs, ganchos e observações sobre os personagens.</p>

      {/* ── NPCs ── */}
      <SectionHeader label="Personagens não-jogadores" onAdd={()=>setNpcForm({nome:"",aparencia:"",motivacao:"",relacao:""})} addLabel="+ NPC"/>
      {npcs.length===0&&<EmptyNote text="Nenhum NPC registrado ainda."/>}
      <div style={{display:"flex",flexDirection:"column",gap:12,marginBottom:32}}>
        {npcs.map(npc=>(
          <div key={npc.id} style={{...S.card,padding:18}}>
            <div style={{display:"flex",alignItems:"flex-start",gap:10,marginBottom:(npc.aparencia||npc.desc||npc.motivacao||npc.motivation||npc.relacao||npc.relation)?12:0}}>
              <div style={{width:38,height:38,borderRadius:"50%",background:C.nightDark,border:`1.5px solid ${C.gold}30`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:15,fontWeight:700,color:C.gold,flexShrink:0}}>{(npc.nome||npc.name||"?").charAt(0)}</div>
              <div style={{flex:1}}>
                <p style={{fontWeight:700,color:C.parch,fontSize:15,margin:0}}>{npc.nome||npc.name}</p>
                {(npc.aparencia||npc.desc)&&<p style={{fontSize:12,color:`${C.parch}50`,marginTop:3,lineHeight:1.5}}>{npc.aparencia||npc.desc}</p>}
              </div>
              <div style={{flexShrink:0}}>
                <KebabMenu items={[
                  {label:"Editar",icon:"pen",onClick:()=>setNpcForm(npc)},
                  {label:"Excluir",icon:"trash",danger:true,confirm:true,confirmMsg:`Remover ${npc.name}?`,toastLabel:`NPC "${npc.name}" removido`,onClick:()=>deleteNpc(npc.id)},
                ]}/>
              </div>
            </div>
            {((npc.motivacao||npc.motivation)||(npc.relacao||npc.relation))&&(
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,paddingTop:12,borderTop:"1px solid rgba(255,255,255,.06)"}}>
                {(npc.motivacao||npc.motivation)&&(
                  <div>
                    <p style={{...S.eyebrow,marginBottom:4}}>Motivação</p>
                    <p style={{fontSize:12,color:`${C.parch}60`,lineHeight:1.5}}>{npc.motivacao||npc.motivation}</p>
                  </div>
                )}
                {(npc.relacao||npc.relation)&&(
                  <div>
                    <p style={{...S.eyebrow,marginBottom:4}}>Relação c/ PJs</p>
                    <p style={{fontSize:12,color:`${C.parch}60`,lineHeight:1.5}}>{npc.relacao||npc.relation}</p>
                  </div>
                )}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* ── Ganchos ── */}
      <SectionHeader label="Ganchos narrativos" onAdd={()=>setHookForm({title:"",desc:"",status:"latente"})} addLabel="+ Gancho"/>
      {hooks.length===0&&<EmptyNote text="Nenhum gancho registrado ainda."/>}
      <div style={{display:"flex",flexDirection:"column",gap:10,marginBottom:32}}>
        {hooks.map(h=>{
          const m=HOOK_META[h.status]||HOOK_META.latente;
          return (
            <div key={h.id} style={{...S.card,padding:16,borderLeft:`3px solid ${m.color}50`}}>
              <div style={{display:"flex",alignItems:"flex-start",gap:8}}>
                <div style={{flex:1}}>
                  <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:6}}>
                    <button onClick={()=>cycleStatus(h.id)}
                      style={{...S.pill,background:`${m.color}18`,color:m.color,border:`1px solid ${m.color}40`,cursor:"pointer",fontSize:10,userSelect:"none"}}>
                      <Ico k={m.icon} sz={2}/> {m.label}
                    </button>
                  </div>
                  <p style={{fontWeight:700,color:C.parch,fontSize:14,margin:"0 0 4px"}}>{h.title}</p>
                  {h.desc&&<p style={{fontSize:12,color:`${C.parch}55`,lineHeight:1.6}}>{h.desc}</p>}
                </div>
                <div style={{flexShrink:0}}>
                  <KebabMenu items={[
                    {label:"Editar",icon:"pen",onClick:()=>setHookForm(h)},
                    {label:"Excluir",icon:"trash",danger:true,confirm:true,confirmMsg:`Remover "${h.title}"?`,toastLabel:`Gancho "${h.title}" removido`,onClick:()=>deleteHook(h.id)},
                  ]}/>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* ── Notas por personagem ── */}
      <p style={{...S.label,marginBottom:12}}>Notas por personagem</p>
      {!(camp.players||[]).length&&<EmptyNote text="Nenhum personagem na campanha ainda."/>}
      <div style={{display:"flex",flexDirection:"column",gap:12,marginBottom:32}}>
        {(camp.players||[]).map(p=>(
          <div key={p.char} style={{...S.card,padding:16}}>
            <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:12}}>
              {p.avatar?<img src={p.avatar} style={{width:36,height:36,borderRadius:"50%",objectFit:"cover",border:`1.5px solid ${C.gold}30`,flexShrink:0}} alt={p.char}/>:<div style={{width:36,height:36,borderRadius:"50%",background:C.nightDark,border:`1.5px solid ${C.gold}30`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:14,fontWeight:700,color:C.gold,flexShrink:0}}>{p.char.charAt(0)}</div>}
              <div>
                <p style={{fontWeight:700,color:C.parch,fontSize:14,margin:0}}>{p.char}</p>
                <p style={{fontSize:11,color:`${C.parch}40`}}>{p.role} · {p.name}</p>
              </div>
            </div>
            <InlineField
              multiline
              value={playerNotes[p.char]||""}
              onSave={v=>saveNote(p.char,v)}
              placeholder="Observações, comportamento, arcos pessoais, o que explorar…"
            />
          </div>
        ))}
      </div>

      {npcForm  && <NpcFormOverlay  f={npcForm}  setF={setNpcForm}  onSave={saveNpc}/>}
      {hookForm && <HookFormOverlay f={hookForm} setF={setHookForm} onSave={saveHook}/>}
    </div>
  );
}

