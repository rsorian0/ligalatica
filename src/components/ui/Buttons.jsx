import { useState, useRef, useEffect } from "react";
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
  const ref = useRef(null);
  useEffect(()=>{
    if(!open){setConfirming(null);return;}
    const h=e=>{if(ref.current&&!ref.current.contains(e.target)){setOpen(false);setConfirming(null);}};
    document.addEventListener("mousedown",h);
    return()=>document.removeEventListener("mousedown",h);
  },[open]);
  return (
    <div ref={ref} style={{position:"relative",display:"inline-flex"}}>
      <button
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
      {open&&(
        <div style={{position:"absolute",right:0,top:"calc(100% + 4px)",zIndex:300,
          background:C.nightDark,border:"1px solid rgba(255,255,255,.14)",
          borderRadius:8,boxShadow:"0 8px 28px rgba(0,0,0,.7)",minWidth:130,overflow:"hidden"}}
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
        </div>
      )}
    </div>
  );
}
