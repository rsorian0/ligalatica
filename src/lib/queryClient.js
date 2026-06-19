import { QueryClient } from '@tanstack/react-query'
import { createSyncStoragePersister } from '@tanstack/query-sync-storage-persister'
import { persistQueryClient } from '@tanstack/react-query-persist-client'

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Dados considerados "frescos" por 5 minutos
      staleTime: 5 * 60 * 1000,
      // Cache mantido por 24h offline
      gcTime: 24 * 60 * 60 * 1000,
      // Retentar 1x em caso de falha de rede
      retry: 1,
      retryDelay: 2000,
    },
  },
})

// Persister usando localStorage (IndexedDB via idb-keyval pode ser adicionado depois)
// Por ora, localStorage é suficiente para o MVP
const localStoragePersister = createSyncStoragePersister({
  storage: typeof window !== 'undefined' ? window.localStorage : undefined,
  key: 'LIGALATICA_QUERY_CACHE',
  throttleTime: 1000,
})

persistQueryClient({
  queryClient,
  persister: localStoragePersister,
  maxAge: 24 * 60 * 60 * 1000, // 24h
})
