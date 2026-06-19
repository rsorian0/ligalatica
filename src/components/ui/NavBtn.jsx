import { C } from "../../constants/theme.js";

export function NavBtn({label,icon,id,screen,char,camp,goTo,setChar}) {
  return (
    <button onClick={()=>{goTo(id);}}
      style={{display:"flex",alignItems:"center",gap:10,width:"100%",padding:"9px 12px",borderRadius:8,fontSize:12,fontFamily:"'Silkscreen',monospace",background:screen===id?"rgba(255,255,255,.1)":"transparent",color:screen===id?C.parch:`${C.parch}60`,border:"none",cursor:"pointer",fontWeight:700,textAlign:"left"}}>
      <span>{icon}</span><span>{label}</span>
    </button>
  );
}
