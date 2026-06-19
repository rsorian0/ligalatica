import { useState, useEffect } from "react";
import { C } from "../../constants/theme.js";
import { Ico } from "./Ico.jsx";

let _toastDispatch = null;
export function showToast(msg, type="success") { _toastDispatch?.({msg, type, id:Date.now()+Math.random()}); }

export function ToastContainer() {
  const [toasts, setToasts] = useState([]);
  useEffect(()=>{
    _toastDispatch = (t)=>{
      setToasts(prev=>[...prev, t]);
      setTimeout(()=>setToasts(prev=>prev.filter(x=>x.id!==t.id)), 2800);
    };
    return ()=>{ _toastDispatch=null; };
  },[]);
  if(!toasts.length) return null;
  const bg = {success:`${C.emerald}ee`, warning:`${C.amber}ee`, error:`${C.red}ee`, info:`${C.gold}ee`};
  const ico = {success:"check_", warning:"warn", error:"warn", info:"bulb"};
  return (
    <div style={{position:"fixed",bottom:72,left:"50%",transform:"translateX(-50%)",zIndex:999,display:"flex",flexDirection:"column",alignItems:"center",gap:8,pointerEvents:"none"}}>
      {toasts.map(t=>(
        <div key={t.id} style={{background:bg[t.type]||bg.success,color:C.nightDark,borderRadius:24,padding:"9px 18px",fontSize:13,fontWeight:700,display:"inline-flex",alignItems:"center",gap:8,boxShadow:"0 4px 20px rgba(0,0,0,.45)",whiteSpace:"nowrap",animation:"toastIn .18s ease-out",maxWidth:"88vw",overflow:"hidden",textOverflow:"ellipsis"}}>
          <Ico k={ico[t.type]||"check_"} sz={2}/>{t.msg}
        </div>
      ))}
      <style>{`@keyframes toastIn{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}`}</style>
    </div>
  );
}
