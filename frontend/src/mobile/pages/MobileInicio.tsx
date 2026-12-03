import { CheckCircle2, Smartphone, Wifi, WifiOff } from 'lucide-react'
import { useOnlineStatus } from '../hooks/useOnlineStatus'

function isInstalledApp() {
  const iosStandalone =
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  return window.matchMedia('(display-mode: standalone)').matches || iosStandalone
}

function MobileInicio() {
  const online = useOnlineStatus()
  const installed = isInstalledApp()

  return (
    <main className="m-page">
      <div className="m-card">
        <div className="m-logo" aria-hidden="true">V</div>
        <h1 className="m-title">VALERY POS</h1>
        <p className="m-subtitle">Aplicación administrativa</p>

        <ul className="m-status-list">
          <li className="m-status">
            {online ? (
              <Wifi size={20} aria-hidden="true" />
            ) : (
              <WifiOff size={20} aria-hidden="true" />
            )}
            <span>{online ? 'Con internet' : 'Sin internet'}</span>
          </li>
          <li className="m-status">
            <Smartphone size={20} aria-hidden="true" />
            <span>
              {installed ? 'Abierta como aplicación' : 'Abierta desde el navegador'}
            </span>
          </li>
          <li className="m-status">
            <CheckCircle2 size={20} aria-hidden="true" />
            <span>Etapa 1: base de la PWA lista</span>
          </li>
        </ul>
      </div>
    </main>
  )
}

export default MobileInicio