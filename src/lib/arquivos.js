import { sb } from './supabase.js'

const BUCKET = 'arquivos-mesa'
const MAX_SIZE = 10 * 1024 * 1024 // 10 MB

// ── Upload ────────────────────────────────────────────────────────────────────

/**
 * Faz upload de um arquivo para o Storage e salva metadados na tabela arquivos.
 * Retorna a row inserida (com id, storage_path, etc.).
 */
export async function uploadArquivo(file, localCampId, userId) {
  if (!sb) return null
  if (file.size > MAX_SIZE) throw new Error('Arquivo muito grande (máx 10 MB)')

  const ext = file.name.includes('.') ? '' : ''
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_')
  const path = `${localCampId}/${crypto.randomUUID()}-${safeName}`

  const { data, error } = await sb.storage.from(BUCKET).upload(path, file, {
    cacheControl: '3600',
    upsert: false,
  })
  if (error) throw error

  const { data: row, error: dbErr } = await sb
    .from('arquivos')
    .insert({
      local_camp_id: String(localCampId),
      name:          file.name,
      size:          file.size,
      ftype:         file.type || '',
      storage_path:  data.path,
      uploaded_by:   userId || null,
    })
    .select('*')
    .single()
  if (dbErr) throw dbErr

  return row
}

// ── Listagem ──────────────────────────────────────────────────────────────────

/**
 * Busca metadados de todos os arquivos de uma campanha.
 */
export async function fetchArquivos(localCampId) {
  if (!sb) return []
  const { data, error } = await sb
    .from('arquivos')
    .select('*')
    .eq('local_camp_id', String(localCampId))
    .order('created_at', { ascending: false })
  if (error) throw error
  return data || []
}

// ── URL assinada ──────────────────────────────────────────────────────────────

/**
 * Gera URL assinada válida por 1 hora para acessar um arquivo privado.
 */
export async function getSignedUrl(storagePath) {
  if (!sb || !storagePath) return null
  const { data, error } = await sb.storage
    .from(BUCKET)
    .createSignedUrl(storagePath, 3600)
  if (error) throw error
  return data?.signedUrl || null
}

// ── Deleção ───────────────────────────────────────────────────────────────────

/**
 * Remove o arquivo do Storage e o registro da tabela.
 */
export async function deleteArquivo(id, storagePath) {
  if (!sb) return
  if (storagePath) {
    const { error: stErr } = await sb.storage.from(BUCKET).remove([storagePath])
    if (stErr) console.warn('[arquivos] storage remove falhou:', stErr.message)
  }
  const { error } = await sb.from('arquivos').delete().eq('id', id)
  if (error) throw error
}
