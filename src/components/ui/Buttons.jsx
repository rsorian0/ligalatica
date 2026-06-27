import { useState, useRef, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import { C, S, BF } from "../../constants/theme.js";
import { Ico } from "./Ico.jsx";
import { showToast } from "./Toast.jsx";

export function EditBtn({onClick}) {
  return <button onClick={e=>{e.stopPropagation();onClick();}} style={{...S.editBtn,display:"inline-flex",alignItems:"center",justifyContent:"center"}} title="Editar"><Ico k="pen" sz={2}/></button>;
}
export function DelBtn({onClick, label="Excluído", confirmMsg=null}) {
  const [confirm, setConfirm] = useState(false);
  if(confirm) return (
    <span style={{display:"inline-flex",alignItems:"center",gap:4,flexWrap:"wrap"}}>
      {confirmMsg&&<span style={{fontSize:11,color:C.red,fontWeight:600,whiteSpace:"nowrap"}}>{confirmMsg}</span>}
      <button onClick={e=>{e.stopPropagation();onClick();setConfirm(false);showToast(label,"warning");}}
        style={{background:C.red,border:"none",borderRadius:6,color:"#fff",cursor:"pointer",fontSize:11,fontWeight:700,padding:"2px 8px"}}>Sim</button>
      <button onClick={e=>{e.stopPropagation();setConfirm(false);}}
        style={{background:"rgba(255,255,255,.1)",border:"none",borderRadius:6,color:C.parch,cursor:"pointer",fontSize:11,padding:"2px 8px"}}>Não</button>
    </span>
  );
  return <button onClick={e=>{e.stopPropagation();setConfirm(true);}} style={{...S.editBtn,color:C.red,display:"inline-flex",alignItems:"center",justifyContent:"center"}} title="Excluir"><Ico k="trash" sz={2}/></button>;
}
export function KebabMenu({items}) {
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(null);
  const [pos, setPos] = useState({top:0,right:0});
  const btnRef = useRef(null);
  const menuRef = useRef(null);
  const mountedRef = useRef(true);

  useEffect(()=>{ mountedRef.current = true; return ()=>{ mountedRef.current = false; }; },[]);

  const calcPos = useCallback(()=>{
    if(!btnRef.current) return;
    const r = btnRef.current.getBoundingClientRect();
    if(mountedRef.current) setPos({ top: r.bottom + 4, right: window.innerWidth - r.right });
  },[]);

  useEffect(()=>{
    if(!open){ setConfirming(null); return; }
    calcPos();
    const onDown = e=>{
      if(btnRef.current?.contains(e.target)) return;
      if(menuRef.current?.contains(e.target)) return;
      if(mountedRef.current){ setOpen(false); setConfirming(null); }
    };
    const onScroll = ()=>{ calcPos(); };
    document.addEventListener("mousedown", onDown);
    window.addEventListener("scroll", onScroll, true);
    return()=>{ document.removeEventListener("mousedown", onDown); window.removeEventListener("scroll", onScroll, true); };
  },[open, calcPos]);

  const menu = open && createPortal(
    <div ref={menuRef}
      style={{position:"fixed", top:pos.top, right:pos.right, zIndex:9999,
        background:C.nightDark, border:"1px solid rgba(255,255,255,.14)",
        borderRadius:8, boxShadow:"0 8px 28px rgba(0,0,0,.7)", minWidth:150, overflow:"hidden"}}
      onClick={e=>e.stopPropagation()}>
      {items.map((item,i)=>(
        confirming===i
          ?<div key={i} style={{padding:"10px 12px",borderTop:i>0?"1px solid rgba(255,255,255,.06)":"none"}}>
            <p style={{fontSize:11,color:C.red,fontWeight:700,margin:"0 0 8px",whiteSpace:"nowrap"}}>{item.confirmMsg||"Tem certeza?"}</p>
            <div style={{display:"flex",gap:6}}>
              <button onClick={()=>{item.onClick();setOpen(false);setConfirming(null);if(item.toastLabel)showToast(item.toastLabel,"warning");}}
                style={{background:C.red,border:"none",borderRadius:6,color:"#fff",cursor:"pointer",fontSize:11,fontWeight:700,padding:"3px 0",flex:1}}>Sim</button>
              <button onClick={()=>setConfirming(null)}
                style={{background:"rgba(255,255,255,.1)",border:"none",borderRadius:6,color:C.parch,cursor:"pointer",fontSize:11,padding:"3px 0",flex:1}}>Não</button>
            </div>
          </div>
          :<button key={i} onClick={()=>{
              if(item.confirm){setConfirming(i);}
              else{item.onClick();setOpen(false);if(item.toastLabel)showToast(item.toastLabel);}
            }}
            style={{display:"flex",alignItems:"center",gap:8,width:"100%",background:"none",
              border:"none",borderTop:i>0?"1px solid rgba(255,255,255,.06)":"none",
              color:item.danger?C.red:C.parch,cursor:"pointer",fontSize:12,
              padding:"10px 14px",fontFamily:BF,textAlign:"left",transition:"background .15s"}}
            onMouseEnter={e=>e.currentTarget.style.background="rgba(255,255,255,.06)"}
            onMouseLeave={e=>e.currentTarget.style.background="none"}
          >
            {item.icon&&<Ico k={item.icon} sz={2}/>}{item.label}
          </button>
      ))}
    </div>,
    document.body
  );

  return (
    <div style={{position:"relative",display:"inline-flex"}}>
      <button
        ref={btnRef}
        data-kebab
        onClick={e=>{e.stopPropagation();setOpen(o=>!o);setConfirming(null);}}
        style={{display:"inline-flex",alignItems:"center",justifyContent:"center",
          background:open?"rgba(255,255,255,.10)":"rgba(255,255,255,.05)",
          border:"1px solid rgba(255,255,255,.14)",borderRadius:6,
          color:C.parch,cursor:"pointer",fontSize:18,letterSpacing:0,
          padding:"2px 7px",lineHeight:1,transition:"background .15s, border-color .15s"}}
        onMouseEnter={e=>{e.currentTarget.style.background="rgba(255,255,255,.12)";e.currentTarget.style.borderColor="rgba(255,255,255,.28)";}}
        onMouseLeave={e=>{e.currentTarget.style.background=open?"rgba(255,255,255,.10)":"rgba(255,255,255,.05)";e.currentTarget.style.borderColor="rgba(255,255,255,.14)";}}
        title="Ações"
      >⋮</button>
      {menu}
    </div>
  );
}
