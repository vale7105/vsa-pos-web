
import type { ReactNode } from 'react'
import Sidebar from './Sidebar'
import Header from './Header'
import type { UserRole } from '../../config/permissions'
import './MainLayout.css'

interface MainLayoutProps {
  children: ReactNode
  theme?: 'light' | 'dark'
  onToggleTheme?: () => void
  userName?: string
  userRole?: UserRole
  onRoleChange?: (role: UserRole) => void
  onSearch?: (value: string) => void
  onLogout?: () => void
}

function MainLayout({
  children,
  theme = 'light',
  onToggleTheme,
  userName = 'Administrador',
  userRole = 'Administrador',
  onRoleChange,
  onSearch,
  onLogout,
}: MainLayoutProps) {
  return (
    <div className="main-layout">
      <Sidebar userRole={userRole} />

      <div className="main-layout-content">
        <Header
          theme={theme}
          onToggleTheme={onToggleTheme}
          userName={userName}
          userRole={userRole}
          onRoleChange={onRoleChange}
          onSearch={onSearch}
          onLogout={onLogout}
        />

        <main className="main-layout-body">
          {children}
        </main>
      </div>
    </div>
  )
}

export default MainLayout
