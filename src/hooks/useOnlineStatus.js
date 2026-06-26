// ── useOnlineStatus ──────────────────────────────────────────────────────────
// Detecta online/offline via navigator.onLine + eventos de rede.
// Ao reconectar:
//   1. Avisa o Service Worker para invalidar o cache da API (dados frescos).
//   2. Exibe toast informativo.
// Ao perder conexão:
//   1. Exibe toast de aviso (dados em cache disponíveis via SW).

import { useEffect, useState, useRef } from 'react'
import { showToast } from '../components/ui/Toast.jsx'

/** Envia mensagem ao SW para forçar invalidação do cache da API */
function invalidateSWApiCache() {
  if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
    navigator.serviceWorker.controller.postMessage({ type: 'INVALIDATE_API_CACHE' })
  }
}

/**
 * Retorna `true` se online, `false` se offline.
 * Aceita `onReconnect` — callback chamado quando o app volta a ter rede.
 */
export function useOnlineStatus({ onReconnect } = {}) {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  )
  // Evita toast/callbacks no mount inicial
  const didMount = useRef(false)

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true)
      if (didMount.current) {
        invalidateSWApiCache()
        onReconnect?.()
        showToast('Conexão restaurada', 'success')
      }
    }
    const handleOffline = () => {
      setIsOnline(false)
      if (didMount.current) {
        showToast('Você está offline — dados em cache disponíveis', 'warning')
      }
    }

    window.addEventListener('online',  handleOnline)
    window.addEventListener('offline', handleOffline)
    didMount.current = true

    return () => {
      window.removeEventListener('online',  handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [onReconnect])

  return isOnline
}
