import { useState } from "react";
import { C, S, BF } from "../../constants/theme.js";
import { Ico } from "../ui/Ico.jsx";
import { showToast } from "../ui/Toast.jsx";
import { Overlay } from "../ui/Overlay.jsx";
import { KebabMenu } from "../ui/Buttons.jsx";

// ── Notas do Jogador ─────────────────────────────────────────────────────────
export default function NotasJogador({char, updChar, goTo, camp}) {
  const [noteForm, setNoteForm] = useState(null); // null | {id?,label,content}
  if(!camp) return null;

  const notes = char?.notasJogador || [];

  const saveNote = (f) => {
    if(!f.label.trim()&&!f.content.trim()) return;
    const entry = {id:f.id||Date.now(), label:f.label.trim()||"Nota", content:f.content||""};
    if(f.id) updChar(p=>({...p, notasJogador:(p.notasJogador||[]).map(n=>n.id===f.id?entry:n)}));
    else     updChar(p=>({...p, notasJogador:[...(p.notasJogador||[]), entry]}));
    setNoteForm(null);
    showToast("Nota salva");
  };
  const deleteNote = (id) => { updChar(p=>({...p, notasJogador:(p.notasJogador||[]).filter(n=>n.id!==id)})); showToast("Nota removida","warning"); };

  function NoteFormOverlay({f, onClose}) {
    const [d, setD] = useState({label:"",content:"",...f});
    return (
      <Overlay onClose={onClose}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"12px 16px",borderBottom:"1px solid rgba(255,255,255,.08)"}}>
          <span style={{fontWeight:700,color:C.parch,fontSize:15}}>{f.id?"Editar nota":"Nova nota"}</span>
          <button onClick={onClose} style={{background:"none",border:"none",color:`${C.parch}40`,cursor:"pointer",fontSize:20}}>×</button>
        </div>
        <div style={{padding:16,display:"flex",flexDirection:"column",gap:12,overflowY:"auto",maxHeight:"60dvh"}}>
          <div>
            <label style={S.label}>Título</label>
            <input style={S.input} value={d.label} onChange={e=>setD(x=>({...x,label:e.target.value}))} placeholder='Ex: Pistas, Planos, Segredos…' autoFocus/>
          </div>
          <div>
            <label style={S.label}>Conteúdo</label>
            <textarea style={{...S.textarea,minHeight:140}} value={d.content} onChange={e=>setD(x=>({...x,content:e.target.value}))} placeholder="Escreva livremente…"/>
          </div>
        </div>
        <div style={{display:"flex",justifyContent:"flex-end",gap:10,padding:"12px 16px",borderTop:"1px solid rgba(255,255,255,.08)"}}>
          <button style={S.btnGhost} onClick={onClose}>Cancelar</button>
          <button style={S.btnGold} onClick={()=>saveNote(d)}>✓ Salvar</button>
        </div>
      </Overlay>
    );
  }

  return (
    <div style={{maxWidth:700, margin:"0 auto", padding:"28px 20px 48px"}}>
      <button onClick={()=>goTo("mesa")} style={{background:"none",border:"none",color:`${C.parch}40`,cursor:"pointer",fontSize:12,padding:0,marginBottom:12}}>← Mesa</button>
      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:4,flexWrap:"wrap",gap:8}}>
        <div>
          <p style={S.eyebrow}>Privado · só você vê</p>
          <h1 style={{fontSize:20,fontWeight:700,color:C.parch,margin:"3px 0 0",display:"flex",alignItems:"center",gap:8}}><Ico k="lock" sz={4}/> Minhas Notas</h1>
        </div>
        {char&&<button onClick={()=>setNoteForm({label:"",content:""})} style={{...S.btnGold,display:"inline-flex",alignItems:"center",gap:6}}><Ico k="pen" sz={2}/> Nova nota</button>}
      </div>

      {!char&&(
        <div style={{padding:48,textAlign:"center",border:"2px dashed rgba(255,255,255,.07)",borderRadius:14,marginTop:24}}>
          <div style={{display:"flex",justifyContent:"center",marginBottom:10}}><Ico k="lock" sz={6}/></div>
          <p style={{color:`${C.parch}40`,fontStyle:"italic",fontSize:13}}>Crie sua ficha para ter acesso às notas privadas.</p>
        </div>
      )}

      {char&&notes.length===0&&(
        <div style={{padding:48,textAlign:"center",border:"2px dashed rgba(255,255,255,.07)",borderRadius:14,marginTop:24}}>
          <div style={{display:"flex",justifyContent:"center",marginBottom:10}}><Ico k="notas" sz={6}/></div>
          <p style={{color:`${C.parch}40`,fontStyle:"italic",fontSize:13}}>Nenhuma nota ainda. Crie a primeira!</p>
          <button onClick={()=>setNoteForm({label:"",content:""})} style={{...S.btnGhost,marginTop:14,display:"inline-flex",alignItems:"center",gap:6}}>+ Adicionar nota</button>
        </div>
      )}

      {char&&notes.length>0&&(
        <div style={{display:"flex",flexDirection:"column",gap:12,marginTop:20}}>
          {notes.map(n=>(
            <div key={n.id} style={{...S.card,padding:"14px 16px"}}>
              <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:n.content?10:0,gap:8}}>
                <p style={{fontWeight:700,color:C.parch,fontSize:14,display:"flex",alignItems:"center",gap:6}}><Ico k="notas" sz={2}/> {n.label}</p>
                <KebabMenu items={[
                  {label:"Editar",icon:"pen",onClick:()=>setNoteForm({...n})},
                  {label:"Excluir",icon:"trash",danger:true,confirm:true,confirmMsg:"Remover nota?",toastLabel:"Nota removida",onClick:()=>deleteNote(n.id)},
                ]}/>
              </div>
              {n.content&&<p style={{fontSize:13,color:`${C.parch}65`,lineHeight:1.7,whiteSpace:"pre-wrap"}}>{n.content}</p>}
            </div>
          ))}
        </div>
      )}

      {noteForm&&<NoteFormOverlay f={noteForm} onClose={()=>setNoteForm(null)}/>}
    </div>
  );
}

