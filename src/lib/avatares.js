import { sb } from './supabase.js'

const BUCKET = 'avatares'

/**
 * Faz upload de um Blob JPEG para o bucket 'avatares'.
 *
 * Path: {userId}/{campId}.jpg
 * Retorna { publicUrl, storagePath } ou lança erro.
 */
export async function uploadCharAvatar(blob, userId, campId) {
  if (!sb) throw new Error('Supabase não disponível')

  const path = `${userId}/${campId}.jpg`

  // upsert: true sobrescreve se já existir (troca de foto)
  const { data, error } = await sb.storage
    .from(BUCKET)
    .upload(path, blob, {
      contentType: 'image/jpeg',
      cacheControl: '31536000', // 1 ano — imagem imutável por path
      upsert: true,
    })
  if (error) throw error

  const { data: urlData } = sb.storage.from(BUCKET).getPublicUrl(data.path)
  return { publicUrl: urlData.publicUrl, storagePath: data.path }
}

/**
 * Remove um avatar do bucket (chamado ao remover jogador da mesa).
 * Silencia erros — a foto pode já ter sido apagada ou nunca ter existido.
 */
export async function deleteCharAvatar(storagePath) {
  if (!sb || !storagePath) return
  await sb.storage.from(BUCKET).remove([storagePath]).catch(() => {})
}

/**
 * Migra um avatar base64 existente para o Supabase Storage.
 * Detecta se o valor é uma data URL (data:image/...) e faz o upload.
 * Retorna { publicUrl, storagePath } ou lança erro.
 *
 * Uso: ao carregar uma ficha, chamar se char.avatar?.startsWith('data:image').
 */
export async function migrateBase64Avatar(base64, userId, campId) {
  if (!base64?.startsWith('data:image')) throw new Error('Não é uma data URL')
  // Converte data URL para Blob usando fetch (funciona no browser)
  const res  = await fetch(base64)
  const blob = await res.blob()
  return uploadCharAvatar(blob, userId, campId)
}
