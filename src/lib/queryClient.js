// ── React Query — QueryClient + Persister ─────────────────────────────────────
// Persiste o cache de queries no localStorage via sync persister.
// Chave: 'ligalatica-query-cache' — separada das outras chaves do app.
//
// Uso em main.jsx:
//   import { queryClient, persister } from './lib/queryClient.js'
//   <PersistQueryClientProvider client={queryClient} persistOptions={{ persister }}>
//
// Uso em qualquer componente/hook:
//   import { useQuery } from '@tanstack/react-query'
//   const { data } = useQuery({ queryKey: ['campanhas'], queryFn: fetchAllCampanhas })

import { QueryClient } from '@tanstack/react-query'
import { createSyncStoragePersister } from '@tanstack/query-sync-storage-persister'

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Dados ficam "frescos" por 30s — reduz janela de staleness em sessões colaborativas
      staleTime: 30 * 1000,
      // Cache mantido em memória por 10 minutos após ficar inativo
      gcTime: 10 * 60 * 1000,
      // Não re-fetcha ao focar a janela (evita ruído com o RT do Supabase)
      refetchOnWindowFocus: false,
      // Re-tenta 1x em caso de erro de rede
      retry: 1,
    },
  },
})

// Sync persister usando localStorage — sem deps extras (@tanstack/query-sync-storage-persister)
// Para IndexedDB real, trocar por createAsyncStoragePersister + idb-keyval.
export const persister = createSyncStoragePersister({
  storage: typeof window !== 'undefined' ? window.localStorage : null,
  key: 'ligalatica-query-cache',
  // Throttle de escrita para evitar muitos serializes em sequência rápida
  throttleTime: 1000,
})
