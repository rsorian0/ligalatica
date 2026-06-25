import { C, S, BF } from "../../constants/theme.js";
import { SISTEMA_META } from "../../constants/sistemas.js";
import { SCENES, CAT_ICON } from "../../constants/scenes.js";
import { Ico } from "../ui/Ico.jsx";
import { PixelSprite } from "../ui/PixelArt.jsx";
import { StatusBadge } from "../ui/Pips.jsx";
import { KebabMenu } from "../ui/Buttons.jsx";
import { showToast } from "../ui/Toast.jsx";
import { useMobile } from "../../hooks/useMobile.js";

export default function Mesas({camps,goTo,setModal,setCamp,setChar,deleteCampById,user}) {
  const isMobile = useMobile();
  const mestreCamps  = camps.filter(c => c.ownerEmail === user?.email);
  const jogadorCamps = camps.filter(c =>
    c.ownerEmail !== user?.email &&
    (c.players||[]).some(p => p.email === user?.email)
  );
  const outrosCamps  = camps.filter(c =>
    c.ownerEmail !== user?.email &&
    !(c.players||[]).some(p => p.email === user?.email)
  );

  function CampCard({c, myRole}) {
    const sm = SISTEMA_META[c.sistema] || SISTEMA_META._;
    const myChar = myRole==="jogador" ? (c.players||[]).find(p=>p.email===user?.email) : null;
    return (
      <div data-camp-card data-sistema={c.sistema} style={{...S.card,padding:0,cursor:"pointer",overflow:"hidden",position:"relative"}}
        onClick={()=>{setCamp(c);setChar(myChar||null);goTo("mesa");}}>
        {/* Banner */}
        <div style={{background:sm.grad,padding:"10px 14px 8px",display:"flex",alignItems:"flex-end",justifyContent:"space-between",borderBottom:"1px solid rgba(255,255,255,.06)"}}>
          <PixelSprite pixels={SCENES[sm.scene||'_']} size={3} style={{filter:"drop-shadow(0 2px 6px rgba(0,0,0,.6))",flexShrink:0}}/>
          <div style={{display:"flex",flexDirection:"column",alignItems:"flex-end",gap:6}}>
            {/* Badge de papel */}
            <span style={{
              fontSize:10,fontWeight:700,textTransform:"uppercase",letterSpacing:"0.08em",
              padding:"3px 8px",borderRadius:999,
              background: myRole==="mestre" ? `${C.gold}25` : `rgba(100,140,220,.25)`,
              color:       myRole==="mestre" ? C.gold         : "#90b0f0",
              border:`1px solid ${myRole==="mestre"?`${C.gold}40`:"rgba(100,140,220,.4)"}`,
            }}><Ico k={myRole==="mestre"?"shield":"gamepad"} sz={2}/> {myRole==="mestre" ? "Mestre" : "Jogador"}</span>
            {/* Ações do mestre */}
            {myRole==="mestre"&&<div onClick={e=>e.stopPropagation()}>
              <KebabMenu items={[
                {label:"Editar",icon:"pen",onClick:()=>{setCamp(c);setModal("editCamp");}},
                {label:"Excluir",icon:"trash",danger:true,confirm:true,confirmMsg:`Excluir "${c.title}"?`,toastLabel:`Mesa "${c.title}" excluída`,onClick:()=>deleteCampById(c.id)},
              ]}/>
            </div>}
          </div>
        </div>
        {/* Corpo */}
        <div style={{padding:"14px 18px 16px"}}>
          <div style={{display:"flex",alignItems:"flex-start",gap:10}}>
            {CAT_ICON[c.categoria]&&<div style={{flexShrink:0,opacity:.7,marginTop:2}}><Ico k={CAT_ICON[c.categoria]} sz={2}/></div>}
            <div style={{flex:1,minWidth:0}}>
              {c.preset&&<span style={{...S.pill,background:`${C.gold}12`,color:`${C.gold}90`,fontSize:10,marginBottom:8,display:"inline-block"}}>{c.preset}</span>}
              <h3 data-camp-title style={{fontSize:16,fontWeight:700,color:C.parch,margin:"0 0 6px",lineHeight:1.3}}>{c.title}</h3>
              {myChar&&<p style={{fontSize:11,color:`${C.parch}50`,marginBottom:8}}>Como {myChar.char}</p>}
              <div style={{display:"flex",gap:14,fontSize:12,color:`${C.parch}40`}}>
                <span style={{display:"flex",alignItems:"center",gap:3}}><Ico k="people" sz={2}/> {(c.players||[]).length}</span><span style={{display:"flex",alignItems:"center",gap:3}}><Ico k="book" sz={2}/> {(c.journal||[]).length}</span><span style={{display:"flex",alignItems:"center",gap:3}}><Ico k="fire" sz={2}/> {(c.episodes||[]).length}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  function Section({title, icon, camps: list, myRole, emptyMsg}) {
    if(list.length===0 && !emptyMsg) return null;
    return (
      <div style={{marginBottom:36}}>
        <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:14}}>
          <Ico k={icon} sz={3}/>
          <h2 style={{fontSize:14,fontWeight:700,color:`${C.parch}60`,margin:0}}>{title}</h2>
        </div>
        {list.length>0
          ? <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(280px,1fr))",gap:14}}>
              {list.map(c=><CampCard key={c.id} c={c} myRole={myRole}/>)}
            </div>
          : emptyMsg
            ? <p style={{fontSize:13,color:`${C.parch}25`,fontStyle:"italic",padding:"16px 0"}}>{emptyMsg}</p>
            : null
        }
      </div>
    );
  }

  return (
    <div style={{padding:isMobile?"12px 12px 24px":"16px 16px 28px",maxWidth:800,margin:"0 auto"}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:isMobile?20:32,gap:8}}>
        <div style={{minWidth:0}}>
          <h1 style={{fontSize:isMobile?17:22,fontWeight:700,color:C.parch,margin:0,whiteSpace:"nowrap"}}>Minhas mesas</h1>
          {!isMobile&&<p style={{fontSize:13,color:`${C.parch}40`,marginTop:4}}>Todas as campanhas em que você participa.</p>}
        </div>
        <button style={{...S.btnGold,padding:isMobile?"7px 12px":"10px 20px",fontSize:isMobile?11:14,whiteSpace:"nowrap",flexShrink:0}} onClick={()=>setModal("wizard")}>+ Nova mesa</button>
      </div>

      {camps.length===0
        ? <div style={{padding:48,textAlign:"center",border:"2px dashed rgba(255,255,255,.08)",borderRadius:14}}>
            <p style={{color:`${C.parch}40`,fontStyle:"italic",fontFamily:BF,fontSize:16}}>"A primeira página ainda está em branco."</p>
          </div>
        : <>
            {(mestreCamps.length>0||jogadorCamps.length===0)&&
              <Section title="Você como Mestre" icon="shield" camps={mestreCamps} myRole="mestre"
                emptyMsg="Você ainda não criou nenhuma mesa."/>}
            {jogadorCamps.length>0&&
              <Section title="Você como Jogador" icon="gamepad" camps={jogadorCamps} myRole="jogador"/>}
            {outrosCamps.length>0&&
              <Section title="Outras mesas" icon="chip" camps={outrosCamps} myRole="jogador"/>}
          </>
      }
    </div>
  );
}
