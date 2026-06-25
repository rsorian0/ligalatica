import { useState, useRef } from "react";
import { C, S } from "../../constants/theme.js";
import { Ico } from "../ui/Ico.jsx";
import { Overlay, ModalBar } from "../ui/Overlay.jsx";
import { KebabMenu } from "../ui/Buttons.jsx";

export function EpisodioWizard({camp,setModal,onDone}) {
  const n = ((camp?.episodes||[]).reduce((m,e)=>Math.max(m,e.n||0),0))+1;
  const today = new Date().toLocaleDateString('pt-BR');
  // cenas = também são os marcos da timeline (cada cena com título vira um marco)
  const [d,setD] = useState({step:1,title:`Sessão ${n}`,when:today,mood:[],summary:"",cenas:[],arquivos:[],xp:{}});
  const liberados = (camp?.players||[]).filter(p=>p.status==="liberada");
  const fileInputRef = useRef(null);
  const MOODS=[["macao","Ação"],["mdrama","Drama"],["mmisterio","Mistério"],["mcomedia","Comédia"],["mtensao","Tensão"],["mtragedia","Tragédia"],["mvitoria","Vitória"],["mhorror","Horror"],["mrevelacao","Revelação"],["mromance","Romance"],["mexplora","Exploração"],["mpolitica","Política"]];
  const toggleMood=(v)=>setD(x=>({...x,mood:x.mood.includes(v)?x.mood.filter(m=>m!==v):[...x.mood,v]}));
  const addCena=()=>setD(x=>({...x,cenas:[...x.cenas,{id:Date.now()+Math.random(),title:"",desc:""}]}));
  const updCena=(id,field,val)=>setD(x=>({...x,cenas:x.cenas.map(c=>c.id===id?{...c,[field]:val}:c)}));
  const delCena=(id)=>setD(x=>({...x,cenas:x.cenas.filter(c=>c.id!==id)}));
  const onFilesSelected=(files)=>{
    const added=Array.from(files).map(f=>({id:Date.now()+Math.random(),name:f.name,size:f.size,ftype:f.type,
      preview:f.type.startsWith("image/")?URL.createObjectURL(f):null,
      _file:f})); // mantém o File original para upload no onDone
    setD(x=>({...x,arquivos:[...x.arquivos,...added]}));
  };
  const delArquivo=(id)=>setD(x=>({...x,arquivos:x.arquivos.filter(a=>a.id!==id)}));
  const total=6;
  const rowStyle={display:"flex",justifyContent:"space-between",padding:"6px 0",borderBottom:"1px solid rgba(255,255,255,.06)",fontSize:13,gap:8};
  const fileIcon=(ftype)=>ftype?.startsWith("image/")?"image_":ftype?.includes("pdf")?"chip":ftype?.startsWith("audio/")?"music_":ftype?.startsWith("video/")?"film_":"clip_";
  const fmtSize=(b)=>b>1048576?`${(b/1048576).toFixed(1)} MB`:b>1024?`${(b/1024).toFixed(0)} KB`:`${b} B`;

  const steps=[null,
    // Passo 1: Título + Data + Atmosfera
    <>
      <p style={S.eyebrow}>Novo episódio · {n}</p>
      <h2 style={{fontSize:16,fontWeight:700,color:C.parch,margin:"3px 0 4px"}}>Qual foi o título da sessão?</h2>
      <p style={{fontSize:12,color:`${C.parch}50`,marginBottom:14}}>Dê um nome ao capítulo que acaba de ocorrer.</p>
      <label style={S.label}>Título do capítulo</label>
      <input style={S.input} value={d.title} onChange={e=>setD(x=>({...x,title:e.target.value}))} placeholder="Ex: A Fuga de Estação Ômega" autoFocus/>
      <label style={{...S.label,marginTop:14}}>Quando foi a sessão?</label>
      <input style={S.input} value={d.when} onChange={e=>setD(x=>({...x,when:e.target.value}))} placeholder="dd/mm/aaaa"/>
      <label style={{...S.label,marginTop:14}}>Atmosfera</label>
      <p style={{fontSize:12,color:`${C.parch}40`,margin:"4px 0 10px"}}>Como foi o clima da sessão? Selecione quantos quiser.</p>
      <div style={{display:"flex",flexWrap:"wrap",gap:8}}>
        {MOODS.map(([icon,label])=>{const v=label;return(
          <button key={v} onClick={()=>toggleMood(v)} style={{background:d.mood.includes(v)?`${C.gold}22`:"rgba(255,255,255,.04)",border:`1px solid ${d.mood.includes(v)?C.gold+"70":"rgba(255,255,255,.1)"}`,borderRadius:20,padding:"6px 12px",color:d.mood.includes(v)?C.gold:`${C.parch}60`,fontSize:12,cursor:"pointer",transition:"all .15s",display:"inline-flex",alignItems:"center",gap:5}}>
            <Ico k={icon} sz={2}/> {label}
          </button>
        );})}
      </div>
    </>,
    // Passo 2: Resumo narrativo
    <>
      <p style={S.eyebrow}>O Acervo</p>
      <h2 style={{fontSize:16,fontWeight:700,color:C.parch,margin:"3px 0 4px"}}>Registre o que aconteceu</h2>
      <p style={{fontSize:12,color:`${C.parch}50`,marginBottom:12}}>Escreva como se fosse um livro. Vai para o Diário do Cronista.</p>
      <textarea style={{...S.textarea,height:190}} value={d.summary} onChange={e=>setD(x=>({...x,summary:e.target.value}))} placeholder="A nave caiu pesadamente na areia, levantando uma nuvem de poeira alaranjada..."/>
    </>,
    // Passo 3: Cenas (= marcos da timeline)
    <>
      <p style={S.eyebrow}>Cenas & Linha do tempo</p>
      <h2 style={{fontSize:16,fontWeight:700,color:C.parch,margin:"3px 0 4px"}}>O que aconteceu?</h2>
      <p style={{fontSize:12,color:`${C.parch}50`,marginBottom:4}}>Cada cena com título vira automaticamente um marco na linha do tempo.</p>
      <p style={{fontSize:11,color:`${C.parch}30`,marginBottom:14,fontStyle:"italic"}}>A descrição é opcional — é só pra você lembrar os detalhes depois.</p>
      <div style={{display:"flex",flexDirection:"column",gap:10}}>
        {d.cenas.map((cena,ci)=>(
          <div key={cena.id} style={{...S.card,padding:12,borderLeft:`2px solid ${C.gold}40`}}>
            <div style={{display:"flex",gap:8,marginBottom:8,alignItems:"center"}}>
              <span style={{fontSize:11,color:`${C.gold}60`,fontWeight:700,flexShrink:0}}>◌ {ci+1}</span>
              <input style={{...S.input,flex:1,marginBottom:0}} value={cena.title} onChange={e=>updCena(cena.id,"title",e.target.value)} placeholder="O que aconteceu? (vira um marco)"/>
              <KebabMenu items={[{label:"Excluir",icon:"trash",danger:true,confirm:true,confirmMsg:"Remover cena?",onClick:()=>delCena(cena.id)}]}/>
            </div>
            <textarea style={{...S.textarea,height:56,fontSize:12}} value={cena.desc} onChange={e=>updCena(cena.id,"desc",e.target.value)} placeholder="Detalhes da cena (opcional)…"/>
          </div>
        ))}
        <button style={{...S.btnGhost,alignSelf:"flex-start",fontSize:12}} onClick={addCena}>+ Adicionar cena</button>
        {d.cenas.length===0&&<p style={{fontSize:12,color:`${C.parch}30`,fontStyle:"italic",paddingLeft:2}}>Nenhuma cena ainda — pode pular.</p>}
      </div>
    </>,
    // Passo 4: XP livre por personagem
    (()=>{
      const setXp=(char,val)=>setD(x=>({...x,xp:{...x.xp,[char]:Math.max(0,val)}}));
      const xpTotal=liberados.reduce((s,p)=>s+(d.xp[p.char]||0),0);
      // Bug16: guard para lista vazia
      const distribuirIgual=()=>{
        if(liberados.length===0) return;
        const val=d.xp[liberados[0].char]||1;
        const upd={};liberados.forEach(p=>{upd[p.char]=val;});
        setD(x=>({...x,xp:{...x.xp,...upd}}));
      };
      return (
        <>
          <p style={S.eyebrow}>Distribuição de XP</p>
          <h2 style={{fontSize:16,fontWeight:700,color:C.parch,margin:"3px 0 4px"}}>Quanto cada um ganhou?</h2>
          <p style={{fontSize:12,color:`${C.parch}50`,marginBottom:6}}>Defina livremente o XP de cada personagem.</p>
          {liberados.length>0&&(
            <button onClick={distribuirIgual} style={{...S.pill,background:`${C.gold}15`,color:C.gold,border:`1px solid ${C.gold}30`,cursor:"pointer",marginBottom:14,fontSize:12}}>Distribuir igual para todos ({d.xp[liberados[0]?.char]||1} XP)</button>
          )}
          {liberados.length===0&&<p style={{fontSize:13,color:`${C.parch}30`,fontStyle:"italic",padding:"16px 0",textAlign:"center"}}>Nenhuma ficha liberada ainda.</p>}
          {liberados.map(p=>(
            <div key={p.char} style={{...S.card,padding:"10px 14px",marginBottom:10,display:"flex",alignItems:"center",justifyContent:"space-between"}}>
              <div style={{display:"flex",alignItems:"center",gap:8}}>
                {p.avatar?<img src={p.avatar} style={{width:28,height:28,borderRadius:"50%",objectFit:"cover"}} alt={p.char}/>:<div style={{width:28,height:28,borderRadius:"50%",background:C.nightDark,border:`1px solid ${C.gold}30`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:12,fontWeight:700,color:C.gold}}>{p.char.charAt(0)}</div>}
                <span style={{fontWeight:700,color:C.parch,fontSize:13}}>{p.char}</span>
              </div>
              <div style={{display:"flex",alignItems:"center",gap:8}}>
                <button onClick={()=>setXp(p.char,(d.xp[p.char]||0)-1)} style={{background:"rgba(255,255,255,.05)",border:"none",borderRadius:6,width:28,height:28,cursor:"pointer",color:C.parch,fontSize:16}}>−</button>
                <span style={{fontSize:22,fontWeight:900,color:(d.xp[p.char]||0)>0?C.gold:`${C.parch}30`,minWidth:24,textAlign:"center"}}>{d.xp[p.char]||0}</span>
                <button onClick={()=>setXp(p.char,(d.xp[p.char]||0)+1)} style={{background:`${C.gold}15`,border:"none",borderRadius:6,width:28,height:28,cursor:"pointer",color:C.gold,fontSize:16}}>+</button>
                <span style={{fontSize:11,color:`${C.parch}30`,marginLeft:2}}>XP</span>
              </div>
            </div>
          ))}
          {liberados.length>0&&<p style={{fontSize:11,color:`${C.parch}30`,textAlign:"right",marginTop:4}}>Total: {xpTotal} XP distribuídos</p>}
        </>
      );
    })(),
    // Passo 5: Arquivos (mockup de upload)
    <>
      <p style={S.eyebrow}>Acervo visual</p>
      <h2 style={{fontSize:16,fontWeight:700,color:C.parch,margin:"3px 0 4px"}}>Imagens, mapas e arquivos</h2>
      <p style={{fontSize:12,color:`${C.parch}50`,marginBottom:16}}>Suba os arquivos usados na sessão para revisitar depois — mapas, artes, fotos da mesa, músicas.</p>
      {/* Drop zone */}
      <div
        onDragOver={e=>{e.preventDefault();e.currentTarget.dataset.hover="1";e.currentTarget.style.borderColor=C.gold;e.currentTarget.style.background=`${C.gold}08`;}}
        onDragLeave={e=>{e.currentTarget.style.borderColor="rgba(255,255,255,.12)";e.currentTarget.style.background="transparent";}}
        onDrop={e=>{e.preventDefault();e.currentTarget.style.borderColor="rgba(255,255,255,.12)";e.currentTarget.style.background="transparent";onFilesSelected(e.dataTransfer.files);}}
        onClick={()=>fileInputRef.current?.click()}
        style={{border:"2px dashed rgba(255,255,255,.12)",borderRadius:12,padding:"28px 20px",textAlign:"center",cursor:"pointer",transition:"border-color .15s, background .15s",marginBottom:16}}
      >
        <div style={{display:"flex",justifyContent:"center",marginBottom:8}}><Ico k="folder_" sz={5}/></div>
        <p style={{color:C.parch,fontWeight:600,fontSize:14,marginBottom:4}}>Arraste arquivos aqui</p>
        <p style={{color:`${C.parch}40`,fontSize:12}}>ou clique para selecionar · imagens, PDFs, áudio…</p>
        <input ref={fileInputRef} type="file" multiple accept="image/*,.pdf,audio/*,video/*" style={{display:"none"}} onChange={e=>{onFilesSelected(e.target.files);e.target.value="";}}/>
      </div>
      {/* Grid de arquivos */}
      {d.arquivos.length>0&&(
        <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(90px,1fr))",gap:8}}>
          {d.arquivos.map(a=>(
            <div key={a.id} style={{position:"relative",borderRadius:10,overflow:"hidden",background:"rgba(255,255,255,.06)",aspectRatio:"1",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center"}}>
              {a.preview
                ?<img src={a.preview} style={{width:"100%",height:"100%",objectFit:"cover",display:"block"}} alt={a.name}/>
                :<div style={{display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",padding:8,gap:4,height:"100%"}}>
                  <span style={{fontSize:26}}>{fileIcon(a.ftype)}</span>
                  <p style={{fontSize:9,color:`${C.parch}60`,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",width:"100%",textAlign:"center",padding:"0 4px"}}>{a.name}</p>
                  <p style={{fontSize:9,color:`${C.parch}30`}}>{fmtSize(a.size)}</p>
                </div>
              }
              {/* overlay com nome no hover — simplificado: sempre visível se imagem */}
              {a.preview&&<div style={{position:"absolute",bottom:0,left:0,right:0,background:"rgba(0,0,0,.55)",padding:"3px 6px"}}>
                <p style={{fontSize:9,color:"rgba(255,255,255,.7)",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{a.name}</p>
              </div>}
              <KebabMenu items={[{label:"Excluir",icon:"trash",danger:true,confirm:true,confirmMsg:"Remover?",toastLabel:"Arquivo removido",onClick:()=>delArquivo(a.id)}]}/>
            </div>
          ))}
        </div>
      )}
      {d.arquivos.length===0&&<p style={{fontSize:12,color:`${C.parch}30`,fontStyle:"italic",textAlign:"center",marginTop:4}}>Nenhum arquivo ainda — pode pular.</p>}
    </>,
    // Passo 6: Confirmar
    <>
      <p style={S.eyebrow}>Confirmar</p>
      <h2 style={{fontSize:16,fontWeight:700,color:C.parch,margin:"3px 0 14px"}}>Selar o episódio</h2>
      <div style={{...S.card,padding:16,marginBottom:12}}>
        {[
          ["Título",d.title||"—"],
          ["Data",d.when||"—"],
          ["Atmosfera",d.mood.join(", ")||"—"],
          ["Registro",d.summary?`${d.summary.slice(0,60)}…`:"(vazio)"],
          ["Cenas / marcos",`${d.cenas.filter(c=>c.title).length} registradas`],
          ["Arquivos",(d.arquivos||[]).length?`${(d.arquivos||[]).length} arquivo${(d.arquivos||[]).length>1?"s":""}`:"nenhum"],
          ["XP",(()=>liberados.map(p=>`${p.char}: ${d.xp[p.char]||0}`).join(" · ")||"nenhuma ficha")()],
        ].map(([k,v])=>(
          <div key={k} style={rowStyle}>
            <span style={{color:`${C.parch}50`,flexShrink:0}}>{k}</span>
            <span style={{color:C.parch,fontWeight:500,textAlign:"right",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",maxWidth:200}}>{v}</span>
          </div>
        ))}
      </div>
      <p style={{fontSize:12,color:`${C.parch}40`}}>Ao confirmar, o episódio é criado e selado. O registro entra no Diário e os jogadores são notificados para evoluírem.</p>
    </>
  ];

  return (
    <Overlay onClose={()=>setModal(null)}>
      <ModalBar step={d.step} total={total} onClose={()=>setModal(null)}/>
      <div style={{flex:1,overflowY:"auto",padding:"16px 16px 4px"}}>{steps[d.step]}</div>
      <div style={{display:"flex",justifyContent:"space-between",padding:"12px 16px",borderTop:"1px solid rgba(255,255,255,.08)"}}>
        {d.step>1?<button style={S.btnGhost} onClick={()=>setD(x=>({...x,step:x.step-1}))}>← Voltar</button>:<div/>}
        {d.step<total
          ?<button style={{...S.btnGold,opacity:d.step===1&&!d.title.trim()?0.4:1}} onClick={()=>{if(d.step===1&&!d.title.trim())return;setD(x=>({...x,step:x.step+1}));}}>Continuar →</button>
          :<button style={S.btnGreen} onClick={()=>onDone(d)}>✓ Selar episódio</button>
        }
      </div>
    </Overlay>
  );
}

