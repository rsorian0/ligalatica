import { useState, useEffect, useRef, useCallback } from "react";
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { sb, hasSb } from './lib/supabase.js';
import { fetchAllCampanhas, fetchCampanhaById, deleteCampanha, upsertCampanha, upsertEpisode, deleteEpisode, updatePlayerXp } from './lib/campanhas.js';
import { upsertFicha, fetchFichas, createInvite, fetchMyInvites, updatePlayerInCamp, liberarFichaAsMaster, updateFichaAsMaster, cancelInvite, acceptInviteAndJoin, declineInviteInDb } from './lib/fichas.js';
import { uploadArquivo, fetchArquivos, getSignedUrl, deleteArquivo } from './lib/arquivos.js';
import { sendPush, getUserIdByEmail } from './lib/push.js';
import { fetchNotifs, markNotifRead } from './lib/notifications.js';
import { normalizeCamps } from './utils/normalizeCamps.js';

import { useNotifications } from './hooks/useNotifications.js';
import { useAuth } from './hooks/useAuth.js';
import { useCampSync } from './hooks/useCampSync.js';

import { C, S, BF } from './constants/theme.js';
import { VAESEN_ATTRS, VAESEN_SKILLS, VAESEN_SKILL_ATTRS, WIZ0, CHAR0 } from './constants/vaesen.js';

import { useMobile } from './hooks/useMobile.js';
import { useOnlineStatus } from './hooks/useOnlineStatus.js';
import { useOfflineQueue } from './hooks/useOfflineQueue.js';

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
import { VaesenEditFichaModal } from './components/modals/VaesenEditFichaModal.jsx';
import { WizardModal } from './components/wizards/WizardModal.jsx';
import { FichaModalVaesen } from './components/wizards/FichaWizardVaesen.jsx';
import { FichaModal } from './components/wizards/FichaWizardYZE.jsx';
import { EpisodioWizard } from './components/wizards/EpisodioWizard.jsx';

import Login from './components/screens/Login.jsx';
import VerifyEmail from './components/screens/VerifyEmail.jsx';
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

// ── CSS global — fontes servidas localmente via /public/fonts/fonts.css ──
(()=>{
  if(typeof document==='undefined') return;
  const id='ligalatica-fonts';
  if(document.getElementById(id)) return;
  const s=document.createElement('style');
  s.id=id;
  s.textContent=`
    *, *::before, *::after { box-sizing: border-box; }
    body, #root { font-family: 'Silkscreen', monospace; background: #0f0a04; color: #F3EAD8; margin: 0; }
    input, textarea, select { font-family: 'Courier Prime', Georgia, serif !important; }
    p, span.narrative, .narrative { font-family: 'Courier Prime', Georgia, serif; }
    button { font-family: 'Silkscreen', monospace; }
    h1, h2, h3, h4 { font-family: 'Silkscreen', monospace; }
  `;
  document.head.insertBefore(s,document.head.firstChild);
})();

// Hierarquia de status — usada em mergeFichaIntoPlayers
const STATUS_RANK={convidado:0,rascunho:1,liberada:2,npc:99};
const mergeStatus=(cur,next)=>(STATUS_RANK[next]??0)>(STATUS_RANK[cur]??0)?next:cur;

export default function App() {
  const queryClient = useQueryClient();
  const [user, setUser] = useState(()=>{try{const u=localStorage.getItem('ligalatica_user');return u?JSON.parse(u):null;}catch{return null;}});
  const [screen,     setScreen]     = useState("login");
  const [pendingEmail, setPendingEmail] = useState("");

  // Camps: React Query cache (fonte de verdade remota)
  // placeholderData: exibe dados do localStorage enquanto o fetch ainda não retornou
  const { data: camps = [] } = useQuery({
    queryKey: ['camps', user?.id],
    queryFn: () => fetchAllCampanhas().then(normalizeCamps),
    enabled: !!user?.id && hasSb,
    staleTime: 2 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
    placeholderData: () => {
      if (!user?.id) return []
      try {
        const s = localStorage.getItem(`ligalatica_camps_${user.id}`)
        const stored = s ? JSON.parse(s) : []
        return normalizeCamps(stored.filter(c => c.id !== 1 && c.id !== 2))
      } catch { return [] }
    },
  });

  // setCamps: wrapper estável sobre queryClient.setQueryData
  // Aceita updater fn ou valor direto, igual ao setter do useState
  const userIdRef = useRef(user?.id);
  userIdRef.current = user?.id;
  const setCamps = useCallback((updater) => {
    queryClient.setQueryData(
      ['camps', userIdRef.current],
      (prev = []) => typeof updater === 'function' ? updater(prev) : updater
    );
  }, [queryClient]);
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
  const mobile = useMobile();
  const { enqueue, drainQueue, pendingCount } = useOfflineQueue();
  const isOnline = useOnlineStatus({
    // Ao reconectar: drena a fila offline ANTES de invalidar queries,
    // garantindo que os dados frescos incluam as mutations pendentes.
    onReconnect: useCallback(async () => {
      await drainQueue()
      if (userIdRef.current) {
        queryClient.invalidateQueries({ queryKey: ['camps', userIdRef.current] })
        queryClient.invalidateQueries({ queryKey: ['notifs'] })
      }
    }, [drainQueue, queryClient]),
  });
  const [drawer,     setDrawer]     = useState(false);
  const fichaTimerRef = useRef(null);

  useEffect(()=>{
    try{if(user?.id)localStorage.setItem(`ligalatica_camps_${user.id}`,JSON.stringify(camps));}catch{}
    if(!camp)return;
    const fc=camps.find(c=>c.id===camp.id);
    if(!fc)return;
    setCamp(fc);
    if(char){const fc2=fc.players.find(p=>p.char===char.char);if(fc2)setChar(fc2);}
  },[camps]); // eslint-disable-line

  useEffect(()=>{try{if(user)localStorage.setItem('ligalatica_user',JSON.stringify(user));else localStorage.removeItem('ligalatica_user');}catch{}},[user]);

  // ── hooks customizados ───────────────────────────────────────────────────
  // Notificações: estado, RT subscription, SW handler, sync funções
  const {
    notifications, setNotifications,
    notifPanel, setNotifPanel,
    addNotification, markAllRead, clearReadNotifs,
    myNotifs, unreadCount,
    syncNotifs, syncPendingInvites,
  } = useNotifications(user);

  // Sync de camps: debounce 3s, patch atômico com optimistic lock
  const { syncStateRef, refreshToken } = useCampSync({
    camps,
    userId: user?.id,
    enqueue,  // outbox: enfileira patches quando offline
    onNewCamp: (localId, supabaseId) => {
      setCamps(prev => prev.map(c => c.id === localId ? { ...c, _supabaseId: supabaseId } : c));
    },
  });

  // Auth: sessão Supabase, loadProfile, processInviteToken, push sub
  // setCamps removido — useAuth usa queryClient.invalidateQueries diretamente
  useAuth({
    setUser, setResetPw, setScreen, queryClient,
    syncNotifs, syncPendingInvites,
    onSignOut: () => {
      setCamp(null); setChar(null); setUpgrade(null);
      queryClient.removeQueries({ queryKey: ['camps'] });
    },
  });

  // Real-time: mestre recebe updates de campanhas próprias (jogador aceita convite, etc.)
  // Busca campanha completa com nested selects para garantir dados autoritativos (Fix #2).
  useEffect(()=>{
    if(!hasSb||!user?.id) return;
    const campChannel=sb.channel(`camps-${user.id}`)
      .on('postgres_changes',{event:'UPDATE',schema:'public',table:'campanhas',filter:`owner_id=eq.${user.id}`},async(payload)=>{
        const row=payload.new;
        if(!row?.id) return;
        // Atualiza token de optimistic lock a partir do payload (sem esperar fetch completo)
        const cached=(queryClient.getQueryData(['camps',user?.id])||[]).find(c=>c._supabaseId===row.id);
        if(cached&&row.updated_at) syncStateRef.current[cached.id]={updatedAt:row.updated_at};
        // Fetch completo: camp_players + camp_episodes via rowToCamp (fonte de verdade)
        const updated=await fetchCampanhaById(row.id);
        if(!updated) return;
        queryClient.setQueryData(['camps',user?.id],(prev=[])=>{
          const idx=prev.findIndex(c=>c._supabaseId===row.id);
          if(idx===-1) return normalizeCamps([...prev,updated]);
          const next=[...prev];
          next[idx]=normalizeCamps([updated])[0];
          return next;
        });
      })
      .subscribe();
    return ()=>sb.removeChannel(campChannel);
  },[user?.id]); // eslint-disable-line

  // Realtime para JOGADOR: assina atualizações da campanha ativa pelo id (não por owner_id).
  // Busca completa com nested selects → rowToCamp garante dados autoritativos (Fix #2).
  useEffect(()=>{
    if(!hasSb||!camp?._supabaseId||!user?.id) return;
    // Mestre já tem canal próprio (filtro owner_id) — não duplicar
    const isMestre=camp.owner_id?camp.owner_id===user.id:camp.ownerEmail===user.email;
    if(isMestre) return;
    const ch=sb.channel(`camp-jogador-${camp._supabaseId}`)
      .on('postgres_changes',{event:'UPDATE',schema:'public',table:'campanhas',filter:`id=eq.${camp._supabaseId}`},async(payload)=>{
        const row=payload.new;
        if(!row?.id) return;
        // Fetch completo: camp_players + camp_episodes via rowToCamp
        const updated=await fetchCampanhaById(row.id);
        if(!updated) return;
        const normalized=normalizeCamps([updated])[0];
        queryClient.setQueryData(['camps',user?.id],(prev=[])=>{
          const idx=prev.findIndex(c=>c._supabaseId===row.id);
          if(idx===-1) return [...prev,normalized];
          const next=[...prev];
          next[idx]=normalized;
          return next;
        });
        setCamp(prev=>prev?._supabaseId===row.id?normalized:prev);
      })
      .subscribe();
    return()=>{ sb.removeChannel(ch); };
  },[camp?._supabaseId,camp?.owner_id,camp?.ownerEmail,user?.id]); // eslint-disable-line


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
        return c; // jogador não está na mesa — não re-adiciona via ficha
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
          if(payload.eventType==='DELETE'){
            // B14: remove jogador do estado local se a ficha foi deletada no DB
            const email=payload.old?.player_email;
            if(email) setCamps(prev=>prev.map(c=>c.id!==camp.id?c:{...c,players:(c.players||[]).filter(p=>p.email!==email)}));
            return;
          }
          mergeFichaIntoPlayers(payload.new?.data);
        })
      .subscribe();
    return()=>sb.removeChannel(ch);
  },[camp?.id]); // eslint-disable-line

  useEffect(()=>{
    if(!hasSb||!camp?.id) return;
    const ch=sb.channel(`campanhas:${camp.id}`)
      .on('postgres_changes',{event:'UPDATE',schema:'public',table:'campanhas',filter:`local_id=eq.${camp.id}`},
        async(payload)=>{
          const row=payload.new;
          if(!row?.id) return;
          // Fetch completo: camp_players + camp_episodes via rowToCamp (Fix #2)
          const updated=await fetchCampanhaById(row.id);
          if(!updated) return;
          const normalized=normalizeCamps([updated])[0];
          queryClient.setQueryData(['camps',user?.id],(prev=[])=>{
            const idx=prev.findIndex(c=>c.id===normalized.id);
            if(idx===-1) return prev;
            const next=[...prev]; next[idx]=normalized; return next;
          });
          // Sync char state para jogadores: se o mestre atualizou o status, reflete no char
          if(normalized.players&&char?.email){
            const myPlayer=normalized.players.find(p=>p.email===char.email);
            if(myPlayer&&myPlayer.status!==char.status){
              setChar(prev=>prev?{...prev,status:myPlayer.status}:prev);
            }
          }
        })
      .subscribe();
    return()=>sb.removeChannel(ch);
  },[camp?.id,char?.email,char?.status]); // eslint-disable-line

  const goTo=(s)=>{setScreen(s);setDrawer(false);if(s==="mesas"){setCamp(null);setChar(null);setUpgrade(null);}};

  // Auto-abre wizard de ficha ao entrar na mesa como jogador sem ficha criada
  useEffect(()=>{
    if(screen!=="mesa"||role!=="jogador"||!camp||modal) return;
    const semFicha=!char||!char.char||char.status==="convidado";
    if(semFicha) setModal("ficha");
  },[screen,camp?.id,role]); // eslint-disable-line

  const logout=async()=>{
    const uid=user?.id;
    if(hasSb)await sb.auth.signOut();
    setUser(null);setCamp(null);setChar(null);setUpgrade(null);
    queryClient.setQueryData(['camps',uid],[]);
    queryClient.removeQueries({queryKey:['camps']});
    setNotifications([]);
    try{localStorage.removeItem(`ligalatica_camps_${uid}`);localStorage.removeItem('ligalatica_notifs');}catch{}
    goTo("login");
  };
  const clearLocalData=async()=>{
    try{localStorage.removeItem(`ligalatica_camps_${user?.id}`);localStorage.removeItem('ligalatica_notifs');}catch{}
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

  // ── Wrappers offline-aware para mutations de episódio e XP ──────────────────
  // Se offline → enfileira no outbox; se online → chama API diretamente.
  // Ambos são fire-and-forget (não bloqueiam a UI).
  const offlineUpsertEpisode = useCallback((supabaseId, ep) => {
    if (!supabaseId) return
    if (!navigator.onLine) { enqueue('upsert_episode', { supabaseId, ep }); return }
    upsertEpisode(supabaseId, ep).catch(e => console.warn('[episodio] upsertEpisode falhou:', e.message))
  }, [enqueue])

  const offlineUpdatePlayerXp = useCallback((supabaseId, email, xp) => {
    if (!supabaseId || !email) return
    if (!navigator.onLine) { enqueue('update_player_xp', { supabaseId, email, xp }); return }
    updatePlayerXp(supabaseId, email, xp).catch(e => console.warn('[xp] updatePlayerXp falhou:', e.message))
  }, [enqueue])

  // G6: wrapper offline para mestre editar ficha de jogador
  const offlineUpdateFichaAsMaster = useCallback((supabaseId, charName, data) => {
    if (!supabaseId || !charName) return
    if (!navigator.onLine) { enqueue('update_ficha_master', { supabaseId, charName, data }); return }
    updateFichaAsMaster(supabaseId, charName, data)
      .catch(e => console.warn('[ficha] updateFichaAsMaster falhou:', e.message))
  }, [enqueue])

  // G7: wrapper offline para jogador (ou mestre, no caso de NPCs) salvar ficha
  // onError: callback opcional chamado em falhas online (ex: showToast)
  const offlineUpsertFicha = useCallback((player, localCampId, ownerId, { onError } = {}) => {
    if (!localCampId || !ownerId || !player?.char) return
    if (!navigator.onLine) { enqueue('upsert_ficha', { player, localCampId, ownerId }); return }
    upsertFicha(player, localCampId, ownerId)
      .catch(e => { console.error('[ficha] upsertFicha falhou:', e.message); onError?.(e) })
  }, [enqueue])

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
            // Jogador edita a própria ficha (G7: offline-safe)
            offlineUpsertFicha(updated,camp.id,user.id,{onError:e=>showToast('Erro ao salvar ficha: '+e.message,'error')});
          } else if(camp._supabaseId){
            // Mestre edita ficha do jogador (G6: offline-safe)
            offlineUpdateFichaAsMaster(camp._supabaseId,char?.char,updated);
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
      offlineUpsertFicha(p,camp.id,user.id,{onError:e=>showToast('Erro ao salvar ficha: '+e.message,'error')});
      if(camp._supabaseId) updatePlayerInCamp(camp._supabaseId,rest.char,'rascunho',p.name||null).catch(e=>console.error('[submitFicha] updatePlayerInCamp:',e.message));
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
      offlineUpsertFicha(p,camp.id,user.id,{onError:e=>showToast('Erro ao salvar ficha: '+e.message,'error')});
      if(camp._supabaseId) updatePlayerInCamp(camp._supabaseId,data.char,'rascunho',p.name||null).catch(e=>console.error('[submitFichaVaesen] updatePlayerInCamp:',e.message));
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
      offlineUpsertFicha(npc,camp.id,user.id);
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
      offlineUpsertFicha(npc,camp.id,user.id);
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
        liberarFichaAsMaster(camp._supabaseId,char.char,char.email||null)
          .catch(e=>console.warn('[liberarFicha] liberarFichaAsMaster falhou:',e.message));
      }
    }
    if(char.email) addNotification({for:char.email,type:"ficha_aprovada",campId:camp?.id,campTitle:camp?.title,message:`Sua ficha "${char.char}" foi aprovada pelo mestre! Bem-vindo à mesa "${camp?.title}".`});
  };
  // Aprova a entrada de um jogador diretamente pelo card da Mesa (sem precisar abrir a ficha)
  const liberarFichaFor=(player)=>{
    if(!player||!camp) return;
    if(!player.char){showToast("Jogador ainda não criou ficha.","info");return;}
    updCamp(c=>({...c,players:(c.players||[]).map(p=>p.email===player.email?{...p,status:"liberada"}:p)}));
    showToast(`${player.name||player.email} aprovado na mesa!`);
    if(hasSb&&user?.id){
      if(camp._supabaseId&&player.char){
        liberarFichaAsMaster(camp._supabaseId,player.char,player.email||null)
          .catch(e=>console.warn('[liberarFichaFor] liberarFichaAsMaster falhou:',e.message));
      }
    }
    if(player.email) addNotification({for:player.email,type:"ficha_aprovada",campId:camp?.id,campTitle:camp?.title,message:`Sua ficha "${player.char||player.name}" foi aprovada pelo mestre! Bem-vindo à mesa "${camp?.title}".`});
  };
  const acceptInvite=async(notif)=>{
    // ── Caminho Supabase: tem token guardado em notif.url ─────────────────────
    if(hasSb&&notif.url){
      try{
        // accept_invite_and_join: verifica email via JWT + UPDATE atômico + join
        const result=await acceptInviteAndJoin(notif.url, user?.name||user?.email?.split("@")[0]||"Jogador");
        if(!result){showToast("Mesa não encontrada no servidor.","error");return;}
        const {invite,camp:row}=result;
        if(!row){showToast("Mesa não encontrada no servidor.","error");return;}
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
    // Marca o convite como recusado no banco — impede que syncPendingInvites o reinjete no refresh
    declineInviteInDb(notif.url, user?.email, notif.campId).catch(()=>{});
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
        offlineUpsertFicha(updated,camp.id,user.id);  // G7: offline-safe
      } else if(camp._supabaseId){
        offlineUpdateFichaAsMaster(camp._supabaseId,name,updated);  // G6: offline-safe
      }
      // B11: atualiza XP em camp_players para mestre ver no card
      if(camp._supabaseId&&updated.email) offlineUpdatePlayerXp(camp._supabaseId,updated.email,updated.xp);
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
          offlineUpdateFichaAsMaster(supabaseId,p.char,p);  // G6: offline-safe
          // Persiste XP em camp_players (lightweight summary para o mestre)
          if(p.email) offlineUpdatePlayerXp(supabaseId,p.email,p.xp);
        });
      }
    }
  };

  const sharedFicha={camp,char,role,upgrade,goTo,setChar,setUpgrade,setModal,liberarFicha,startUpgrade,cancelUpgrade,incSkill,decSkill,incAttr,decAttr,confirmUpgrade,updChar,CHAR0,setQuickEdit,user,isKeyAttr};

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
          offlineUpsertEpisode(supabaseId,{...ep,xpGranted:data.xp||{}});
          // Persiste XP nas fichas e em camp_players
          updatedPlayers.forEach(p=>{
            if(p.status==="liberada"&&!p.isNpc&&p.char){
              offlineUpdateFichaAsMaster(supabaseId,p.char,p);  // G6: offline-safe
              if(p.email) offlineUpdatePlayerXp(supabaseId,p.email,p.xp);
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
    offlineUpsertEpisode(camp._supabaseId,{...editEp,...d});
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
    login:    <Login onLogin={(u)=>{setUser(u);goTo("mesas");}} onPendingConfirmation={(email)=>{setPendingEmail(email);setScreen("verifyEmail");}}/>,
    verifyEmail: <VerifyEmail email={pendingEmail} onBack={()=>setScreen("login")}/>,
    mesas:    <Mesas camps={camps} goTo={goTo} setModal={setModal} setCamp={setCamp} setChar={setChar} deleteCampById={deleteCampById} user={user}/>,
    mesa:     <Mesa camp={camp} char={char} role={role} goTo={goTo} setChar={setChar} setUpgrade={setUpgrade} setModal={setModal} updCamp={updCamp} setEditEpisode={setEditEp} setEpWizard={setEpWizard} setNpcEdit={setNpcEdit} user={user} liberarFichaFor={liberarFichaFor} onCancelInvite={handleCancelInvite} refreshToken={refreshToken}/>,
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

  if(screen==="login"||screen==="verifyEmail") return <div style={{background:C.nightDark,color:C.parch,minHeight:"100dvh"}}>{ActiveScreen}{modalsJSX}</div>;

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
          {(!isOnline||pendingCount>0)&&<span title={pendingCount>0?`${pendingCount} alteração(ões) pendente(s) — serão sincronizadas ao reconectar`:"Offline — dados em cache"} style={{fontSize:9,fontWeight:700,fontFamily:"'Silkscreen',monospace",letterSpacing:"0.06em",color:C.amber,background:`${C.amber}15`,border:`1px solid ${C.amber}40`,borderRadius:10,padding:"2px 7px",lineHeight:1.4}}>
            {!isOnline?pendingCount>0?`OFFLINE • ${pendingCount}`:"OFFLINE":pendingCount>0?`↑${pendingCount}`:null}
          </span>}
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
                {role==="jogador"&&<NavBtn label="Minha Ficha" icon={<Ico k="ficha" sz={2}/>} id="ficha" {...nav} goTo={s=>{const mine=(camp?.players||[]).find(p=>p.email===user?.email||p.name==="Você");if(mine&&mine.char&&mine.status!=="convidado"){setChar(mine);setUpgrade(null);}goTo(s);setDrawer(false);}}/>}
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
              // Só define char se o jogador já tem uma ficha real (não é placeholder de convidado)
              if(mine&&mine.char&&mine.status!=="convidado"){setChar(mine);setUpgrade(null);}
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
        <div style={{padding:"10px 12px 8px 6px",borderBottom:"1px solid rgba(255,255,255,.08)"}}>
          <Logo variant={3} style={{width:"100%",height:"auto"}}/>
          {(!isOnline||pendingCount>0)&&<div style={{marginTop:6,padding:"3px 8px",background:`${C.amber}12`,border:`1px solid ${C.amber}40`,borderRadius:6,display:"flex",alignItems:"center",gap:5}}
            title={pendingCount>0?`${pendingCount} alteração(ões) pendente(s)`:undefined}>
            <span style={{width:6,height:6,borderRadius:"50%",background:C.amber,flexShrink:0}}/>
            <span style={{fontSize:9,fontWeight:700,fontFamily:"'Silkscreen',monospace",letterSpacing:"0.06em",color:C.amber}}>
              {!isOnline?pendingCount>0?`OFFLINE • ${pendingCount}`:"OFFLINE":pendingCount>0?`↑${pendingCount} PEND.`:"OFFLINE"}
            </span>
          </div>}
        </div>
        <nav style={{flex:1,overflowY:"auto",padding:"10px"}}>
          <NavBtn label="Minhas mesas" icon={<Ico k="mesas" sz={2}/>} id="mesas" {...nav}/>
          {camp&&<><div style={{padding:"14px 12px 6px",fontSize:10,fontWeight:700,textTransform:"uppercase",letterSpacing:"0.12em",color:`${C.gold}50`,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{camp.title}</div>
            <NavBtn label="Mesa" icon={<Ico k="mesa" sz={2}/>} id="mesa" {...nav}/>
            <NavBtn label="Sobre" icon={<Ico k="info" sz={2}/>} id="sobre" {...nav}/>
            {role==="jogador"&&<NavBtn label="Minha Ficha" icon={<Ico k="ficha" sz={2}/>} id="ficha" {...nav} goTo={s=>{const mine=(camp?.players||[]).find(p=>p.email===user?.email||p.name==="Você");if(mine&&mine.char&&mine.status!=="convidado"){setChar(mine);setUpgrade(null);}goTo(s);}}/>}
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
