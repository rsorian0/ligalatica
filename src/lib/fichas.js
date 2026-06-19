import { sb } from './supabase.js'

// ── Serialização ──────────────────────────────────────────────────────────────

function playerToRow(player, localCampId, ownerId) {
  const { char, email: playerEmail, isNpc, ...rest } = player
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
  return { ...(row.data || {}), _fichaId: row.id }
}

// ── CRUD ──────────────────────────────────────────────────────────────────────

/**
 * Cria ou atualiza uma ficha no Supabase.
 * Chamado pelo jogador ao criar/editar sua ficha.
 */
export async function upsertFicha(player, localCampId, ownerId) {
  if (!sb || !player?.char) return null
  const row = playerToRow(player, localCampId, ownerId)
  const { error } = await sb
    .from('fichas')
    .upsert(row, { onConflict: 'local_camp_id,owner_id,char_name' })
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
  if (error) throw error
  return data || []
}

/**
 * Aceita um convite por token e retorna os dados da campanha.
 */
export async function acceptInviteByToken(token) {
  if (!sb) return null
  // Atualiza status
  const { data: invite, error: invErr } = await sb
    .from('invites')
    .update({ status: 'aceito' })
    .eq('token', token)
    .select('campanha_id, local_camp_id, camp_title, inviter_id, inviter_email')
    .single()
  if (invErr) throw invErr

  // Busca campanha
  const { data: camp, error: campErr } = await sb
    .from('campanhas')
    .select('*')
    .eq('id', invite.campanha_id)
    .single()
  if (campErr) throw campErr

  return { invite, camp }
}

/**
 * Adiciona o usuário autenticado como jogador na campanha via RPC security-definer.
 * Necessário porque o jogador não é owner da campanha (não pode fazer UPDATE via RLS).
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
export async function updatePlayerInCamp(campanhaId, charName, status = 'rascunho') {
  if (!sb || !campanhaId) return
  const { error } = await sb.rpc('update_player_in_camp', {
    p_campanha_id: campanhaId,
    p_char_name:   charName || '',
    p_status:      status,
  })
  if (error) throw error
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
  if (error) { console.warn('[invites] erro ao buscar pendentes:', error.message); return [] }
  return data || []
}
