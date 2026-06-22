import { useState, useRef, useEffect } from "react";
import { C, S, BF } from "../../constants/theme.js";
import { Ico } from "../ui/Ico.jsx";
import { Overlay } from "../ui/Overlay.jsx";
import { EditBtn, KebabMenu } from "../ui/Buttons.jsx";
import { showToast } from "../ui/Toast.jsx";
import { sb, hasSb } from "../../lib/supabase.js";
import { uploadArquivo, fetchArquivos, getSignedUrl, deleteArquivo } from "../../lib/arquivos.js";

// Armazena blob URLs em memória para arquivos carregados localmente (fallback sem Supabase)
const _blobStore = new Map();

export default function Arquivos({camp, role, updCamp, goTo, user}) {
  const fileInputRef = useRef(null);
  const [fileModal, setFileModal]   = useState(null);   // {file, url}
  const [sbFiles, setSbFiles]       = useState(null);   // null = não carregado ainda
  const [uploading, setUploading]   = useState(false);
  const [signedUrls, setSignedUrls] = useState({});     // {storage_path: signedUrl}
  if (!camp) return null;

  const usingSb = hasSb && !!user?.id;

  // Carrega arquivos do Supabase ao montar
  useEffect(() => {
    if (!usingSb || !camp?.id) return;
    fetchArquivos(camp.id)
      .then(rows => setSbFiles(rows))
      .catch(e => console.warn('[arquivos] fetch falhou:', e.message));
  }, [camp?.id, usingSb]);

  // Biblioteca: Supabase quando disponível, localStorage como fallback
  const biblioteca = usingSb ? (sbFiles || []) : (camp.biblioteca || []);

  const fileIcon = (ftype) =>
    ftype?.startsWith("image/") ? "image_"
    : ftype?.includes("pdf")   ? "chip"
    : ftype?.startsWith("audio/") ? "music_"
    : ftype?.startsWith("video/") ? "film_"
    : "clip_";

  const fmtSize = (b) =>
    b > 1048576 ? `${(b/1048576).toFixed(1)} MB`
    : b > 1024   ? `${(b/1024).toFixed(0)} KB`
    : `${b} B`;

  const handleUpload = async (files) => {
    if (!files || !files.length) return;
    if (usingSb) {
      // Supabase Storage
      setUploading(true);
      const uploaded = [];
      for (const f of Array.from(files)) {
        if (f.size > 10 * 1024 * 1024) { showToast(`"${f.name}" é grande demais (máx 10 MB)`, "warning"); continue; }
        try {
          const row = await uploadArquivo(f, camp.id, user.id);
          if (row) uploaded.push(row);
        } catch(e) {
          showToast(`Erro ao enviar "${f.name}": ${e.message}`, "error");
        }
      }
      setUploading(false);
      if (uploaded.length) {
        setSbFiles(prev => [...uploaded, ...(prev || [])]);
        showToast(`${uploaded.length} arquivo${uploaded.length>1?"s":""} enviado${uploaded.length>1?"s":""}`);
      }
    } else {
      // Fallback localStorage + blob
      const newFiles = Array.from(files).map(f => {
        const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
        _blobStore.set(id, URL.createObjectURL(f));
        return {id, name:f.name, size:f.size, ftype:f.type, uploadedAt:new Date().toLocaleDateString('pt-BR')};
      });
      if (newFiles.length) {
        updCamp(c=>({...c, biblioteca:[...(c.biblioteca||[]), ...newFiles]}));
        showToast(`${newFiles.length} arquivo${newFiles.length>1?"s":""} adicionado${newFiles.length>1?"s":""}`);
      }
    }
  };

  const handleDelete = async (file) => {
    if (usingSb && file.storage_path) {
      try {
        await deleteArquivo(file.id, file.storage_path);
        setSbFiles(prev => (prev||[]).filter(f => f.id !== file.id));
        setSignedUrls(prev => { const n={...prev}; delete n[file.storage_path]; return n; });
        showToast("Arquivo removido");
      } catch(e) {
        showToast("Erro ao remover arquivo", "error");
      }
    } else {
      const url = _blobStore.get(file.id);
      if (url) { URL.revokeObjectURL(url); _blobStore.delete(file.id); }
      updCamp(c=>({...c, biblioteca:(c.biblioteca||[]).filter(f=>f.id!==file.id)}));
    }
  };

  const getUrl = async (file) => {
    if (usingSb && file.storage_path) {
      if (signedUrls[file.storage_path]) return signedUrls[file.storage_path];
      try {
        const url = await getSignedUrl(file.storage_path);
        if (url) setSignedUrls(prev => ({...prev, [file.storage_path]: url}));
        return url;
      } catch(e) { return null; }
    }
    return file.mock ? null : _blobStore.get(file.id);
  };

  const openFileModal = async (file) => {
    const url = await getUrl(file);
    if (url) setFileModal({file, url});
  };

  function FileCard({file}) {
    const localUrl = file.mock ? null : _blobStore.get(file.id);
    const cachedUrl = file.storage_path ? signedUrls[file.storage_path] : localUrl;
    const hasUrl = !!cachedUrl;
    const isImg = file.ftype?.startsWith("image/");
    const thumbKey = file.mock ? fileIcon(file.ftype) : (isImg&&hasUrl ? null : fileIcon(file.ftype));
    const dateStr = file.uploadedAt || (file.created_at ? new Date(file.created_at).toLocaleDateString('pt-BR') : '');
    return (
      <div style={{...S.card, overflow:"hidden", display:"flex", flexDirection:"column"}}>
        <div
          onClick={()=>!file.mock&&openFileModal(file)}
          style={{height:90, background:"rgba(255,255,255,.04)", display:"flex", alignItems:"center", justifyContent:"center", cursor:!file.mock?"pointer":"default", overflow:"hidden", flexShrink:0, position:"relative"}}
        >
          {!thumbKey&&cachedUrl
            ? <img src={cachedUrl} style={{width:"100%",height:"100%",objectFit:"cover"}} alt={file.name}/>
            : <Ico k={thumbKey||"clip_"} sz={6}/>
          }
          {file.mock&&<span style={{position:"absolute",top:4,right:6,fontSize:9,fontWeight:700,textTransform:"uppercase",letterSpacing:"0.08em",color:`${C.gold}70`,background:`${C.gold}10`,border:`1px solid ${C.gold}20`,borderRadius:4,padding:"1px 5px"}}>exemplo</span>}
        </div>
        <div style={{padding:"10px 12px", flex:1, display:"flex", flexDirection:"column", gap:4}}>
          <p style={{fontSize:12,fontWeight:600,color:C.parch,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}} title={file.name}>{file.name}</p>
          <p style={{fontSize:10,color:`${C.parch}30`}}>{fmtSize(file.size)} · {dateStr}</p>
          <div style={{display:"flex",gap:6,marginTop:6,alignItems:"center"}}>
            {file.mock
              ? <span style={{fontSize:10,color:`${C.parch}25`,fontStyle:"italic",flex:1}}>arquivo de exemplo</span>
              : <button onClick={()=>openFileModal(file)} style={{...S.btnGhost,padding:"4px 10px",fontSize:11,flex:1,display:"inline-flex",alignItems:"center",gap:4}}><Ico k="folder_" sz={2}/> Ver arquivo</button>
            }
            {role==="mestre"&&!file.mock&&<KebabMenu items={[{label:"Excluir",icon:"trash",danger:true,confirm:true,confirmMsg:`Remover "${file.name}"?`,toastLabel:"Arquivo removido",onClick:()=>handleDelete(file)}]}/>}
          </div>
        </div>
      </div>
    );
  }

  const episodesWithFiles = (camp.episodes||[]).filter(e=>(e.arquivos||[]).length>0).sort((a,b)=>b.n-a.n);

  return (
    <div style={{maxWidth:800, margin:"0 auto", padding:"28px 20px"}}>
      <button onClick={()=>goTo("mesa")} style={{background:"none",border:"none",color:`${C.parch}40`,cursor:"pointer",fontSize:12,padding:0,marginBottom:12}}>← Mesa</button>
      <p style={S.eyebrow}>O Acervo</p>
      <h1 style={{fontSize:20,fontWeight:700,color:C.parch,margin:"4px 0 24px"}}>Arquivos da Mesa</h1>

      {/* Zona de upload — só para o mestre */}
      {role==="mestre"&&(
        <div
          onDragOver={e=>{if(uploading)return;e.preventDefault();e.currentTarget.style.borderColor=C.gold;e.currentTarget.style.background=`${C.gold}08`;}}
          onDragLeave={e=>{e.currentTarget.style.borderColor="rgba(255,255,255,.12)";e.currentTarget.style.background="transparent";}}
          onDrop={e=>{e.preventDefault();e.currentTarget.style.borderColor="rgba(255,255,255,.12)";e.currentTarget.style.background="transparent";if(!uploading)handleUpload(e.dataTransfer.files);}}
          onClick={()=>!uploading&&fileInputRef.current?.click()}
          style={{border:`2px dashed ${uploading?C.gold:"rgba(255,255,255,.12)"}`,borderRadius:14,padding:"28px 20px",textAlign:"center",cursor:uploading?"wait":"pointer",transition:"border-color .15s,background .15s",marginBottom:28,background:uploading?`${C.gold}06`:"transparent"}}
        >
          <div style={{display:"flex",justifyContent:"center",marginBottom:8}}><Ico k="folder_" sz={5}/></div>
          {uploading
            ? <p style={{color:C.gold,fontWeight:600,fontSize:14,marginBottom:4}}>Enviando arquivos…</p>
            : <p style={{color:C.parch,fontWeight:600,fontSize:14,marginBottom:4}}>Arraste arquivos aqui</p>
          }
          <p style={{color:`${C.parch}40`,fontSize:12}}>ou clique para selecionar · imagens, PDFs, áudio, mapas · máx 10 MB</p>
          <input ref={fileInputRef} type="file" multiple style={{display:"none"}} onChange={e=>{handleUpload(e.target.files);e.target.value="";}}/>
        </div>
      )}

      {/* Biblioteca global */}
      {biblioteca.length>0&&(
        <>
          <p style={{...S.label,marginBottom:12}}>Biblioteca da mesa</p>
          <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(148px,1fr))",gap:12,marginBottom:36}}>
            {biblioteca.map(f=><FileCard key={f.id} file={f}/>)}
          </div>
        </>
      )}
      {biblioteca.length===0&&role!=="mestre"&&(
        <div style={{padding:48,textAlign:"center",border:"2px dashed rgba(255,255,255,.07)",borderRadius:14,marginBottom:32}}>
          <div style={{marginBottom:8,display:"flex",justifyContent:"center"}}><Ico k="env" sz={5}/></div>
          <p style={{color:`${C.parch}40`,fontStyle:"italic",fontSize:13}}>Nenhum arquivo disponível ainda.</p>
        </div>
      )}
      {role==="jogador"&&biblioteca.some(f=>f.mock)&&(
        <div style={{background:`${C.gold}08`,border:`1px solid ${C.gold}20`,borderRadius:10,padding:"10px 14px",marginBottom:20,display:"flex",alignItems:"center",gap:8}}>
          <Ico k="bulb" sz={3}/>
          <p style={{fontSize:12,color:`${C.gold}80`,margin:0}}>O mestre da mesa compartilha arquivos aqui — mapas, imagens e documentos que todos os jogadores podem acessar.</p>
        </div>
      )}

      {/* Por episódio */}
      {episodesWithFiles.length>0&&(
        <>
          <p style={{...S.label,marginBottom:12}}>Por episódio</p>
          <div style={{display:"flex",flexDirection:"column",gap:12,marginBottom:32}}>
            {episodesWithFiles.map(ep=>(
              <div key={ep.n} style={{...S.card,overflow:"hidden"}}>
                <div style={{padding:"12px 16px",borderBottom:"1px solid rgba(255,255,255,.06)",display:"flex",alignItems:"center",gap:8}}>
                  <span style={S.eyebrow}>EP. {ep.n}</span>
                  <span style={{fontSize:13,fontWeight:600,color:C.parch,flex:1,marginLeft:6}}>{ep.title}</span>
                  <span style={{fontSize:11,color:`${C.parch}40`,marginRight:8}}>{ep.arquivos.length} arquivo{ep.arquivos.length>1?"s":""}</span>
                  <button onClick={()=>goTo("diario")} style={{background:"none",border:"none",cursor:"pointer",fontSize:11,color:`${C.gold}60`,padding:0,whiteSpace:"nowrap",display:"inline-flex",alignItems:"center",gap:4}}><Ico k="book" sz={2}/> ver episódio</button>
                </div>
                <div style={{padding:12,display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(148px,1fr))",gap:10}}>
                  {ep.arquivos.map(f=>{
                    const hasUrl = !!f.storage_path || !!f.preview || !!_blobStore.get(f.id);
                    const handleEpClick = async () => {
                      if (!hasUrl) return;
                      if (f.storage_path) {
                        const url = signedUrls[f.storage_path] || await getSignedUrl(f.storage_path).catch(()=>null);
                        if (url) { setSignedUrls(p=>({...p,[f.storage_path]:url})); openFileModal(f); }
                      } else {
                        const url = f.preview || _blobStore.get(f.id);
                        if (url) setFileModal({file:f, url});
                      }
                    };
                    const handleEpDelete = async () => {
                      if (f.storage_path) {
                        await deleteArquivo(f.id, f.storage_path).catch(e=>console.warn('[ep arquivo] delete falhou:',e.message));
                      }
                      updCamp(c=>({...c,episodes:c.episodes.map(e=>e.n===ep.n?{...e,arquivos:(e.arquivos||[]).filter(a=>a.id!==f.id)}:e)}));
                    };
                    return (
                    <div key={f.id} style={{...S.card,padding:12,display:"flex",alignItems:"center",gap:10,position:"relative"}}>
                      <div onClick={handleEpClick} style={{display:"flex",alignItems:"center",gap:10,flex:1,minWidth:0,cursor:hasUrl?"pointer":"default"}}>
                        <div style={{flexShrink:0,display:"flex",alignItems:"center"}}><Ico k={fileIcon(f.ftype)} sz={4}/></div>
                        <div style={{flex:1,minWidth:0}}>
                          <p style={{fontSize:12,fontWeight:600,color:C.parch,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{f.name}</p>
                          <p style={{fontSize:10,color:hasUrl?`${C.gold}60`:`${C.parch}30`}}>{hasUrl?"Ver arquivo":"sem upload"}</p>
                        </div>
                      </div>
                      {role==="mestre"&&<KebabMenu items={[{label:"Excluir",icon:"trash",danger:true,confirm:true,confirmMsg:`Remover "${f.name}"?`,toastLabel:"Arquivo removido",onClick:handleEpDelete}]}/>}
                    </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {biblioteca.length===0&&episodesWithFiles.length===0&&role==="mestre"&&(
        <p style={{textAlign:"center",color:`${C.parch}30`,fontSize:12,fontStyle:"italic",marginTop:8}}>Nenhum arquivo adicionado ainda — arraste algo acima para começar.</p>
      )}

      {/* Modal de arquivo */}
      {fileModal&&(()=>{
        const {file,url}=fileModal;
        const isImg=file.ftype?.startsWith("image/");
        const doDownload=()=>{const a=document.createElement('a');a.href=url;a.download=file.name;document.body.appendChild(a);a.click();document.body.removeChild(a);};
        const ftypeLabel=file.ftype?.startsWith("image/")?"Imagem":file.ftype?.includes("pdf")?"PDF":file.ftype?.startsWith("audio/")?"Áudio":file.ftype?.startsWith("video/")?"Vídeo":"Arquivo";
        return (
        <Overlay onClose={()=>setFileModal(null)}>
          {/* Header */}
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"14px 16px",borderBottom:"1px solid rgba(255,255,255,.08)",gap:12}}>
            <div style={{display:"flex",alignItems:"center",gap:10,flex:1,minWidth:0}}>
              <Ico k={fileIcon(file.ftype)} sz={4}/>
              <div style={{minWidth:0}}>
                <p style={{fontWeight:700,color:C.parch,fontSize:14,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{file.name}</p>
                <p style={{fontSize:11,color:`${C.parch}40`,marginTop:1}}>{ftypeLabel}{file.size?` · ${fmtSize(file.size)}`:""}{file.uploadedAt?` · ${file.uploadedAt}`:""}</p>
              </div>
            </div>
            <button onClick={()=>setFileModal(null)} style={{background:"none",border:"none",color:`${C.parch}40`,cursor:"pointer",fontSize:22,lineHeight:1,flexShrink:0,padding:"0 2px"}}>×</button>
          </div>
          {/* Preview (imagem) */}
          {isImg&&url&&(
            <div style={{flex:1,overflow:"auto",display:"flex",alignItems:"center",justifyContent:"center",padding:16,background:"rgba(0,0,0,.3)"}}>
              <img src={url} style={{maxWidth:"100%",maxHeight:"55dvh",borderRadius:8,objectFit:"contain",boxShadow:"0 4px 24px rgba(0,0,0,.5)"}} alt={file.name}/>
            </div>
          )}
          {/* Preview placeholder (não-imagem) */}
          {!isImg&&(
            <div style={{flex:1,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:12,padding:32,opacity:.5}}>
              <Ico k={fileIcon(file.ftype)} sz={8}/>
              <p style={{fontSize:13,color:`${C.parch}50`,textAlign:"center"}}>Pré-visualização não disponível para este tipo de arquivo.</p>
            </div>
          )}
          {/* Footer */}
          <div style={{padding:"14px 16px",borderTop:"1px solid rgba(255,255,255,.08)",display:"flex",gap:10,justifyContent:"flex-end",alignItems:"center"}}>
            <button onClick={()=>setFileModal(null)} style={{...S.btnGhost,padding:"8px 16px"}}>Fechar</button>
            <button onClick={doDownload} style={{...S.btnGold,padding:"8px 20px",display:"inline-flex",alignItems:"center",gap:6}}><Ico k="folder_" sz={2}/> Baixar arquivo</button>
          </div>
        </Overlay>
        );
      })()}
    </div>
  );
}

