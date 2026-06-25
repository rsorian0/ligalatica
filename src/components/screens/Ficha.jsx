import { useState, useEffect, useRef } from "react";
import { C, S, BF, toNum, VC } from "../../constants/theme.js";
import { VAESEN_ATTRS, VAESEN_SKILLS, VAESEN_SKILL_ATTRS } from "../../constants/vaesen.js";
import { Ico } from "../ui/Ico.jsx";
import { Pips, StatusBadge } from "../ui/Pips.jsx";
import { EditBtn, DelBtn, KebabMenu } from "../ui/Buttons.jsx";
import { InlineField } from "../ui/InlineField.jsx";
import { showToast } from "../ui/Toast.jsx";
import { VAESEN_ARCHETYPES } from "../wizards/FichaWizardVaesen.jsx";
import { uploadCharAvatar, migrateBase64Avatar } from "../../lib/avatares.js";

export const RECURSOS_LABEL = ["","Miserável","Pobre","Humilde","Estável","Próspero","Abastado","Rico","Opulento"];

function UpgradeVaesen({char,updChar,cancelUpgrade}) {
  const arch=VAESEN_ARCHETYPES.find(a=>a.v===char.arquétipo)||VAESEN_ARCHETYPES[0];
  const [skills,setSkills]=useState((char.skills||[]).map(s=>({...s})));
  const [talentsBought,setTalentsBought]=useState([]);
  const origXp=char.xp||0;
  // Cada Avanço custa 5 XP. Perícia +1 nível = 1 Avanço. Talento = 1 Avanço.
  const origSkillTotal=(char.skills||[]).reduce((s,sk)=>s+sk.lvl,0);
  const skillsGained=skills.reduce((s,sk)=>s+sk.lvl,0)-origSkillTotal;
  const avancosUsed=skillsGained+talentsBought.length;
  const totalAvancos=Math.floor(origXp/5);
  const avancosLeft=totalAvancos-avancosUsed;
  const xpLeft=origXp-avancosUsed*5;
  const ownedNames=new Set([...(char.talents||[]).map(t=>t.n),...talentsBought.map(t=>t.n)]);
  // Talentos de TODOS os arquétipos, deduplicados
  const seenNames=new Set();
  const allTalents=VAESEN_ARCHETYPES
    .flatMap(a=>(a.talents||[]).map(t=>({...t,archLabel:a.v})))
    .filter(t=>{if(seenNames.has(t.n)||ownedNames.has(t.n))return false;seenNames.add(t.n);return true;});
  const incSk=(i)=>{
    if(avancosLeft<1||skills[i].lvl>=5)return;
    setSkills(prev=>prev.map((s,j)=>j===i?{...s,lvl:s.lvl+1}:s));
  };
  const decSk=(i)=>{
    const orig=(char.skills||[])[i]?.lvl||0;
    if(skills[i].lvl<=orig)return;
    setSkills(prev=>prev.map((s,j)=>j===i?{...s,lvl:s.lvl-1}:s));
  };
  const confirm=()=>{
    updChar(p=>({...p,xp:origXp-avancosUsed*5,skills,talents:[...(p.talents||[]),...talentsBought]}));
    cancelUpgrade();
  };
  return (
    <div style={{border:`2px solid ${C.gold}40`,borderRadius:16,padding:20,marginBottom:20,position:"relative"}}>
      <div style={{position:"absolute",top:-12,left:16,background:C.gold,color:C.nightDark,padding:"3px 12px",borderRadius:999,fontSize:11,fontWeight:700}}>EVOLUÇÃO ATIVA</div>
      <div style={{display:"flex",justifyContent:"space-between",marginBottom:20,marginTop:4,flexWrap:"wrap",gap:12}}>
        <div><h3 style={{fontWeight:700,color:C.parch,fontSize:16}}>Distribuir XP</h3><p style={{fontSize:12,color:`${C.parch}50`}}>Cada 5 XP = 1 Avanço · Perícia +1 nível ou Talento por Avanço</p></div>
        <div style={{textAlign:"right"}}>
          <p style={{fontSize:10,color:`${C.parch}40`}}>Avanços disponíveis</p>
          <p style={{fontSize:36,fontWeight:900,color:C.gold,lineHeight:1}}>{avancosLeft}</p>
          <p style={{fontSize:10,color:`${C.parch}30`}}>{xpLeft} XP restantes</p>
        </div>
      </div>
      {/* Perícias */}
      <p style={{...S.label,marginBottom:8,display:"flex",alignItems:"center",gap:6}}><Ico k="pericias" sz={2}/>Perícias</p>
      <div style={{display:"flex",flexDirection:"column",gap:6,marginBottom:20}}>
        {skills.map((s,i)=>{
          const orig=(char.skills||[])[i]?.lvl||0;
          const raised=s.lvl>orig;
          const canInc=avancosLeft>0&&s.lvl<5;
          const isMain=s.n===arch.skillKey;
          return (
            <div key={s.n} style={{...S.card,padding:"10px 14px",border:`1px solid ${raised?`${C.emerald}50`:"rgba(255,255,255,.08)"}`,background:raised?`${C.emerald}08`:C.nightLight,display:"flex",alignItems:"center",gap:12}}>
              <div style={{flex:1,minWidth:0}}>
                <div style={{display:"flex",alignItems:"center",gap:6,flexWrap:"wrap"}}>
                  <span style={{fontSize:12,fontWeight:700,color:C.parch,whiteSpace:"nowrap"}}>{s.n}</span>
                  {isMain&&<span style={{...S.pill,background:`${C.gold}12`,color:C.gold,fontSize:8,border:`1px solid ${C.gold}20`,padding:"1px 5px"}}>★ principal</span>}
                </div>
                <Pips lvl={orig} newLvl={s.lvl}/>
              </div>
              <span style={{fontSize:20,fontWeight:900,color:raised?C.emerald:`${C.parch}40`,lineHeight:1,flexShrink:0,minWidth:20,textAlign:"center"}}>{s.lvl}</span>
              <div style={{display:"flex",alignItems:"center",gap:6,flexShrink:0}}>
                <button onClick={()=>decSk(i)} style={{background:"rgba(255,255,255,.05)",border:"none",borderRadius:6,width:28,height:28,cursor:"pointer",color:C.parch,fontSize:16,display:"flex",alignItems:"center",justifyContent:"center"}}>−</button>
                <span style={{fontSize:10,color:canInc?`${C.gold}70`:`${C.parch}25`,minWidth:32,textAlign:"center"}}>1 Av.</span>
                <button onClick={()=>incSk(i)} style={{background:canInc?`${C.gold}20`:"rgba(255,255,255,.05)",border:"none",borderRadius:6,width:28,height:28,cursor:canInc?"pointer":"not-allowed",color:canInc?C.gold:`${C.parch}20`,fontSize:16,display:"flex",alignItems:"center",justifyContent:"center"}}>+</button>
              </div>
            </div>
          );
        })}
      </div>
      {/* Talentos — de qualquer arquétipo */}
      <p style={{...S.label,marginBottom:8,display:"flex",alignItems:"center",gap:4}}><Ico k="sparkle" sz={2}/> Talentos <span style={{fontSize:10,color:`${C.parch}30`,fontWeight:400,marginLeft:4}}>(qualquer arquétipo)</span></p>
      {talentsBought.map((t,i)=>(
        <div key={i} style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"8px 12px",background:`${C.emerald}08`,border:`1px solid ${C.emerald}30`,borderRadius:10,marginBottom:6}}>
          <span style={{fontSize:12,fontWeight:600,color:C.emerald}}>✓ {t.n} <span style={{color:`${C.parch}40`,fontWeight:400}}>−1 Avanço</span></span>
          <KebabMenu items={[{label:"Remover",icon:"trash",danger:true,confirm:true,confirmMsg:"Remover talento?",onClick:()=>setTalentsBought(prev=>prev.filter((_,j)=>j!==i))}]}/>
        </div>
      ))}
      {allTalents.length>0?allTalents.map((t,i)=>(
        <div key={i} style={{padding:12,background:C.nightLight,borderRadius:10,marginBottom:8,border:"1px solid rgba(255,255,255,.06)"}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",gap:8}}>
            <div style={{flex:1}}>
              <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:2,flexWrap:"wrap"}}>
                <p style={{margin:0,fontSize:13,fontWeight:700,color:C.parch}}>{t.n}</p>
                <span style={{...S.pill,background:"rgba(255,255,255,.05)",color:`${C.parch}35`,fontSize:9,border:"1px solid rgba(255,255,255,.08)"}}>{t.archLabel}</span>
              </div>
              <p style={{margin:0,fontSize:11,color:`${C.parch}50`,lineHeight:1.5}}>{t.desc}</p>
            </div>
            <button onClick={()=>avancosLeft>0&&setTalentsBought(prev=>[...prev,t])} style={{...S.pill,background:avancosLeft>0?`${C.gold}15`:"rgba(255,255,255,.05)",color:avancosLeft>0?C.gold:`${C.parch}30`,border:`1px solid ${avancosLeft>0?C.gold:"rgba(255,255,255,.08)"}`,cursor:avancosLeft>0?"pointer":"not-allowed",flexShrink:0}}>1 Av.</button>
          </div>
        </div>
      )):<p style={{fontSize:12,color:`${C.parch}30`,fontStyle:"italic",marginBottom:12}}>Todos os talentos disponíveis já foram adquiridos.</p>}
      <div style={{display:"flex",justifyContent:"flex-end",gap:10,marginTop:8}}>
        <button style={S.btnGhost} onClick={cancelUpgrade}>Cancelar</button>
        <button style={S.btnGold} onClick={confirm}>✓ Confirmar evolução</button>
      </div>
    </div>
  );
}

function CondicoesBlock({char,canEdit,updChar}) {
  const fisicas=char.condicoesFisicas||[false,false,false,false];
  const mentais=char.condicoesMentais||[false,false,false,false];
  const arrasadaFis=fisicas.every(Boolean);
  const arrasadaMen=mentais.every(Boolean);
  const toggle=(tipo,i)=>{
    if(!canEdit)return;
    updChar(p=>{const arr=[...(p[tipo]||[false,false,false,false])];arr[i]=!arr[i];return{...p,[tipo]:arr};});
  };
  const Box=({checked,color,onClick})=>(
    <button onClick={onClick} style={{width:38,height:38,borderRadius:8,border:`2px solid ${checked?color:"rgba(255,255,255,.15)"}`,background:checked?`${color}25`:"none",cursor:canEdit?"pointer":"default",color:checked?color:`${C.parch}20`,fontSize:17,lineHeight:1,flexShrink:0}}>{checked?"✕":"○"}</button>
  );
  return (
    <div><p style={{...S.label,display:"flex",alignItems:"center",gap:4}}><Ico k="heart" sz={2}/> Condições</p>
      <div style={S.card}>
        <div style={{padding:"10px 12px",borderBottom:"1px solid rgba(255,255,255,.05)"}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:8}}>
            <span style={{fontSize:11,fontWeight:700,color:`${C.parch}50`}}>Físicas</span>
            {arrasadaFis&&<span style={{...S.pill,background:`${C.red}20`,color:C.red,border:`1px solid ${C.red}30`,fontSize:10}}>ARRASADA</span>}
          </div>
          <div style={{display:"flex",gap:8}}>{fisicas.map((c,i)=><Box key={i} checked={c} color={C.red} onClick={()=>toggle("condicoesFisicas",i)}/>)}</div>
        </div>
        <div style={{padding:"10px 12px"}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:8}}>
            <span style={{fontSize:11,fontWeight:700,color:`${C.parch}50`}}>Mentais</span>
            {arrasadaMen&&<span style={{...S.pill,background:`${C.arcane}20`,color:C.arcane,border:`1px solid ${C.arcane}30`,fontSize:10}}>ARRASADA</span>}
          </div>
          <div style={{display:"flex",gap:8}}>{mentais.map((c,i)=><Box key={i} checked={c} color={C.arcane} onClick={()=>toggle("condicoesMentais",i)}/>)}</div>
        </div>
      </div>
    </div>
  );
}

function SouvenirBlock({char,canEdit,updChar}) {
  const sv=char.souvenir||{desc:"",usadoNestaSessao:false};
  return (
    <div><p style={{...S.label,display:"flex",alignItems:"center",gap:4}}><Ico k="sparkle" sz={2}/> Souvenir</p>
      <div style={S.card}>
        <div style={{padding:"10px 12px",borderBottom:"1px solid rgba(255,255,255,.05)"}}>
          {canEdit
            ?<InlineField value={sv.desc} onSave={v=>updChar(p=>({...p,souvenir:{...(p.souvenir||{}),desc:v}}))} multiline placeholder="Descreva o souvenir…"/>
            :<p style={{fontSize:13,color:`${C.parch}70`,fontStyle:"italic",lineHeight:1.6}}>{sv.desc||"Nenhum souvenir ainda."}</p>
          }
        </div>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"10px 12px",fontSize:13}}>
          <div><p style={{margin:0,color:`${C.parch}50`}}>Usado nesta sessão</p><p style={{margin:0,fontSize:10,color:`${C.parch}25`}}>Cura 2 Condições ao interagir</p></div>
          <button onClick={()=>canEdit&&updChar(p=>({...p,souvenir:{...(p.souvenir||{}),usadoNestaSessao:!sv.usadoNestaSessao}}))}
            style={{...S.pill,background:sv.usadoNestaSessao?`${C.gold}20`:"rgba(255,255,255,.05)",color:sv.usadoNestaSessao?C.gold:`${C.parch}40`,border:`1px solid ${sv.usadoNestaSessao?C.gold:"rgba(255,255,255,.1)"}`,cursor:canEdit?"pointer":"default"}}
          >{sv.usadoNestaSessao?"✓ Usado":"○ Disponível"}</button>
        </div>
      </div>
    </div>
  );
}

function RecursosBlock({char,canEdit,updChar}) {
  const rec=char.recursos||2; const cap=char.capital||0;
  return (
    <div><p style={{...S.label,display:"flex",alignItems:"center",gap:4}}><Ico k="coin" sz={2}/> Recursos</p>
      <div style={S.card}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"10px 12px",borderBottom:"1px solid rgba(255,255,255,.05)"}}>
          <div><p style={{margin:0,fontSize:13,color:`${C.parch}50`}}>Padrão de vida</p><p style={{margin:0,fontSize:10,color:`${C.parch}30`}}>{RECURSOS_LABEL[rec]||""}</p></div>
          <div style={{display:"flex",alignItems:"center",gap:8}}>
            {canEdit&&<button onClick={()=>updChar(p=>({...p,recursos:Math.max(1,(p.recursos||2)-1)}))} style={{...S.editBtn,fontSize:14}}>−</button>}
            <span style={{fontSize:24,fontWeight:900,color:C.gold}}>{rec}</span>
            {canEdit&&<button onClick={()=>updChar(p=>({...p,recursos:Math.min(8,(p.recursos||2)+1)}))} style={{...S.editBtn,fontSize:14}}>+</button>}
          </div>
        </div>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"10px 12px",fontSize:13}}>
          <span style={{color:`${C.parch}50`}}>Capital disponível</span>
          <div style={{display:"flex",alignItems:"center",gap:8}}>
            {canEdit&&<button onClick={()=>updChar(p=>({...p,capital:Math.max(0,(p.capital||0)-1)}))} style={{...S.editBtn,fontSize:14}}>−</button>}
            <span style={{fontWeight:700,color:C.parch}}>{cap}</span>
            {canEdit&&<button onClick={()=>updChar(p=>({...p,capital:(p.capital||0)+1}))} style={{...S.editBtn,fontSize:14}}>+</button>}
          </div>
        </div>
      </div>
    </div>
  );
}

function DefeitosRevelacoesBlock({char,role,updChar,setQuickEdit}) {
  const defeitos=char.defeitos||[]; const revelacoes=char.revelacoes||[];
  const isMestre=role==="mestre";
  return (
    <div><p style={{...S.label,display:"flex",alignItems:"center",gap:4}}><Ico k="chip" sz={2}/> Defeitos & Revelações</p>
      <div style={S.card}>
        {/* Defeitos */}
        <div style={{padding:"10px 12px",borderBottom:"1px solid rgba(255,255,255,.05)"}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:8}}>
            <span style={{fontSize:11,fontWeight:700,color:C.red}}>Defeitos</span>
            {isMestre&&<button onClick={()=>setQuickEdit({fields:[{key:"n",label:"Nome",placeholder:"Ex: Dedos tortos"},{key:"pericia",label:"Perícia afetada",placeholder:"Ex: Combate"},{key:"mod",label:"Mod (ex: -1)",placeholder:"-1"}],onSave:d=>{if(d.n?.trim())updChar(p=>({...p,defeitos:[...(p.defeitos||[]),{id:Date.now(),n:d.n,pericia:d.pericia||"",mod:parseInt(d.mod)||0,ativoNestaSessao:false}]}));}})} style={{background:"none",border:"none",color:`${C.red}70`,cursor:"pointer",fontSize:12,fontWeight:600}}>+ Defeito</button>}
          </div>
          {defeitos.map((df,i)=>(
            <div key={df.id||i} style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"6px 0",borderBottom:"1px solid rgba(255,255,255,.04)",fontSize:12}}>
              <div><span style={{color:C.red,fontWeight:600}}>{df.n}</span>{df.pericia&&<span style={{color:`${C.parch}40`}}> · {df.pericia} {df.mod!==0?(df.mod<0?df.mod:`+${df.mod}`):""}  </span>}</div>
              <div style={{display:"flex",gap:5}}>
                <button onClick={()=>updChar(p=>{const d=[...p.defeitos];d[i]={...d[i],ativoNestaSessao:!d[i].ativoNestaSessao};return{...p,defeitos:d};})} style={{...S.pill,fontSize:9,background:df.ativoNestaSessao?`${C.red}20`:"rgba(255,255,255,.04)",color:df.ativoNestaSessao?C.red:`${C.parch}30`,border:`1px solid ${df.ativoNestaSessao?C.red:"rgba(255,255,255,.08)"}`,cursor:"pointer"}}>{df.ativoNestaSessao?"ativo":"inativo"}</button>
                {isMestre&&<KebabMenu items={[{label:"Excluir",icon:"trash",danger:true,confirm:true,confirmMsg:"Remover defeito?",onClick:()=>updChar(p=>({...p,defeitos:p.defeitos.filter((_,j)=>j!==i)}))}]}/>}
              </div>
            </div>
          ))}
          {!defeitos.length&&<p style={{fontSize:11,color:`${C.parch}25`,fontStyle:"italic"}}>Nenhum defeito.</p>}
        </div>
        {/* Revelações */}
        <div style={{padding:"10px 12px"}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:8}}>
            <span style={{fontSize:11,fontWeight:700,color:C.emerald}}>Revelações</span>
            {isMestre&&<button onClick={()=>setQuickEdit({fields:[{key:"n",label:"Nome",placeholder:"Ex: Visão profética"},{key:"pericia",label:"Perícia afetada",placeholder:"Ex: Investigação"},{key:"mod",label:"Mod (ex: +3)",placeholder:"+3"}],onSave:d=>{if(d.n?.trim())updChar(p=>({...p,revelacoes:[...(p.revelacoes||[]),{id:Date.now(),n:d.n,pericia:d.pericia||"",mod:parseInt(d.mod)||0,usadoNestaSessao:false}]}));}})} style={{background:"none",border:"none",color:`${C.emerald}70`,cursor:"pointer",fontSize:12,fontWeight:600}}>+ Revelação</button>}
          </div>
          {revelacoes.map((rv,i)=>(
            <div key={rv.id||i} style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"6px 0",borderBottom:"1px solid rgba(255,255,255,.04)",fontSize:12}}>
              <div><span style={{color:C.emerald,fontWeight:600}}>{rv.n}</span>{rv.pericia&&<span style={{color:`${C.parch}40`}}> · {rv.pericia} +{rv.mod}</span>}</div>
              <div style={{display:"flex",gap:5}}>
                <button onClick={()=>updChar(p=>{const r=[...p.revelacoes];r[i]={...r[i],usadoNestaSessao:!r[i].usadoNestaSessao};return{...p,revelacoes:r};})} style={{...S.pill,fontSize:9,background:rv.usadoNestaSessao?`${C.emerald}15`:"rgba(255,255,255,.04)",color:rv.usadoNestaSessao?C.emerald:`${C.parch}30`,border:`1px solid ${rv.usadoNestaSessao?C.emerald:"rgba(255,255,255,.08)"}`,cursor:"pointer"}}>{rv.usadoNestaSessao?"✓ usado":"○ disponível"}</button>
                {isMestre&&<KebabMenu items={[{label:"Excluir",icon:"trash",danger:true,confirm:true,confirmMsg:"Remover revelação?",onClick:()=>updChar(p=>({...p,revelacoes:p.revelacoes.filter((_,j)=>j!==i)}))}]}/>}
              </div>
            </div>
          ))}
          {!revelacoes.length&&<p style={{fontSize:11,color:`${C.parch}25`,fontStyle:"italic"}}>Nenhuma revelação.</p>}
        </div>
      </div>
    </div>
  );
}

export default function Ficha({camp,char,role,upgrade,goTo,setChar,setUpgrade,setModal,liberarFicha,startUpgrade,cancelUpgrade,incSkill,decSkill,incAttr=()=>{},decAttr=()=>{},confirmUpgrade,updChar,CHAR0,setQuickEdit=()=>{},user,isKeyAttr=()=>false}) {
  // Trata como "sem ficha" se char é null, não tem nome, ou ainda é placeholder de convidado
  const noChar = !char || !char.char || char.status==="convidado";
  if(noChar) return (
    <div style={{maxWidth:600,margin:"0 auto",padding:"28px 20px"}}>
      <button onClick={()=>goTo("mesa")} style={{background:"none",border:"none",color:`${C.parch}50`,cursor:"pointer",fontSize:13,marginBottom:16,padding:0}}>← Mesa</button>
      {role==="jogador"
        ?<div style={{textAlign:"center",padding:"32px 0"}}>
            <p style={{fontSize:32,marginBottom:12}}>◉</p>
            <h2 style={{fontSize:18,fontWeight:700,color:C.parch,marginBottom:8}}>Você ainda não tem uma ficha</h2>
            <p style={{fontSize:13,color:`${C.parch}40`,marginBottom:24}}>Crie seu personagem para participar da mesa.</p>
            <button style={S.btnGold} onClick={()=>setModal("ficha")}>+ Criar minha ficha</button>
          </div>
        :<>
          <h2 style={{fontSize:18,fontWeight:700,color:C.parch,marginBottom:16}}>Selecionar personagem</h2>
          <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(200px,1fr))",gap:10}}>
            {(camp?.players||[]).filter(p=>p.status!=="convidado").map(p=><div key={p.char} onClick={()=>{setChar(p);setUpgrade(null);}} style={{...S.card,padding:16,cursor:"pointer"}}><p style={{fontWeight:700,color:C.parch}}>{p.char}</p><p style={{fontSize:12,color:`${C.parch}50`}}>{p.role} · {p.name}</p></div>)}
          </div>
        </>
      }
    </div>
  );
  const isMyChar = char.email===user?.email || char.name==="Você";
  const canEdit = (role==="jogador"&&isMyChar) || role==="mestre";
  const isVaesen = char?.sistema==="vaesen" || camp?.sistema==="vaesen";
  const [exportingPDF, setExportingPDF] = useState(false);
  const [showAvatarLightbox, setShowAvatarLightbox] = useState(false);

  // ── Migração progressiva: base64 → Supabase Storage ──────────────────────
  // Se a ficha tem um avatar base64 legado (data:image/...), faz upload silencioso
  // e atualiza o char. updChar persiste via upsertFicha automaticamente.
  const migrationDoneRef = useRef(false);
  useEffect(() => {
    if (!char?.avatar?.startsWith('data:image')) return;
    if (!user?.id || !camp?._supabaseId) return;
    if (migrationDoneRef.current) return;
    migrationDoneRef.current = true;
    migrateBase64Avatar(char.avatar, user.id, camp._supabaseId)
      .then(({ publicUrl, storagePath }) => {
        updChar(p => ({ ...p, avatar: publicUrl, avatarPath: storagePath }));
        console.log('[avatar] migração base64→Storage concluída:', storagePath);
      })
      .catch(err => {
        console.warn('[avatar] migração base64→Storage falhou (mantendo base64):', err.message);
        migrationDoneRef.current = false; // permite retry na próxima montagem
      });
  }, [char?.avatar, user?.id, camp?._supabaseId]); // eslint-disable-line
  const handleExportPDF = async () => {
    setExportingPDF(true);
    try {
      const charWithCamp = { ...char, camp: camp?.title, sistema: char?.sistema || camp?.sistema };
      if (isVaesen) {
        const { exportarFichaVaesen } = await import('../pdf/FichaVaesenPDF.jsx');
        await exportarFichaVaesen(charWithCamp);
      } else {
        const { exportarFichaYZE } = await import('../pdf/FichaPDF.jsx');
        await exportarFichaYZE(charWithCamp);
      }
    } catch(e) {
      showToast('Erro ao gerar PDF: ' + e.message, 'error');
    } finally {
      setExportingPDF(false);
    }
  };
  return (
    <>
    <div style={{maxWidth:800,margin:"0 auto",padding:"20px"}}>
      {/* breadcrumb */}
      <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:16,flexWrap:"wrap"}}>
        <button onClick={()=>goTo("mesa")} style={{background:"none",border:"none",color:`${C.parch}40`,cursor:"pointer",fontSize:12,padding:0}}>← Mesa</button>
        <span style={{color:`${C.parch}20`,fontSize:12}}>/</span>
        {role==="mestre"&&<><button onClick={()=>{setChar(null);setUpgrade(null);}} style={{background:"none",border:"none",color:`${C.parch}40`,cursor:"pointer",fontSize:12,padding:0}}>Personagens</button><span style={{color:`${C.parch}20`,fontSize:12}}>/</span></>}
        <span style={{fontSize:12,color:`${C.parch}70`,fontWeight:600}}>{char.char}</span>
        <div style={{marginLeft:"auto",display:"flex",gap:6,alignItems:"center"}}>
          {!upgrade&&<button onClick={handleExportPDF} disabled={exportingPDF} style={{...S.btnGhost,padding:"4px 10px",fontSize:11,display:"inline-flex",alignItems:"center",gap:5,opacity:exportingPDF?.5:1}}>
            <Ico k="download" sz={2}/> {exportingPDF?"Gerando…":"PDF"}
          </button>}
          {canEdit&&!upgrade&&<button onClick={()=>setModal("editFicha")} style={{...S.btnGhost,padding:"4px 10px",fontSize:11,display:"inline-flex",alignItems:"center",gap:5}}><Ico k="pen" sz={2}/> Editar ficha</button>}
        </div>
      </div>
      {/* banners */}
      {char.isNpc&&(
        <div style={{background:`${C.gold}10`,border:`1px solid ${C.gold}25`,borderRadius:12,padding:"14px 16px",marginBottom:16,display:"flex",alignItems:"center",gap:12}}>
          <Ico k="mask_" sz={4}/>
          <div><p style={{fontWeight:700,color:C.gold,fontSize:13}}>Ficha de NPC</p><p style={{fontSize:12,color:`${C.parch}50`,marginTop:2}}>Visível apenas para o mestre. Não pontua XP.</p></div>
        </div>
      )}
      {!char.isNpc&&role==="mestre"&&char.status==="rascunho"&&(
        <div style={{background:`${C.amber}10`,border:`1px solid ${C.amber}25`,borderRadius:12,padding:"14px 16px",marginBottom:16,display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,flexWrap:"wrap"}}>
          <div><p style={{fontWeight:700,color:C.amber,fontSize:13}}>Ficha aguardando aprovação</p><p style={{fontSize:12,color:`${C.parch}50`,marginTop:2}}>Revise e libere as pontuações.</p></div>
          <button style={S.btnGreen} onClick={liberarFicha}>✓ Aprovar & liberar</button>
        </div>
      )}
      {!char.isNpc&&role==="mestre"&&char.status==="liberada"&&(
        <div style={{...S.card,padding:"12px 14px",marginBottom:16,display:"flex",alignItems:"center",gap:8}}>
          <Ico k="bell" sz={3}/><p style={{fontSize:12,color:`${C.parch}50`}}>Visão do mestre — você é avisado a cada alteração da ficha.</p>
        </div>
      )}
      {!char.isNpc&&role==="jogador"&&char.xp>0&&!upgrade&&(
        <div style={{background:`${C.gold}10`,border:`1px solid ${C.gold}30`,borderRadius:12,padding:"14px 16px",marginBottom:16,display:"flex",flexDirection:"column",gap:12}}>
          <div style={{display:"flex",gap:12,alignItems:"center"}}>
            <div style={{width:40,height:40,borderRadius:"50%",background:`${C.gold}20`,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}><Ico k="sparkle" sz={4}/></div>
            <div><p style={{fontWeight:700,color:C.gold,fontSize:13}}>A sessão deixou sua marca.</p><p style={{fontSize:12,color:`${C.parch}60`}}>Você tem <strong style={{color:C.gold}}>{char.xp} XP</strong> para gastar.</p></div>
          </div>
          <button style={{...S.btnGold,width:"100%"}} onClick={startUpgrade}>Evoluir personagem</button>
        </div>
      )}
      {/* modo evolução */}
      {upgrade&&(isVaesen
        ?<UpgradeVaesen char={char} updChar={updChar} cancelUpgrade={cancelUpgrade}/>
        :(
        <div style={{border:`2px solid ${C.gold}40`,borderRadius:16,padding:20,marginBottom:20,position:"relative"}}>
          <div style={{position:"absolute",top:-12,left:16,background:C.gold,color:C.nightDark,padding:"3px 12px",borderRadius:999,fontSize:11,fontWeight:700}}>EVOLUÇÃO ATIVA</div>
          <div style={{display:"flex",justifyContent:"space-between",marginBottom:20,marginTop:4}}>
            <div><h3 style={{fontWeight:700,color:C.parch,fontSize:16}}>Distribuir XP</h3><p style={{fontSize:12,color:`${C.parch}50`}}>Perícia: nível×5 XP (deve ter usado e vencido) · Especialidade: 10 XP + instrutor</p></div>
            <div style={{textAlign:"right"}}><p style={{fontSize:10,color:`${C.parch}40`}}>XP restante</p><p style={{fontSize:36,fontWeight:900,color:C.gold,lineHeight:1}}>{upgrade.xp}</p></div>
          </div>
          {/* Perícias */}
          <p style={{...S.label,marginBottom:8,display:"flex",alignItems:"center",gap:6}}><Ico k="pericias" sz={2}/>Perícias</p>
          <div style={{display:"flex",flexDirection:"column",gap:6,marginBottom:16}}>
            {upgrade.skills.map((s,i)=>{
              const origLvl=upgrade.origSkills?.[i]?.lvl??0;
              const raised=s.lvl>origLvl;
              const nextCost=(s.lvl+1)*5;
              const needsUse=s.lvl>0&&!s.marcada;
              const canInc=upgrade.xp>=nextCost&&s.lvl<5&&!needsUse;
              return (
                <div key={s.n} style={{...S.card,padding:"10px 14px",border:`1px solid ${raised?`${C.emerald}50`:needsUse?`${C.arcane}25`:"rgba(255,255,255,.08)"}`,background:raised?`${C.emerald}08`:needsUse?`${C.arcane}05`:C.nightLight,display:"flex",alignItems:"center",gap:12}}>
                  {/* nome + badges */}
                  <div style={{flex:1,minWidth:0}}>
                    <div style={{display:"flex",alignItems:"center",gap:6,flexWrap:"wrap"}}>
                      <span style={{fontSize:12,fontWeight:700,color:C.parch,whiteSpace:"nowrap"}}>{s.n}</span>
                      {s.arch&&<span style={{...S.pill,background:`${C.gold}12`,color:C.gold,fontSize:8,border:`1px solid ${C.gold}20`,padding:"1px 5px"}}>★</span>}
                      {needsUse&&<span style={{fontSize:9,color:C.arcane,whiteSpace:"nowrap",display:"inline-flex",alignItems:"center",gap:2}}><Ico k="lock" sz={1}/> use antes</span>}
                    </div>
                    <Pips lvl={origLvl} newLvl={s.lvl}/>
                  </div>
                  {/* nível atual */}
                  <span style={{fontSize:20,fontWeight:900,color:raised?C.emerald:`${C.parch}40`,lineHeight:1,flexShrink:0,minWidth:20,textAlign:"center"}}>{s.lvl}</span>
                  {/* controles */}
                  <div style={{display:"flex",alignItems:"center",gap:6,flexShrink:0}}>
                    <button onClick={()=>decSkill(i)} style={{background:"rgba(255,255,255,.05)",border:"none",borderRadius:6,width:28,height:28,cursor:"pointer",color:C.parch,fontSize:16,display:"flex",alignItems:"center",justifyContent:"center"}}>−</button>
                    <span style={{fontSize:10,color:needsUse?`${C.arcane}50`:canInc?`${C.gold}70`:`${C.parch}25`,minWidth:32,textAlign:"center"}}>{needsUse?"—":`${nextCost} XP`}</span>
                    <button onClick={()=>incSkill(i)} style={{background:canInc?`${C.gold}20`:"rgba(255,255,255,.05)",border:"none",borderRadius:6,width:28,height:28,cursor:canInc?"pointer":"not-allowed",color:canInc?C.gold:`${C.parch}20`,fontSize:16,display:"flex",alignItems:"center",justifyContent:"center"}}>+</button>
                  </div>
                </div>
              );
            })}
          </div>
          <div style={{display:"flex",justifyContent:"flex-end",gap:10}}>
            <button style={S.btnGhost} onClick={cancelUpgrade}>Cancelar</button>
            <button style={S.btnGold} onClick={confirmUpgrade}>✓ Confirmar evolução</button>
          </div>
        </div>
      ))}
      {/* ficha completa */}
      {!upgrade&&(
        <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(300px,1fr))",gap:16,alignItems:"start"}}>
          {/* coluna mecânica */}
          <div style={{display:"flex",flexDirection:"column",gap:16}}>
            <div style={{display:"flex",alignItems:"center",gap:14,paddingBottom:16,borderBottom:"1px solid rgba(255,255,255,.08)"}}>
              {(()=>{
                const avatarInputRef2 = {current:null};
                const uploadAvatar = (file) => {
                  if(!file||!file.type.startsWith("image/"))return;
                  const reader=new FileReader();
                  reader.onload=(e)=>{
                    const img=new Image();
                    img.onload=()=>{
                      const canvas=document.createElement("canvas");
                      canvas.width=800;canvas.height=800;
                      const ctx=canvas.getContext("2d");
                      const min=Math.min(img.width,img.height);
                      const sx=(img.width-min)/2,sy=(img.height-min)/2;
                      ctx.drawImage(img,sx,sy,min,min,0,0,800,800);
                      // Tenta upload para Supabase Storage; fallback para base64 se offline/sem sessão
                      const campId=camp?._supabaseId||camp?.id||'local';
                      const userId=user?.id;
                      if(userId&&campId!=='local'){
                        canvas.toBlob(async(blob)=>{
                          try{
                            const {publicUrl,storagePath}=await uploadCharAvatar(blob,userId,campId);
                            updChar(p=>({...p,avatar:publicUrl,avatarPath:storagePath}));
                            showToast(char.avatar?"Foto atualizada":"Foto adicionada","success");
                          }catch(err){
                            console.error('[avatar] upload falhou:',err.message);
                            showToast('Erro ao fazer upload da foto. Tente novamente.','error');
                          }
                        },"image/jpeg",.92);
                      }else{
                        // Sem sessão Supabase — salva base64 localmente
                        updChar(p=>({...p,avatar:canvas.toDataURL("image/jpeg",.92)}));
                        showToast(char.avatar?"Foto atualizada":"Foto adicionada","success");
                      }
                    };
                    img.src=e.target.result;
                  };
                  reader.readAsDataURL(file);
                };
                return (
                  <div style={{position:"relative",flexShrink:0}}>
                    {/* Avatar — clicável para lightbox (com foto) ou upload (canEdit sem foto) */}
                    <div style={{cursor:"pointer"}}
                      onClick={()=>{
                        if(char.avatar) { setShowAvatarLightbox(true); return; }
                        if(canEdit) avatarInputRef2.current?.click();
                      }}
                      title={char.avatar?"Ver foto em tamanho maior":(canEdit?"Clique para adicionar foto":undefined)}>
                      {char.avatar
                        ?<img src={char.avatar} style={{width:96,height:96,borderRadius:"50%",objectFit:"cover",border:`2px solid ${C.gold}50`,display:"block",imageRendering:"high-quality"}} alt={char.char}/>
                        :<div style={{width:96,height:96,borderRadius:"50%",background:C.nightLight,border:`2px solid ${C.gold}40`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:34,fontWeight:900,color:C.gold}}>{char.char.charAt(0)}</div>
                      }
                      {canEdit&&!char.avatar&&(
                        <div style={{position:"absolute",inset:0,borderRadius:"50%",background:"rgba(0,0,0,.45)",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:2,opacity:0,transition:"opacity .15s"}}
                          onMouseEnter={e=>e.currentTarget.style.opacity=1}
                          onMouseLeave={e=>e.currentTarget.style.opacity=0}>
                          <Ico k="camera" sz={3}/>
                          <span style={{fontSize:9,color:"#fff",fontWeight:700,letterSpacing:.5}}>FOTO</span>
                        </div>
                      )}
                    </div>
                    {/* Botão de câmera — só aparece quando canEdit e já tem foto */}
                    {canEdit&&char.avatar&&(
                      <span
                        onClick={e=>{e.stopPropagation();avatarInputRef2.current?.click();}}
                        title="Alterar foto"
                        style={{position:"absolute",bottom:0,right:0,width:22,height:22,borderRadius:"50%",background:C.gold,display:"flex",alignItems:"center",justifyContent:"center",boxShadow:"0 1px 4px rgba(0,0,0,.5)",cursor:"pointer"}}>
                        <Ico k="camera" sz={2}/>
                      </span>
                    )}
                    <input ref={el=>avatarInputRef2.current=el} type="file" accept="image/*" style={{display:"none"}} onChange={e=>{if(e.target.files[0])uploadAvatar(e.target.files[0]);e.target.value="";}}/>
                  </div>
                );
              })()}
              <div><h2 style={{fontSize:20,fontWeight:700,color:C.parch,margin:0}}>{char.char}</h2><p style={{fontSize:12,color:`${C.parch}50`}}>{char.role} · {char.name}</p>{char.concept&&<p style={{fontSize:11,color:`${C.parch}30`,fontStyle:"italic",marginTop:2}}>{char.concept}</p>}</div>
            </div>
            {/* atributos */}
            <div><p style={{...S.label,display:"flex",alignItems:"center",gap:4}}><Ico k="bolt" sz={2}/> Atributos</p>
              {/* M3: broken banner */}
              {(char.attributes||[]).some(a=>a.cur===0)&&(
                <div style={{background:`${C.red}12`,border:`1px solid ${C.red}30`,borderRadius:8,padding:"8px 12px",marginBottom:8,display:"flex",gap:8,alignItems:"center"}}>
                  <Ico k="skull" sz={3}/>
                  <p style={{fontSize:11,color:C.red}}>Personagem <strong>Quebrado</strong> — registre o ferimento crítico na seção Estado.</p>
                </div>
              )}
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
                {(char.attributes||[]).map((a,i)=>(
                  <div key={a.k} style={{...S.card,padding:"10px 12px",textAlign:"center",position:"relative",border:a.cur===0?`1px solid ${C.red}40`:"1px solid rgba(255,255,255,.06)"}}>
                    <p style={{fontSize:10,color:`${C.parch}40`,fontWeight:700}}>{a.k}</p>
                    <p style={{fontSize:24,fontWeight:900,color:a.cur===0?C.red:C.parch}}>{a.cur}<span style={{fontSize:13,color:`${C.parch}30`}}>/{a.max}</span></p>
                    {a.key&&<span style={{position:"absolute",top:-6,right:-6,background:C.gold,color:C.nightDark,fontSize:8,fontWeight:900,padding:"2px 5px",borderRadius:999}}>KEY</span>}
                    {role==="mestre"&&(
                      <div style={{display:"flex",justifyContent:"center",gap:12,marginTop:4}}>
                        <button onClick={()=>updChar(p=>{const at=[...p.attributes];at[i]={...at[i],cur:Math.max(0,at[i].cur-1)};return{...p,attributes:at};})} style={{...S.editBtn,fontSize:14}}>−</button>
                        <button onClick={()=>updChar(p=>{const at=[...p.attributes];at[i]={...at[i],cur:Math.min(at[i].max,at[i].cur+1)};return{...p,attributes:at};})} style={{...S.editBtn,fontSize:14}}>+</button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
            {/* perícias */}
            <div><p style={{...S.label,display:"flex",alignItems:"center",gap:6}}><Ico k="pericias" sz={2}/>Perícias</p>
              <div style={{...S.card,overflow:"hidden"}}>
                {(char.skills||[]).filter(s=>s.lvl>0||role==="mestre").map((s)=>{
                  const realIdx=(char.skills||[]).indexOf(s);
                  const linkedAttr=camp?.skillAttrs?.[s.n];
                  return (
                    <div key={s.n} data-skill-row style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"9px 12px",borderBottom:"1px solid rgba(255,255,255,.05)",background:s.arch?`${C.gold}04`:"transparent"}}>
                      <div style={{flex:1,minWidth:0}}>
                        <div style={{display:"flex",alignItems:"center",gap:5}}>
                          {s.arch&&<span style={{fontSize:9,color:C.gold,fontWeight:700}}>★</span>}
                          {isVaesen&&(char.arquétipo)&&VAESEN_ARCHETYPES.find(a=>a.v===char.arquétipo)?.skillKey===s.n&&<span style={{fontSize:9,color:C.gold,fontWeight:700}} title="Perícia principal do arquétipo">★</span>}
                          <span style={{fontSize:13,color:s.lvl>0?C.parch:`${C.parch}40`}}>{s.n}</span>
                        </div>
                        {linkedAttr&&<p style={{fontSize:9,color:`${C.parch}30`,marginTop:1}}>↳ {linkedAttr}</p>}
                      </div>
                      <div style={{display:"flex",alignItems:"center",gap:5}}>
                        {/* C4: marcada checkbox — YZE only */}
                        {!isVaesen&&(role==="jogador"||role==="mestre")&&s.lvl>0&&(
                          <button onClick={()=>updChar(p=>{const sk=[...p.skills];sk[realIdx]={...sk[realIdx],marcada:!sk[realIdx].marcada};return{...p,skills:sk};})}
                            title={s.marcada?"Usou nesta sessão (clique para desmarcar)":"Marcar que usou nesta sessão"}
                            style={{width:20,height:20,borderRadius:5,border:`1px solid ${s.marcada?C.emerald:"rgba(255,255,255,.15)"}`,background:s.marcada?`${C.emerald}20`:"none",color:s.marcada?C.emerald:`${C.parch}20`,cursor:"pointer",fontSize:10,lineHeight:1,flexShrink:0}}
                          >✓</button>
                        )}
                        {role==="mestre"&&(
                          <button onClick={()=>updChar(p=>{const sk=[...p.skills];sk[realIdx]={...sk[realIdx],lvl:Math.max(0,(sk[realIdx].lvl||0)-1)};return{...p,skills:sk};})} style={{width:22,height:22,borderRadius:6,border:"1px solid rgba(255,255,255,.12)",background:"none",color:`${C.parch}60`,cursor:"pointer",fontSize:14,lineHeight:1}}>−</button>
                        )}
                        <Pips lvl={s.lvl}/>
                        <span style={{fontSize:12,fontWeight:700,color:s.lvl>0?C.gold:`${C.parch}25`,width:14,textAlign:"right"}}>{s.lvl}</span>
                        {role==="mestre"&&(
                          <button onClick={()=>updChar(p=>{const sk=[...p.skills];sk[realIdx]={...sk[realIdx],lvl:Math.min(5,(sk[realIdx].lvl||0)+1)};return{...p,skills:sk};})} style={{width:22,height:22,borderRadius:6,border:`1px solid ${C.gold}30`,background:`${C.gold}10`,color:C.gold,cursor:"pointer",fontSize:14,lineHeight:1}}>+</button>
                        )}
                      </div>
                    </div>
                  );
                })}
                {(char.skills||[]).filter(s=>s.lvl>0).length===0&&role!=="mestre"&&(
                  <p style={{padding:14,fontSize:12,color:`${C.parch}30`,fontStyle:"italic",textAlign:"center"}}>Nenhuma perícia treinada ainda.</p>
                )}
                {!isVaesen&&role!=="mestre"&&(char.skills||[]).some(s=>s.lvl>0)&&<p style={{padding:"6px 12px 8px",fontSize:10,color:`${C.parch}25`}}>✓ = usou nesta sessão · necessário para evoluir</p>}
              </div>
            </div>
            {/* estado — condicional YZE / VAESEN */}
            {isVaesen
              ?<CondicoesBlock char={char} canEdit={canEdit} updChar={updChar}/>
              :<div><p style={{...S.label,display:"flex",alignItems:"center",gap:4}}><Ico k="heart" sz={2}/> Estado</p>
                <div style={S.card}>
                  {/* Quebrado */}
                  <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"10px 12px",borderBottom:"1px solid rgba(255,255,255,.05)",fontSize:13}}>
                    <span style={{color:`${C.parch}50`}}>Quebrado</span>
                    <div style={{display:"flex",alignItems:"center",gap:8}}>
                      <span style={{fontWeight:600,color:char.broken?C.red:C.parch}}>{char.broken?"Sim":"Não"}</span>
                      {canEdit&&<button onClick={()=>updChar(p=>({...p,broken:!p.broken}))} style={{...S.editBtn,display:"inline-flex",alignItems:"center",justifyContent:"center"}}><Ico k="pen" sz={2}/></button>}
                    </div>
                  </div>
                  {/* Ferimentos críticos */}
                  <div style={{padding:"10px 12px",borderBottom:"1px solid rgba(255,255,255,.05)",fontSize:13}}>
                    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:char.crits&&char.crits!=="Nenhum"?6:0}}>
                      <span style={{color:`${C.parch}50`}}>Ferimentos críticos</span>
                      {role==="mestre"&&<KebabMenu items={[{label:"Editar",icon:"pen",onClick:()=>setQuickEdit({fields:[{key:"crits",label:"Ferimentos críticos",value:char.crits||"",placeholder:"Ex: Braço fraturado, visão comprometida..."}],onSave:d=>updChar(p=>({...p,crits:d.crits||null}))})}]}/>}
                    </div>
                    {char.crits&&char.crits!=="Nenhum"
                      ?<p style={{fontSize:12,color:C.red,lineHeight:1.5}}>{char.crits}</p>
                      :<span style={{fontSize:12,color:`${C.parch}40`,fontStyle:"italic"}}>{role==="mestre"?"Clique em ⋮ para registrar":"Nenhum"}</span>
                    }
                  </div>
                  {/* Willpower — R2: note about Push */}
                  <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"10px 12px",fontSize:13}}>
                    <div>
                      <span style={{color:`${C.parch}50`}}>Willpower</span>
                      <p style={{fontSize:9,color:`${C.parch}25`,marginTop:2}}>Ganho ao sofrer dano em Push</p>
                    </div>
                    <div style={{display:"flex",alignItems:"center",gap:8}}>
                      <span style={{fontWeight:600,color:C.gold,display:"flex",alignItems:"center",gap:4}}><Ico k="bolt" sz={2}/> {char.willpower||0}</span>
                      {canEdit&&<><button onClick={()=>updChar(p=>({...p,willpower:Math.max(0,(p.willpower||0)-1)}))} style={{...S.editBtn,fontSize:14}}>−</button><button onClick={()=>updChar(p=>({...p,willpower:(p.willpower||0)+1}))} style={{...S.editBtn,fontSize:14}}>+</button></>}
                    </div>
                  </div>
                </div>
              </div>
            }
            {isVaesen&&<SouvenirBlock char={char} canEdit={canEdit} updChar={updChar}/>}
            {isVaesen&&<RecursosBlock char={char} canEdit={canEdit} updChar={updChar}/>}
            {isVaesen&&<DefeitosRevelacoesBlock char={char} role={role} updChar={updChar} setQuickEdit={setQuickEdit}/>}
            {/* equipamento */}
            <div><p style={{...S.label,display:"flex",alignItems:"center",gap:4}}><Ico k="box" sz={2}/> Equipamento</p>
              {(()=>{
                // Bug3: buscar por nome "Força"/"Físico" em vez de assumir [0]
                const strAttr=(char.attributes||[]).find(a=>a.k==="Força"||a.k==="Físico");
                const strAttrName=strAttr?.k||"Força";
                const dynCarryMax=strAttr?(strAttr.cur*2):8;
                // S2: carryUsed = sum of gear weights (armor.worn excluded per M4)
                const gearWeight=(char.gear||[]).reduce((s,g)=>s+(g.w||1),0);
                const armorWeight=(char.armor&&!char.armor.worn)?(char.armor.w||0):0;
                const dynCarryUsed=Math.round((gearWeight+armorWeight)*10)/10;
                // S4: effective armor rating
                const effRating=char.armor?Math.max(0,(char.armor.rating||0)-(char.armor.degraded||0)):0;
                return (
                  <div style={S.card}>
                    {/* Carga — S1 dynamic */}
                    <div style={{padding:"10px 12px",borderBottom:"1px solid rgba(255,255,255,.05)",fontSize:13}}>
                      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:4}}>
                        <div>
                          <span style={{color:`${C.parch}50`,display:"flex",alignItems:"center",gap:4}}><Ico k="box" sz={2}/> Carga</span>
                          {strAttr&&<p style={{fontSize:9,color:`${C.parch}30`,marginTop:1}}>{strAttrName} ({strAttr.cur}) × 2 = {dynCarryMax}</p>}
                        </div>
                        <span style={{fontSize:11,color:dynCarryUsed>dynCarryMax?C.red:`${C.parch}40`,fontWeight:600}}>{dynCarryUsed}/{dynCarryMax}</span>
                      </div>
                      <div style={{display:"flex",gap:2,flexWrap:"wrap"}}>
                        {Array.from({length:dynCarryMax}).map((_,i)=><div key={i} style={{width:9,height:9,borderRadius:2,background:i<dynCarryUsed?C.gold:"rgba(255,255,255,.1)",border:`1.5px solid ${i<dynCarryUsed?C.gold:"rgba(255,255,255,.15)"}`}}/>)}
                      </div>
                    </div>
                    {/* Armadura — S4 degraded, M4 worn */}
                    <div style={{padding:"10px 12px",borderBottom:"1px solid rgba(255,255,255,.05)",fontSize:13}}>
                      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                        <span style={{color:`${C.parch}50`,display:"flex",alignItems:"center",gap:4}}><Ico k="shield" sz={2}/> Armadura</span>
                        <div style={{display:"flex",gap:6,alignItems:"center"}}>
                          {char.armor?.name&&(
                            <>
                              {/* M4: worn toggle */}
                              <button onClick={()=>canEdit&&updChar(p=>({...p,armor:{...p.armor,worn:!p.armor?.worn}}))}
                                title={char.armor?.worn?"Vestida (não conta na carga)":"Não vestida (conta na carga)"}
                                style={{fontSize:10,padding:"2px 7px",borderRadius:6,border:`1px solid ${char.armor?.worn?C.emerald:"rgba(255,255,255,.2)"}`,background:char.armor?.worn?`${C.emerald}15`:"none",color:char.armor?.worn?C.emerald:`${C.parch}40`,cursor:canEdit?"pointer":"default"}}>
                                {char.armor?.worn?"vestida":"guardar"}
                              </button>
                              {/* S4: effective rating */}
                              <span style={{...S.pill,background:`${C.gold}15`,color:C.gold,border:`1px solid ${C.gold}25`,fontSize:11}}>
                                {(char.armor.degraded||0)>0?<span style={{textDecoration:"line-through",color:`${C.parch}30`,fontSize:9,marginRight:3}}>{char.armor.rating}</span>:null}
                                RA {effRating}
                              </span>
                            </>
                          )}
                          <span style={{color:char.armor?.name?C.parch:`${C.parch}40`,fontStyle:char.armor?.name?"normal":"italic"}}>{char.armor?.name||"Sem armadura"}</span>
                          {canEdit&&<EditBtn onClick={()=>setQuickEdit({fields:[{key:"name",label:"Nome da armadura",value:char.armor?.name||""},{key:"rating",label:"Rating (RA)",value:String(char.armor?.rating||""),placeholder:"2"},{key:"degraded",label:"Degradação (0–3)",value:String(char.armor?.degraded||0),placeholder:"0"},{key:"w",label:"Peso",value:String(char.armor?.w||1),placeholder:"1"}],onSave:d=>updChar(p=>({...p,armor:d.name.trim()?{...p.armor,name:d.name,rating:Number(d.rating)||0,degraded:Math.max(0,Math.min(3,Number(d.degraded)||0)),worn:p.armor?.worn||false,w:parseFloat(String(d.w).replace(",","."))||1}:null}))})}/>}
                        </div>
                      </div>
                      {char.armor&&(char.armor.degraded||0)>0&&(
                        <p style={{fontSize:9,color:C.red,marginTop:4,display:"flex",alignItems:"center",gap:3}}><Ico k="warn" sz={2}/> Degradada {char.armor.degraded}/3 — repare com Ofício</p>
                      )}
                    </div>
                    {/* Gear items — S2 weight shown, M6 type/dmg/range */}
                    {(char.gear||[]).map((g,i)=>(
                      <div key={g.n+i} style={{padding:"9px 12px",borderBottom:"1px solid rgba(255,255,255,.05)",fontSize:13}}>
                        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                          <div style={{flex:1,minWidth:0}}>
                            <span style={{color:C.parch}}>{g.n}</span>
                            <div style={{display:"flex",gap:4,flexWrap:"wrap",marginTop:3}}>
                              {g.type&&g.type!=="ferramenta"&&<span style={{...S.pill,background:`${C.arcane}10`,color:C.arcane,fontSize:9,border:`1px solid ${C.arcane}20`}}>{g.type}</span>}
                              {g.b&&g.b!=="—"&&<span style={{...S.pill,background:`${C.gold}12`,color:C.gold,fontSize:9,border:`1px solid ${C.gold}20`}}>bônus {g.b}</span>}
                              {g.dmg&&g.dmg!=="—"&&<span style={{...S.pill,background:`${C.red}10`,color:C.red,fontSize:9,border:`1px solid ${C.red}20`}}>dano {g.dmg}</span>}
                              {g.range&&g.range!=="—"&&<span style={{...S.pill,background:"rgba(255,255,255,.06)",color:`${C.parch}50`,fontSize:9}}>alcance {g.range}</span>}
                              {g.w&&<span style={{fontSize:9,color:`${C.parch}25`}}>⚖ {g.w}</span>}
                            </div>
                          </div>
                          {canEdit&&<KebabMenu items={[
                            {label:"Editar",icon:"pen",onClick:()=>setQuickEdit({fields:[{key:"n",label:"Nome",value:g.n},{key:"type",label:"Tipo",value:g.type||"ferramenta",placeholder:"arma/ferramenta/proteção"},{key:"b",label:"Bônus",value:g.b||"—",placeholder:"+1"},{key:"dmg",label:"Dano",value:g.dmg||"—",placeholder:"+2"},{key:"range",label:"Alcance",value:g.range||"—",placeholder:"curto/médio/longo"},{key:"w",label:"Peso (0.5/1/2/3)",value:String(g.w||1),placeholder:"1"}],onSave:d=>updChar(p=>{const gs=[...p.gear];gs[i]={n:d.n||g.n,type:d.type||"ferramenta",b:d.b||"—",dmg:d.dmg||"—",range:d.range||"—",w:parseFloat(d.w)||1};return{...p,gear:gs};})})},
                            {label:"Excluir",icon:"trash",danger:true,confirm:true,confirmMsg:"Remover item?",onClick:()=>updChar(p=>({...p,gear:p.gear.filter((_,j)=>j!==i)}))},
                          ]}/>}
                        </div>
                      </div>
                    ))}
                    {canEdit&&<button onClick={()=>setQuickEdit({fields:[{key:"n",label:"Nome",placeholder:"Ex: Espada"},{key:"type",label:"Tipo",placeholder:"arma/ferramenta/proteção"},{key:"b",label:"Bônus",placeholder:"+1"},{key:"dmg",label:"Dano",placeholder:"+2"},{key:"range",label:"Alcance",placeholder:"curto/médio/longo"},{key:"w",label:"Peso (0.5/1/2/3)",placeholder:"1"}],onSave:d=>{if(d.n.trim())updChar(p=>({...p,gear:[...p.gear,{n:d.n,type:d.type||"ferramenta",b:d.b||"—",dmg:d.dmg||"—",range:d.range||"—",w:toNum(d.w,1)}]}));}})} style={{display:"block",width:"100%",padding:"10px 12px",background:"none",border:"none",borderTop:"1px solid rgba(255,255,255,.05)",color:`${C.gold}70`,cursor:"pointer",fontSize:12,textAlign:"left"}}>+ Adicionar item</button>}
                  </div>
                );
              })()}
            </div>
            {/* talentos / especialidades */}
            <div><p style={{...S.label,display:"flex",alignItems:"center",gap:4}}><Ico k="wand" sz={2}/> Especialidades</p>
              <div style={S.card}>
                {(char.talents||[]).map((t,i)=>(
                  <div key={t.n+i} style={{padding:"12px 14px",borderBottom:"1px solid rgba(255,255,255,.05)",display:"flex",justifyContent:"space-between",alignItems:"flex-start",gap:8}}>
                    <div style={{flex:1}}>
                      <p style={{fontWeight:700,color:C.parch,fontSize:13}}>{t.n}</p>
                      <p style={{fontSize:12,color:`${C.parch}50`,marginTop:2}}>{t.desc}</p>
                      {t.instructor&&<p style={{fontSize:10,color:`${C.parch}30`,marginTop:2}}>Instrutor: {t.instructor}</p>}
                    </div>
                    {canEdit&&<KebabMenu items={[
                      {label:"Editar",icon:"pen",onClick:()=>setQuickEdit({fields:[{key:"n",label:"Nome",value:t.n},{key:"desc",label:"Descrição",value:t.desc},{key:"instructor",label:"Instrutor",value:t.instructor||""}],onSave:d=>updChar(p=>{const ts=[...p.talents];ts[i]={...ts[i],n:d.n||t.n,desc:d.desc||t.desc,instructor:d.instructor||t.instructor};return{...p,talents:ts};})})},
                      {label:"Excluir",icon:"trash",danger:true,confirm:true,confirmMsg:"Remover especialidade?",onClick:()=>updChar(p=>({...p,talents:p.talents.filter((_,j)=>j!==i)}))},
                    ]}/>}
                  </div>
                ))}
                {!char.talents?.length&&<p style={{padding:"12px 14px",fontSize:12,color:`${C.parch}30`,fontStyle:"italic"}}>Nenhuma especialidade.</p>}
                {/* R3: 10 XP + instructor */}
                {canEdit&&(()=>{
                  const hasXp=(char.xp||0)>=10;
                  return (
                    <button onClick={()=>{if(!hasXp){alert("Especialidade requer 10 XP.");return;}setQuickEdit({fields:[{key:"n",label:"Nome da especialidade",placeholder:"Ex: Reflexos rápidos"},{key:"desc",label:"Descrição",placeholder:"Efeito..."},{key:"instructor",label:"Instrutor (obrigatório)",placeholder:"Quem ensinou?"}],onSave:d=>{if(d.n.trim()&&d.instructor?.trim())updChar(p=>({...p,xp:Math.max(0,(p.xp||0)-10),talents:[...p.talents,{n:d.n,desc:d.desc||"",instructor:d.instructor}]}));}});}}
                      style={{display:"block",width:"100%",padding:"10px 12px",background:"none",border:"none",borderTop:"1px solid rgba(255,255,255,.05)",color:hasXp?`${C.gold}70`:`${C.parch}20`,cursor:hasXp?"pointer":"not-allowed",fontSize:12,textAlign:"left"}}
                    >+ Aprender especialidade <span style={{color:`${C.parch}30`}}>(10 XP + instrutor)</span></button>
                  );
                })()}
              </div>
            </div>
            {!char.isNpc&&<div style={{...S.card,padding:"12px 14px",display:"flex",justifyContent:"space-between",alignItems:"center"}}><span style={{fontSize:13,color:`${C.parch}50`}}>Experiência</span><span style={{fontSize:26,fontWeight:900,color:C.gold}}>{char.xp||0} XP</span></div>}
          </div>
          {/* coluna narrativa */}
          <div style={{display:"flex",flexDirection:"column",gap:16}}>
            <div style={{...S.card,padding:16}}>
              <p style={{...S.label,display:"flex",alignItems:"center",gap:4}}><Ico k="person" sz={2}/> Aparência</p>
              {canEdit?<InlineField value={char.aparencia} onSave={v=>updChar(p=>({...p,aparencia:v}))} multiline/>:<p style={{fontSize:15,color:`${C.parch}80`,fontFamily:BF,lineHeight:1.7}}>{char.aparencia||<span style={{fontStyle:"italic",color:`${C.parch}30`}}>Sem descrição ainda.</span>}</p>}
            </div>
            <div style={{...S.card,padding:16}}>
              <p style={{...S.label,display:"flex",alignItems:"center",gap:4}}><Ico k="book" sz={2}/> Biografia</p>
              {canEdit?<InlineField value={char.bio} onSave={v=>updChar(p=>({...p,bio:v}))} multiline/>:<p style={{fontSize:15,color:`${C.parch}80`,fontFamily:BF,lineHeight:1.7}}>{char.bio||<span style={{fontStyle:"italic",color:`${C.parch}30`}}>Sem descrição ainda.</span>}</p>}
            </div>
            <div style={{...S.goldCard,padding:16}}>
              <p style={{...S.label,color:`${C.gold}60`,display:"flex",alignItems:"center",gap:4}}><Ico k="scroll_" sz={2}/> {isVaesen?"Motivação & Trauma":"Personalidade"}</p>
              {isVaesen&&[["Motivação","motivação"],["Trauma / Visão","trauma"]].map(([l,k])=>(
                <div key={k} style={{marginBottom:10,paddingBottom:10,borderBottom:"1px solid rgba(255,255,255,.05)"}}>
                  {canEdit?<InlineField label={l} value={char[k]} onSave={v=>updChar(p=>({...p,[k]:v}))} multiline/>:<><p style={{fontSize:10,fontWeight:700,color:`${C.parch}30`}}>{l}</p><p style={{fontSize:15,color:`${C.parch}80`,marginTop:3,fontFamily:BF,lineHeight:1.6}}>{char[k]||"—"}</p></>}
                </div>
              ))}
              {!isVaesen&&[["Orgulho","pride"],["Fraqueza","weakness"],["Grande sonho","dream"],["Parceiro (Buddy)","buddy"]].map(([l,k])=>(
                <div key={k} style={{marginBottom:10,paddingBottom:10,borderBottom:"1px solid rgba(255,255,255,.05)"}}>
                  {k==="pride"?(
                    canEdit?<InlineField label={l} value={char[k]} onSave={v=>updChar(p=>({...p,[k]:v}))}/>:<div><p style={{fontSize:10,fontWeight:700,color:`${C.parch}30`}}>{l}</p><p style={{fontSize:13,color:`${C.parch}80`,marginTop:3}}>{char[k]||"—"}</p></div>
                  ):(
                    canEdit?<InlineField label={l} value={char[k]} onSave={v=>updChar(p=>({...p,[k]:v}))}/>:<><p style={{fontSize:10,fontWeight:700,color:`${C.parch}30`}}>{l}</p><p style={{fontSize:13,color:`${C.parch}80`,marginTop:3}}>{char[k]||"—"}</p></>
                  )}
                </div>
              ))}
              <div>
                <p style={{fontSize:10,fontWeight:700,color:`${C.parch}30`,textTransform:"uppercase",letterSpacing:"0.08em",marginBottom:6}}>Segredo sombrio</p>
                {(()=>{const sKey=isVaesen?"segredoSombrio":"darkSecret";const sVal=char[sKey];return(
                  (role==="mestre"||isMyChar)
                    ?canEdit?<InlineField value={sVal} onSave={v=>updChar(p=>({...p,[sKey]:v}))}/>:<div style={{background:`${C.arcane}15`,border:`1px solid ${C.arcane}30`,borderRadius:8,padding:"8px 12px",display:"flex",gap:8,alignItems:"center"}}><Ico k="wand" sz={2}/><p style={{fontSize:13,color:`${C.arcane}ee`}}>{sVal||"—"}</p></div>
                    // Bug17: só mostrar "Restrito" se há um segredo de verdade
                    :sVal?<p style={{fontSize:12,fontStyle:"italic",color:`${C.parch}30`}}>Restrito — apenas mestre e o próprio jogador</p>:null
                );})()}
              </div>
            </div>
            {/* vínculos */}
            <div>
              <p style={{...S.label,display:"flex",alignItems:"center",gap:4}}><Ico k="vinculos" sz={2}/> Vínculos</p>
              <div style={S.card}>
                {(char.vinculos||[]).map((v,i)=>(
                  <div key={i} style={{display:"flex",alignItems:"center",gap:10,padding:"10px 12px",borderBottom:"1px solid rgba(255,255,255,.05)"}}>
                    <div style={{width:30,height:30,borderRadius:"50%",background:C.nightDark,border:"1px solid rgba(255,255,255,.1)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:12,fontWeight:700,color:`${C.parch}60`,flexShrink:0}}>{v.who.charAt(0)}</div>
                    <div style={{flex:1,minWidth:0}}>
                      <div style={{display:"flex",alignItems:"center",gap:6}}>
                        <span style={{fontWeight:700,fontSize:13,color:C.parch}}>{v.who}</span>
                        {!isVaesen&&v.tipo&&<span style={{...S.pill,background:`${VC[v.tipo]||C.parch}20`,color:VC[v.tipo]||C.parch,fontSize:10,border:`1px solid ${VC[v.tipo]||C.parch}35`}}>{v.tipo}</span>}
                      </div>
                      <p style={{fontSize:11,color:`${C.parch}40`,marginTop:1,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{v.desc}</p>
                    </div>
                    {canEdit&&<KebabMenu items={[
                      {label:"Editar",icon:"pen",onClick:()=>setQuickEdit(isVaesen
                        ?{fields:[{key:"who",label:"Quem",value:v.who},{key:"desc",label:"Descrição",value:v.desc}],onSave:d=>updChar(p=>{const vs=[...p.vinculos];vs[i]={...vs[i],who:d.who||v.who,desc:d.desc||v.desc};return{...p,vinculos:vs};})}
                        :{fields:[{key:"who",label:"Quem",value:v.who},{key:"tipo",label:"Tipo",value:v.tipo,placeholder:"ama/odeia/desconfia/deve/teme/admira"},{key:"desc",label:"Descrição",value:v.desc}],onSave:d=>updChar(p=>{const vs=[...p.vinculos];vs[i]={who:d.who||v.who,tipo:d.tipo||v.tipo,desc:d.desc||v.desc};return{...p,vinculos:vs};})})},
                      {label:"Excluir",icon:"trash",danger:true,confirm:true,confirmMsg:"Remover vínculo?",onClick:()=>updChar(p=>({...p,vinculos:p.vinculos.filter((_,j)=>j!==i)}))},
                    ]}/>}
                  </div>
                ))}
                {canEdit&&<button onClick={()=>setQuickEdit(isVaesen
                  ?{fields:[{key:"who",label:"Quem",placeholder:"Nome do personagem"},{key:"desc",label:"Relacionamento",placeholder:"Uma frase descrevendo a relação…"}],onSave:d=>{if(d.who.trim())updChar(p=>({...p,vinculos:[...(p.vinculos||[]),{who:d.who,desc:d.desc||""}]}));}}
                  :{fields:[{key:"who",label:"Quem",placeholder:"Nome do personagem"},{key:"tipo",label:"Tipo",placeholder:"ama/odeia/desconfia/deve/teme/admira"},{key:"desc",label:"Descrição",placeholder:""}],onSave:d=>{if(d.who.trim())updChar(p=>({...p,vinculos:[...(p.vinculos||[]),{who:d.who,tipo:d.tipo||"admira",desc:d.desc||""}]}));}}
                )} style={{display:"block",width:"100%",padding:"10px 12px",background:"none",border:"none",borderTop:"1px solid rgba(255,255,255,.05)",color:`${C.gold}70`,cursor:"pointer",fontSize:12,textAlign:"left"}}>+ Adicionar vínculo</button>}
                {!char.vinculos?.length&&<p style={{padding:16,fontSize:12,color:`${C.parch}30`,fontStyle:"italic",textAlign:"center"}}>Nenhum vínculo ainda.</p>}
              </div>
            </div>
            {/* Campos customizados pelo mestre */}
            {((char.customFields||[]).length>0||role==="mestre")&&(
              <div>
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:8}}>
                  <p style={{...S.label,display:"flex",alignItems:"center",gap:4}}><Ico k="folder2" sz={2}/> Campos extras</p>
                  {role==="mestre"&&<button onClick={()=>setQuickEdit({fields:[{key:"label",label:"Nome da seção",placeholder:"Ex: Notas do Mestre"},{key:"value",label:"Conteúdo",placeholder:""}],onSave:d=>{if(d.label.trim())updChar(p=>({...p,customFields:[...(p.customFields||[]),{id:Date.now(),label:d.label,value:d.value}]}));}})} style={{background:"none",border:"none",color:`${C.gold}70`,cursor:"pointer",fontSize:12,fontWeight:600}}>+ Adicionar</button>}
                </div>
                <div style={{display:"flex",flexDirection:"column",gap:8}}>
                  {(char.customFields||[]).map((cf,i)=>(
                    <div key={cf.id} style={{...S.card,padding:"12px 14px"}}>
                      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:6}}>
                        <p style={{fontSize:11,fontWeight:700,color:`${C.gold}70`,textTransform:"uppercase",letterSpacing:"0.08em"}}>{cf.label}</p>
                        {role==="mestre"&&<KebabMenu items={[
                          {label:"Editar",icon:"pen",onClick:()=>setQuickEdit({fields:[{key:"label",label:"Nome",value:cf.label},{key:"value",label:"Conteúdo",value:cf.value}],onSave:d=>updChar(p=>{const cfs=[...(p.customFields||[])];cfs[i]={...cfs[i],...d};return{...p,customFields:cfs};})})},
                          {label:"Excluir",icon:"trash",danger:true,confirm:true,confirmMsg:"Remover campo?",onClick:()=>updChar(p=>({...p,customFields:(p.customFields||[]).filter((_,j)=>j!==i)}))},
                        ]}/>}
                      </div>
                      {role==="mestre"
                        ?<InlineField value={cf.value} onSave={v=>updChar(p=>{const cfs=[...(p.customFields||[])];cfs[i]={...cfs[i],value:v};return{...p,customFields:cfs};})} multiline/>
                        :<p style={{fontSize:13,color:`${C.parch}70`,lineHeight:1.6}}>{cf.value||"—"}</p>
                      }
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>

    {/* Lightbox — foto de perfil em tamanho maior */}
    {showAvatarLightbox&&char.avatar&&(
      <div
        onClick={()=>setShowAvatarLightbox(false)}
        style={{
          position:"fixed",inset:0,zIndex:9999,
          background:"rgba(0,0,0,.85)",
          display:"flex",alignItems:"center",justifyContent:"center",
          backdropFilter:"blur(6px)",
          cursor:"zoom-out",
        }}>
        <div onClick={e=>e.stopPropagation()} style={{position:"relative",display:"flex",flexDirection:"column",alignItems:"center",gap:14}}>
          <img
            src={char.avatar}
            alt={char.char}
            style={{
              width:"min(80vw,400px)",height:"min(80vw,400px)",
              borderRadius:12,objectFit:"cover",
              border:`3px solid ${C.gold}60`,
              boxShadow:"0 8px 48px rgba(0,0,0,.8)",
            }}
          />
          <p style={{color:`${C.parch}70`,fontSize:14,fontFamily:"Georgia,serif",margin:0}}>{char.char}</p>
          <button
            onClick={()=>setShowAvatarLightbox(false)}
            style={{
              position:"absolute",top:-12,right:-12,
              width:32,height:32,borderRadius:"50%",
              background:"rgba(255,255,255,.1)",border:`1px solid rgba(255,255,255,.2)`,
              color:C.parch,fontSize:16,cursor:"pointer",
              display:"flex",alignItems:"center",justifyContent:"center",
            }}>✕</button>
        </div>
      </div>
    )}
    </>
  );
}

