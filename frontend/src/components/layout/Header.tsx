import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent } from 'react'

import {
  Search,
  Bell,
  Sun,
  Moon,
  ChevronDown,
  UserRound,
  LogOut,
  CalendarDays,
  Check,
} from 'lucide-react'

import type { UserRole } from '../../config/permissions'
import './Header.css'

interface HeaderProps {
  theme?: 'light' | 'dark'
  onToggleTheme?: () => void
  userName?: string
  userRole?: UserRole
  onSearch?: (value: string) => void
  onLogout?: () => void
  onRoleChange?: (role: UserRole) => void
}

type OpenMenu = 'notifications' | 'profile' | null

const availableRoles: UserRole[] = [
  'Administrador',
  'Ingeniería',
  'Cajera',
]

function Header({
  theme,
  onToggleTheme,
  userName = 'Administrador',
  userRole = 'Administrador',
  onSearch,
  onLogout,
  onRoleChange,
}: HeaderProps) {
  const [internalTheme, setInternalTheme] = useState<'light' | 'dark'>(
    theme ?? 'light'
  )
  const [search, setSearch] = useState('')
  const [openMenu, setOpenMenu] = useState<OpenMenu>(null)
  const [showRoleOptions, setShowRoleOptions] = useState(false)
  const headerActionsRef = useRef<HTMLDivElement>(null)

  const currentTheme = theme ?? internalTheme

  useEffect(() => {
    if (theme) {
      setInternalTheme(theme)
      document.documentElement.setAttribute('data-theme', theme)
    }
  }, [theme])

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      const target = event.target as Node
      if (!headerActionsRef.current?.contains(target)) {
        setOpenMenu(null)
        setShowRoleOptions(false)
      }
    }

    const handleEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenMenu(null)
        setShowRoleOptions(false)
      }
    }

    document.addEventListener('mousedown', handleOutsideClick)
    document.addEventListener('keydown', handleEscape)

    return () => {
      document.removeEventListener('mousedown', handleOutsideClick)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [])

  const toggleTheme = () => {
    const nextTheme = currentTheme === 'light' ? 'dark' : 'light'

    if (!theme) setInternalTheme(nextTheme)
    document.documentElement.setAttribute('data-theme', nextTheme)
    onToggleTheme?.()
  }

  const handleSearch = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') onSearch?.(search.trim())
  }

  const toggleMenu = (menu: Exclude<OpenMenu, null>) => {
    setOpenMenu((current) => (current === menu ? null : menu))
    setShowRoleOptions(false)
  }

  const selectRole = (role: UserRole) => {
    onRoleChange?.(role)
    setShowRoleOptions(false)
    setOpenMenu(null)
  }

  const currentDate = new Intl.DateTimeFormat('es-CO', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date())

  return (
    <header className="header">
      <div className="header-left">
        <div className="header-mobile-brand">
          <span className="header-brand-icon">V</span>
          <span>VALERY POS</span>
        </div>

        <div className="header-date">
          <CalendarDays size={17} />
          <span>{currentDate}</span>
        </div>
      </div>

      <div className="header-search">
        <Search size={19} />
        <input
          type="search"
          placeholder="Buscar"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          onKeyDown={handleSearch}
          aria-label="Buscar en VALERY POS"
        />
        {search && (
          <button
            type="button"
            className="search-clear"
            onClick={() => {
              setSearch('')
              onSearch?.('')
            }}
            aria-label="Limpiar búsqueda"
          >
            ×
          </button>
        )}
      </div>

      <div className="header-actions" ref={headerActionsRef}>
        <button
          type="button"
          className="header-icon-button"
          onClick={toggleTheme}
          title={currentTheme === 'light' ? 'Modo oscuro' : 'Modo claro'}
          aria-label="Cambiar tema"
        >
          {currentTheme === 'light' ? <Moon size={19} /> : <Sun size={19} />}
        </button>

        {/* NOTIFICACIONES */}
        <div className="header-dropdown-container">
          <button
            type="button"
            className="header-icon-button notification-button"
            onClick={() => toggleMenu('notifications')}
            aria-label="Notificaciones"
            aria-expanded={openMenu === 'notifications'}
            aria-haspopup="true"
          >
            <Bell size={19} />
            <span className="notification-dot" />
          </button>

          {openMenu === 'notifications' && (
            <div className="header-dropdown notification-dropdown" role="dialog" aria-label="Notificaciones">
              <div className="dropdown-heading">
                <div>
                  <h3>Notificaciones</h3>
                  <span>Actividad reciente del sistema</span>
                </div>
                <span className="notification-heading-icon"><Bell size={17} /></span>
              </div>
              <div className="notification-empty">
                <span className="notification-empty-icon"><Bell size={21} /></span>
                <strong>Todo está al día</strong>
                <p>No tienes notificaciones nuevas.</p>
              </div>
            </div>
          )}
        </div>

        {/* PERFIL */}
        <div className="header-dropdown-container">
          <button
            type="button"
            className="header-profile"
            onClick={() => toggleMenu('profile')}
            aria-expanded={openMenu === 'profile'}
            aria-haspopup="true"
          >
            <div className="profile-avatar"><UserRound size={21} /></div>
            <div className="profile-information">
              <strong>{userName}</strong>
              <span>{userRole}</span>
            </div>
            <ChevronDown
              className={`profile-chevron ${openMenu === 'profile' ? 'is-open' : ''}`}
              size={16}
            />
          </button>

          {openMenu === 'profile' && (
            <div className="header-dropdown profile-dropdown" role="dialog" aria-label="Menú de perfil">
              <div className="profile-dropdown-info">
                <div className="profile-dropdown-avatar"><UserRound size={22} /></div>
                <div className="profile-dropdown-text">
                  <strong>{userName}</strong>
                  <span>{userRole}</span>
                </div>
              </div>

              {onRoleChange && (
                <div className="role-switcher">
                  <label>Cambiar perfil de prueba</label>
                  <div className="role-custom-select">
                    <button
                      type="button"
                      className="header-role-trigger"
                      onClick={() => setShowRoleOptions((current) => !current)}
                      aria-expanded={showRoleOptions}
                      aria-haspopup="listbox"
                    >
                      <span>{userRole}</span>
                      <ChevronDown className={showRoleOptions ? 'is-open' : ''} size={16} />
                    </button>

                    {showRoleOptions && (
                      <div className="header-role-options" role="listbox" aria-label="Seleccionar perfil">
                        {availableRoles.map((role) => (
                          <button
                            type="button"
                            role="option"
                            aria-selected={userRole === role}
                            className={`header-role-option ${userRole === role ? 'selected' : ''}`}
                            key={role}
                            onClick={() => selectRole(role)}
                          >
                            <span>{role}</span>
                            {userRole === role && <Check size={16} />}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <small>Selector temporal para desarrollo.</small>
                </div>
              )}

              {onLogout && (
                <button
                  type="button"
                  className="logout-button"
                  onClick={() => {
                    setOpenMenu(null)
                    onLogout()
                  }}
                >
                  <LogOut size={17} />
                  <span>Cerrar sesión</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  )
}

export default Header
