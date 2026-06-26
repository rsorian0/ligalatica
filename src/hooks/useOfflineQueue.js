// ── useOfflineQueue ───────────────────────────────────────────────────────────
// Fila de mutations offline persistida em localStorage.
// Quando o usuário edita algo sem internet, a mutation é enfileirada aqui.
// Ao reconectar, `drainQueue` aplica tudo em ordem no Supabase.
//
// Tipos suportados:
//   'patch_camp'        — patch JSONB de campanha existente
//   'upsert_episode'    — criar/atualizar episódio
//   'update_player_xp'  — atualizar XP de um jogador
//
// Deduplicação:
//   patch_camp:       mesclado por supabaseId (último patch ganha)
//   upsert_episode:   substituído por (supabaseId, ep.n)
//   update_player_xp: substituído por (supabaseId, email)
//
// Conflitos (T0001 do patch_campanha):
//   Descarta o item — o servidor tem dados mais recentes de outro dispositivo.
//   Não reenfileira; o usuário verá os dados atualizados no próximo refetch.

import { useState, useCallback } from 'react'
import { patchCampanha, upsertEpisode, updatePlayerXp } from '../lib/campanhas.js'

const QUEUE_KEY = 'ligalatica-offline-queue'

// ── Storage helpers ────────────────────────────────────────────────────────────

function readQueue() {
  try { return JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]') } catch { return [] }
}

function writeQueue(q) {
  try { localStorage.setItem(QUEUE_KEY, JSON.stringify(q)) } catch (e) {
    console.warn('[offlineQueue] falha ao salvar fila:', e.message)
  }
}

// ── Hook ──────────────────────────────────────────────────────────────────────

export function useOfflineQueue() {
  // Estado reativo para o badge — inicializado do localStorage
  const [pendingCount, setPendingCount] = useState(() => readQueue().length)

  /**
   * Adiciona ou mescla uma mutation na fila.
   *
   * @param {'patch_camp'|'upsert_episode'|'update_player_xp'} type
   * @param {object} payload
   *   patch_camp:       { supabaseId: string, patch: object }
   *   upsert_episode:   { supabaseId: string, ep: object }
   *   update_player_xp: { supabaseId: string, email: string, xp: number }
   */
  const enqueue = useCallback((type, payload) => {
    const queue = readQueue()

    if (type === 'patch_camp') {
      // Mescla patches para o mesmo camp — um único write no drain
      const idx = queue.findIndex(
        i => i.type === 'patch_camp' && i.supabaseId === payload.supabaseId
      )
      if (idx >= 0) {
        queue[idx].patch     = { ...queue[idx].patch, ...payload.patch }
        queue[idx].queuedAt  = Date.now()
      } else {
        queue.push({ id: crypto.randomUUID(), type, supabaseId: payload.supabaseId, patch: payload.patch, queuedAt: Date.now() })
      }

    } else if (type === 'upsert_episode') {
      // Substitui pelo mesmo episódio (mesmo camp + mesmo número)
      const idx = queue.findIndex(
        i => i.type === 'upsert_episode' && i.supabaseId === payload.supabaseId && i.ep?.n === payload.ep?.n
      )
      if (idx >= 0) {
        queue[idx].ep       = payload.ep
        queue[idx].queuedAt = Date.now()
      } else {
        queue.push({ id: crypto.randomUUID(), type, supabaseId: payload.supabaseId, ep: payload.ep, queuedAt: Date.now() })
      }

    } else if (type === 'update_player_xp') {
      // Substitui pelo mesmo jogador no mesmo camp
      const idx = queue.findIndex(
        i => i.type === 'update_player_xp' && i.supabaseId === payload.supabaseId && i.email === payload.email
      )
      if (idx >= 0) {
        queue[idx].xp       = payload.xp
        queue[idx].queuedAt = Date.now()
      } else {
        queue.push({ id: crypto.randomUUID(), type, supabaseId: payload.supabaseId, email: payload.email, xp: payload.xp, queuedAt: Date.now() })
      }
    }

    writeQueue(queue)
    setPendingCount(queue.length)
    console.log(`[offlineQueue] enfileirado ${type} (total: ${queue.length})`)
  }, [])

  /**
   * Drena toda a fila: aplica as mutations em ordem, remove as que tiveram sucesso.
   * Itens com erro de rede ficam na fila para a próxima tentativa.
   * Conflitos (T0001) são descartados sem reenfileirar.
   *
   * @returns {Promise<number>} Número de mutations aplicadas com sucesso
   */
  const drainQueue = useCallback(async () => {
    const queue = readQueue()
    if (!queue.length) return 0

    console.log(`[offlineQueue] drenando ${queue.length} item(s)...`)
    const remaining = []
    let succeeded = 0

    for (const item of queue) {
      try {
        if (item.type === 'patch_camp') {
          // null = sem optimistic lock: offline não tem token atualizado
          await patchCampanha(item.supabaseId, item.patch, null)

        } else if (item.type === 'upsert_episode') {
          await upsertEpisode(item.supabaseId, item.ep)

        } else if (item.type === 'update_player_xp') {
          await updatePlayerXp(item.supabaseId, item.email, item.xp)
        }

        succeeded++
        console.log(`[offlineQueue] ✓ ${item.type} (${item.supabaseId})`)

      } catch (e) {
        if (e?.isConflict) {
          // Dados do servidor são mais recentes — descarta sem reenfileirar
          console.warn('[offlineQueue] conflito detectado, item descartado:', item.type, item.supabaseId)
          succeeded++ // remove da fila, mas não conta como erro
        } else {
          // Erro de rede ou outro — mantém na fila
          console.warn('[offlineQueue] falha ao aplicar, mantendo na fila:', item.type, e.message)
          remaining.push(item)
        }
      }
    }

    writeQueue(remaining)
    setPendingCount(remaining.length)

    if (succeeded > 0) {
      console.log(`[offlineQueue] ${succeeded} mutation(s) aplicada(s) com sucesso`)
    }
    if (remaining.length > 0) {
      console.warn(`[offlineQueue] ${remaining.length} item(s) permanecem na fila`)
    }

    return succeeded
  }, [])

  return { enqueue, drainQueue, pendingCount }
}
