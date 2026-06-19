import { C } from "../../constants/theme.js";

export function Overlay({onClose,children}) {
  const mob=typeof window!=="undefined"&&window.innerWidth<640;
  return (
    <div onClick={onClose} style={{position:"fixed",inset:0,background:"rgba(0,0,0,.7)",backdropFilter:"blur(4px)",zIndex:50,display:"flex",alignItems:mob?"flex-end":"center",justifyContent:"center",padding:mob?0:"20px"}}>
      <div onClick={e=>e.stopPropagation()} style={{width:"100%",maxWidth:420,background:C.night,borderRadius:mob?"16px 16px 0 0":16,border:"1px solid rgba(212,166,90,.3)",boxShadow:"0 24px 80px rgba(0,0,0,.6)",maxHeight:mob?"88dvh":"78dvh",display:"flex",flexDirection:"column",overflow:"hidden",paddingBottom:mob?"env(safe-area-inset-bottom)":0}}>
        {children}
      </div>
    </div>
  );
}
export function ModalBar({step,total,onClose}) {
  return (
    <>
      <div style={{height:3,background:C.nightDark}}><div style={{height:"100%",background:C.gold,width:`${step/total*100}%`,transition:"width .4s"}}/></div>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"10px 16px",borderBottom:"1px solid rgba(255,255,255,.08)"}}>
        <span style={{fontSize:11,color:`${C.gold}80`,fontWeight:700}}>Passo {step} de {total}</span>
        <button onClick={onClose} style={{background:"none",border:"none",color:`${C.parch}40`,cursor:"pointer",fontSize:20,lineHeight:1}}>×</button>
      </div>
    </>
  );
}
