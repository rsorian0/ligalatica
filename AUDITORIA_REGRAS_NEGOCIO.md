# AUDITORIA DE REGRAS DE NEGÓCIO — DB ↔ FRONTEND
**Versão:** 2.0 — gerado em 2026-06-27  
**Base:** commit `d631fd4` · `PROJECT_CONTEXT_FOR_AI_REVIEW.md` v3.5  
**Escopo:** regras de negócio, integridade DB↔frontend, offline, Realtime, segurança  
**Alterações v2.0:** G3, G4, G5, G6, G7, G8, G9, G10, G11, RA-2, RA-3, S1 resolvidos. G1, G2, G12, S2–S5 permanecem abertos.

---

## 1. REGRAS DE NEGÓCIO IDENTIFICADAS

| RN | Descrição | Fonte |
|----|-----------|-------|
| RN-01 | Usuário só vê campanhas onde é `owner_id` OU tem invite `aceito` | RLS `campanhas` |
| RN-02 | Convite tem TTL de 72h; não pode ser aceito após `expires_at` | Schema `invites.expires_at` |
| RN-03 | Unicidade de invite por campanha: `UNIQUE(campanha_id, invitee_email)` | Schema constraint |
| RN-04 | Apenas o destinatário pode aceitar o próprio convite | RPC `accept_invite_and_join` (JWT check) |
| RN-05 | Apenas o mestre cria/edita/deleta campanhas | RLS `campanhas` (INSERT/UPDATE/DELETE) |
| RN-06 | Apenas o mestre libera fichas | RPC `liberar_ficha_as_master` (ownership check) |
| RN-07 | Apenas o mestre remove jogadores da mesa | RPC `remove_player_from_camp` (ownership check) |
| RN-08 | Apenas o mestre cria/edita/deleta episódios | RPCs `upsert_camp_episode`, `delete_camp_episode` |
| RN-09 | Apenas o mestre distribui XP em `camp_players` | RPC `update_camp_player_xp` (ownership check) |
| RN-10 | Apenas o mestre atualiza ficha de outro jogador | RPC `update_ficha_as_master` (security definer) |
| RN-11 | Jogador cria/atualiza apenas a própria ficha | RLS `fichas` (`owner_id = auth.uid()`) |
| RN-12 | Unicidade de ficha: `UNIQUE(local_camp_id, owner_id, char_name)` | Schema constraint |
| RN-13 | NPCs são fichas do mestre com `is_npc = true` | Schema `fichas.is_npc` |
| RN-14 | Progressão de status do jogador: `convidado → rascunho → liberada` | Lógica de negócio; enforced por CHECK constraint (G9) |
| RN-15 | XP distribuído por episódio é cumulativo em `camp_players.xp` | RPC `update_camp_player_xp` |
| RN-16 | Fichas do jogador são preservadas quando o mestre encerra episódio | `update_ficha_as_master` faz UPSERT |
| RN-17 | Mestre recebe Realtime de mudanças na própria campanha | Subscription `camps-{userId}` via `UPDATE campanhas` |
| RN-18 | Jogador recebe Realtime de mudanças na campanha em que participa | Subscription `camp-jogador-{id}` |
| RN-19 | Fichas recém-criadas ou atualizadas propagam para o mestre via Realtime | Subscription `fichas:{campId}` |
| RN-20 | Mutations offline são enfileiradas e aplicadas ao reconectar | `useOfflineQueue` outbox (6 tipos) |
| RN-21 | Token de lock otimista (`updated_at`) previne last-write-wins entre clientes | RPC `patch_campanha` (errcode T0001) |
| RN-22 | Camps com `id` 1 e 2 são seeds locais e nunca sincronizam | `SEED_IDS` em `campanhas.js` |
| RN-23 | Notificações cross-user requerem RPC security definer com rate limit | `add_notification_for_user` (máx 50/h por recipient×camp) |
| RN-24 | Email do usuário deve ser confirmado antes do acesso pleno | Migration `20260625000000`, Supabase Auth |

---

## 2. TABELA DE AUDITORIA DE INTEGRAÇÃO

| RN | DB (schema / RPC / RLS) | Frontend (hook/lib/componente) | Offline | Realtime | Status | Gap |
|----|------------------------|-------------------------------|---------|----------|--------|-----|
| RN-01 | ✅ RLS via `invites.status='aceito'` | ✅ `fetchAllCampanhas` usa RLS | ✅ Cache SW 24h | ✅ Trigger via UPDATE campanhas | OK | — |
| RN-02 | ✅ `expires_at > now()` em `accept_invite_and_join` | ⚠️ `fetchPendingInvitesByEmail` pode não filtrar `expires_at` | — | — | **VERIFICAR** | **G1** |
| RN-03 | ✅ `UNIQUE(campanha_id, invitee_email)` | ✅ `createInvite` usa upsert com `onConflict` | — | — | OK | — |
| RN-04 | ✅ `accept_invite_and_join` verifica JWT email | ✅ `acceptInviteAndJoin` único path de aceite | — | — | OK | — |
| RN-05 | ✅ RLS: INSERT/UPDATE/DELETE exigem `owner_id = auth.uid()` | ✅ Guards no frontend | — | — | OK | — |
| RN-06 | ✅ `liberar_ficha_as_master` verifica ownership; param `p_player_email` (B1) | ✅ `liberarFichaFor` com guard `!player.char` (B9) | ⚠️ Falha silenciosamente offline | ✅ Realtime via UPDATE campanhas (B1) | OK | — |
| RN-07 | ✅ `remove_player_from_camp` verifica ownership; deleta fichas (B10) | ✅ Mesa.jsx via `offlineRemovePlayer` | ✅ **No outbox** (G3 ✅) | ✅ Realtime via UPDATE campanhas | OK | — |
| RN-08 | ✅ `upsert_camp_episode` / `delete_camp_episode` verificam ownership + disparam Realtime (G4 ✅) | ✅ `offlineUpsertEpisode` + `deleteEpisode` | ✅ upsert no outbox | ✅ **Realtime via updated_at** (G4 ✅) | OK | — |
| RN-09 | ✅ `update_camp_player_xp` verifica ownership + dispara Realtime (G4 ✅) | ✅ `offlineUpdatePlayerXp` | ✅ No outbox | ✅ **Realtime via updated_at** (G4 ✅) | OK | — |
| RN-10 | ✅ `update_ficha_as_master` é security definer | ✅ `offlineUpdateFichaAsMaster` wrapper (G6 ✅) | ✅ **No outbox** (G6 ✅) | ✅ Realtime fichas INSERT/UPDATE | OK | — |
| RN-11 | ✅ RLS: `fichas: jogador gerencia sua ficha` (`owner_id = auth.uid()`) | ✅ `offlineUpsertFicha` wrapper (G7 ✅) | ✅ **No outbox** (G7 ✅) | ✅ Realtime fichas | OK | — |
| RN-12 | ✅ `UNIQUE(local_camp_id, owner_id, char_name)` com `owner_id NOT NULL` (G8 ✅) | ✅ `upsertFicha` exige `ownerId` não-nulo | — | — | OK | — |
| RN-13 | ✅ `is_npc` coluna com default false | ✅ `rowToPlayer` em fichas.js usa `row.is_npc` (B5) | — | ✅ Realtime fichas cobre is_npc | OK | — |
| RN-14 | ✅ `camp_players_status_check` CHECK constraint (G9 ✅) | ✅ `mergeStatus` no frontend | — | — | OK | — |
| RN-15 | ✅ `update_camp_player_xp` faz UPDATE (valor absoluto) | ✅ Frontend computa XP acumulado antes de chamar | ✅ No outbox | — | OK | — |
| RN-16 | ✅ `update_ficha_as_master` usa `data \|\| p_data` (merge) | ✅ Chamado com player completo via wrapper offline (G6 ✅) | ✅ No outbox (G6 ✅) | — | OK | — |
| RN-17 | ✅ Subscription `UPDATE campanhas` filtra por `owner_id` | ✅ Handler em App.jsx atualiza `syncStateRef` + `fetchCampanhaById` | — | ✅ | OK | — |
| RN-18 | ✅ Subscription `UPDATE campanhas` filtra por `id` | ✅ Handler em App.jsx busca dado completo | — | ✅ | OK | — |
| RN-19 | ✅ Subscription `fichas:{campId}` | ✅ Handler trata INSERT/UPDATE/DELETE (B14) | — | ✅ | OK | — |
| RN-20 | — | ✅ `useOfflineQueue`: 6 tipos (patch_camp, upsert_episode, update_player_xp, update_ficha_master, upsert_ficha, remove_camp_player) | ✅ Cobertura completa | — | OK | — |
| RN-21 | ✅ `patch_campanha` lança T0001 quando `expected_updated_at` diverge | ✅ `useCampSync` auto-recupera no catch | ✅ Drain usa `null` (sem lock) | — | OK | — |
| RN-22 | — | ✅ `SEED_IDS = {1, 2}` em `campanhas.js` | — | — | OK | — |
| RN-23 | ✅ Rate limit 50 notifs/(recipient×camp)/hora + lazy cleanup G11 (G10 ✅) | ✅ Sem mudança no frontend | — | — | OK | — |
| RN-24 | ✅ Trigger AFTER UPDATE em `auth.users` com check `email_confirmed_at` | ✅ `useAuth` trata pending confirmation | — | — | OK | — |

---

## 3. GAPS ABERTOS

---

### G1 — ALTO: `fetchPendingInvitesByEmail` pode não filtrar `expires_at`

**Regras afetadas:** RN-02  
**Status:** Possivelmente resolvido junto com D14 (`fetchMyInvites` + filtro de expiração no commit de Q5). Verificar em `src/lib/fichas.js` se `fetchPendingInvitesByEmail` contém `.gt('expires_at', new Date().toISOString())`.  
**Impacto se ainda aberto:** Novo usuário vê convite expirado no painel ao entrar pela primeira vez. UX enganosa — a aceitação falha na RPC, mas a notificação aparece.

**Solução (se necessário):**
```js
// fichas.js — fetchPendingInvitesByEmail
.gt('expires_at', new Date().toISOString())  // ← adicionar se ausente
```

---

### G2 — BAIXO: Nome `liberarFicha` ambíguo (falso alarme funcional)

**Status:** Falso alarme — a lógica está correta. `liberarFicha` é chamado apenas pelo mestre via `liberar_ficha_as_master`. Nenhum path permite que um jogador libere a própria ficha.  
**Ação sugerida:** Renomear para `aprovarFicha` ou `liberarFichaDoMestre` para melhorar legibilidade. Sem urgência funcional.

---

### G12 — BAIXO: `staleTime` em `useQuery` — verificar valor atual

**Status:** O staleTime foi reduzido de 2min para 30s no commit `4c4177b`. Verificar se ainda está em 30s ou foi inadvertidamente revertido durante refatorações posteriores (App.jsx foi modificado extensivamente no RA-3).

**Verificar em `src/App.jsx`:**
```js
staleTime: 30 * 1000,   // deve ser 30s
```

---

## 4. GAPS RESOLVIDOS (histórico)

| Gap | Problema | Resolução | Commit/Migration |
|-----|----------|-----------|-----------------|
| G3 | `removePlayerFromCamp` não no outbox | `offlineRemovePlayer` wrapper + tipo `remove_camp_player` no outbox | RA-3 (`useCampActions.js`) |
| G4 | Episódios/XP não disparavam Realtime | `upsert_camp_episode`, `delete_camp_episode`, `update_camp_player_xp` fazem `UPDATE campanhas SET updated_at = now()` | `20260627000003` |
| G5 | `join_camp_as_player` aceitava invite pendente | RPC agora exige `status = 'aceito'` apenas | `20260627000003` |
| G6 | `updateFichaAsMaster` não no outbox | `offlineUpdateFichaAsMaster` wrapper + tipo `update_ficha_master` com dedup por `(supabaseId, charName)` | RA-3 (`useCampActions.js`) |
| G7 | `upsertFicha` (jogador) não no outbox | `offlineUpsertFicha` wrapper + tipo `upsert_ficha` com dedup por `(localCampId, charName)` | RA-3 (`useCampActions.js`) |
| G8 | `fichas.owner_id` nullable quebrava UNIQUE | `ALTER TABLE fichas ALTER COLUMN owner_id SET NOT NULL` (com safety check) | `20260627000003` |
| G9 | `camp_players.status` sem CHECK constraint | `camp_players_status_check CHECK (status IN ('convidado','rascunho','liberada','npc'))` | `20260627000003` |
| G10 | `add_notification_for_user` sem rate limit | Rate limit 50 notifs/(recipient×camp)/hora via COUNT na RPC | `20260627000004` |
| G11 | `notifications` sem cleanup automático | Lazy cleanup 1% das chamadas (lidas>90d + não-lidas>365d); `cleanup_old_notifications` restrita a `service_role` | `20260627000004` |
| RA-2 | UPDATE updated_at ausente em RPCs de episódio/XP | Vide G4 | `20260627000003` |
| RA-3 | App.jsx God Component (~1150 linhas) | `useCampActions.js` extraído (~490 linhas de handlers de negócio); App.jsx reduzido para ~804 linhas | `fdddb68` |
| S1 | RLS subquery em `invites` sem índice composto | `CREATE INDEX idx_invites_campanha_email_status ON invites (campanha_id, invitee_email, status)` | `20260627000003` |
| B1+B15 | `liberar_ficha_as_master` sem `p_player_email`; sem Realtime para jogador | Novo param `p_player_email`; `UPDATE campanhas SET updated_at` ao final | `20260627000002` |
| B3 | `update_player_in_camp` sem `p_player_name` | Novo param `p_player_name` com COALESCE | `20260627000002` |
| B4 | Re-convite ignorado silenciosamente | ON CONFLICT `DO UPDATE SET player_name, status` | `20260627000002` |
| B10 | `remove_player_from_camp` deixava fichas órfãs | `DELETE FROM fichas WHERE player_email = p_player_email AND is_npc = false` | `20260627000002` |

---

## 5. RISCOS DE ESCALABILIDADE E SEGURANÇA (abertos)

### S2 — `fetchAllCampanhas` com LIMIT 50 — truncamento silencioso

Mestre com >50 campanhas não vê as mais antigas. Sem paginação ou aviso na UI.

**Solução a prazo:** Paginação via `range(offset, limit)` com `keepPreviousData: true`. Curto prazo: subir LIMIT para 200.

---

### S3 — Edge Functions sem autenticação de chamador

`push-notify`, `send-invite` e outras Edge Functions aceitam chamadas de qualquer origem com a `ANON_KEY`. Um atacante com a chave pode invocar repetidamente.

**Solução:** Verificar `Authorization: Bearer {jwt}` nas Edge Functions e checar `auth.uid()` via `supabase.auth.getUser(token)`. Já feito em algumas — estender para todas.

---

### S4 — Bucket `avatares` público sem limpeza de URLs antigas

Avatares são públicos por URL direta. Arquivos antigos permanecem no storage após troca de avatar.

**Solução:** Deletar avatar anterior ao fazer upload de novo em `avatares.js`.

---

### S5 — `profiles` sem constraint de formato de email

`profiles.email NOT NULL` sem CHECK. Na prática, email vem de `auth.users` via trigger — baixo risco. Sem ação urgente.

---

## 6. RESUMO EXECUTIVO DE PRIORIDADES

### Abertos

| ID | Problema | Severidade | Esforço |
|----|----------|-----------|---------|
| G1 | `fetchPendingInvitesByEmail` sem filtro `expires_at` (verificar se já foi corrigido) | Alto | Trivial |
| S2 | `fetchAllCampanhas` LIMIT 50 — truncamento silencioso com >50 camps | Médio | Médio |
| S3 | Edge Functions sem auth de chamador | Médio | Médio |
| G12 | Verificar staleTime 30s vs 2min no código atual | Baixo | Trivial |
| G2 | Renomear `liberarFicha` → `aprovarFicha` (legibilidade) | Baixo | Trivial |
| S4 | Limpeza de avatares antigos no Storage | Baixo | Baixo |
| S5 | Constraint de email em `profiles` | Baixo | Trivial |

### Resolvidos (esta sessão)

G3 · G4 · G5 · G6 · G7 · G8 · G9 · G10 · G11 · RA-2 · RA-3 · S1 · B1 · B3 · B4 · B10 · B15
