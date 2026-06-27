import { sb } from './supabase.js'

// ── Serialização ──────────────────────────────────────────────────────────────

function playerToRow(player, localCampId, ownerId) {
  const { char, email: playerEmail, isNpc, _fichaId, _fichaOwnerId, ...rest } = player
  return {
    local_camp_id: String(localCampId),
    owner_id:      ownerId,
    char_name:     char || '',
    player_email:  playerEmail || '',
    is_npc:        isNpc || false,
    data:          { char, email: playerEmail, isNpc, ...rest },
  }
}

function rowToPlayer(row) {
  // _fichaOwnerId permite ao mestre atualizar fichas via RPC sem expor o owner_id na UI
  // isNpc: usa coluna da tabela (row.is_npc) como fonte de verdade — evita NPC sem data.isNpc
  return { ...(row.data || {}), isNpc: row.is_npc ?? (row.data?.isNpc ?? false), _fichaId: row.id, _fichaOwnerId: row.owner_id }
}

// ── CRUD ──────────────────────────────────────────────────────────────────────

/**
 * Cria ou atualiza uma ficha no Supabase via RPC security-definer.
 * Usa UPDATE→INSERT (sem ON CONFLICT) para ser resiliente a qualquer
 * estado da constraint fichas_local_camp_owner_char_unique.
 */
export async function upsertFicha(player, localCampId, ownerId) {
  if (!sb || !player?.char || !ownerId) return null
  const { char, email: playerEmail, isNpc, _fichaId, _fichaOwnerId, ...rest } = player
  const { error } = await sb.rpc('upsert_ficha', {
    p_local_camp_id: String(localCampId),
    p_owner_id:      ownerId,
    p_char_name:     char || '',
    p_player_email:  playerEmail || '',
    p_is_npc:        isNpc || false,
    p_data:          { char, email: playerEmail, isNpc, ...rest },
  })
  if (error) throw error
  return null
}

/**
 * Busca todas as fichas de uma campanha.
 * Chamado pelo mestre ao carregar uma mesa.
 */
export async function fetchFichas(localCampId) {
  if (!sb) return []
  const { data, error } = await sb
    .from('fichas')
    .select('*')
    .eq('local_camp_id', String(localCampId))
  if (error) throw error
  return (data || []).map(rowToPlayer)
}

/**
 * Remove uma ficha do Supabase.
 */
export async function deleteFicha(charName, localCampId, ownerId) {
  if (!sb) return
  const { error } = await sb
    .from('fichas')
    .delete()
    .eq('local_camp_id', String(localCampId))
    .eq('char_name', charName)
    .eq('owner_id', ownerId)
  if (error) throw error
}

/**
 * Mestre libera ficha: atualiza data->status = 'liberada' na tabela fichas.
 * Requer RPC security-definer (mestre não tem UPDATE policy em fichas).
 */
export async function liberarFichaAsMaster(campanhaId, charName, playerEmail = null) {
  if (!sb || !campanhaId || !charName) return
  const { error } = await sb.rpc('liberar_ficha_as_master', {
    p_campanha_id:   campanhaId,
    p_char_name:     charName,
    p_player_email:  playerEmail ?? null,
  })
  if (error) throw error
}

/**
 * Mestre atualiza dados da ficha de um jogador (atributos, ferimentos, etc.).
 * Requer RPC security-definer.
 */
export async function updateFichaAsMaster(campanhaId, charName, playerData) {
  if (!sb || !campanhaId || !charName) return
  const { _fichaId, _fichaOwnerId, ...data } = playerData
  const { error } = await sb.rpc('update_ficha_as_master', {
    p_campanha_id: campanhaId,
    p_char_name:   charName,
    p_data:        data,
  })
  if (error) throw error
}

/**
 * Cancela um convite pendente (mestre).
 */
export async function cancelInvite(campanhaId, inviteeEmail) {
  if (!sb || !campanhaId) return
  const { error } = await sb.rpc('cancel_invite', {
    p_campanha_id:   campanhaId,
    p_invitee_email: inviteeEmail,
  })
  if (error) throw error
}

/**
 * Remove um jogador da mesa: cancela o convite (qualquer status) e
 * retira o jogador de campanhas.data.players via RPC security-definer.
 */
export async function removePlayerFromCamp(campanhaId, playerEmail) {
  if (!sb || !campanhaId || !playerEmail) return
  const { error } = await sb.rpc('remove_player_from_camp', {
    p_campanha_id:  campanhaId,
    p_player_email: playerEmail,
  })
  if (error) throw error
}

// ── Invites ───────────────────────────────────────────────────────────────────

/**
 * Cria um convite no Supabase e retorna o token.
 * Usado antes de enviar o email via Edge Function.
 */
export async function createInvite(campanhaId, localCampId, campTitle, inviterUserId, inviteeEmail, inviterEmail) {
  if (!sb) return null
  const { data, error } = await sb
    .from('invites')
    .upsert({
      campanha_id:   campanhaId,
      local_camp_id: String(localCampId),
      camp_title:    campTitle,
      inviter_id:    inviterUserId,
      inviter_email: inviterEmail || null,
      invitee_email: inviteeEmail,
      status:        'pendente',
    }, { onConflict: 'campanha_id,invitee_email' })
    .select('token')
    .single()
  if (error) throw error
  return data?.token || null
}

/**
 * Busca convites pendentes para o email do usuário logado.
 */
export async function fetchMyInvites() {
  if (!sb) return []
  const { data, error } = await sb
    .from('invites')
    .select('*')
    .eq('status', 'pendente')
    .gt('expires_at', new Date().toISOString())
  if (error) throw error
  return data || []
}

/**
 * Aceita um convite por token de forma atômica e segura via RPC.
 *
 * Q3b: verifica que o usuário logado é o invitee_email (via auth.jwt() no banco)
 * Q3c: UPDATE atômico em invites — elimina race condition de dupla aceitação
 *
 * A RPC also faz o join (camp_players + JSONB dual-write) numa transação só,
 * substituindo a chamada separada a joinCampAsPlayer.
 *
 * @param {string} token - UUID do convite (da URL ?invite=TOKEN)
 * @param {string} playerName - Nome do jogador (opcional)
 * @returns {{ invite: object, camp: object }}
 */
export async function acceptInviteAndJoin(token, playerName = '') {
  if (!sb) return null
  const { data, error } = await sb.rpc('accept_invite_and_join', {
    p_token:       token,
    p_player_name: playerName || '',
  })
  if (error) throw error
  // RPC retorna { invite: {...}, camp: {...} }
  return data
}

/**
 * @deprecated Usar acceptInviteAndJoin — não verifica invitee_email.
 * Mantido apenas como fallback local (modo demo sem Supabase).
 */
export async function acceptInviteByToken(token) {
  if (!sb) return null
  const { data: invite, error: invErr } = await sb
    .from('invites')
    .update({ status: 'aceito' })
    .eq('token', token)
    .eq('status', 'pendente')
    .gt('expires_at', new Date().toISOString())
    .select('campanha_id, local_camp_id, camp_title, inviter_id, inviter_email')
    .single()
  if (invErr) throw invErr
  const { data: camp, error: campErr } = await sb
    .from('campanhas')
    .select('*')
    .eq('id', invite.campanha_id)
    .single()
  if (campErr) throw campErr
  return { invite, camp }
}

/**
 * @deprecated Usar acceptInviteAndJoin — único fluxo correto de aceite de convite.
 * join_camp_as_player exige invite já aceito (status='aceito') desde migration G5;
 * portanto não há cenário legítimo para chamar esta função diretamente.
 * Mantida para compatibilidade com testes E2E existentes.
 */
export async function joinCampAsPlayer(campanhaId, playerName) {
  if (!sb || !campanhaId) return null
  const { data, error } = await sb.rpc('join_camp_as_player', {
    p_campanha_id: campanhaId,
    p_player_name: playerName || '',
  })
  if (error) throw error
  return data  // retorna a row atualizada da campanha
}

/**
 * Atualiza char e status do jogador em campanhas.data.players via RPC.
 * Dispara o real-time do mestre sem precisar que o jogador seja owner.
 */
export async function updatePlayerInCamp(campanhaId, charName, status = 'rascunho', playerName = null) {
  if (!sb || !campanhaId) return
  const { error } = await sb.rpc('update_player_in_camp', {
    p_campanha_id:  campanhaId,
    p_char_name:    charName || '',
    p_status:       status,
    p_player_name:  playerName ?? null,
  })
  if (error) throw error
}

/**
 * Marca um convite como recusado na tabela invites (por token ou por email+campId).
 * Impede que syncPendingInvites re-injete o convite após refresh.
 */
export async function declineInviteInDb(token, email, campId) {
  if (!sb) return
  // Tenta primeiro por token (mais preciso)
  if (token) {
    await sb.from('invites').update({ status: 'recusado' }).eq('token', token).catch(() => {})
    return
  }
  // Fallback: por email + campanha
  if (email && campId) {
    await sb.from('invites').update({ status: 'recusado' })
      .eq('invitee_email', email)
      .eq('campanha_id', campId)
      .catch(() => {})
  }
}

/**
 * Busca convites pendentes pelo email do jogador.
 * Usado no login para detectar convites de mesas onde o jogador ainda não tinha conta.
 */
export async function fetchPendingInvitesByEmail(email) {
  if (!sb || !email) return []
  const { data, error } = await sb
    .from('invites')
    .select('token, camp_title, campanha_id, local_camp_id, inviter_id')
    .eq('invitee_email', email)
    .eq('status', 'pendente')
    .gt('expires_at', new Date().toISOString())  // G1: filtra convites expirados
  if (error) { console.warn('[invites] erro ao buscar pendentes:', error.message); return [] }
  return data || []
}
