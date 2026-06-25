import { useState, useRef, useEffect } from "react";
import { C, S, BF } from "../../constants/theme.js";
import { Ico } from "../ui/Ico.jsx";
import { Overlay } from "../ui/Overlay.jsx";
import { KebabMenu } from "../ui/Buttons.jsx";
import { showToast } from "../ui/Toast.jsx";
import { sb, hasSb } from "../../lib/supabase.js";
import { uploadArquivo, fetchArquivos, getSignedUrl, deleteArquivo } from "../../lib/arquivos.js";

// Armazena blob URLs em memória para arquivos carregados localmente (fallback sem Supabase)
const _blobStore = new Map();

export default function Arquivos({camp, role, updCamp, goTo, user}) {
  const fileInputRef = useRef(null);
  const [fileModal, setFileModal]   = useState(null);
  const [sbFiles, setSbFiles]       = useState(null);
  const [uploading, setUploading]   = useState(false);
  const [signedUrls, setSignedUrls] = useState({});
  if (!camp) return null;

  const usingSb = hasSb && !!user?.id;

  // Carrega arquivos do Supabase ao montar
  useEffect(() => {
    if (!usingSb || !camp?.id) return;
    fetchArquivos(camp.id).then(rows => setSbFiles(rows))
      .catch(e => console.warn('[arquivos] fetch falhou:', e.message));
  }, [camp?.id, usingSb]);

  // Pré-busca URLs assinadas para imagens da biblioteca ao carregar
  useEffect(() => {
    if (!sbFiles?.length) return;
    sbFiles.filter(f => f.storage_path && f.ftype?.startsWith('image/') && !signedUrls[f.storage_path])
      .forEach(f => {
        getSignedUrl(f.storage_path).then(url => {
          if (url) setSignedUrls(prev => ({...prev, [f.storage_path]: url}));
        }).catch(()=>{});
      });
  }, [sbFiles]); // eslint-disable-line

  // IDs de arquivos já linkados a episódios — não devem aparecer na biblioteca global
  const epArquivoIds = new Set(
    (camp.episodes||[]).flatMap(e=>(e.arquivos||[]).map(f=>f.id))
  );
  const rawBiblioteca = usingSb ? (sbFiles || []) : (camp.biblioteca || []);
  // Filtra da biblioteca arquivos que já aparecem em "Por episódio"
  const biblioteca = rawBiblioteca.filter(f => !epArquivoIds.has(f.id));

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
      setUploading(true);
      const uploaded = [];
      for (const f of Array.from(files)) {
        if (f.size > 10 * 1024 * 1024) { showToast(`"${f.name}" é grande demais (máx 10 MB)`, "warning"); continue; }
        try {
          const row = await uploadArquivo(f, camp.id, user.id);
          if (row) uploaded.push(row);
        } catch(e) { showToast(`Erro ao enviar "${f.name}": ${e.message}`, "error"); }
      }
      setUploading(false);
      if (uploaded.length) {
        setSbFiles(prev => [...uploaded, ...(prev || [])]);
        showToast(`${uploaded.length} arquivo${uploaded.length>1?"s":""} enviado${uploaded.length>1?"s":""}`);
      }
    } else {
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
      } catch(e) { showToast("Erro ao remover arquivo", "error"); }
    } else {
      const url = _blobStore.get(file.id);
      if (url) { URL.revokeObjectURL(url); _blobStore.delete(file.id); }
      updCamp(c=>({...c, biblioteca:(c.biblioteca||[]).filter(f=>f.id!==file.id)}));
    }
  };

  const resolveUrl = async (file) => {
    if (usingSb && file.storage_path) {
      if (signedUrls[file.storage_path]) return signedUrls[file.storage_path];
      const url = await getSignedUrl(file.storage_path).catch(()=>null);
      if (url) setSignedUrls(prev => ({...prev, [file.storage_path]: url}));
      return url;
    }
    return file.mock ? null : _blobStore.get(file.id);
  };

  const openFileModal = async (file) => {
    const url = await resolveUrl(file);
    if (url) setFileModal({file, url});
  };

  // ── Card da biblioteca ──────────────────────────────────────────────────────
  function FileCard({file}) {
    const cachedUrl = file.storage_path ? signedUrls[file.storage_path] : _blobStore.get(file.id);
    const isImg = file.ftype?.startsWith("image/");
    const showThumb = isImg && !!cachedUrl;
    const dateStr = file.uploadedAt || (file.created_at ? new Date(file.created_at).toLocaleDateString('pt-BR') : '');
    return (
      <div style={{...S.card, display:"flex", flexDirection:"column"}}>
        {/* Thumbnail / ícone */}
        <div
          onClick={()=>!file.mock&&openFileModal(file)}
          style={{height:100, background:"rgba(255,255,255,.04)", display:"flex", alignItems:"center", justifyContent:"center", cursor:!file.mock?"pointer":"default", overflow:"hidden", flexShrink:0, position:"relative", borderRadius:"inherit"}}
        >
          {showThumb
            ? <img src={cachedUrl} style={{width:"100%",height:"100%",objectFit:"cover"}} alt={file.name}/>
            : <Ico k={fileIcon(file.ftype)||"clip_"} sz={6}/>
          }
          {file.mock&&<span style={{position:"absolute",top:4,right:6,fontSize:9,fontWeight:700,textTransform:"uppercase",color:`${C.gold}70`,background:`${C.gold}10`,border:`1px solid ${C.gold}20`,borderRadius:4,padding:"1px 5px"}}>exemplo</span>}
        </div>
        {/* Info */}
        <div style={{padding:"10px 12px", flex:1, display:"flex", flexDirection:"column", gap:3}}>
          <p style={{fontSize:12,fontWeight:600,color:C.parch,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}} title={file.name}>{file.name}</p>
          <p style={{fontSize:10,color:`${C.parch}30`}}>{fmtSize(file.size)}{dateStr?` · ${dateStr}`:""}</p>
          <div style={{display:"flex",gap:6,marginTop:8,alignItems:"center"}}>
            {file.mock
              ? <span style={{fontSize:10,color:`${C.parch}25`,fontStyle:"italic",flex:1}}>exemplo</span>
              : <button onClick={()=>openFileModal(file)} style={{...S.btnGhost,padding:"5px 10px",fontSize:11,flex:1,display:"inline-flex",alignItems:"center",justifyContent:"center",gap:4,whiteSpace:"nowrap"}}>
                  <Ico k="folder_" sz={2}/> Ver
                </button>
            }
            {role==="mestre"&&!file.mock&&<KebabMenu items={[{label:"Excluir",icon:"trash",danger:true,confirm:true,confirmMsg:`Remover "${file.name}"?`,toastLabel:"Arquivo removido",onClick:()=>handleDelete(file)}]}/>}
          </div>
        </div>
      </div>
    );
  }

  // ── Card de arquivo de episódio ─────────────────────────────────────────────
  function EpFileCard({f, epN}) {
    const hasUrl = !!f.storage_path || !!_blobStore.get(f.id);
    const cachedUrl = f.storage_path ? signedUrls[f.storage_path] : _blobStore.get(f.id);
    const isImg = f.ftype?.startsWith("image/");

    const handleClick = async () => {
      if (!hasUrl) return;
      const url = await resolveUrl(f);
      if (url) setFileModal({file:f, url});
    };

    const handleEpDelete = async () => {
      if (f.storage_path) await deleteArquivo(f.id, f.storage_path).catch(()=>{});
      updCamp(c=>({...c,episodes:c.episodes.map(e=>e.n===epN?{...e,arquivos:(e.arquivos||[]).filter(a=>a.id!==f.id)}:e)}));
    };

    return (
      <div style={{...S.card, display:"flex", flexDirection:"column"}}>
        <div
          onClick={handleClick}
          style={{height:80, background:"rgba(255,255,255,.04)", display:"flex", alignItems:"center", justifyContent:"center", cursor:hasUrl?"pointer":"default", overflow:"hidden", flexShrink:0, borderRadius:"inherit"}}
        >
          {isImg && cachedUrl
            ? <img src={cachedUrl} style={{width:"100%",height:"100%",objectFit:"cover"}} alt={f.name}/>
            : <Ico k={fileIcon(f.ftype)||"clip_"} sz={5}/>
          }
        </div>
        <div style={{padding:"8px 10px", flex:1, display:"flex", flexDirection:"column", gap:2}}>
          <p style={{fontSize:11,fontWeight:600,color:C.parch,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}} title={f.name}>{f.name}</p>
          <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginTop:4}}>
            <span style={{fontSize:10,color:hasUrl?`${C.gold}60`:`${C.parch}25`}}>{hasUrl?"ver":"sem upload"}</span>
            {role==="mestre"&&<KebabMenu items={[{label:"Excluir",icon:"trash",danger:true,confirm:true,confirmMsg:`Remover "${f.name}"?`,toastLabel:"Arquivo removido",onClick:handleEpDelete}]}/>}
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
          style={{border:`2px dashed ${uploading?C.gold:"rgba(255,255,255,.12)"}`,borderRadius:12,padding:"16px 20px",cursor:uploading?"wait":"pointer",transition:"border-color .15s,background .15s",marginBottom:28,background:uploading?`${C.gold}06`:"transparent",display:"flex",alignItems:"center",gap:14}}
        >
          <div style={{flexShrink:0,opacity:.5}}><Ico k="folder_" sz={4}/></div>
          <div>
            <p style={{color:uploading?C.gold:C.parch,fontWeight:600,fontSize:13,margin:0}}>
              {uploading?"Enviando arquivos…":"Arraste arquivos aqui"}
            </p>
            <p style={{color:`${C.parch}40`,fontSize:11,margin:"2px 0 0"}}>ou clique para selecionar · imagens, PDFs, áudio, mapas · máx 10 MB</p>
          </div>
          <input ref={fileInputRef} type="file" multiple style={{display:"none"}} onChange={e=>{handleUpload(e.target.files);e.target.value="";}}/>
        </div>
      )}

      {/* Biblioteca global */}
      {biblioteca.length>0&&(
        <>
          <p style={{...S.label,marginBottom:12}}>Biblioteca da mesa</p>
          <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(152px,1fr))",gap:12,marginBottom:32}}>
            {biblioteca.map(f=><FileCard key={f.id} file={f}/>)}
          </div>
        </>
      )}
      {biblioteca.length===0&&role!=="mestre"&&(
        <div style={{padding:40,textAlign:"center",border:"2px dashed rgba(255,255,255,.07)",borderRadius:14,marginBottom:32}}>
          <p style={{color:`${C.parch}40`,fontStyle:"italic",fontSize:13}}>Nenhum arquivo disponível ainda.</p>
        </div>
      )}

      {/* Por episódio */}
      {episodesWithFiles.length>0&&(
        <>
          <p style={{...S.label,marginBottom:12}}>Por episódio</p>
          <div style={{display:"flex",flexDirection:"column",gap:12,marginBottom:32}}>
            {episodesWithFiles.map(ep=>(
              <div key={ep.n} style={{...S.card}}>
                <div style={{padding:"10px 16px",borderBottom:"1px solid rgba(255,255,255,.06)",display:"flex",alignItems:"center",gap:8}}>
                  <span style={S.eyebrow}>EP. {ep.n}</span>
                  <span style={{fontSize:13,fontWeight:600,color:C.parch,flex:1,marginLeft:6}}>{ep.title}</span>
                  <span style={{fontSize:11,color:`${C.parch}30`}}>{(ep.arquivos||[]).length} arquivo{(ep.arquivos||[]).length>1?"s":""}</span>
                  <button onClick={()=>goTo("diario")} style={{background:"none",border:"none",cursor:"pointer",fontSize:11,color:`${C.gold}60`,padding:"0 0 0 12px",whiteSpace:"nowrap",display:"inline-flex",alignItems:"center",gap:4}}><Ico k="book" sz={2}/> ver episódio</button>
                </div>
                <div style={{padding:12,display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(130px,1fr))",gap:10}}>
                  {ep.arquivos.map(f=><EpFileCard key={f.id} f={f} epN={ep.n}/>)}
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
        const doDownload=async()=>{
          try{
            const res=await fetch(url);
            const blob=await res.blob();
            const blobUrl=URL.createObjectURL(blob);
            const a=document.createElement('a');a.href=blobUrl;a.download=file.name;document.body.appendChild(a);a.click();document.body.removeChild(a);
            setTimeout(()=>URL.revokeObjectURL(blobUrl),5000);
          }catch{
            window.open(url,'_blank');
          }
        };
        const ftypeLabel=isImg?"Imagem":file.ftype?.includes("pdf")?"PDF":file.ftype?.startsWith("audio/")?"Áudio":file.ftype?.startsWith("video/")?"Vídeo":"Arquivo";
        return (
        <Overlay onClose={()=>setFileModal(null)}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"14px 16px",borderBottom:"1px solid rgba(255,255,255,.08)",gap:12}}>
            <div style={{display:"flex",alignItems:"center",gap:10,flex:1,minWidth:0}}>
              <Ico k={fileIcon(file.ftype)} sz={4}/>
              <div style={{minWidth:0}}>
                <p style={{fontWeight:700,color:C.parch,fontSize:14,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{file.name}</p>
                <p style={{fontSize:11,color:`${C.parch}40`,marginTop:1}}>{ftypeLabel}{file.size?` · ${fmtSize(file.size)}`:""}</p>
              </div>
            </div>
            <button onClick={()=>setFileModal(null)} style={{background:"none",border:"none",color:`${C.parch}40`,cursor:"pointer",fontSize:22,lineHeight:1,flexShrink:0,padding:"0 2px"}}>×</button>
          </div>
          {isImg&&url&&(
            <div style={{flex:1,overflow:"auto",display:"flex",alignItems:"center",justifyContent:"center",padding:16,background:"rgba(0,0,0,.3)"}}>
              <img src={url} style={{maxWidth:"100%",maxHeight:"55dvh",borderRadius:8,objectFit:"contain",boxShadow:"0 4px 24px rgba(0,0,0,.5)"}} alt={file.name}/>
            </div>
          )}
          {!isImg&&(
            <div style={{flex:1,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:12,padding:32,opacity:.5}}>
              <Ico k={fileIcon(file.ftype)} sz={8}/>
              <p style={{fontSize:13,color:`${C.parch}50`,textAlign:"center"}}>Pré-visualização não disponível para este tipo de arquivo.</p>
            </div>
          )}
          <div style={{padding:"14px 16px",borderTop:"1px solid rgba(255,255,255,.08)",display:"flex",gap:10,justifyContent:"flex-end"}}>
            <button onClick={()=>setFileModal(null)} style={{...S.btnGhost,padding:"8px 16px"}}>Fechar</button>
            <button onClick={doDownload} style={{...S.btnGold,padding:"8px 20px",display:"inline-flex",alignItems:"center",gap:6}}><Ico k="folder_" sz={2}/> Baixar</button>
          </div>
        </Overlay>
        );
      })()}
    </div>
  );
}
