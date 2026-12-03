import { useEffect, useRef, useState } from 'react'
import { CheckCircle2, RefreshCw } from 'lucide-react'
import { registerSW } from 'virtual:pwa-register'

function PwaUpdatePrompt() {
  const [needRefresh, setNeedRefresh] = useState(false)
  const [offlineReady, setOfflineReady] = useState(false)
  const updateRef = useRef<((reloadPage?: boolean) => Promise<void>) | null>(null)

  useEffect(() => {
    updateRef.current = registerSW({
      immediate: true,
      onNeedRefresh() {
        setNeedRefresh(true)
      },
      onOfflineReady() {
        setOfflineReady(true)
      },
    })
  }, [])

  if (!needRefresh && !offlineReady) return null

  return (
    <div className="m-toast" role="status" aria-live="polite">
      {needRefresh ? (
        <>
          <p className="m-toast-text">Hay una nueva versión de la aplicación.</p>
          <div className="m-toast-actions">
            <button
              type="button"
              className="m-btn m-btn-primary"
              onClick={() => void updateRef.current?.(true)}
            >
              <RefreshCw size={18} aria-hidden="true" />
              <span>Actualizar</span>
            </button>
            <button
              type="button"
              className="m-btn m-btn-ghost"
              onClick={() => setNeedRefresh(false)}
            >
              <span>Más tarde</span>
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="m-toast-text">
            Lista: ya puedes consultar lo último guardado sin internet.
          </p>
          <div className="m-toast-actions">
            <button
              type="button"
              className="m-btn m-btn-primary"
              onClick={() => setOfflineReady(false)}
            >
              <CheckCircle2 size={18} aria-hidden="true" />
              <span>Entendido</span>
            </button>
          </div>
        </>
      )}
    </div>
  )
}

export default PwaUpdatePrompt