// ── useCampActions ────────────────────────────────────────────────────────────
// Encapsula toda a lógica de negócio de ações sobre campanhas e fichas,
// extraída do App.jsx para reduzir o arquivo a um orquestrador fino de UI.
//
// Contexto recebido (ctx):
//   camp, camps, char, upgrade, user
//   setCamps, setCamp, setChar, setUpgrade, setModal
//   goTo, enqueue, syncStateRef, refreshToken, addNotification
//
// Retorna todas as funções de ação + wrappers offline.

import { useRef, useCallback } from 'react'
import { sb, hasSb } from '../lib/supabase.js'
import {
  upsertCampanha, deleteCampanha, upsertEpisode, updatePlayerXp,
} from '../lib/campanhas.js'
import {
  upsertFicha, createInvite, updatePlayerInCamp,
  liberarFichaAsMaster, updateFichaAsMaster, removePlayerFromCamp,
} from '../lib/fichas.js'
import { getUserIdByEmail, sendPush } from '../lib/push.js'
import { showToast } from '../components/ui/Toast.jsx'
import { VAESEN_ATTRS, VAESEN_SKILLS } from '../constants/vaesen.js'

export function useCampActions({
  camp, camps, char, upgrade, user,
  setCamps, setCamp, setChar, setUpgrade, setModal,
  goTo,
  enqueue,
  syncStateRef,
  refreshToken,
  addNotification,
}) {
  // Timer de debounce para salvar ficha durante edição contínua
  const fichaTimerRef = useRef(null)

  // ── Helpers internos ─────────────────────────────────────────────────────────

  /** Atualiza a campanha ativa no cache do React Query via updater fn. */
  const updCamp = useCallback(
    fn => setCamps(prev => prev.map(c => c.id === camp?.id ? fn(c) : c)),
    [camp?.id, setCamps],
  )

  // ── Wrappers offline-aware ───────────────────────────────────────────────────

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

  // G6: mestre edita ficha de jogador
  const offlineUpdateFichaAsMaster = useCallback((supabaseId, charName, data) => {
    if (!supabaseId || !charName) return
    if (!navigator.onLine) { enqueue('update_ficha_master', { supabaseId, charName, data }); return }
    updateFichaAsMaster(supabaseId, charName, data)
      .catch(e => console.warn('[ficha] updateFichaAsMaster falhou:', e.message))
  }, [enqueue])

  // G7: jogador (ou mestre para NPC) salva ficha
  // { onError }: callback opcional chamado em falhas online (ex: showToast)
  const offlineUpsertFicha = useCallback((player, localCampId, ownerId, { onError } = {}) => {
    if (!localCampId || !ownerId || !player?.char) return
    if (!navigator.onLine) { enqueue('upsert_ficha', { player, localCampId, ownerId }); return }
    upsertFicha(player, localCampId, ownerId)
      .catch(e => { console.error('[ficha] upsertFicha falhou:', e.message); onError?.(e) })
  }, [enqueue])

  // G3: mestre remove jogador da mesa
  const offlineRemovePlayer = useCallback((supabaseId, email, campLocalId) => {
    if (!supabaseId || !email) return
    if (!navigator.onLine) { enqueue('remove_camp_player', { supabaseId, email }); return }
    removePlayerFromCamp(supabaseId, email)
      .then(() => refreshToken?.(campLocalId, supabaseId))
      .catch(e => console.warn('[mesa] removePlayerFromCamp falhou:', e.message))
  }, [enqueue, refreshToken])

  // ── Camp CRUD ────────────────────────────────────────────────────────────────

  const deleteCampById = (id) => {
    setCamps(prev => prev.filter(c => c.id !== id))
    if (camp?.id === id) { setCamp(null); setChar(null); setUpgrade(null); goTo('mesas') }
    if (hasSb && user?.id) deleteCampanha(id, user.id).catch(e => console.warn('[camp] delete remoto falhou:', e.message))
  }

  const createCamp = (data) => {
    if (!data.title.trim()) return
    const isVaesen = data.sistema === 'vaesen'
    const attrs   = isVaesen ? [...VAESEN_ATTRS]   : [...data.attrs]
    const skills  = isVaesen ? [...VAESEN_SKILLS]  : [...data.skills]
    const skillAttrs = isVaesen ? {} : {}
    const preset  = isVaesen
      ? 'VAESEN RPG — Horror Nórdico'
      : (data.dice === 'pool' ? 'Pool d6' : 'Step dice') + ' · ' +
        ({ attr: 'Dano em atributo', hr: 'Health & Resolve', cond: 'Condições', stress: 'Estresse' }[data.damage])
    const c = {
      id: Date.now(), title: data.title, desc: data.desc,
      sistema: data.sistema || 'yze', preset, attrs, skills, skillAttrs,
      attrBudget: isVaesen ? 0 : data.attrBudget,
      skillBudget: isVaesen ? 0 : data.skillBudget,
      owner: 'Você', ownerEmail: user?.email || null, owner_id: user?.id || null,
      players: [], episodes: [], journal: [], timeline: [],
      biblioteca: [], npcs: [], hooks: [], playerNotes: {}, invites: [],
    }
    setCamps(prev => [...prev, c]); setCamp(c); setChar(null); setModal(null); goTo('mesa')
  }

  // ── Ficha actions ─────────────────────────────────────────────────────────────

  const updChar = (fn) => {
    if (char?.isNpc) {
      updCamp(c => ({ ...c, npcs: (c.npcs || []).map(n => n.id === char?.id ? fn(n) : n) }))
    } else {
      // Snapshot síncrono: evita capturar estado stale dentro do updater assíncrono de setCamps
      const snap = (camps.find(c => c.id === camp?.id)?.players || []).find(p => p.char === char?.char) ?? char
      const updated = snap ? fn(snap) : null
      updCamp(c => ({ ...c, players: c.players.map(p => p.char === char?.char ? fn(p) : p) }))
      if (hasSb && user?.id && updated && camp?.id) {
        clearTimeout(fichaTimerRef.current)
        fichaTimerRef.current = setTimeout(() => {
          if (user.email === char?.email) {
            // Jogador edita a própria ficha (G7: offline-safe)
            offlineUpsertFicha(updated, camp.id, user.id, { onError: e => showToast('Erro ao salvar ficha: ' + e.message, 'error') })
          } else if (camp._supabaseId) {
            // Mestre edita ficha do jogador (G6: offline-safe)
            offlineUpdateFichaAsMaster(camp._supabaseId, char?.char, updated)
          }
        }, 2000)
      }
    }
  }

  const submitFicha = (data) => {
    if (!data.char.trim() || !camp) return
    const attributes = data._attrs
      ? data._attrs.map(a => ({ ...a }))
      : (camp.attrs || []).map((k, i) => ({ k, cur: 2, max: 2, key: i === 0 }))
    const skills = data._skills
      ? data._skills.map(s => ({ n: s.n, lvl: s.lvl || 0, marcada: false, arch: s.arch || false }))
      : (camp.skills || []).map(sk => ({ n: sk, lvl: 0, marcada: false, arch: false }))
    const { step: _, _attrs: __, _skills: ___, _attrLeft: ____, _skillLeft: _____, _specialty: ______, ...rest } = data
    const initTalents = (data._specialty?.n?.trim())
      ? [{ n: data._specialty.n, desc: data._specialty.desc || '', instructor: data._specialty.instructor || 'Mestre' }]
      : []
    const autoVinculos = (camp.players || []).map(op => ({ who: op.char, tipo: 'neutro', desc: '' }))
    const dynCarry = (attributes.find(a => a.k === 'Força' || a.k === 'Físico')?.cur || 4) * 2
    const p = {
      ...rest, email: user?.email || null, name: user?.name || 'Você',
      status: 'rascunho', xp: 0, broken: false, crits: null, willpower: 0,
      prideUsed: false, armor: null, carryUsed: 0, carryMax: dynCarry,
      attributes, skills, gear: [], talents: initTalents, vinculos: autoVinculos,
    }
    updCamp(c => {
      const idx = c.players.findIndex(pl => pl.email === (user?.email || null))
      const players = idx >= 0 ? c.players.map((pl, i) => i === idx ? p : pl) : [...c.players, p]
      return { ...c, players }
    })
    setChar(p); setModal(null); goTo('ficha')
    showToast('Ficha enviada para aprovação', 'info')
    if (hasSb && user?.id && camp?.id) {
      offlineUpsertFicha(p, camp.id, user.id, { onError: e => showToast('Erro ao salvar ficha: ' + e.message, 'error') })
      if (camp._supabaseId) updatePlayerInCamp(camp._supabaseId, rest.char, 'rascunho', p.name || null).catch(e => console.error('[submitFicha] updatePlayerInCamp:', e.message))
    }
    if (camp.ownerEmail && camp.ownerEmail !== user?.email) {
      addNotification({ for: camp.ownerEmail, type: 'ficha_criada', campId: camp.id, campTitle: camp.title, charName: rest.char, message: `${rest.char} criou a ficha e aguarda sua aprovação na mesa "${camp.title}".` })
    }
  }

  const submitFichaVaesen = (data) => {
    if (!data.char.trim() || !camp) return
    const attrs  = data._attrs || VAESEN_ATTRS.map(k => ({ k, cur: 2, max: 4 }))
    const skills = data._skills || VAESEN_SKILLS.map(n => ({ n, lvl: 0 }))
    const autoVinculos = (camp.players || []).map(op => ({ who: op.char, desc: '' }))
    const vinculos = data._vinculos?.length > 0 ? data._vinculos : autoVinculos
    const p = {
      sistema: 'vaesen', char: data.char, name: user?.name || 'Você',
      status: 'rascunho', arquétipo: data.arquétipo || '', faixaEtaria: data.faixaEtaria || 'meia-idade',
      aparencia: data.aparencia || '', motivação: data.motivação || '',
      trauma: data.trauma || '', segredoSombrio: data.segredoSombrio || '',
      attributes: attrs, skills, talents: data._talento ? [data._talento] : [],
      souvenir: { desc: data.souvenir?.desc || '', usadoNestaSessao: false },
      recursos: data.recursos || 2, capital: 0,
      condicoesFisicas: [false, false, false, false], condicoesMentais: [false, false, false, false],
      defeitos: [], revelacoes: [], vinculos, gear: [], armor: null, carryUsed: 0,
      carryMax: (attrs.find(a => a.k === 'Físico')?.cur || 2) * 2,
      xp: 0, broken: false, prideUsed: false, email: user?.email || null,
    }
    updCamp(c => {
      const idx = c.players.findIndex(pl => pl.email === (user?.email || null))
      const players = idx >= 0 ? c.players.map((pl, i) => i === idx ? p : pl) : [...c.players, p]
      return { ...c, players }
    })
    setChar(p); setModal(null); goTo('ficha')
    showToast('Ficha enviada para aprovação', 'info')
    if (hasSb && user?.id && camp?.id) {
      offlineUpsertFicha(p, camp.id, user.id, { onError: e => showToast('Erro ao salvar ficha: ' + e.message, 'error') })
      if (camp._supabaseId) updatePlayerInCamp(camp._supabaseId, data.char, 'rascunho', p.name || null).catch(e => console.error('[submitFichaVaesen] updatePlayerInCamp:', e.message))
    }
    if (camp.ownerEmail && camp.ownerEmail !== user?.email) {
      addNotification({ for: camp.ownerEmail, type: 'ficha_criada', campId: camp.id, campTitle: camp.title, charName: data.char, message: `${data.char} criou a ficha e aguarda sua aprovação na mesa "${camp.title}".` })
    }
  }

  const submitNpcFicha = (data) => {
    if (!data.char.trim() || !camp) return
    const attributes = data._attrs
      ? data._attrs.map(a => ({ ...a }))
      : (camp.attrs || []).map((k, i) => ({ k, cur: 2, max: 2, key: i === 0 }))
    const skills = data._skills
      ? data._skills.map(s => ({ n: s.n, lvl: s.lvl || 0, marcada: false, arch: s.arch || false }))
      : (camp.skills || []).map(sk => ({ n: sk, lvl: 0, marcada: false, arch: false }))
    const { step: _, _attrs: __, _skills: ___, _attrLeft: ____, _skillLeft: _____, _specialty: ______, ...rest } = data
    const initTalents = (data._specialty?.n?.trim()) ? [{ n: data._specialty.n, desc: data._specialty.desc || '', instructor: data._specialty.instructor || 'Mestre' }] : []
    const dynCarry = (attributes.find(a => a.k === 'Força' || a.k === 'Físico')?.cur || 4) * 2
    const npc = { ...rest, isNpc: true, id: Date.now(), status: 'npc', name: data.char || 'NPC', xp: 0, broken: false, crits: null, willpower: 0, prideUsed: false, armor: null, carryUsed: 0, carryMax: dynCarry, attributes, skills, gear: [], talents: initTalents, vinculos: [] }
    updCamp(c => ({ ...c, npcs: [...(c.npcs || []), npc] })); setChar(npc); setModal(null); goTo('ficha')
    showToast('NPC criado')
    if (hasSb && user?.id && camp?.id) offlineUpsertFicha(npc, camp.id, user.id)
  }

  const submitNpcFichaVaesen = (data) => {
    if (!data.char.trim() || !camp) return
    const attrs  = data._attrs || VAESEN_ATTRS.map(k => ({ k, cur: 2, max: 4 }))
    const skills = data._skills || VAESEN_SKILLS.map(n => ({ n, lvl: 0 }))
    const npc = {
      sistema: 'vaesen', isNpc: true, id: Date.now(), status: 'npc', name: 'NPC',
      char: data.char, arquétipo: data.arquétipo || '', faixaEtaria: data.faixaEtaria || 'meia-idade',
      aparencia: data.aparencia || '', motivação: data.motivação || '',
      trauma: data.trauma || '', segredoSombrio: data.segredoSombrio || '',
      attributes: attrs, skills, talents: data._talento ? [data._talento] : [],
      souvenir: { desc: data.souvenir?.desc || '', usadoNestaSessao: false },
      recursos: data.recursos || 2, capital: 0,
      condicoesFisicas: [false, false, false, false], condicoesMentais: [false, false, false, false],
      defeitos: [], revelacoes: [], vinculos: [], gear: [], armor: null, carryUsed: 0,
      carryMax: (attrs.find(a => a.k === 'Físico')?.cur || 2) * 2,
      xp: 0, broken: false, prideUsed: false,
    }
    updCamp(c => ({ ...c, npcs: [...(c.npcs || []), npc] })); setChar(npc); setModal(null); goTo('ficha')
    showToast('NPC criado')
    if (hasSb && user?.id && camp?.id) offlineUpsertFicha(npc, camp.id, user.id)
  }

  const saveEditFicha = (data) => {
    if (!data.char.trim()) return
    const { step: _, ...rest } = data
    if (char?.isNpc) {
      const updated = { ...char, ...rest }
      updCamp(c => ({ ...c, npcs: (c.npcs || []).map(n => n.id === char.id ? updated : n) }))
      setChar(updated)
    } else {
      const currentCharName = char ? char.char : null
      updCamp(c => ({ ...c, players: c.players.map(p => { if (p.char !== currentCharName) return p; return { ...p, ...rest } }) }))
      // Notifica mestre quando jogador edita fichas liberadas
      if (user?.email === char?.email && camp?.ownerEmail && camp.ownerEmail !== user.email && char?.status === 'liberada') {
        addNotification({ for: camp.ownerEmail, type: 'ficha_atualizada', campId: camp?.id, campTitle: camp?.title, charName: data.char || currentCharName, message: `${data.char || currentCharName} atualizou as informações da ficha em "${camp?.title}".` })
      }
    }
    setModal(null); showToast('Ficha atualizada')
  }

  const liberarFicha = () => {
    if (!char) return
    updChar(p => ({ ...p, status: 'liberada' }))
    showToast('Ficha aprovada e liberada!')
    if (hasSb && user?.id && camp) {
      if (camp._supabaseId && char.char) {
        liberarFichaAsMaster(camp._supabaseId, char.char, char.email || null)
          .catch(e => console.warn('[liberarFicha] liberarFichaAsMaster falhou:', e.message))
      }
    }
    if (char.email) addNotification({ for: char.email, type: 'ficha_aprovada', campId: camp?.id, campTitle: camp?.title, message: `Sua ficha "${char.char}" foi aprovada pelo mestre! Bem-vindo à mesa "${camp?.title}".` })
  }

  const liberarFichaFor = (player) => {
    if (!player || !camp) return
    if (!player.char) { showToast('Jogador ainda não criou ficha.', 'info'); return }
    updCamp(c => ({ ...c, players: (c.players || []).map(p => p.email === player.email ? { ...p, status: 'liberada' } : p) }))
    showToast(`${player.name || player.email} aprovado na mesa!`)
    if (hasSb && user?.id) {
      if (camp._supabaseId && player.char) {
        liberarFichaAsMaster(camp._supabaseId, player.char, player.email || null)
          .catch(e => console.warn('[liberarFichaFor] liberarFichaAsMaster falhou:', e.message))
      }
    }
    if (player.email) addNotification({ for: player.email, type: 'ficha_aprovada', campId: camp?.id, campTitle: camp?.title, message: `Sua ficha "${player.char || player.name}" foi aprovada pelo mestre! Bem-vindo à mesa "${camp?.title}".` })
  }

  // ── Convites ─────────────────────────────────────────────────────────────────

  const submitConvite = async (email) => {
    if (!camp) return
    if ((camp.players || []).some(p => p.email === email)) { alert('Este jogador já está na mesa.'); return }
    if ((camp.invites || []).some(i => i.email === email)) { alert('Este e-mail já recebeu um convite.'); return }
    updCamp(c => ({ ...c, invites: [...(c.invites || []), { email, sentAt: new Date().toLocaleDateString('pt-BR'), accepted: false }] }))
    setModal(null)
    if (hasSb && user?.id) {
      try {
        const sbCampId = camp._supabaseId
        const token = sbCampId ? await createInvite(sbCampId, camp.id, camp.title, user.id, email, user.email) : null
        addNotification({ for: email, type: 'convite', campId: camp.id, campTitle: camp.title, url: token || undefined, ownerEmail: user.email, message: `${user.name || user.email} te convidou para a mesa "${camp.title}". Abra as notificações para aceitar.` })
        if (token) {
          const { data: { session } } = await sb.auth.getSession()
          fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/send-invite`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${session?.access_token}` },
            body: JSON.stringify({ campanha_id: sbCampId, local_camp_id: camp.id, camp_title: camp.title, invitee_email: email, inviter_name: user.name || user.email }),
          }).catch(e => console.warn('[convite] email falhou:', e.message))
          getUserIdByEmail(email).then(uid => {
            if (uid) sendPush(uid, `Convite para "${camp.title}"`, `${user.name || user.email} te convidou para jogar!`, '/', 'convite')
          })
          showToast('Convite enviado!', 'success')
        } else {
          showToast('Convite salvo. Sincronize a campanha para enviar e-mail.', 'info')
        }
      } catch (e) {
        console.warn('[convite] envio falhou:', e.message)
        showToast('Convite salvo localmente', 'info')
      }
    } else {
      addNotification({ for: email, type: 'convite', campId: camp.id, campTitle: camp.title, message: `Você foi convidado para participar da mesa "${camp.title}". Aceite para criar seu personagem!` })
      showToast('Convite enviado', 'info')
    }
  }

  const handleCancelInvite = (inviteeEmail, campId, campTitle) => {
    if (inviteeEmail) addNotification({ for: inviteeEmail, type: 'convite_cancelado', campId, campTitle, message: `Seu convite para a mesa "${campTitle || '??'}" foi cancelado pelo mestre.` })
  }

  // ── NPCs ─────────────────────────────────────────────────────────────────────

  const submitNpc = (d) => {
    if (!camp) return
    const entry = { id: d.id || Date.now(), nome: d.nome.trim(), papel: (d.papel || '').trim(), aparencia: (d.aparencia || '').trim(), motivacao: (d.motivacao || '').trim(), notas: (d.notas || '').trim() }
    if (d.id) {
      updCamp(c => ({ ...c, npcs: (c.npcs || []).map(n => n.id === d.id ? entry : n) }))
    } else {
      updCamp(c => ({ ...c, npcs: [...(c.npcs || []), entry] }))
    }
    setModal(null)
  }

  // ── Upgrade de personagem ─────────────────────────────────────────────────────

  const startUpgrade = () => {
    const fc  = camps.find(c => c.id === camp?.id)
    const fc2 = fc?.players.find(p => p.char === char?.char) || char
    if (!fc2) return
    setUpgrade({
      xp: fc2.xp, skills: fc2.skills.map(s => ({ ...s })), origSkills: fc2.skills.map(s => ({ ...s })),
      attrs: (fc2.attributes || []).map(a => ({ ...a })), origAttrs: (fc2.attributes || []).map(a => ({ ...a })),
      charName: fc2.char,
    })
  }

  const cancelUpgrade = () => setUpgrade(null)

  const isKeyAttr  = (i) => upgrade?.attrs[i]?.key === true
  const attrCap    = (i) => isKeyAttr(i) ? 5 : 4

  const incSkill = (i) => {
    if (!upgrade || upgrade.skills[i].lvl >= 5) return
    const cost = (upgrade.skills[i].lvl + 1) * 5
    if (upgrade.xp < cost) return
    if (upgrade.skills[i].lvl > 0 && !upgrade.skills[i].marcada) return
    setUpgrade(u => { const s = u.skills.map(x => ({ ...x })); s[i].lvl++; return { ...u, xp: u.xp - cost, skills: s } })
  }
  const decSkill = (i) => {
    if (!upgrade) return
    const orig = upgrade.origSkills?.[i]?.lvl ?? 0
    if (upgrade.skills[i].lvl <= orig) return
    const refund = upgrade.skills[i].lvl * 5
    setUpgrade(u => { const s = u.skills.map(x => ({ ...x })); s[i].lvl--; return { ...u, xp: u.xp + refund, skills: s } })
  }
  const incAttr = (i) => {
    if (!upgrade || upgrade.xp < 5 || upgrade.attrs[i].max >= attrCap(i)) return
    setUpgrade(u => { const a = u.attrs.map(x => ({ ...x })); a[i].max++; a[i].cur++; return { ...u, xp: u.xp - 5, attrs: a } })
  }
  const decAttr = (i) => {
    if (!upgrade) return
    const orig = Math.max(1, upgrade.origAttrs?.[i]?.max ?? 2)
    if (upgrade.attrs[i].max <= orig) return
    setUpgrade(u => { const a = u.attrs.map(x => ({ ...x })); if (a[i].cur > u.origAttrs[i].cur) a[i].cur--; a[i].max--; return { ...u, xp: u.xp + 5, attrs: a } })
  }

  const confirmUpgrade = () => {
    const name = upgrade?.charName || char?.char
    const finalSkills = upgrade.skills.map((s, i) => {
      const orig = upgrade.origSkills?.[i]?.lvl ?? 0
      return s.lvl > orig ? { ...s, marcada: false } : s
    })
    const newStr = (upgrade.attrs.find(a => a.k === 'Força' || a.k === 'Físico')?.max || 4) * 2
    // Snapshot síncrono — mesmo motivo que updChar
    const snap = (camps.find(c => c.id === camp?.id)?.players || []).find(p => p.char === name)
    const updated = snap ? { ...snap, skills: finalSkills, attributes: upgrade.attrs, xp: upgrade.xp, carryMax: newStr } : null
    updCamp(c => ({
      ...c,
      players: c.players.map(p => {
        if (p.char !== name) return p
        return { ...p, skills: finalSkills, attributes: upgrade.attrs, xp: upgrade.xp, carryMax: newStr }
      }),
    }))
    setUpgrade(null)
    if (hasSb && user?.id && updated && camp?.id) {
      if (user.email === updated.email) {
        offlineUpsertFicha(updated, camp.id, user.id)  // G7: offline-safe
      } else if (camp._supabaseId) {
        offlineUpdateFichaAsMaster(camp._supabaseId, name, updated)  // G6: offline-safe
      }
      // B11: atualiza XP em camp_players para mestre ver no card
      if (camp._supabaseId && updated.email) offlineUpdatePlayerXp(camp._supabaseId, updated.email, updated.xp)
    }
    // Notifica mestre quando jogador gasta XP
    if (updated && user?.email === updated.email && camp?.ownerEmail && camp.ownerEmail !== user.email) {
      addNotification({ for: camp.ownerEmail, type: 'ficha_evoluida', campId: camp?.id, campTitle: camp?.title, charName: name, message: `${name} gastou XP e evoluiu o personagem na mesa "${camp?.title}".` })
    }
  }

  // ── XP em grupo ──────────────────────────────────────────────────────────────

  const distribuirXpGrupo = async (n, epTitle) => {
    if (!n || n <= 0 || !camp) return
    const updatedMap = {}
    ;(camp.players || []).forEach(p => {
      if (p.status === 'liberada' && !p.isNpc && p.char) updatedMap[p.char] = { ...p, xp: (p.xp || 0) + n }
    })
    updCamp(c => ({ ...c, players: c.players.map(p => updatedMap[p.char] || p), xpDistributedForEp: epTitle }))
    if (hasSb && user?.id && Object.keys(updatedMap).length > 0) {
      let supabaseId = camp._supabaseId
      if (!supabaseId) {
        try {
          const r = await upsertCampanha(camp, user.id)
          if (r?.id) {
            supabaseId = r.id
            if (r.updatedAt) syncStateRef.current[camp.id] = { updatedAt: r.updatedAt }
            setCamps(prev => prev.map(c => c.id === camp.id ? { ...c, _supabaseId: r.id } : c))
          }
        } catch (e) { console.warn('[distribuirXpGrupo] upsertCampanha falhou:', e.message) }
      }
      if (supabaseId) {
        Object.values(updatedMap).forEach(p => {
          offlineUpdateFichaAsMaster(supabaseId, p.char, p)   // G6: offline-safe
          if (p.email) offlineUpdatePlayerXp(supabaseId, p.email, p.xp)
        })
      }
    }
  }

  // ─────────────────────────────────────────────────────────────────────────────

  return {
    // Wrappers offline
    offlineUpsertEpisode,
    offlineUpdatePlayerXp,
    offlineUpdateFichaAsMaster,
    offlineUpsertFicha,
    offlineRemovePlayer,        // G3
    // Camp
    updCamp,
    createCamp,
    deleteCampById,
    // Char
    updChar,
    // Fichas
    submitFicha,
    submitFichaVaesen,
    submitNpcFicha,
    submitNpcFichaVaesen,
    saveEditFicha,
    liberarFicha,
    liberarFichaFor,
    // Convites
    submitConvite,
    handleCancelInvite,
    // NPCs (sem ficha)
    submitNpc,
    // Upgrade
    startUpgrade, cancelUpgrade,
    isKeyAttr, attrCap,
    incSkill, decSkill, incAttr, decAttr, confirmUpgrade,
    // XP
    distribuirXpGrupo,
  }
}
