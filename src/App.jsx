import { useState, useEffect, useRef } from "react";
import { sb, hasSb } from './lib/supabase.js';
import { fetchCampanhas, fetchAllCampanhas, upsertCampanha, patchCampanha, deleteCampanha, mergeCamps, upsertEpisode, deleteEpisode, updatePlayerXp } from './lib/campanhas.js';
import { upsertFicha, fetchFichas, createInvite, fetchMyInvites, acceptInviteByToken, fetchPendingInvitesByEmail, joinCampAsPlayer, updatePlayerInCamp, liberarFichaAsMaster, updateFichaAsMaster, cancelInvite } from './lib/fichas.js';
import { uploadArquivo, fetchArquivos, getSignedUrl, deleteArquivo } from './lib/arquivos.js';
import { subscribePush, sendPush, getUserIdByEmail } from './lib/push.js';
import { addNotifToDb, fetchNotifs, markNotifRead, markAllNotifsRead, deleteReadNotifs } from './lib/notifications.js';
import { normalizeCamps } from './utils/normalizeCamps.js';

import { C, S, BF } from './constants/theme.js';
import { VAESEN_ATTRS, VAESEN_SKILLS, VAESEN_SKILL_ATTRS, WIZ0, CHAR0 } from './constants/vaesen.js';

import { useMobile } from './hooks/useMobile.js';

import { Logo } from './components/ui/Logo.jsx';
import { Ico } from './components/ui/Ico.jsx';
import { showToast, ToastContainer } from './components/ui/Toast.jsx';
import { NavBtn } from './components/ui/NavBtn.jsx';
import { Overlay } from './components/ui/Overlay.jsx';

import { NotificationsPanel } from './components/notifications/NotificationsPanel.jsx';
import { ConviteModal } from './components/modals/ConviteModal.jsx';
import { NpcModal } from './components/modals/NpcModal.jsx';
import { QuickEditModal } from './components/modals/QuickEditModal.jsx';
import { EditCampModal } from './components/modals/EditCampModal.jsx';
import { EditEpisodeModal } from './components/modals/EditEpisodeModal.jsx';
import { AVATARS, AvatarPickerModal } from './components/modals/AvatarPickerModal.jsx';
import { ResetPasswordModal } from './components/modals/ResetPasswordModal.jsx';
import { WizardModal } from './components/wizards/WizardModal.jsx';
import { FichaModalVaesen } from './components/wizards/FichaWizardVaesen.jsx';
import { FichaModal } from './components/wizards/FichaWizardYZE.jsx';
import { EpisodioWizard } from './components/wizards/EpisodioWizard.jsx';

import Login from './components/screens/Login.jsx';
import Mesas from './components/screens/Mesas.jsx';
import Mesa from './components/screens/Mesa.jsx';
import Ficha from './components/screens/Ficha.jsx';
import Celebracao from './components/screens/Celebracao.jsx';
import Diario from './components/screens/Diario.jsx';
import Vinculos from './components/screens/Vinculos.jsx';
import Arquivos from './components/screens/Arquivos.jsx';
import NotasJogador from './components/screens/NotasJogador.jsx';
import NotasMestre from './components/screens/NotasMestre.jsx';
import ContaSettings from './components/screens/ContaSettings.jsx';
import Sobre from './components/screens/Sobre.jsx';

// ── Fontes Google + CSS global — injeção síncrona no módulo ─────────────
(()=>{
  if(typeof document==='undefined') return;
  const id='ligalatica-fonts';
  if(document.getElementById(id)) return;
  ['https://fonts.googleapis.com','https://fonts.gstatic.com'].forEach(href=>{
    const l=document.createElement('link');
    l.rel='preconnect'; l.href=href;
    if(href.includes('gstatic')) l.crossOrigin='anonymous';
    document.head.appendChild(l);
  });
  const s=document.createElement('style');
  s.id=id;
  s.textContent=`
    @import url('https://fonts.googleapis.com/css2?family=Courier+Prime:ital,wght@0,400;0,700;1,400&family=Silkscreen:wght@400;700&display=swap');
    *, *::before, *::after { box-sizing: border-box; }
    body, #root { font-family: 'Silkscreen', monospace; background: #0f0a04; color: #F3EAD8; margin: 0; }
    input, textarea, select { font-family: 'Courier Prime', Georgia, serif !important; }
    p, span.narrative, .narrative { font-family: 'Courier Prime', Georgia, serif; }
    button { font-family: 'Silkscreen', monospace; }
    h1, h2, h3, h4 { font-family: 'Silkscreen', monospace; }
  `;
  document.head.insertBefore(s,document.head.firstChild);
})();

// Hierarquia de status — usada em múltiplos handlers realtime
const STATUS_RANK={convidado:0,rascunho:1,liberada:2,npc:99};
const mergeStatus=(cur,next)=>(STATUS_RANK[next]??0)>(STATUS_RANK[cur]??0)?next:cur;

// Merge de players: preserva dados de ficha (atributos/skills) ao receber update bare de campanhas
// xp é exceção — deve ser propagado quando o mestre atualiza campanhas após registro de episódio
const mergePlayers=(existing,newPlayers)=>(newPlayers||[]).map(np=>{
  const ex=(existing||[]).find(p=>p.email===np.email);
  return ex?{...ex,char:np.char??ex.char,status:mergeStatus(ex.status,np.status),name:np.name??ex.name,xp:np.xp??ex.xp}:np;
});

export default function App() {
  const [user, setUser] = useState(()=>{try{const u=localStorage.getItem('ligalatica_user');return u?JSON.parse(u):null;}catch{return null;}});
  const [screen,     setScreen]     = useState("login");
  const [camps,      setCamps]      = useState(()=>{
    try{
      const s=localStorage.getItem('ligalatica_camps');
      const stored=s?JSON.parse(s):[];
      const userCamps=stored.filter(c=>c.id!==1&&c.id!==2);
      return normalizeCamps(userCamps);
    }
    catch{return [];}
  });
  const [camp,       setCamp]       = useState(null);
  // Usa owner_id (UUID do banco) em vez de ownerEmail para determinar o papel.
  // Mais seguro: owner_id vem de uma coluna indexada com RLS, não de um campo JSONB adulterável.
  // Fallback: ownerEmail para camps criados localmente antes do primeiro sync (sem owner_id ainda).
  // Forma explícita: cada branch mapeia diretamente para "mestre" | "jogador" — evita comparar com undefined.
  const role = !camp
    ? "jogador"
    : camp.owner_id
      ? (camp.owner_id === user?.id ? "mestre" : "jogador")
      : (camp.ownerEmail === user?.email ? "mestre" : "jogador");
  const [char,       setChar]       = useState(null);
  const [modal,      setModal]      = useState(null);
  const [resetPw,    setResetPw]    = useState(false);
  const [upgrade,    setUpgrade]    = useState(null);
  const [lastEp,     setLastEp]     = useState("");
  const [editEp,     setEditEp]     = useState(null);
  const [quickEdit,  setQuickEdit]  = useState(null);
  const [epWizard,   setEpWizard]   = useState(false);
  const [npcEdit,    setNpcEdit]    = useState(null);
  const [avatarModal,setAvatarModal]= useState(false);
  const [notifications,setNotifications]=useState(()=>{
    try{
      const s=localStorage.getItem('ligalatica_notifs');
      const stored=s?JSON.parse(s):[];
      return stored.filter(n=>typeof n.id==="number"&&n.id>=1000);
    }catch{return [];}
  });
  const [notifPanel, setNotifPanel] = useState(false);
  const mobile = useMobile();
  const [drawer,     setDrawer]     = useState(false);
  const syncTimerRef  = useRef(null);
  const syncStateRef  = useRef({});  // campId → { updatedAt } — token de lock por campanha
  const fichaTimerRef = useRef(null);
  const pushSubRef    = useRef(null); // guarda o userId já inscrito — evita re-subscribe

  useEffect(()=>{
    try{localStorage.setItem('ligalatica_camps',JSON.stringify(camps));}catch{}
    if(!camp)return;
    const fc=camps.find(c=>c.id===camp.id);
    if(!fc)return;
    setCamp(fc);
    if(char){const fc2=fc.players.find(p=>p.char===char.char);if(fc2)setChar(fc2);}
  },[camps]); // eslint-disable-line

  useEffect(()=>{try{localStorage.setItem('ligalatica_notifs',JSON.stringify(notifications));}catch{}},[notifications]);
  useEffect(()=>{try{if(user)localStorage.setItem('ligalatica_user',JSON.stringify(user));else localStorage.removeItem('ligalatica_user');}catch{}},[user]);

  useEffect(()=>{
    if(!('serviceWorker' in navigator)) return;
    const handler=(event)=>{
      if(event.data?.type!=='PUSH_NOTIFICATION') return;
      const {notifType='push',title,body,url}=event.data;
      addNotification({
        for:    user?.email||'',
        type:   notifType,
        message: body||title,
        campTitle: title,
        read:   false,
        createdAt: new Date().toLocaleDateString('pt-BR'),
        url,
      });
      showToast(body||title,'info');
    };
    navigator.serviceWorker.addEventListener('message',handler);
    return ()=>navigator.serviceWorker.removeEventListener('message',handler);
  },[user]); // eslint-disable-line

  useEffect(()=>{
    if(!hasSb||!user?.id) return;
    const channel=sb.channel(`notifs-${user.id}`)
      .on('postgres_changes',{event:'INSERT',schema:'public',table:'notifications',filter:`user_id=eq.${user.id}`},(payload)=>{
        const row=payload.new;
        setNotifications(prev=>{
          if(prev.some(n=>n._dbId===row.id)) return prev;
          // Remove notif local pendente (sem _dbId) do mesmo tipo+campId — evita duplicata
          // com a versão local criada por addNotification antes do realtime confirmar
          const deduped=prev.filter(n=>n._dbId||n.type!==row.type||n.campId!==row.camp_id);
          return [{
            _dbId:    row.id,
            id:       row.id,
            for:      user.email,
            type:     row.type,
            message:  row.message,
            campTitle:row.camp_title,
            campId:   row.camp_id,
            url:      row.url,
            charName: row.char_name || null,
            read:     row.read,
            createdAt:new Date(row.created_at).toLocaleDateString('pt-BR'),
          },...prev];
        });
        showToast(row.message,'info');
      })
      .subscribe();

    // Real-time: atualiza camp quando um jogador aceita convite (mestre vê o novo player)
    const campChannel=sb.channel(`camps-${user.id}`)
      .on('postgres_changes',{event:'UPDATE',schema:'public',table:'campanhas',filter:`owner_id=eq.${user.id}`},(payload)=>{
        const row=payload.new;
        if(!row) return;
        // Atualiza token de lock com o updated_at da atualização remota
        // (garante que o próximo patch do mestre usa o token correto)
        if(row.updated_at){
          // Encontra o localId da camp pelo supabaseId
          setCamps(prev=>{
            const camp=prev.find(c=>c._supabaseId===row.id);
            if(camp) syncStateRef.current[camp.id]={updatedAt:row.updated_at};
            return prev.map(c=>{
              if(c._supabaseId!==row.id) return c;
              // Preserva dados de ficha (atributos/skills) — mescla em vez de substituir
              return {...c,players:mergePlayers(c.players,row.data?.players),_supabaseUpdatedAt:row.updated_at};
            });
          });
        } else {
          setCamps(prev=>prev.map(c=>{
            if(c._supabaseId!==row.id) return c;
            return {...c,players:mergePlayers(c.players,row.data?.players)};
          }));
        }
      })
      .subscribe();

    return ()=>{sb.removeChannel(channel);sb.removeChannel(campChannel);};
  },[user?.id]); // eslint-disable-line

  // Realtime para JOGADOR: assina atualizações da campanha ativa pelo id (não por owner_id).
  // Permite que o jogador veja em tempo real: episódios registrados, aprovação de ficha,
  // distribuição de XP — sem precisar recarregar a página.
  useEffect(()=>{
    if(!hasSb||!camp?._supabaseId||!user?.id) return;
    // Mestre já tem canal próprio (filtro owner_id) — não duplicar
    const isMestre=camp.owner_id?camp.owner_id===user.id:camp.ownerEmail===user.email;
    if(isMestre) return;
    const ch=sb.channel(`camp-jogador-${camp._supabaseId}`)
      .on('postgres_changes',{event:'UPDATE',schema:'public',table:'campanhas',filter:`id=eq.${camp._supabaseId}`},(payload)=>{
        const row=payload.new;
        if(!row) return;
        // Passa por normalizeCamps para garantir defaults (timeline:[], invites:[], etc.)
        const upd=normalizeCamps([{id:0,...(row.data||{})}])[0];
        // Merge inteligente: preserva dados de ficha do jogador, substitui episódios/journal/timeline do mestre
        setCamps(prev=>prev.map(c=>{
          if(c._supabaseId!==row.id) return c;
          return{...c,
            players:mergePlayers(c.players,upd.players),
            episodes:upd.episodes??c.episodes,
            journal:upd.journal??c.journal,
            timeline:upd.timeline??c.timeline,
          };
        }));
        setCamp(prev=>prev?._supabaseId===row.id?{...prev,
          players:mergePlayers(prev.players,upd.players),
          episodes:upd.episodes??prev.episodes,
          journal:upd.journal??prev.journal,
          timeline:upd.timeline??prev.timeline,
        }:prev);
      })
      .subscribe();
    return()=>{ sb.removeChannel(ch); };
  },[camp?._supabaseId,camp?.owner_id,camp?.ownerEmail,user?.id]); // eslint-disable-line

  useEffect(()=>{
    if(!hasSb) return;

    const rowToNotif=(r,email)=>({
      _dbId:r.id,id:r.id,for:email,
      type:r.type,message:r.message,
      campTitle:r.camp_title,campId:r.camp_id,
      url:r.url,charName:r.char_name||null,
      read:r.read,
      createdAt:new Date(r.created_at).toLocaleDateString('pt-BR'),
    });

    // Supabase é a fonte de verdade para todas as mesas visíveis ao usuário.
    // fetchAllCampanhas retorna owned + convidado (via RLS: jogador com ficha na campanha).
    const syncCamps = async (uid, email)=>{
      if(!uid||!email) return;
      try{
        const remote = await fetchAllCampanhas(); // owned + convidado via RLS
        setCamps(prev=>{
          const seeds=prev.filter(c=>c.id===1||c.id===2);
          // Mesas do mestre criadas offline (sem _supabaseId ainda) — preserva para não perder
          const unsaved=prev.filter(c=>c.ownerEmail===email&&!c._supabaseId&&c.id!==1&&c.id!==2);
          // Remote é autoritativo — inclui mesas próprias e mesas onde é jogador
          return normalizeCamps([...seeds,...remote,...unsaved]);
        });
      }catch(e){ console.warn('[ligalatica] sync remoto falhou:',e.message); }
    };

    // Supabase é a fonte de verdade para notificações — substitui o estado local por completo.
    // syncPendingInvites é chamado DEPOIS para adicionar convites pendentes da tabela invites.
    const syncNotifs = async (uid, email)=>{
      if(!uid) return;
      try{
        const rows = await fetchNotifs(uid);
        // Deduplica: para tipo 'convite', mantém apenas o mais recente por campId.
        // Evita mostrar duplicatas caso o convite tenha sido enviado mais de uma vez
        // e existam múltiplas rows idênticas no banco.
        const seen = new Set();
        const unique = rows.filter(r => {
          if (r.type !== 'convite') return true;
          const key = `${r.camp_id}`;
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        });
        setNotifications(unique.map(r=>rowToNotif(r,email)));
      }catch(e){ console.warn('[ligalatica] sync notifs falhou:',e.message); }
    };

    const syncPendingInvites=async(email)=>{
      // Detecta convites pendentes no banco para este email.
      // Crucial para novos usuários que foram convidados antes de se cadastrar.
      try{
        const pending=await fetchPendingInvitesByEmail(email);
        if(!pending.length) return;
        setNotifications(prev=>{
          const existingTokens=new Set(prev.filter(n=>n.type==="convite").map(n=>n.url).filter(Boolean));
          const novas=pending
            .filter(inv=>!existingTokens.has(inv.token))
            .map(inv=>({
              id:Date.now()+Math.random(),
              read:false,
              createdAt:new Date().toLocaleDateString('pt-BR'),
              for:email,
              type:"convite",
              campTitle:inv.camp_title,
              url:inv.token,
              message:`Você foi convidado para a mesa "${inv.camp_title}". Clique em Aceitar para entrar.`,
            }));
          if(!novas.length) return prev;
          return [...novas,...prev];
        });
      }catch(e){ console.warn('[ligalatica] sync convites pendentes falhou:',e.message); }
    };

    const processInviteToken=async(uid)=>{
      const params=new URLSearchParams(window.location.search);
      const token=params.get("invite");
      if(!token) return;
      window.history.replaceState({},"",window.location.pathname);
      try{
        const {invite,camp:row}=await acceptInviteByToken(token);
        if(!row) return;
        const newCamp={id:parseInt(row.local_id,10)||row.id,title:row.title,sistema:row.sistema,status:row.status,_supabaseId:row.id,...(row.data||{})};
        setCamps(prev=>{
          if(prev.some(c=>c.id===newCamp.id)) return prev;
          return normalizeCamps([...prev,newCamp]);
        });
        showToast(`Você entrou em "${invite.camp_title}"!`,"success");
      }catch(e){
        console.warn('[ligalatica] aceite de convite falhou:',e.message);
        showToast("Link de convite inválido ou expirado","error");
      }
    };

    const loadProfile=async(session)=>{
      const fallbackName=session.user.user_metadata?.name||session.user.email.split("@")[0];
      let name=fallbackName,avatarId=null;
      try{
        const {data:prof}=await sb.from('profiles').select('name,avatar_id').eq('id',session.user.id).single();
        if(prof){name=prof.name||fallbackName;avatarId=prof.avatar_id!=null?Number(prof.avatar_id):null;}
      }catch(_){}
      return {id:session.user.id,email:session.user.email,name,avatarId};
    };

    sb.auth.getSession().then(async({data:{session}})=>{
      if(session){
        const u=await loadProfile(session);
        setUser(prev=>prev?.id?prev:u);
        setScreen(s=>s==="login"?"mesas":s);
        syncCamps(session.user.id, session.user.email);
        syncNotifs(session.user.id, session.user.email).then(()=>syncPendingInvites(session.user.email));
        processInviteToken(session.user.id);
        if(pushSubRef.current!==session.user.id){pushSubRef.current=session.user.id;setTimeout(()=>subscribePush(session.user.id),3000);}
      }
    });

    const {data:{subscription}}=sb.auth.onAuthStateChange(async(event,session)=>{
      if(event==="PASSWORD_RECOVERY"){
        // Usuário clicou no link de recuperação — mostra modal para definir nova senha
        setResetPw(true);
        return;
      }
      if(event==="SIGNED_IN"&&session){
        const u=await loadProfile(session);
        setUser(prev=>prev?.id?{...prev,name:u.name,avatarId:u.avatarId}:u);
        setScreen(s=>s==="login"?"mesas":s);
        syncCamps(session.user.id, session.user.email);
        syncNotifs(session.user.id, session.user.email).then(()=>syncPendingInvites(session.user.email));
        processInviteToken(session.user.id);
        if(pushSubRef.current!==session.user.id){pushSubRef.current=session.user.id;setTimeout(()=>subscribePush(session.user.id),3000);}
      }
      if(event==="SIGNED_OUT"){
        setUser(null);
        setCamp(null);setChar(null);setUpgrade(null);
        setScreen("login");
      }
    });
    return ()=>subscription.unsubscribe();
  },[]); // eslint-disable-line

  useEffect(()=>{
    if(!hasSb||!user?.id) return;
    clearTimeout(syncTimerRef.current);
    syncTimerRef.current=setTimeout(async()=>{
      // Filtra camps do mestre: usa owner_id (após sync) com fallback para ownerEmail (criados offline)
      const userCamps=camps.filter(c=>c.id!==1&&c.id!==2&&(c.owner_id===user.id||(c.owner_id==null&&c.ownerEmail===user.email)));
      for(const camp of userCamps){
        try{
          if(!camp._supabaseId){
            // Camp novo (offline ou ainda não sincronizado) → upsert completo
            const result=await upsertCampanha(camp,user.id);
            if(result?.id){
              // Registra token de lock com o updated_at retornado pelo upsert
              if(result.updatedAt) syncStateRef.current[camp.id]={updatedAt:result.updatedAt};
              setCamps(prev=>prev.map(c=>c.id===camp.id?{...c,_supabaseId:result.id}:c));
            }
          } else {
            // Camp existente → patch atômico
            // Exclui: players, episodes, invites (gerenciados por tabelas relacionais / RPCs)
            // eslint-disable-next-line no-unused-vars
            const {_supabaseId,_supabaseUpdatedAt,id,title,sistema,status,ownerEmail,owner_id,players,episodes,invites,...patchData}=camp;
            const token=syncStateRef.current[camp.id]?.updatedAt??null;
            const newUpdatedAt=await patchCampanha(camp._supabaseId,{...patchData,ownerEmail:ownerEmail||null},token);
            if(newUpdatedAt) syncStateRef.current[camp.id]={updatedAt:newUpdatedAt};
          }
        }
        catch(e){
          if(e.isConflict){
            // Conflito de concorrência: invalida o token para forçar re-fetch no próximo ciclo
            console.warn('[ligalatica] conflito de concorrência na camp',camp.id,'— invalidando token');
            delete syncStateRef.current[camp.id];
          } else {
            console.warn('[ligalatica] sync falhou para camp',camp.id,e.message);
          }
        }
      }
    },3000);
    return()=>clearTimeout(syncTimerRef.current);
  },[camps,user?.id]); // eslint-disable-line

  useEffect(()=>{
    if(!camp?.id) return;
    const updated=camps.find(c=>c.id===camp.id);
    if(updated&&JSON.stringify(updated)!==JSON.stringify(camp)) setCamp(updated);
  },[camps]); // eslint-disable-line

  useEffect(()=>{
    if(!hasSb||!camp?.id) return;

    // Merge de fichas no estado local — substitui entrada "convidado" pelo email
    const mergeFichaIntoPlayers=(fichaData)=>{
      if(!fichaData?.char) return;
      // NPCs vivem em camp.npcs — nunca devem aparecer em camp.players
      if(fichaData?.isNpc||fichaData?.status==="npc") return;
      setCamps(prev=>prev.map(c=>{
        if(c.id!==camp.id) return c;
        const players=c.players||[];
        const idx=players.findIndex(p=>p.email===fichaData.email);
        if(idx>=0) return {...c,players:players.map((p,i)=>i===idx?{...p,...fichaData,status:mergeStatus(p.status,fichaData.status)}:p)};
        return {...c,players:[...players,fichaData]};
      }));
    };

    // Carga inicial: traz todas as fichas ao entrar na mesa
    fetchFichas(camp.id)
      .then(fichas=>fichas.forEach(f=>mergeFichaIntoPlayers(f)))
      .catch(e=>console.warn('[fichas] fetch inicial falhou:',e.message));

    // Real-time: atualiza quando jogador salva/edita ficha
    const ch=sb.channel(`fichas:${camp.id}`)
      .on('postgres_changes',{event:'*',schema:'public',table:'fichas',filter:`local_camp_id=eq.${camp.id}`},
        (payload)=>{
          if(payload.eventType==='DELETE') return;
          mergeFichaIntoPlayers(payload.new?.data);
        })
      .subscribe();
    return()=>sb.removeChannel(ch);
  },[camp?.id]); // eslint-disable-line

  useEffect(()=>{
    if(!hasSb||!camp?.id) return;
    const ch=sb.channel(`campanhas:${camp.id}`)
      .on('postgres_changes',{event:'UPDATE',schema:'public',table:'campanhas',filter:`local_id=eq.${camp.id}`},
        (payload)=>{
          const row=payload.new;
          if(!row) return;
          const updated={id:parseInt(row.local_id,10)||row.id,title:row.title,sistema:row.sistema,status:row.status,...(row.data||{})};
          setCamps(prev=>prev.map(c=>{
            if(c.id!==updated.id) return c;
            // Preserva dados de ficha (atributos/skills) — mescla em vez de substituir
            return {...c,...updated,players:mergePlayers(c.players,updated.players)};
          }));
          // Sync char state para jogadores: se o mestre atualizou o status, reflete no char
          if(updated.players&&char?.email){
            const myPlayer=updated.players.find(p=>p.email===char.email);
            if(myPlayer&&myPlayer.status!==char.status){
              setChar(prev=>prev?{...prev,status:myPlayer.status}:prev);
            }
          }
        })
      .subscribe();
    return()=>sb.removeChannel(ch);
  },[camp?.id,char?.email,char?.status]); // eslint-disable-line

  const addNotification=(n)=>{
    const localNotif={id:Date.now()+Math.random(),read:false,createdAt:new Date().toLocaleDateString('pt-BR'),...n};
    setNotifications(prev=>[localNotif,...prev]);
    if(hasSb&&n.for){
      addNotifToDb({forEmail:n.for,type:n.type,message:n.message,campTitle:n.campTitle,campId:n.campId,url:n.url,charName:n.charName}).catch(()=>{});
    }
  };
  const markAllRead=async(email)=>{
    setNotifications(prev=>prev.map(n=>n.for===email?{...n,read:true}:n));
    if(hasSb&&user?.id) await markAllNotifsRead(user.id).catch(()=>{});
  };
  const clearReadNotifs=async()=>{
    setNotifications(prev=>prev.filter(n=>!n.read));
    if(hasSb&&user?.id) await deleteReadNotifs(user.id).catch(()=>{});
  };
  const myNotifs=(email)=>notifications.filter(n=>n.for===email);
  const unreadCount=(email)=>notifications.filter(n=>n.for===email&&!n.read).length;

  const goTo=(s)=>{setScreen(s);setDrawer(false);if(s==="mesas"){setCamp(null);setChar(null);setUpgrade(null);}};
  const logout=async()=>{
    if(hasSb)await sb.auth.signOut();
    setUser(null);setCamp(null);setChar(null);setUpgrade(null);
    setCamps([]);setNotifications([]);
    try{localStorage.removeItem('ligalatica_camps');localStorage.removeItem('ligalatica_notifs');}catch{}
    goTo("login");
  };
  const clearLocalData=async()=>{
    try{localStorage.removeItem('ligalatica_camps');localStorage.removeItem('ligalatica_notifs');}catch{}
    setCamps([]);setNotifications([]);
    if(hasSb&&user?.id){
      try{
        // fetchAllCampanhas retorna owned + invited (via RLS) — jogador não perde seus camps
        const remote=await fetchAllCampanhas();
        setCamps(normalizeCamps(remote));
      }catch{}
      try{
        const rows=await fetchNotifs(user.id);
        setNotifications(rows.map(r=>({
          _dbId:r.id,id:r.id,for:user.email,
          type:r.type,message:r.message,
          campTitle:r.camp_title,campId:r.camp_id,
          url:r.url,charName:r.char_name||null,
          read:r.read,
          createdAt:new Date(r.created_at).toLocaleDateString('pt-BR'),
        })));
      }catch{}
    }
  };
  const updCamp=(fn)=>setCamps(prev=>prev.map(c=>c.id===camp?.id?fn(c):c));
  const deleteCampById=(id)=>{
    setCamps(prev=>prev.filter(c=>c.id!==id));
    if(camp?.id===id){setCamp(null);setChar(null);setUpgrade(null);goTo('mesas');}
    if(hasSb&&user?.id) deleteCampanha(id,user.id).catch(e=>console.warn('[ligalatica] delete remoto falhou:',e.message));
  };
  const updChar=(fn)=>{
    if(char?.isNpc){
      updCamp(c=>({...c,npcs:(c.npcs||[]).map(n=>n.id===char?.id?fn(n):n)}));
    } else {
      // React executa o updater de setCamps de forma assíncrona, então
      // qualquer variável capturada dentro dele ainda é null logo após a chamada.
      // Calculamos 'updated' sincronamente a partir do snapshot atual de 'camps'.
      const snap=(camps.find(c=>c.id===camp?.id)?.players||[]).find(p=>p.char===char?.char)??char;
      const updated=snap?fn(snap):null;
      updCamp(c=>({...c,players:c.players.map(p=>p.char===char?.char?fn(p):p)}));
      if(hasSb&&user?.id&&updated&&camp?.id){
        clearTimeout(fichaTimerRef.current);
        fichaTimerRef.current=setTimeout(()=>{
          if(user.email===char?.email){
            // Jogador edita a própria ficha
            upsertFicha(updated,camp.id,user.id)
              .catch(e=>{console.error('[updChar] upsertFicha FALHOU:',e.message);showToast('Erro ao salvar ficha: '+e.message,'error');});
          } else if(camp._supabaseId){
            // Mestre edita ficha do jogador via RPC security-definer
            updateFichaAsMaster(camp._supabaseId,char?.char,updated)
              .catch(e=>console.error('[updChar] updateFichaAsMaster FALHOU:',e.message));
          }
        },2000);
      }
    }
  };

  const createCamp=(data)=>{
    if(!data.title.trim())return;
    const isVaesen = data.sistema==="vaesen";
    const attrs = isVaesen ? [...VAESEN_ATTRS] : [...data.attrs];
    const skills = isVaesen ? [...VAESEN_SKILLS] : [...data.skills];
    const skillAttrs = isVaesen ? {...VAESEN_SKILL_ATTRS} : {};
    const preset = isVaesen
      ? "VAESEN RPG — Horror Nórdico"
      : (data.dice==="pool"?"Pool d6":"Step dice")+" · "+({attr:"Dano em atributo",hr:"Health & Resolve",cond:"Condições",stress:"Estresse"}[data.damage]);
    const c={id:Date.now(),title:data.title,desc:data.desc,sistema:data.sistema||"yze",preset,attrs,skills,skillAttrs,attrBudget:isVaesen?0:data.attrBudget,skillBudget:isVaesen?0:data.skillBudget,owner:"Você",ownerEmail:user?.email||null,owner_id:user?.id||null,players:[],episodes:[],journal:[],timeline:[],biblioteca:[],npcs:[],hooks:[],playerNotes:{},invites:[]};
    setCamps(prev=>[...prev,c]);setCamp(c);setChar(null);setModal(null);goTo("mesa");
  };
  const submitFicha=(data)=>{
    if(!data.char.trim()||!camp)return;
    const attributes = data._attrs
      ? data._attrs.map(a=>({...a}))
      : (camp.attrs||[]).map((k,i)=>({k,cur:2,max:2,key:i===0}));
    const skills = data._skills
      ? data._skills.map(s=>({n:s.n,lvl:s.lvl||0,marcada:false,arch:s.arch||false}))
      : (camp.skills||[]).map(sk=>({n:sk,lvl:0,marcada:false,arch:false}));
    const {step:_,_attrs:__,_skills:___,_attrLeft:____,_skillLeft:_____,_specialty:______,...rest}=data;
    const initTalents=(data._specialty?.n?.trim())
      ?[{n:data._specialty.n,desc:data._specialty.desc||"",instructor:data._specialty.instructor||"Mestre"}]
      :[];
    const autoVinculos=(camp.players||[]).map(op=>({who:op.char,tipo:"neutro",desc:""}));
    const dynCarry=(attributes.find(a=>a.k==="Força"||a.k==="Físico")?.cur||4)*2;
    const p={...rest,email:user?.email||null,name:user?.name||"Você",status:"rascunho",xp:0,broken:false,crits:null,willpower:0,prideUsed:false,armor:null,carryUsed:0,carryMax:dynCarry,attributes,skills,gear:[],talents:initTalents,vinculos:autoVinculos};
    updCamp(c=>{const idx=c.players.findIndex(pl=>pl.email===(user?.email||null));const players=idx>=0?c.players.map((pl,i)=>i===idx?p:pl):[...c.players,p];return{...c,players};});
    setChar(p);setModal(null);goTo("ficha");
    showToast("Ficha enviada para aprovação","info");
    if(hasSb&&user?.id&&camp?.id){
      upsertFicha(p,camp.id,user.id).catch(e=>{console.error('[submitFicha] upsertFicha FALHOU:',e.message);showToast('Erro ao salvar ficha: '+e.message,'error');});
      if(camp._supabaseId) updatePlayerInCamp(camp._supabaseId,rest.char,'rascunho').catch(e=>console.error('[submitFicha] updatePlayerInCamp:',e.message));
    }
    if(camp.ownerEmail&&camp.ownerEmail!==user?.email) addNotification({for:camp.ownerEmail,type:"ficha_criada",campId:camp.id,campTitle:camp.title,charName:rest.char,message:`${rest.char} criou a ficha e aguarda sua aprovação na mesa "${camp.title}".`});
  };
  const submitFichaVaesen=(data)=>{
    if(!data.char.trim()||!camp)return;
    const attrs = data._attrs || VAESEN_ATTRS.map(k=>({k,cur:2,max:4}));
    const skills = data._skills || VAESEN_SKILLS.map(n=>({n,lvl:0}));
    const autoVinculos = (camp.players||[]).map(op=>({who:op.char,desc:""}));
    const vinculos = data._vinculos?.length>0 ? data._vinculos : autoVinculos;
    const p = {
      sistema:"vaesen",
      char: data.char,
      name: user?.name||"Você",
      status: "rascunho",
      arquétipo: data.arquétipo||"",
      faixaEtaria: data.faixaEtaria||"meia-idade",
      aparencia: data.aparencia||"",
      motivação: data.motivação||"",
      trauma: data.trauma||"",
      segredoSombrio: data.segredoSombrio||"",
      attributes: attrs,
      skills: skills,
      talents: data._talento ? [data._talento] : [],
      souvenir: {desc:data.souvenir?.desc||"", usadoNestaSessao:false},
      recursos: data.recursos||2,
      capital: 0,
      condicoesFisicas: [false,false,false,false],
      condicoesMentais: [false,false,false,false],
      defeitos: [],
      revelacoes: [],
      vinculos,
      gear: [],
      armor: null,
      carryUsed: 0,
      carryMax: (attrs.find(a=>a.k==="Físico")?.cur||2)*2,
      xp: 0,
      broken: false,
      prideUsed: false,
      email: user?.email||null,
    };
    updCamp(c=>{const idx=c.players.findIndex(pl=>pl.email===(user?.email||null));const players=idx>=0?c.players.map((pl,i)=>i===idx?p:pl):[...c.players,p];return{...c,players};});
    setChar(p);setModal(null);goTo("ficha");
    showToast("Ficha enviada para aprovação","info");
    if(hasSb&&user?.id&&camp?.id){
      upsertFicha(p,camp.id,user.id).catch(e=>{console.error('[submitFichaVaesen] upsertFicha FALHOU:',e.message);showToast('Erro ao salvar ficha: '+e.message,'error');});
      if(camp._supabaseId) updatePlayerInCamp(camp._supabaseId,data.char,'rascunho').catch(e=>console.error('[submitFichaVaesen] updatePlayerInCamp:',e.message));
    }
    if(camp.ownerEmail&&camp.ownerEmail!==user?.email) addNotification({for:camp.ownerEmail,type:"ficha_criada",campId:camp.id,campTitle:camp.title,charName:data.char,message:`${data.char} criou a ficha e aguarda sua aprovação na mesa "${camp.title}".`});
  };

  const submitNpcFicha=(data)=>{
    if(!data.char.trim()||!camp)return;
    const attributes = data._attrs
      ? data._attrs.map(a=>({...a}))
      : (camp.attrs||[]).map((k,i)=>({k,cur:2,max:2,key:i===0}));
    const skills = data._skills
      ? data._skills.map(s=>({n:s.n,lvl:s.lvl||0,marcada:false,arch:s.arch||false}))
      : (camp.skills||[]).map(sk=>({n:sk,lvl:0,marcada:false,arch:false}));
    const {step:_,_attrs:__,_skills:___,_attrLeft:____,_skillLeft:_____,_specialty:______,...rest}=data;
    const initTalents=(data._specialty?.n?.trim())?[{n:data._specialty.n,desc:data._specialty.desc||"",instructor:data._specialty.instructor||"Mestre"}]:[];
    const dynCarry=(attributes.find(a=>a.k==="Força"||a.k==="Físico")?.cur||4)*2;
    const npc={...rest,isNpc:true,id:Date.now(),status:"npc",name:data.char||"NPC",xp:0,broken:false,crits:null,willpower:0,prideUsed:false,armor:null,carryUsed:0,carryMax:dynCarry,attributes,skills,gear:[],talents:initTalents,vinculos:[]};
    updCamp(c=>({...c,npcs:[...(c.npcs||[]),npc]}));setChar(npc);setModal(null);goTo("ficha");
    showToast("NPC criado");
    if(hasSb&&user?.id&&camp?.id){
      upsertFicha(npc,camp.id,user.id).catch(e=>console.warn('[submitNpcFicha] upsertFicha falhou:',e.message));
    }
  };
  const submitNpcFichaVaesen=(data)=>{
    if(!data.char.trim()||!camp)return;
    const attrs = data._attrs || VAESEN_ATTRS.map(k=>({k,cur:2,max:4}));
    const skills = data._skills || VAESEN_SKILLS.map(n=>({n,lvl:0}));
    const npc={
      sistema:"vaesen",isNpc:true,id:Date.now(),status:"npc",name:"NPC",
      char:data.char,arquétipo:data.arquétipo||"",faixaEtaria:data.faixaEtaria||"meia-idade",
      aparencia:data.aparencia||"",motivação:data.motivação||"",trauma:data.trauma||"",segredoSombrio:data.segredoSombrio||"",
      attributes:attrs,skills,talents:data._talento?[data._talento]:[],
      souvenir:{desc:data.souvenir?.desc||"",usadoNestaSessao:false},
      recursos:data.recursos||2,capital:0,
      condicoesFisicas:[false,false,false,false],condicoesMentais:[false,false,false,false],
      defeitos:[],revelacoes:[],vinculos:[],gear:[],armor:null,carryUsed:0,carryMax:(attrs.find(a=>a.k==="Físico")?.cur||2)*2,xp:0,broken:false,prideUsed:false,
    };
    updCamp(c=>({...c,npcs:[...(c.npcs||[]),npc]}));setChar(npc);setModal(null);goTo("ficha");
    showToast("NPC criado");
    if(hasSb&&user?.id&&camp?.id){
      upsertFicha(npc,camp.id,user.id).catch(e=>console.warn('[submitNpcFichaVaesen] upsertFicha falhou:',e.message));
    }
  };

  const saveEditFicha=(data)=>{
    if(!data.char.trim())return;
    const {step:_,...rest}=data;
    if(char?.isNpc){
      const updated={...char,...rest};
      updCamp(c=>({...c,npcs:(c.npcs||[]).map(n=>n.id===char.id?updated:n)}));
      setChar(updated);
    } else {
      const currentCharName = char ? char.char : null;
      updCamp(c=>({...c,players:c.players.map(p=>{ if(p.char!==currentCharName)return p; return{...p,...rest}; })}));
      // Notifica mestre quando jogador edita informações da própria ficha liberada
      if(user?.email===char?.email&&camp?.ownerEmail&&camp.ownerEmail!==user.email&&char?.status==="liberada"){
        addNotification({for:camp.ownerEmail,type:"ficha_atualizada",campId:camp?.id,campTitle:camp?.title,charName:data.char||currentCharName,message:`${data.char||currentCharName} atualizou as informações da ficha em "${camp?.title}".`});
      }
    }
    setModal(null);showToast("Ficha atualizada");
  };
  const submitConvite=async(email)=>{
    if(!camp)return;
    if((camp.players||[]).some(p=>p.email===email)){alert("Este jogador já está na mesa.");return;}
    if((camp.invites||[]).some(i=>i.email===email)){alert("Este e-mail já recebeu um convite.");return;}
    updCamp(c=>({...c,invites:[...(c.invites||[]),{email,sentAt:new Date().toLocaleDateString('pt-BR'),accepted:false}]}));
    setModal(null);
    if(hasSb&&user?.id){
      try{
        const sbCampId=camp._supabaseId;
        const token=sbCampId
          ?await createInvite(sbCampId,camp.id,camp.title,user.id,email,user.email)
          :null;
        // Notificação in-app: o token fica no campo url para aceite posterior
        // ownerEmail fica na notif para que declineInvite possa notificar o mestre mesmo sem a mesa no estado local
        addNotification({for:email,type:"convite",campId:camp.id,campTitle:camp.title,url:token||undefined,ownerEmail:user.email,message:`${user.name||user.email} te convidou para a mesa "${camp.title}". Abra as notificações para aceitar.`});
        if(token){
          // Email: apenas aviso, sem link de token — aceite acontece no app
          const {data:{session}}=await sb.auth.getSession();
          fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/send-invite`,{
            method:"POST",
            headers:{"Content-Type":"application/json","Authorization":`Bearer ${session?.access_token}`},
            body:JSON.stringify({campanha_id:sbCampId,local_camp_id:camp.id,camp_title:camp.title,invitee_email:email,inviter_name:user.name||user.email}),
          }).catch(e=>console.warn('[ligalatica] email de convite falhou:',e.message));
          getUserIdByEmail(email).then(uid=>{
            if(uid) sendPush(uid,`Convite para "${camp.title}"`,`${user.name||user.email} te convidou para jogar!`,'/','convite');
          });
          showToast("Convite enviado!","success");
        } else {
          showToast("Convite salvo. Sincronize a campanha para enviar e-mail.","info");
        }
      }catch(e){
        console.warn('[ligalatica] envio de convite falhou:',e.message);
        showToast("Convite salvo localmente","info");
      }
    } else {
      addNotification({for:email,type:"convite",campId:camp.id,campTitle:camp.title,message:`Você foi convidado para participar da mesa "${camp.title}". Aceite para criar seu personagem!`});
      showToast("Convite enviado","info");
    }
  };
  const submitNpc=(d)=>{
    if(!camp)return;
    const entry={id:d.id||Date.now(),nome:d.nome.trim(),papel:(d.papel||"").trim(),aparencia:(d.aparencia||"").trim(),motivacao:(d.motivacao||"").trim(),notas:(d.notas||"").trim()};
    if(d.id){
      updCamp(c=>({...c,npcs:(c.npcs||[]).map(n=>n.id===d.id?entry:n)}));
    } else {
      updCamp(c=>({...c,npcs:[...(c.npcs||[]),entry]}));
    }
    setModal(null);
  };
  const liberarFicha=()=>{
    if(!char) return;
    updChar(p=>({...p,status:"liberada"}));
    showToast("Ficha aprovada e liberada!");
    if(hasSb&&user?.id&&camp){
      // liberarFichaAsMaster: atualiza fichas.data->status E campanhas.data.players->status
      // (o RPC cuida de ambas as tabelas — dispara realtime no jogador automaticamente)
      if(camp._supabaseId&&char.char){
        liberarFichaAsMaster(camp._supabaseId,char.char)
          .catch(e=>console.warn('[liberarFicha] liberarFichaAsMaster falhou:',e.message));
      }
    }
    if(char.email) addNotification({for:char.email,type:"ficha_aprovada",campId:camp?.id,campTitle:camp?.title,message:`Sua ficha "${char.char}" foi aprovada pelo mestre! Bem-vindo à mesa "${camp?.title}".`});
  };
  // Aprova a entrada de um jogador diretamente pelo card da Mesa (sem precisar abrir a ficha)
  const liberarFichaFor=(player)=>{
    if(!player||!camp) return;
    updCamp(c=>({...c,players:(c.players||[]).map(p=>p.email===player.email?{...p,status:"liberada"}:p)}));
    showToast(`${player.name||player.email} aprovado na mesa!`);
    if(hasSb&&user?.id){
      // liberarFichaAsMaster: atualiza fichas.data->status E campanhas.data.players->status
      // (o RPC cuida de ambas as tabelas — dispara realtime no jogador automaticamente)
      if(camp._supabaseId&&player.char){
        liberarFichaAsMaster(camp._supabaseId,player.char)
          .catch(e=>console.warn('[liberarFichaFor] liberarFichaAsMaster falhou:',e.message));
      }
    }
    if(player.email) addNotification({for:player.email,type:"ficha_aprovada",campId:camp?.id,campTitle:camp?.title,message:`Sua ficha "${player.char||player.name}" foi aprovada pelo mestre! Bem-vindo à mesa "${camp?.title}".`});
  };
  const acceptInvite=async(notif)=>{
    // ── Caminho Supabase: tem token guardado em notif.url ─────────────────────
    if(hasSb&&notif.url){
      try{
        const {invite,camp:row}=await acceptInviteByToken(notif.url);
        if(!row){showToast("Mesa não encontrada no servidor.","error");return;}
        // Adiciona o jogador ao camp do mestre no Supabase (via RPC security-definer)
        await joinCampAsPlayer(invite.campanha_id, user?.name||user?.email?.split("@")[0]||"Jogador").catch(e=>console.warn('[ligalatica] joinCampAsPlayer falhou:',e.message));
        const newCamp=normalizeCamps([{
          id:parseInt(row.local_id,10)||row.id,
          title:row.title,
          sistema:row.sistema||"yze",
          status:row.status||"ativa",
          _supabaseId:row.id,
          ...(row.data||{}),
        }])[0];
        const newPlayer={name:user?.name||user?.email?.split("@")[0]||"Jogador",char:"",role:"",status:"convidado",email:user?.email,xp:0};
        setCamps(prev=>{
          const exists=prev.find(c=>c.id===newCamp.id);
          if(exists){
            return prev.map(c=>{
              if(c.id!==newCamp.id) return c;
              if((c.players||[]).some(p=>p.email===user?.email)) return c;
              return {...c,players:[...(c.players||[]),newPlayer]};
            });
          }
          return [...prev,{...newCamp,players:[...(newCamp.players||[]),newPlayer]}];
        });
        setNotifications(prev=>prev.map(n=>n.id===notif.id?{...n,read:true}:n));
        if(notif._dbId) markNotifRead(notif._dbId).catch(()=>{});
        // Notifica mestre (in-app + push + email)
        if(invite.inviter_email){
          addNotification({for:invite.inviter_email,type:"convite_aceito",campId:invite.campanha_id,campTitle:invite.camp_title,message:`${user?.name||user?.email} aceitou o convite para "${invite.camp_title}" e vai criar sua ficha!`});
          // Email ao mestre via Resend
          sb?.functions.invoke('send-invite-accepted',{body:{
            camp_title:invite.camp_title,
            player_name:user?.name||null,
            player_email:user?.email||null,
            master_email:invite.inviter_email,
          }}).catch(e=>console.warn('[ligalatica] send-invite-accepted falhou:',e.message));
        }
        if(invite.inviter_id){
          sendPush(invite.inviter_id,`Convite aceito — ${invite.camp_title}`,`${user?.name||user?.email} vai criar sua ficha!`,'/','convite_aceito');
        }
        showToast(`Você entrou em "${invite.camp_title}"!`,"success");
        const joinedCamp=normalizeCamps([{id:parseInt(row.local_id,10)||row.id,...(row.data||{}),_supabaseId:row.id,title:row.title,sistema:row.sistema||"yze",players:[...(row.data?.players||[]),newPlayer]}])[0];
        setCamp(joinedCamp);setChar(null);setNotifPanel(false);goTo("mesa");
        setTimeout(()=>setModal("ficha"),50);
      }catch(e){
        console.warn('[ligalatica] aceite de convite falhou:',e.message);
        showToast("Erro ao aceitar convite: "+e.message,"error");
      }
      return;
    }
    // ── Caminho local: sem Supabase ou sem token ───────────────────────────────
    const target=camps.find(c=>c.id===notif.campId);
    if(!target){showToast("Mesa não encontrada. Peça ao mestre para reenviar o convite.","error");return;}
    const alreadyPlayer=(target.players||[]).some(p=>p.email===user?.email);
    setCamps(prev=>prev.map(c=>{
      if(c.id!==notif.campId) return c;
      const updatedInvites=(c.invites||[]).map(i=>i.email===user?.email?{...i,accepted:true}:i);
      if(alreadyPlayer) return {...c,invites:updatedInvites};
      const newPlayer={name:user?.name||user?.email?.split("@")[0]||"Jogador",char:"",role:"",status:"convidado",email:user?.email,xp:0};
      return {...c,invites:updatedInvites,players:[...(c.players||[]),newPlayer]};
    }));
    setNotifications(prev=>prev.map(n=>n.id===notif.id?{...n,read:true}:n));
    if(notif._dbId) markNotifRead(notif._dbId).catch(()=>{});
    if(target.ownerEmail) addNotification({for:target.ownerEmail,type:"convite_aceito",campId:target.id,campTitle:target.title,message:`${user?.name||user?.email} aceitou o convite para a mesa "${target.title}" e vai criar sua ficha!`});
    getUserIdByEmail(target.ownerEmail).then(uid=>{
      if(uid) sendPush(uid,`Convite aceito — ${target.title}`,`${user?.name||user?.email} vai criar sua ficha!`,'/','convite_aceito');
    });
    setCamp(target);setChar(null);setNotifPanel(false);goTo("mesa");
    setTimeout(()=>setModal("ficha"),50);
  };
  const declineInvite=(notif)=>{
    const target=camps.find(c=>c.id===notif.campId);
    setNotifications(prev=>prev.map(n=>n.id===notif.id?{...n,read:true}:n));
    if(notif._dbId) markNotifRead(notif._dbId).catch(()=>{});
    // Notifica mestre — usa campTitle da notif como fallback se a mesa não estiver no estado local
    const ownerEmail=target?.ownerEmail||notif.ownerEmail;
    const campTitle=target?.title||notif.campTitle||"sua mesa";
    const campId=target?.id||notif.campId;
    if(ownerEmail) addNotification({for:ownerEmail,type:"convite_recusado",campId,campTitle,message:`${user?.name||user?.email} recusou o convite para a mesa "${campTitle}".`});
    setNotifPanel(false);
  };

  const handleCancelInvite=(inviteeEmail,campId,campTitle)=>{
    if(inviteeEmail) addNotification({for:inviteeEmail,type:"convite_cancelado",campId,campTitle,message:`Seu convite para a mesa "${campTitle||"??"}" foi cancelado pelo mestre.`});
  };

  const startUpgrade=()=>{
    const fc=camps.find(c=>c.id===camp?.id);const fc2=fc?.players.find(p=>p.char===char?.char)||char;
    if(!fc2)return;
    setUpgrade({xp:fc2.xp,skills:fc2.skills.map(s=>({...s})),origSkills:fc2.skills.map(s=>({...s})),attrs:(fc2.attributes||[]).map(a=>({...a})),origAttrs:(fc2.attributes||[]).map(a=>({...a})),charName:fc2.char});
  };
  const cancelUpgrade=()=>setUpgrade(null);
  const isKeyAttr=(i)=>upgrade?.attrs[i]?.key===true;
  const attrCap=(i)=>isKeyAttr(i)?5:4;
  const incSkill=(i)=>{
    if(!upgrade||upgrade.skills[i].lvl>=5)return;
    const cost=(upgrade.skills[i].lvl+1)*5;
    if(upgrade.xp<cost)return;
    if(upgrade.skills[i].lvl>0&&!upgrade.skills[i].marcada)return;
    setUpgrade(u=>{const s=u.skills.map(x=>({...x}));s[i].lvl++;return{...u,xp:u.xp-cost,skills:s};});
  };
  const decSkill=(i)=>{
    if(!upgrade)return;
    const orig=upgrade.origSkills?.[i]?.lvl??0;
    if(upgrade.skills[i].lvl<=orig)return;
    const refund=upgrade.skills[i].lvl*5;
    setUpgrade(u=>{const s=u.skills.map(x=>({...x}));s[i].lvl--;return{...u,xp:u.xp+refund,skills:s};});
  };
  const incAttr=(i)=>{if(!upgrade||upgrade.xp<5||upgrade.attrs[i].max>=attrCap(i))return;setUpgrade(u=>{const a=u.attrs.map(x=>({...x}));a[i].max++;a[i].cur++;return{...u,xp:u.xp-5,attrs:a};});};
  const decAttr=(i)=>{if(!upgrade)return;const orig=Math.max(1,upgrade.origAttrs?.[i]?.max??2);if(upgrade.attrs[i].max<=orig)return;setUpgrade(u=>{const a=u.attrs.map(x=>({...x}));if(a[i].cur>u.origAttrs[i].cur)a[i].cur--;a[i].max--;return{...u,xp:u.xp+5,attrs:a};});};
  const confirmUpgrade=()=>{
    const name=upgrade?.charName||char?.char;
    const finalSkills=upgrade.skills.map((s,i)=>{
      const orig=upgrade.origSkills?.[i]?.lvl??0;
      return s.lvl>orig?{...s,marcada:false}:s;
    });
    const newStr=(upgrade.attrs.find(a=>a.k==="Força"||a.k==="Físico")?.max||4)*2;
    // Snapshot síncrono — mesmo motivo que updChar
    const snap=(camps.find(c=>c.id===camp?.id)?.players||[]).find(p=>p.char===name);
    const updated=snap?{...snap,skills:finalSkills,attributes:upgrade.attrs,xp:upgrade.xp,carryMax:newStr}:null;
    updCamp(c=>({...c,players:c.players.map(p=>{
      if(p.char!==name) return p;
      return {...p,skills:finalSkills,attributes:upgrade.attrs,xp:upgrade.xp,carryMax:newStr};
    })}));
    setUpgrade(null);
    // Persiste na tabela fichas
    if(hasSb&&user?.id&&updated&&camp?.id){
      if(user.email===updated.email){
        upsertFicha(updated,camp.id,user.id)
          .catch(e=>console.warn('[confirmUpgrade] upsertFicha falhou:',e.message));
      } else if(camp._supabaseId){
        updateFichaAsMaster(camp._supabaseId,name,updated)
          .catch(e=>console.warn('[confirmUpgrade] updateFichaAsMaster falhou:',e.message));
      }
    }
    // Notifica mestre quando jogador gasta XP
    if(updated&&user?.email===updated.email&&camp?.ownerEmail&&camp.ownerEmail!==user.email){
      addNotification({for:camp.ownerEmail,type:"ficha_evoluida",campId:camp?.id,campTitle:camp?.title,charName:name,message:`${name} gastou XP e evoluiu o personagem na mesa "${camp?.title}".`});
    }
  };
  const nav={screen,char,camp,goTo,setChar};
  const distribuirXpGrupo=async(n,epTitle)=>{
    if(!n||n<=0||!camp) return;
    // Computa sincronamente os players atualizados
    const updatedMap={};
    (camp.players||[]).forEach(p=>{
      if(p.status==="liberada"&&!p.isNpc&&p.char) updatedMap[p.char]={...p,xp:(p.xp||0)+n};
    });
    // Atualiza estado local
    updCamp(c=>({...c,players:c.players.map(p=>updatedMap[p.char]||p),xpDistributedForEp:epTitle}));
    // Persiste na tabela fichas (fonte de verdade)
    if(hasSb&&user?.id&&Object.keys(updatedMap).length>0){
      let supabaseId=camp._supabaseId;
      if(!supabaseId){
        try{const r=await upsertCampanha(camp,user.id);
        if(r?.id){supabaseId=r.id;if(r.updatedAt)syncStateRef.current[camp.id]={updatedAt:r.updatedAt};setCamps(prev=>prev.map(c=>c.id===camp.id?{...c,_supabaseId:r.id}:c));}}
        catch(e){console.warn('[distribuirXpGrupo] upsertCampanha falhou:',e.message);}
      }
      if(supabaseId){
        Object.values(updatedMap).forEach(p=>{
          // Persiste XP na ficha (fonte de verdade para dados de personagem)
          updateFichaAsMaster(supabaseId,p.char,p)
            .catch(e=>console.warn('[distribuirXpGrupo] updateFichaAsMaster falhou para',p.char,':',e.message));
          // Persiste XP em camp_players (lightweight summary para o mestre)
          if(p.email) updatePlayerXp(supabaseId,p.email,p.xp)
            .catch(e=>console.warn('[distribuirXpGrupo] updatePlayerXp falhou para',p.email,':',e.message));
        });
      }
    }
  };

  const sharedFicha={camp,char,role,upgrade,goTo,setChar,setUpgrade,setModal,liberarFicha,startUpgrade,cancelUpgrade,incSkill,decSkill,incAttr,decAttr,confirmUpgrade,updChar,CHAR0,setQuickEdit,user,isKeyAttr};

  function VaesenEditFichaModal({char, setModal, onSave}) {
    const [d, setD] = useState({
      char:char?.char||"",aparencia:char?.aparencia||"",motivação:char?.motivação||"",
      trauma:char?.trauma||"",segredoSombrio:char?.segredoSombrio||"",
      attributes:(char?.attributes||[]).map(a=>({...a})),
      skills:(char?.skills||[]).map(s=>({...s})),
    });
    const setAttr=(i,fn)=>setD(x=>{const a=x.attributes.map(a=>({...a}));a[i]=fn(a[i]);return{...x,attributes:a};});
    const setSkill=(i,fn)=>setD(x=>{const s=x.skills.map(s=>({...s}));s[i]=fn(s[i]);return{...x,skills:s};});
    return (
      <Overlay onClose={()=>setModal(null)}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"12px 16px",borderBottom:"1px solid rgba(255,255,255,.08)"}}>
          <span style={{fontWeight:700,color:C.parch,fontSize:15}}>Editar ficha VAESEN</span>
          <button onClick={()=>setModal(null)} style={{background:"none",border:"none",color:`${C.parch}40`,cursor:"pointer",fontSize:20}}>×</button>
        </div>
        <div style={{flex:1,overflowY:"auto",padding:16,display:"flex",flexDirection:"column",gap:12}}>
          {[["char","Nome do personagem"],["aparencia","Aparência"],["motivação","Motivação"],["trauma","Trauma / Visão"],["segredoSombrio","Segredo Sombrio"]].map(([k,l])=>(
            <div key={k}>
              <label style={S.label}>{l}</label>
              {k==="char"
                ?<input value={d[k]} onChange={e=>setD(x=>({...x,[k]:e.target.value}))} style={S.input}/>
                :<textarea value={d[k]} onChange={e=>setD(x=>({...x,[k]:e.target.value}))} style={{...S.textarea,minHeight:56}}/>
              }
            </div>
          ))}
          {d.attributes.length>0&&<>
            <p style={S.label}>Atributos</p>
            {d.attributes.map((a,i)=>(
              <div key={i} style={{display:"flex",alignItems:"center",gap:8,marginBottom:6}}>
                <span style={{flex:1,fontSize:13,color:C.parch}}>{a.k}</span>
                <button onClick={()=>setAttr(i,a=>({...a,cur:Math.max(1,a.cur-1)}))} style={{...S.btnGhost,padding:"2px 8px"}}>−</button>
                <span style={{minWidth:20,textAlign:"center",fontSize:14,fontWeight:700,color:C.parch}}>{a.cur}/{a.max}</span>
                <button onClick={()=>setAttr(i,a=>({...a,cur:Math.min(a.max,a.cur+1)}))} style={{...S.btnGhost,padding:"2px 8px"}}>+</button>
                <button onClick={()=>setAttr(i,a=>({...a,max:Math.max(a.cur,a.max-1)}))} style={{...S.btnGhost,padding:"2px 8px",fontSize:10,color:C.amber}}>max−</button>
                <button onClick={()=>setAttr(i,a=>({...a,max:Math.min(5,a.max+1)}))} style={{...S.btnGhost,padding:"2px 8px",fontSize:10,color:C.amber}}>max+</button>
              </div>
            ))}
          </>}
          {d.skills.length>0&&<>
            <p style={S.label}>Perícias</p>
            {d.skills.map((s,i)=>(
              <div key={i} style={{display:"flex",alignItems:"center",gap:8,marginBottom:4}}>
                <span style={{flex:1,fontSize:12,color:`${C.parch}80`}}>{s.n}</span>
                <button onClick={()=>setSkill(i,s=>({...s,lvl:Math.max(0,s.lvl-1)}))} style={{...S.btnGhost,padding:"2px 8px"}}>−</button>
                <span style={{minWidth:16,textAlign:"center",fontSize:13,fontWeight:700,color:C.parch}}>{s.lvl}</span>
                <button onClick={()=>setSkill(i,s=>({...s,lvl:Math.min(3,s.lvl+1)}))} style={{...S.btnGhost,padding:"2px 8px"}}>+</button>
              </div>
            ))}
          </>}
        </div>
        <div style={{display:"flex",justifyContent:"flex-end",gap:10,padding:"12px 16px",borderTop:"1px solid rgba(255,255,255,.08)"}}>
          <button style={S.btnGhost} onClick={()=>setModal(null)}>Cancelar</button>
          <button style={S.btnGold} onClick={()=>onSave(d)}>✓ Salvar</button>
        </div>
      </Overlay>
    );
  }

  const modalsJSX = (<>
    {avatarModal&&user&&<AvatarPickerModal current={user.avatarId} onSelect={id=>{setUser(u=>({...u,avatarId:id}));if(hasSb&&sb&&user?.id)sb.from('profiles').update({avatar_id:String(id)}).eq('id',user.id).then(()=>{}).catch(()=>{});}} onClose={()=>setAvatarModal(false)}/>}
    {modal==="wizard"&&<WizardModal setModal={setModal} onDone={createCamp}/>}
    {modal==="convite"&&<ConviteModal setModal={setModal} onDone={submitConvite} camp={camp}/>}
    {modal==="npc"&&<NpcModal setModal={v=>{setModal(v);if(!v)setNpcEdit(null);}} onDone={submitNpc} initial={npcEdit}/>}
    {modal==="npcFicha"&&(camp?.sistema==="vaesen"
      ?<FichaModalVaesen setModal={setModal} onDone={submitNpcFichaVaesen} camp={camp} isNpc/>
      :<FichaModal mode="create" initialData={null} setModal={setModal} onDone={submitNpcFicha} camp={camp} isNpc/>
    )}
    {modal==="ficha"&&(camp?.sistema==="vaesen"
      ?<FichaModalVaesen setModal={setModal} onDone={submitFichaVaesen} camp={camp}/>
      :<FichaModal mode="create" initialData={null} setModal={setModal} onDone={submitFicha} camp={camp}/>
    )}
    {modal==="editFicha"&&(char?.sistema==="vaesen"
      ?<VaesenEditFichaModal char={char} setModal={setModal} onSave={d=>{updChar(p=>({...p,...d}));setModal(null);showToast("Ficha atualizada");}}/>
      :<FichaModal mode="edit" initialData={char} setModal={setModal} onDone={saveEditFicha} camp={camp}/>
    )}
    {modal==="editCamp"&&<EditCampModal camp={camp} setModal={setModal} onSave={d=>{
      updCamp(c=>{
        const oldAttrs=c.attrs||[];
        const newAttrs=d.attrs||[];
        const oldSkills=c.skills||[];
        const newSkills=d.skills||[];
        const remapped=c.players.map(p=>({
          ...p,
          attributes:(p.attributes||[]).map((a,i)=>({...a,k:newAttrs[i]??a.k})),
          skills:newSkills.map((newName,ni)=>{
            const oldName=oldSkills[ni];
            const existing=(p.skills||[]).find(s=>s.n===oldName);
            return existing?{...existing,n:newName}:{n:newName,lvl:0,arch:false,marcada:false};
          }),
        }));
        const newCamp={...c,...d,attrs:d.attrs,skills:d.skills,players:remapped};
        const [normalized]=normalizeCamps([newCamp]);
        return normalized;
      });
      setModal(null);
    }}/>}
    {epWizard&&<EpisodioWizard camp={camp} setModal={()=>setEpWizard(false)} onDone={async(data)=>{
      const n=((camp?.episodes||[]).reduce((m,e)=>Math.max(m,e.n||0),0))+1;
      const title=data.title||`Sessão ${n}`;
      const when=data.when||new Date().toLocaleDateString('pt-BR');
      const cenas=(data.cenas||[]).filter(c=>c.title.trim());
      // Faz upload dos arquivos para o Supabase Storage antes de selar o episódio
      const arquivos=await Promise.all((data.arquivos||[]).map(async({id,name,size,ftype,storage_path,_file})=>{
        if(_file&&hasSb&&user?.id){
          try{
            const row=await uploadArquivo(_file,camp.id,user.id);
            if(row) return {id:row.id,name:row.name,size:row.size,ftype:row.ftype,storage_path:row.storage_path};
          }catch(e){console.warn('[episodio] upload arquivo falhou:',e.message);}
        }
        return {id,name,size,ftype,...(storage_path?{storage_path}:{})};
      }));
      const ep={n,title,when,status:"encerrado",summary:data.summary,mood:data.mood||[],cenas,arquivos};
      // Calcula players atualizados fora do updCamp para poder usar em notificações
      const updatedPlayers=(camp.players||[]).map(p=>{
        if(p.status!=="liberada") return p;
        const xpEarned=data.xp?.[p.char]??0;
        const base={...p,xp:(p.xp||0)+xpEarned,prideUsed:false};
        if(p.sistema==="vaesen"){
          return{...base,
            souvenir:{...(p.souvenir||{}),usadoNestaSessao:false},
            revelacoes:(p.revelacoes||[]).map(r=>({...r,usadoNestaSessao:false})),
            defeitos:(p.defeitos||[]).map(df=>({...df,ativoNestaSessao:false})),
          };
        }
        return base;
      });
      updCamp(c=>{
        const jrnl=data.summary?[...c.journal,{id:Date.now(),title,date:when,content:data.summary,episodeN:n}]:c.journal;
        const tl=[...c.timeline,...cenas.map((cena,i)=>({id:Date.now()*100+i,title:cena.title,description:cena.desc||`Registrado em ${title}`,date:`EP. ${n}`}))];
        return{...c,episodes:[...c.episodes,ep],journal:jrnl,timeline:tl,players:updatedPlayers};
      });
      // Persiste XP e reset de sessão na tabela fichas de cada jogador.
      // Crítico: a tabela fichas é fonte de verdade — sem isso, fetchFichas sobrescreve o XP novo
      // com o valor antigo quando o jogador abre o app do zero.
      if(hasSb&&user?.id){
        // _supabaseId pode estar null se a campanha ainda não foi sincronizada; garante antes de salvar fichas.
        let supabaseId=camp._supabaseId;
        if(!supabaseId){
          try{
            const r=await upsertCampanha(camp,user.id);
            if(r?.id){supabaseId=r.id;if(r.updatedAt)syncStateRef.current[camp.id]={updatedAt:r.updatedAt};setCamps(prev=>prev.map(c=>c.id===camp.id?{...c,_supabaseId:r.id}:c));}
          }catch(e){console.warn('[onDone] upsertCampanha falhou:',e.message);}
        }
        if(supabaseId){
          // Persiste episódio em camp_episodes
          upsertEpisode(supabaseId,{...ep,xpGranted:data.xp||{}})
            .catch(e=>console.warn('[episodio] upsertEpisode falhou:',e.message));
          // Persiste XP nas fichas e em camp_players
          updatedPlayers.forEach(p=>{
            if(p.status==="liberada"&&!p.isNpc&&p.char){
              updateFichaAsMaster(supabaseId,p.char,p)
                .catch(e=>console.warn('[episodio] updateFichaAsMaster falhou para',p.char,':',e.message));
              if(p.email) updatePlayerXp(supabaseId,p.email,p.xp)
                .catch(e=>console.warn('[episodio] updatePlayerXp falhou para',p.email,':',e.message));
            }
          });
        }
      }
      // Notificações e push FORA do updCamp (side effects assíncronos não devem ficar dentro de setCamps)
      updatedPlayers.forEach(p=>{
        if(p.status==="liberada"&&p.email&&p.email!==user?.email){
          const xpGanho=data.xp?.[p.char]??0;
          addNotification({for:p.email,type:"ep_registrado",campId:camp.id,campTitle:camp.title,message:`"${title}" foi registrado! Você ganhou ${xpGanho} XP na mesa "${camp.title}".`});
          getUserIdByEmail(p.email).then(uid=>{
            if(uid) sendPush(uid,`Sessão registrada — ${camp.title}`,`"${title}" foi encerrada! Você ganhou ${xpGanho} XP.`,'/','ep_registrado');
          });
        }
      });
      setLastEp(title);setEpWizard(false);goTo('celebracao');
    }}/> }
    {quickEdit&&<QuickEditModal fields={quickEdit.fields} setModal={()=>setQuickEdit(null)} onSave={d=>{quickEdit.onSave(d);setQuickEdit(null);}}/> }
    {resetPw&&<ResetPasswordModal onClose={()=>setResetPw(false)}/>}
    {editEp&&<EditEpisodeModal episode={editEp} setModal={()=>setEditEp(null)} onSave={d=>{
  updCamp(c=>{
    const eps=c.episodes.map(e=>e.n===editEp.n?{...e,...d}:e);
    const hasEntry=c.journal.some(j=>j.episodeN===editEp.n);
    const jrnl=hasEntry
      ?c.journal.map(j=>j.episodeN===editEp.n?{...j,title:d.title||j.title,content:d.summary||j.content}:j)
      :d.summary?[...c.journal,{id:Date.now(),title:d.title||editEp.title,date:editEp.when||"—",content:d.summary,episodeN:editEp.n}]:c.journal;
    const epDateTag=`EP. ${editEp.n}`;
    const newCenaTitles=(d.cenas||[]).map(cs=>cs.title);
    const tl=(c.timeline||[]).filter(t=>{
      if(t.date!==epDateTag) return true;
      return newCenaTitles.includes(t.title);
    });
    return{...c,episodes:eps,journal:jrnl,timeline:tl};
  });
  // Persiste edição em camp_episodes
  if(hasSb&&camp?._supabaseId){
    upsertEpisode(camp._supabaseId,{...editEp,...d}).catch(e=>console.warn('[editEp] upsertEpisode falhou:',e.message));
  }
  setEditEp(null);
}} onDelete={()=>{
  updCamp(c=>({...c,episodes:c.episodes.filter(e=>e.n!==editEp.n),journal:c.journal.filter(j=>j.episodeN!==editEp.n)}));
  // Deleta de camp_episodes
  if(hasSb&&camp?._supabaseId){
    deleteEpisode(camp._supabaseId,editEp.n).catch(e=>console.warn('[editEp] deleteEpisode falhou:',e.message));
  }
  setEditEp(null);
}}/>}
  </>);

  const screenMap={
    login:    <Login onLogin={(u)=>{setUser(u);goTo("mesas");}}/>,
    mesas:    <Mesas camps={camps} goTo={goTo} setModal={setModal} setCamp={setCamp} setChar={setChar} deleteCampById={deleteCampById} user={user}/>,
    mesa:     <Mesa camp={camp} char={char} role={role} goTo={goTo} setChar={setChar} setUpgrade={setUpgrade} setModal={setModal} updCamp={updCamp} setEditEpisode={setEditEp} setEpWizard={setEpWizard} setNpcEdit={setNpcEdit} user={user} liberarFichaFor={liberarFichaFor} onCancelInvite={handleCancelInvite}/>,
    ficha:    <Ficha {...sharedFicha}/>,
    celebracao:<Celebracao lastEp={lastEp} role={role} char={char} goTo={goTo} camp={camp} onDistribuirXp={distribuirXpGrupo}/>,
    diario:   <Diario camp={camp} goTo={goTo} role={role} updCamp={updCamp}/>,
    arquivos: <Arquivos camp={camp} role={role} updCamp={updCamp} goTo={goTo} user={user}/>,
    vinculos: <Vinculos camp={camp} goTo={goTo} setChar={setChar} role={role} char={char}/>,
    notas:          <NotasMestre camp={camp} updCamp={updCamp} goTo={goTo}/>,
    notasjogador:   <NotasJogador char={char} updChar={updChar} goTo={goTo} camp={camp}/>,
    settings:       <ContaSettings user={user} setUser={setUser} logout={logout} goTo={goTo} setAvatarModal={setAvatarModal} camps={camps} onClearData={clearLocalData}/>,
    sobre:          <Sobre camp={camp} role={role} goTo={goTo} updCamp={updCamp}/>,
  };
  const ActiveScreen=screenMap[screen]||screenMap.mesas;

  if(screen==="login") return <div style={{background:C.nightDark,color:C.parch,minHeight:"100dvh"}}>{ActiveScreen}{modalsJSX}</div>;

  const myNotifList = user ? myNotifs(user.email) : [];
  const myUnread = user ? unreadCount(user.email) : 0;
  const goToFicha = (campId, charName) => {
    const targetCamp = camps.find(c=>c.id===campId);
    if(targetCamp){
      setCamp(targetCamp);
      const targetChar=(targetCamp.players||[]).find(p=>p.char===charName);
      if(targetChar)setChar(targetChar);
    }
    setNotifPanel(false);
    goTo("ficha");
  };
  // Navega para uma mesa pelo campId, opcionalmente executa callback depois
  const goToCamp=(campId, afterFn)=>{
    const target=camps.find(c=>c.id===campId||c._supabaseId===campId);
    if(target){setCamp(target);setChar(null);}
    setNotifPanel(false);
    goTo("mesa");
    if(afterFn) setTimeout(afterFn, 50);
  };
  const notifPanelJSX = notifPanel&&user&&<NotificationsPanel
    notifs={myNotifList}
    onClose={()=>{setNotifPanel(false);markAllRead(user.email);}}
    onAcceptInvite={acceptInvite}
    onDeclineInvite={declineInvite}
    onMarkRead={()=>markAllRead(user.email)}
    onClearRead={clearReadNotifs}
    onGoTo={goTo}
    onGoToFicha={goToFicha}
    onGoToCamp={goToCamp}
  />;
  const BellBtn = ()=>(
    <button onClick={()=>setNotifPanel(p=>!p)} title="Notificações"
      style={{position:"relative",background:"none",border:"none",cursor:"pointer",color:myUnread>0?C.gold:`${C.parch}40`,fontSize:18,lineHeight:1,padding:"4px",borderRadius:6}}>
      <Ico k="bell" sz={3}/>
      {myUnread>0&&<span style={{position:"absolute",top:-2,right:-2,background:C.red,color:"#fff",borderRadius:"50%",fontSize:9,fontWeight:700,minWidth:16,height:16,display:"flex",alignItems:"center",justifyContent:"center",lineHeight:1,padding:"0 3px"}}>{myUnread>9?"9+":myUnread}</span>}
    </button>
  );

  const PI=(k,sz=3)=><Ico k={k} sz={sz}/>;
  const bottomTabs=camp?[
    {id:"mesa",   icon:PI("mesa"),     label:"Mesa"},
    ...(role==="jogador"?[{id:"ficha", icon:PI("ficha"),   label:"Minha Ficha"}]:[]),
    {id:"diario", icon:PI("diario"),   label:"Diário"},
    {id:"vinculos",icon:PI("vinculos"),label:"Vínculos"},
    {id:"arquivos",icon:PI("arquivos"),label:"Arquivos"},
    ...(role==="mestre"?[{id:"notas",icon:PI("notas"),label:"Notas"}]:[{id:"notasjogador",icon:PI("notas"),label:"Notas"}]),
  ]:[{id:"mesas",icon:PI("mesas"),label:"Mesas"}];

  if(mobile) return (
    <div style={{background:C.nightDark,color:C.parch,minHeight:"100dvh",display:"flex",flexDirection:"column"}}>
      <div style={{background:C.night,borderBottom:"1px solid rgba(255,255,255,.08)",padding:"12px 16px",display:"flex",alignItems:"center",justifyContent:"space-between",flexShrink:0,paddingTop:"max(12px,env(safe-area-inset-top))"}}>
        <Logo variant={1} size={44}/>
        <div style={{display:"flex",alignItems:"center",gap:4}}>
          <BellBtn/>
          <button onClick={()=>goTo("settings")} title="Configurações" style={{background:"none",border:"none",color:`${C.parch}40`,cursor:"pointer",padding:"4px",borderRadius:6,display:"flex",alignItems:"center"}}><Ico k="gear" sz={3}/></button>
          <button onClick={()=>setDrawer(d=>!d)} style={{background:"none",border:"none",color:C.parch,cursor:"pointer",padding:"4px 6px",display:"flex",alignItems:"center"}}><Ico k="menu_" sz={3}/></button>
        </div>
      </div>
      {drawer&&<div onClick={()=>setDrawer(false)} style={{position:"fixed",inset:0,background:"rgba(0,0,0,.6)",zIndex:40}}>
        <div onClick={e=>e.stopPropagation()} style={{position:"absolute",top:0,right:0,bottom:0,width:260,background:C.night,display:"flex",flexDirection:"column",boxShadow:"-4px 0 24px rgba(0,0,0,.5)"}}>
          <div style={{padding:"10px 12px 8px 6px",borderBottom:"1px solid rgba(255,255,255,.08)",paddingTop:"max(10px,env(safe-area-inset-top))"}}><Logo variant={3} style={{width:"100%",height:"auto"}}/></div>
          <div style={{flex:1,overflowY:"auto",padding:"12px"}}>
            <div style={{marginBottom:16}}>
              {camp&&<div style={{marginBottom:12,padding:"6px 10px",background:role==="mestre"?`${C.gold}10`:`rgba(100,140,220,.12)`,border:`1px solid ${role==="mestre"?`${C.gold}25`:"rgba(100,140,220,.3)"}`,borderRadius:8}}>
                <p style={{fontSize:10,fontWeight:700,textTransform:"uppercase",letterSpacing:"0.1em",color:role==="mestre"?C.gold:"#90b0f0",margin:"0 0 1px",display:"flex",alignItems:"center",gap:4}}><Ico k={role==="mestre"?"shield":"gamepad"} sz={2}/> {role==="mestre"?"Mestre de mesa":"Jogador"}</p>
                <p style={{fontSize:11,color:`${C.parch}50`,margin:0,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{camp.title}</p>
              </div>}
              {user&&(
                <>
                  <div style={{marginTop:12,paddingTop:12,borderTop:"1px solid rgba(255,255,255,.06)",display:"flex",alignItems:"center",gap:8,cursor:"pointer"}} onClick={()=>{goTo("settings");setDrawer(false);}}>
                    <div style={{width:38,height:38,borderRadius:"50%",background:`${C.gold}20`,border:`1.5px solid ${C.gold}40`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:14,fontWeight:700,color:C.gold,flexShrink:0,position:"relative",overflow:user?.avatarId!=null?"hidden":"visible"}}>
                      {user?.avatarId!=null
                        ? AVATARS[user.avatarId]?.render(38)
                        : user.name.charAt(0).toUpperCase()}
                    </div>
                    <div style={{flex:1,minWidth:0}}>
                      <p style={{fontSize:12,fontWeight:600,color:C.parch,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{user.name}</p>
                      <p style={{fontSize:9,color:`${C.parch}25`,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>Configurações</p>
                    </div>
                    <span style={{color:`${C.parch}30`,fontSize:14}}>›</span>
                  </div>
                  <button onClick={()=>{logout();setDrawer(false);}} style={{marginTop:8,width:"100%",padding:"8px 12px",background:"rgba(200,40,40,.08)",border:"1px solid rgba(200,40,40,.2)",borderRadius:8,color:"#e05050",fontSize:11,fontWeight:700,fontFamily:"'Silkscreen',monospace",letterSpacing:"0.08em",cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",gap:6}} onMouseEnter={e=>{e.currentTarget.style.background="rgba(200,40,40,.16)";e.currentTarget.style.borderColor="rgba(200,40,40,.4)";}} onMouseLeave={e=>{e.currentTarget.style.background="rgba(200,40,40,.08)";e.currentTarget.style.borderColor="rgba(200,40,40,.2)";}}>
                    <Ico k="logout" sz={2}/> SAIR DA CONTA
                  </button>
                </>
              )}
            </div>
            <div style={{borderTop:"1px solid rgba(255,255,255,.06)",paddingTop:12}}>
              <NavBtn label="Minhas mesas" icon={<Ico k="mesas" sz={2}/>} id="mesas" {...nav} goTo={s=>{goTo(s);setDrawer(false);}}/>
              {camp&&<><div style={{padding:"12px 12px 4px",fontSize:10,fontWeight:700,textTransform:"uppercase",letterSpacing:"0.12em",color:`${C.gold}50`,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{camp.title}</div>
                {[{id:"mesa",l:"Mesa",i:<Ico k="mesa" sz={2}/>},{id:"sobre",l:"Sobre",i:<Ico k="info" sz={2}/>},{id:"diario",l:"Diário",i:<Ico k="diario" sz={2}/>},{id:"vinculos",l:"Vínculos",i:<Ico k="vinculos" sz={2}/>},{id:"arquivos",l:"Arquivos",i:<Ico k="arquivos" sz={2}/>}].map(t=><NavBtn key={t.id} label={t.l} icon={t.i} id={t.id} {...nav} goTo={s=>{goTo(s);setDrawer(false);}}/>)}
                {role==="jogador"&&<NavBtn label="Minha Ficha" icon={<Ico k="ficha" sz={2}/>} id="ficha" {...nav} goTo={s=>{const mine=(camp?.players||[]).find(p=>p.email===user?.email||p.name==="Você");if(mine){setChar(mine);setUpgrade(null);}goTo(s);setDrawer(false);}}/>}
                {role==="mestre"&&<><div style={{margin:"8px 4px 4px",borderTop:"1px solid rgba(255,255,255,.07)",paddingTop:8}}><span style={{fontSize:9,fontWeight:700,textTransform:"uppercase",letterSpacing:"0.12em",color:`${C.arcane}60`,paddingLeft:12}}>Mestre</span></div><NavBtn label="Notas" icon={<Ico k="notas" sz={2}/>} id="notas" {...nav} goTo={s=>{goTo(s);setDrawer(false);}}/></>}
                {role==="jogador"&&<NavBtn label="Minhas Notas" icon={<Ico k="notas" sz={2}/>} id="notasjogador" {...nav} goTo={s=>{goTo(s);setDrawer(false);}}/>}
              </>}
            </div>
          </div>
        </div>
      </div>}
      <div style={{flex:1,overflowY:"auto",paddingBottom:"calc(56px + env(safe-area-inset-bottom))"}}>{ActiveScreen}</div>
      <div style={{position:"fixed",bottom:0,left:0,right:0,background:C.night,borderTop:"1px solid rgba(255,255,255,.08)",display:"flex",paddingBottom:"env(safe-area-inset-bottom)",zIndex:30}}>
        {(()=>{
          const activeTab=screen==="celebracao"?"diario":screen;
          const goFicha=()=>{
            if(camp&&role==="jogador"){
              const mine=(camp.players||[]).find(p=>p.email===user?.email||p.name==="Você");
              if(mine){setChar(mine);setUpgrade(null);}
            }
            goTo("ficha");
          };
          return bottomTabs.map(t=><button key={t.id}
            onClick={()=>t.id==="ficha"?goFicha():goTo(t.id)}
            style={{flex:1,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:3,padding:"8px 4px",border:"none",cursor:"pointer",background:"none",color:activeTab===t.id?C.gold:`${C.parch}50`}}>
            <span style={{opacity:activeTab===t.id?1:0.45,transition:"opacity .15s",transform:activeTab===t.id?"scale(1.1)":"scale(1)",display:"block"}}>{t.icon}</span>
            <span style={{fontSize:9,fontWeight:700,fontFamily:"'Silkscreen',monospace",letterSpacing:"0.05em"}}>{t.label}</span>
          </button>);
        })()}
      </div>
      {modalsJSX}
      {notifPanelJSX}
      <ToastContainer/>
    </div>
  );

  return (
    <div style={{background:C.nightDark,color:C.parch,height:"100dvh",overflow:"hidden",display:"flex",flexDirection:"row"}}>
      <aside style={{width:220,minWidth:220,background:C.night,borderRight:"1px solid rgba(255,255,255,.08)",display:"flex",flexDirection:"column",flexShrink:0}}>
        <div style={{padding:"10px 12px 8px 6px",borderBottom:"1px solid rgba(255,255,255,.08)"}}><Logo variant={3} style={{width:"100%",height:"auto"}}/></div>
        <nav style={{flex:1,overflowY:"auto",padding:"10px"}}>
          <NavBtn label="Minhas mesas" icon={<Ico k="mesas" sz={2}/>} id="mesas" {...nav}/>
          {camp&&<><div style={{padding:"14px 12px 6px",fontSize:10,fontWeight:700,textTransform:"uppercase",letterSpacing:"0.12em",color:`${C.gold}50`,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{camp.title}</div>
            <NavBtn label="Mesa" icon={<Ico k="mesa" sz={2}/>} id="mesa" {...nav}/>
            <NavBtn label="Sobre" icon={<Ico k="info" sz={2}/>} id="sobre" {...nav}/>
            {role==="jogador"&&<NavBtn label="Minha Ficha" icon={<Ico k="ficha" sz={2}/>} id="ficha" {...nav} goTo={s=>{const mine=(camp?.players||[]).find(p=>p.email===user?.email||p.name==="Você");if(mine){setChar(mine);setUpgrade(null);}goTo(s);}}/>}
            <NavBtn label="Diário" icon={<Ico k="diario" sz={2}/>} id="diario" {...nav}/>
            <NavBtn label="Vínculos" icon={<Ico k="vinculos" sz={2}/>} id="vinculos" {...nav}/>
            <NavBtn label="Arquivos" icon={<Ico k="arquivos" sz={2}/>} id="arquivos" {...nav}/>
            {role==="mestre"&&<><div style={{margin:"8px 4px 4px",borderTop:"1px solid rgba(255,255,255,.07)",paddingTop:8}}><span style={{fontSize:9,fontWeight:700,textTransform:"uppercase",letterSpacing:"0.12em",color:`${C.arcane}60`,paddingLeft:4}}>Mestre</span></div><NavBtn label="Notas" icon={<Ico k="notas" sz={2}/>} id="notas" {...nav}/></>}
            {role==="jogador"&&<NavBtn label="Minhas Notas" icon={<Ico k="notas" sz={2}/>} id="notasjogador" {...nav}/>}
          </>}
        </nav>
        <div style={{borderTop:"1px solid rgba(255,255,255,.08)",padding:"12px",display:"flex",flexDirection:"column",gap:10}}>
          {camp&&<div style={{padding:"6px 10px",background:role==="mestre"?`${C.gold}10`:`rgba(100,140,220,.12)`,border:`1px solid ${role==="mestre"?`${C.gold}25`:"rgba(100,140,220,.3)"}`,borderRadius:8}}>
            <p style={{fontSize:10,fontWeight:700,textTransform:"uppercase",letterSpacing:"0.08em",color:role==="mestre"?C.gold:"#90b0f0",margin:0,display:"flex",alignItems:"center",gap:4}}><Ico k={role==="mestre"?"shield":"gamepad"} sz={2}/> {role==="mestre"?"Mestre":"Jogador"} · {camp.title}</p>
          </div>}
          {user&&(
            <div style={{marginTop:4,paddingTop:10,borderTop:"1px solid rgba(255,255,255,.06)",display:"flex",alignItems:"center",gap:8}}>
              <div onClick={()=>setAvatarModal(true)} title="Alterar avatar" style={{width:32,height:32,borderRadius:"50%",background:`${C.gold}20`,border:`1.5px solid ${C.gold}40`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:12,fontWeight:700,color:C.gold,flexShrink:0,cursor:"pointer",position:"relative",overflow:user?.avatarId!=null?"hidden":"visible"}}>
                {user?.avatarId!=null
                  ? AVATARS[user.avatarId]?.render(32)
                  : user.name.charAt(0).toUpperCase()}
              </div>
              <span title={user.name} style={{flex:1,minWidth:0,fontSize:12,fontWeight:600,color:C.parch,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",cursor:"default"}}>
                {user.name.split(" ")[0]}
              </span>
              <BellBtn/>
              <button onClick={()=>goTo("settings")} title="Configurações" style={{background:"none",border:"none",color:`${C.parch}30`,cursor:"pointer",padding:"4px",borderRadius:6,display:"flex",alignItems:"center"}} onMouseEnter={e=>e.currentTarget.style.color=C.parch} onMouseLeave={e=>e.currentTarget.style.color=`${C.parch}30`}><Ico k="gear" sz={3}/></button>
              <button onClick={logout} title="Sair da conta" style={{background:"none",border:"none",color:`${C.parch}30`,cursor:"pointer",padding:"4px",borderRadius:6,display:"flex",alignItems:"center"}} onMouseEnter={e=>e.currentTarget.style.color="#e05050"} onMouseLeave={e=>e.currentTarget.style.color=`${C.parch}30`}><Ico k="logout" sz={3}/></button>
            </div>
          )}
        </div>
      </aside>
      <div style={{flex:1,overflowY:"auto",background:C.nightDark}}>{ActiveScreen}</div>
      {modalsJSX}
      {notifPanelJSX}
      <ToastContainer/>
    </div>
  );
}
