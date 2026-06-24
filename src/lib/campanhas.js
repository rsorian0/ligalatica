import { sb } from './supabase.js'

// IDs de seed — nunca sincronizados com Supabase
const SEED_IDS = new Set([1, 2])

// ── Serialização ──────────────────────────────────────────────────────────────

// Camp local → row Supabase
function campToRow(camp, ownerId) {
  const { id, title, sistema, status, ownerEmail, ...rest } = camp
  return {
    local_id: String(id),
    owner_id: ownerId,
    title: title || '',
    sistema: sistema || 'yze',
    status: status || 'ativa',
    data: { ...rest, ownerEmail: ownerEmail || null },
  }
}

// Row Supabase → camp local
function rowToCamp(row) {
  return {
    id: parseInt(row.local_id, 10) || row.id,
    title: row.title,
    sistema: row.sistema,
    status: row.status,
    _supabaseId: row.id,              // mantém o id remoto para referência
    _supabaseUpdatedAt: row.updated_at, // token para optimistic lock em patchCampanha
    owner_id: row.owner_id,           // usado para determinar role (mestre vs jogador) sem depender de ownerEmail
    ...(row.data || {}),
  }
}

// ── CRUD ──────────────────────────────────────────────────────────────────────

/**
 * Busca campanhas onde o usuário é dono.
 */
export async function fetchCampanhas(ownerId) {
  if (!sb) return []
  const { data, error } = await sb
    .from('campanhas')
    .select('*')
    .eq('owner_id', ownerId)
    .order('created_at', { ascending: false })
  if (error) throw error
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
    .select('*')
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data || []).map(rowToCamp)
}

/**
 * Cria ou atualiza uma campanha no Supabase (upsert por local_id + owner_id).
 * Ignora camps SEED (id 1 e 2).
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
 * Chaves gerenciadas por RPCs (players, invites) NÃO devem ser incluídas no patch.
 *
 * @param {number} supabaseId  - ID remoto da campanha (_supabaseId)
 * @param {object} patch       - campos data a atualizar (ex: { episodios, journal })
 * @param {string|null} expectedUpdatedAt - token de lock otimista; null = sem lock
 * @returns {string|null} novo updated_at, ou null em caso de erro
 */
export async function patchCampanha(supabaseId, patch, expectedUpdatedAt = null) {
  if (!sb || !supabaseId) return null
  const { data, error } = await sb.rpc('patch_campanha', {
    p_campanha_id:          supabaseId,
    p_patch:                patch,
    p_expected_updated_at:  expectedUpdatedAt ?? null,
  })
  if (error) {
    // Código T0001 = conflito de concorrência (outro cliente modificou antes)
    if (error.code === 'T0001') throw Object.assign(error, { isConflict: true })
    throw error
  }
  return data  // novo updated_at (timestamptz)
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
