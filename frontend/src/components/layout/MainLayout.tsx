
import type { ReactNode } from 'react'

import Sidebar from './Sidebar'
import Header from './Header'

import type { UserRole } from '../../config/permissions'

import './MainLayout.css'

/*  1. PROPIEDADES DEL LAYOUT */

interface MainLayoutProps {
  children: ReactNode

  theme?: 'light' | 'dark'
  onToggleTheme?: () => void

  // Datos del usuario autenticado
  userName?: string
  userUsername?: string
  userPhoto?: string
  userRole?: UserRole

  // Acciones
  onSearch?: (value: string) => void
  onLogout?: () => void
}

/*  2. ESTRUCTURA PRINCIPAL */

function MainLayout({
  children,
  theme = 'light',
  onToggleTheme,

  userName,
  userUsername,
  userPhoto,
  userRole = 'Administrador',

  onSearch,
  onLogout,
}: MainLayoutProps) {
  return (
    <div className="main-layout">
      {/*  2.1. BARRA LATERAL */}

      <Sidebar userRole={userRole} />

      <div className="main-layout-content">
        {/*  2.2. ENCABEZADO */}

        <Header
          theme={theme}
          onToggleTheme={onToggleTheme}
          userName={userName}
          userUsername={userUsername}
          userPhoto={userPhoto}
          userRole={userRole}
          onSearch={onSearch}
          onLogout={onLogout}
        />

        {/*  2.3. CONTENIDO DE LAS PÁGINAS */}

        <main className="main-layout-body">
          {children}
        </main>
      </div>
    </div>
  )
}

export default MainLayout
