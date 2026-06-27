// ── useCampSync ──────────────────────────────────────────────────────────────
// Debounce de 3s que persiste campanhas do mestre no Supabase.
// Estratégia:
//   • Camp sem _supabaseId → upsert completo (camp novo ou criado offline)
//   • Camp com _supabaseId + online  → patch atômico com merge JSONB
//   • Camp com _supabaseId + offline → enfileira no useOfflineQueue
// Mantém syncStateRef (optimistic lock por updated_at) — exposto para que
// os handlers de real-time do App.jsx possam atualizar o token.

import { useEffect, useRef } from 'react'
import { hasSb } from '../lib/supabase.js'
import { upsertCampanha, patchCampanha, fetchCampUpdatedAt } from '../lib/campanhas.js'

/**
 * @param {object} params
 * @param {array}    params.camps        - estado de camps atual
 * @param {string}   params.userId       - user.id do mestre logado
 * @param {function} params.onNewCamp    - callback(localId, supabaseId) quando camp novo é sincronizado
 * @param {function} [params.enqueue]    - fn(type, payload) do useOfflineQueue — opcional
 */
export function useCampSync({ camps, userId, onNewCamp, enqueue }) {
  const syncTimerRef = useRef(null)
  const syncStateRef = useRef({})  // campId → { updatedAt }
  const failCooldownRef = useRef({}) // campId → timestamp do último erro (backoff 30s)

  useEffect(() => {
    if (!hasSb || !userId) return
    clearTimeout(syncTimerRef.current)
    syncTimerRef.current = setTimeout(async () => {
      // Apenas camps do mestre (owner_id ou ownerEmail antes do primeiro sync)
      const userCamps = camps.filter(c =>
        c.id !== 1 && c.id !== 2 &&
        (c.owner_id === userId || (c.owner_id == null && c.ownerEmail != null))
      )

      for (const camp of userCamps) {
        try {
          if (!camp._supabaseId) {
            // Camp novo → upsert completo (também tentado offline; será retomado ao reconectar)
            if (!navigator.onLine) continue // sem _supabaseId e offline: aguarda reconexão
            const result = await upsertCampanha(camp, userId)
            if (result?.id) {
              if (result.updatedAt) syncStateRef.current[camp.id] = { updatedAt: result.updatedAt }
              onNewCamp?.(camp.id, result.id)
            }
          } else {
            // Camp existente
            // eslint-disable-next-line no-unused-vars
            const { _supabaseId, _supabaseUpdatedAt, id, title, sistema, status, ownerEmail, owner_id, players, episodes, invites, ...patchData } = camp

            if (!navigator.onLine) {
              // Offline: enfileira o patch; será aplicado ao reconectar
              enqueue?.('patch_camp', { supabaseId: camp._supabaseId, patch: { ...patchData, ownerEmail: ownerEmail || null } })
              continue
            }

            // Backoff: pula camp que falhou recentemente (evita loop infinito)
            const lastFail = failCooldownRef.current[camp.id]
            if (lastFail && Date.now() - lastFail < 30_000) continue

            // Online: patch atômico com optimistic lock
            const token = syncStateRef.current[camp.id]?.updatedAt ?? null
            const newUpdatedAt = await patchCampanha(camp._supabaseId, { ...patchData, ownerEmail: ownerEmail || null }, token)
            if (newUpdatedAt) syncStateRef.current[camp.id] = { updatedAt: newUpdatedAt }
          }
        } catch (e) {
          if (e.isConflict) {
            // Conflito: busca updated_at atual do DB para usar na próxima tentativa
            // Isso elimina o loop — próximo sync usa token fresco e sucede
            delete syncStateRef.current[camp.id]
            try {
              const freshAt = await fetchCampUpdatedAt(camp._supabaseId)
              if (freshAt) {
                syncStateRef.current[camp.id] = { updatedAt: freshAt }
                // Token atualizado — não precisa de backoff
              } else {
                failCooldownRef.current[camp.id] = Date.now()
              }
            } catch {
              failCooldownRef.current[camp.id] = Date.now()
            }
          } else {
            console.warn('[campSync] sync falhou para camp', camp.id, e.message)
          }
        }
      }
    }, 3000)

    return () => clearTimeout(syncTimerRef.current)
  }, [camps, userId]) // eslint-disable-line

  /**
   * Atualiza o token de lock para uma campanha buscando o updated_at atual do DB.
   * Chamar após qualquer ação que modifica campanhas no DB (removePlayer, cancelInvite, etc.)
   * para evitar T0001 na próxima sync.
   */
  const refreshToken = async (campLocalId, supabaseId) => {
    if (!supabaseId) return
    try {
      const freshAt = await fetchCampUpdatedAt(supabaseId)
      if (freshAt) syncStateRef.current[campLocalId] = { updatedAt: freshAt }
    } catch { /* silencioso */ }
  }

  return { syncStateRef, refreshToken }
}
