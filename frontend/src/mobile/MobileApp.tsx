import { Navigate, Route, Routes } from 'react-router-dom'
import { WifiOff } from 'lucide-react'

import PwaUpdatePrompt from './components/PwaUpdatePrompt'
import { useOnlineStatus } from './hooks/useOnlineStatus'
import MobileInicio from './pages/MobileInicio'
import MobilePruebaApi from './pages/MobilePruebaApi'

import './mobile.css'

function MobileApp() {
  const online = useOnlineStatus()

  return (
    <div className="m-app">
      {!online && (
        <div className="m-offline-banner" role="status">
          <WifiOff size={18} aria-hidden="true" />
          <span>Sin internet · se muestra lo último guardado</span>
        </div>
      )}

      <Routes>
        <Route index element={<MobileInicio />} />
        <Route path="prueba" element={<MobilePruebaApi />} />
        <Route path="*" element={<Navigate to="/m" replace />} />
      </Routes>

      <PwaUpdatePrompt />
    </div>
  )
}

export default MobileApp