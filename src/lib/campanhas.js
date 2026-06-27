import { sb } from './supabase.js'

// IDs de seed — nunca sincronizados com Supabase
const SEED_IDS = new Set([1, 2])

// ── Serialização ──────────────────────────────────────────────────────────────

// Camp local → row Supabase
function campToRow(camp, ownerId) {
  // Exclui campos gerenciados por tabelas relacionais do JSONB
  const { id, title, sistema, status, ownerEmail, players, episodes, ...rest } = camp
  return {
    local_id: String(id),
    owner_id: ownerId,
    title: title || '',
    sistema: sistema || 'yze',
    status: status || 'ativa',
    data: { ...rest, ownerEmail: ownerEmail || null },
  }
}

// camp_players row → player local
function rowToPlayer(p) {
  return {
    email:      p.email,
    name:       p.player_name,
    char:       p.char_name,
    role:       p.role,
    status:     p.status,
    xp:         p.xp,
  }
}

// camp_episodes row → episode local
function rowToEpisode(e) {
  return {
    n:        e.n,
    title:    e.title,
    when:     e.session_date,
    status:   e.status,
    summary:  e.summary,
    mood:     e.mood     || [],
    cenas:    e.cenas    || [],
    arquivos: e.arquivos || [],
  }
}

// Row Supabase → camp local
// camp_players e camp_episodes chegam como arrays aninhados via PostgREST nested select
function rowToCamp(row) {
  const base = {
    id: parseInt(row.local_id, 10) || row.id,
    title: row.title,
    sistema: row.sistema,
    status: row.status,
    _supabaseId: row.id,              // mantém o id remoto para referência
    _supabaseUpdatedAt: row.updated_at, // token para optimistic lock em patchCampanha
    owner_id: row.owner_id,           // usado para determinar role (mestre vs jogador)
    ...(row.data || {}),
  }

  // Dados das tabelas relacionais têm precedência sobre o JSONB
  if (row.camp_players) {
    base.players = row.camp_players.map(rowToPlayer)
  }
  if (row.camp_episodes) {
    base.episodes = [...row.camp_episodes].sort((a, b) => a.n - b.n).map(rowToEpisode)
  }

  return base
}

// ── CRUD ──────────────────────────────────────────────────────────────────────

const CAMP_SELECT = '*, camp_players(*), camp_episodes(*)'

/**
 * Busca campanhas onde o usuário é dono.
 */
export async function fetchCampanhas(ownerId) {
  if (!sb) return []
  const { data, error } = await sb
    .from('campanhas')
    .select(CAMP_SELECT)
    .eq('owner_id', ownerId)
    .order('created_at', { ascending: false })
    .limit(50)
  if (error) {
    // Fallback: migração de camp_players/camp_episodes ainda não aplicada
    if (error.message?.includes('camp_players') || error.message?.includes('camp_episodes')) {
      console.warn('[fetchCampanhas] tabelas relacionais ausentes — usando fallback sem nested select')
      const { data: d2, error: e2 } = await sb.from('campanhas').select('*').eq('owner_id', ownerId).order('created_at', { ascending: false }).limit(50)
      if (e2) throw e2
      return (d2 || []).map(rowToCamp)
    }
    throw error
  }
  return (data || []).map(rowToCamp)
}

/**
 * Busca TODAS as campanhas visíveis ao usuário autenticado (dono + jogador convidado).
 * Usado no clearLocalData para restaurar camps do jogador sem perder dados.
 * RLS retorna apenas campanhas autorizadas (owned + invite aceito).
 */
export async function fetchAllCampanhas() {
  if (!sb) return []
  const { data, error } = await sb
    .from('campanhas')
    .select(CAMP_SELECT)
    .order('created_at', { ascending: false })
    .limit(50)
  if (error) {
    // Fallback: migração de camp_players/camp_episodes ainda não aplicada
    if (error.message?.includes('camp_players') || error.message?.includes('camp_episodes')) {
      console.warn('[fetchAllCampanhas] tabelas relacionais ausentes — usando fallback sem nested select')
      const { data: d2, error: e2 } = await sb.from('campanhas').select('*').order('created_at', { ascending: false }).limit(50)
      if (e2) throw e2
      return (d2 || []).map(rowToCamp)
    }
    throw error
  }
  return (data || []).map(rowToCamp)
}

/**
 * Busca uma campanha pelo ID Supabase com nested selects (camp_players + camp_episodes).
 * Usado pelos handlers de Realtime para garantir dados autoritativos via rowToCamp.
 * Retorna null em caso de erro (handler de RT não deve lançar exceção).
 */
export async function fetchCampanhaById(supabaseId) {
  if (!sb || !supabaseId) return null
  const { data, error } = await sb
    .from('campanhas')
    .select(CAMP_SELECT)
    .eq('id', supabaseId)
    .single()
  if (error) {
    console.warn('[fetchCampanhaById] falhou:', error.message)
    return null
  }
  return data ? rowToCamp(data) : null
}

/**
 * Cria ou atualiza uma campanha no Supabase (upsert por local_id + owner_id).
 * Ignora camps SEED (id 1 e 2).
 * players e episodes são excluídos do JSONB — gerenciados por tabelas relacionais.
 */
export async function upsertCampanha(camp, ownerId) {
  if (!sb || SEED_IDS.has(camp.id)) return null
  const row = campToRow(camp, ownerId)
  const { data, error } = await sb
    .from('campanhas')
    .upsert(row, { onConflict: 'local_id,owner_id' })
    .select('id, updated_at')
    .single()
  if (error) throw error
  // Retorna { id, updatedAt } para o chamador popular _supabaseId e o token de lock
  return data ? { id: data.id, updatedAt: data.updated_at } : null
}

/**
 * Aplica um patch atômico nos campos data de uma campanha existente.
 * Usa merge JSONB (data = data || p_patch), preservando chaves ausentes no patch.
 * Chaves gerenciadas por tabelas relacionais (players, episodes, invites) são excluídas.
 *
 * @param {number} supabaseId  - ID remoto da campanha (_supabaseId)
 * @param {object} patch       - campos data a atualizar (ex: { journal, sobre })
 * @param {string|null} expectedUpdatedAt - token de lock otimista; null = sem lock
 * @returns {string|null} novo updated_at, ou null em caso de erro
 */
/** Busca apenas o updated_at atual de uma campanha (para refresh do token após conflito). */
export async function fetchCampUpdatedAt(supabaseId) {
  if (!sb || !supabaseId) return null
  const { data, error } = await sb
    .from('campanhas')
    .select('updated_at')
    .eq('id', supabaseId)
    .single()
  if (error || !data) return null
  return data.updated_at
}

export async function patchCampanha(supabaseId, patch, expectedUpdatedAt = null) {
  if (!sb || !supabaseId) return null
  const { data, error } = await sb.rpc('patch_campanha', {
    p_campanha_id:          supabaseId,
    p_patch:                patch,
    p_expected_updated_at:  expectedUpdatedAt ?? null,
  })
  if (error) {
    // Log completo para diagnóstico
    console.warn('[patchCampanha] erro', { code: error.code, msg: error.message, hint: error.hint, supabaseId, token: expectedUpdatedAt })
    // Código T0001 = conflito de concorrência (outro cliente modificou antes)
    if (error.code === 'T0001') throw Object.assign(error, { isConflict: true })
    throw error
  }
  return data  // novo updated_at (timestamptz)
}

/**
 * Cria ou atualiza um episódio na tabela camp_episodes.
 */
export async function upsertEpisode(supabaseId, ep) {
  if (!sb || !supabaseId) return
  const { error } = await sb.rpc('upsert_camp_episode', {
    p_campanha_id:  supabaseId,
    p_n:            ep.n,
    p_title:        ep.title        || '',
    p_session_date: ep.when         || '',
    p_status:       ep.status       || 'encerrado',
    p_summary:      ep.summary      || '',
    p_mood:         ep.mood         || [],
    p_cenas:        ep.cenas        || [],
    p_arquivos:     ep.arquivos     || [],
    p_xp_granted:   ep.xpGranted    || {},
  })
  if (error) console.warn('[episodio] upsert_camp_episode falhou:', error.message)
}

/**
 * Deleta um episódio da tabela camp_episodes.
 */
export async function deleteEpisode(supabaseId, n) {
  if (!sb || !supabaseId) return
  const { error } = await sb.rpc('delete_camp_episode', {
    p_campanha_id: supabaseId,
    p_n:           n,
  })
  if (error) console.warn('[episodio] delete_camp_episode falhou:', error.message)
}

/**
 * Atualiza o XP de um jogador em camp_players.
 */
export async function updatePlayerXp(supabaseId, email, xp) {
  if (!sb || !supabaseId) return
  const { error } = await sb.rpc('update_camp_player_xp', {
    p_campanha_id: supabaseId,
    p_email:       email,
    p_xp:          xp,
  })
  if (error) console.warn('[xp] update_camp_player_xp falhou:', error.message)
}

/**
 * Remove uma campanha do Supabase pelo local_id.
 * Ignora camps SEED.
 */
export async function deleteCampanha(localId, ownerId) {
  if (!sb || SEED_IDS.has(localId)) return
  const { error } = await sb
    .from('campanhas')
    .delete()
    .eq('local_id', String(localId))
    .eq('owner_id', ownerId)
  if (error) throw error
}

/**
 * Sincroniza camps remotos com o estado local.
 * Remote wins para camps com mesmo local_id.
 * Camps local-only (sem par remoto) são mantidos.
 * Seeds nunca são tocados.
 */
export function mergeCamps(localCamps, remoteCamps, normalizeFn) {
  const seeds = localCamps.filter(c => SEED_IDS.has(c.id))
  const userLocal = localCamps.filter(c => !SEED_IDS.has(c.id))
  const remoteIds = new Set(remoteCamps.map(c => String(c.id)))
  // Camps locais que não existem no remoto (criados offline, ainda não sincronizados)
  const localOnly = userLocal.filter(c => !remoteIds.has(String(c.id)))
  return normalizeFn([...seeds, ...remoteCamps, ...localOnly])
}
