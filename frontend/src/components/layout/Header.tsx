
import { useEffect, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent } from 'react'
import { useNavigate } from 'react-router-dom'

import {
  Search,
  Bell,
  Sun,
  Moon,
  ChevronDown,
  UserRound,
  LogOut,
  CalendarDays,
  AlertTriangle,
  PackageX,
  Clock,
  ExternalLink,
  CheckCheck,
} from 'lucide-react'

import type { UserRole } from '../../config/permissions'
import { useSharedProducts } from '../../services/sharedProducts'
import './Header.css'

interface HeaderProps {
  theme?: 'light' | 'dark'
  onToggleTheme?: () => void
  userName?: string
  userUsername?: string
  userPhoto?: string
  userRole?: UserRole
  onSearch?: (value: string) => void
  onLogout?: () => void
}

type OpenMenu = 'notifications' | 'profile' | null

interface Product {
  id: number
  name: string
  barcode: string
  category?: string
  laboratory?: string
  brand?: string
  batch?: string
  stock?: number
  minimumStock?: number
  expiration?: string
}

type ProductAlert = {
  id: string
  productName: string
  module: 'Droguería' | 'Cosméticos'
  type: 'agotado' | 'stock-bajo' | 'vencido' | 'por-vencer'
  description: string
  priority: number
}

const EXPIRATION_WARNING_DAYS = 60
const READ_NOTIFICATIONS_STORAGE_KEY = 'valery-pos-read-notifications'

/*  1. LECTURA DE NOTIFICACIONES GUARDADAS */

function getStoredReadNotifications(): string[] {
  try {
    const saved = localStorage.getItem(READ_NOTIFICATIONS_STORAGE_KEY)

    if (!saved) return []

    const parsed = JSON.parse(saved)

    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

/*  2. CÁLCULO DE VENCIMIENTOS */

function getDaysUntilExpiration(value?: string) {
  if (!value) return null

  const expirationDate = new Date(`${value}T00:00:00`)

  if (Number.isNaN(expirationDate.getTime())) return null

  const today = new Date()
  today.setHours(0, 0, 0, 0)

  return Math.ceil(
    (expirationDate.getTime() - today.getTime()) / 86400000
  )
}

/*  3. GENERACIÓN DE ALERTAS */

function getProductAlerts(
  products: Product[],
  module: 'Droguería' | 'Cosméticos'
): ProductAlert[] {
  const alerts: ProductAlert[] = []

  products.forEach((product) => {
    const stock = Number(product.stock ?? 0)
    const minimumStock = Number(product.minimumStock ?? 0)

    if (stock <= 0) {
      alerts.push({
        id: `${module}-${product.id}-agotado`,
        productName: product.name,
        module,
        type: 'agotado',
        description: 'El producto no tiene existencias.',
        priority: 1,
      })
    } else if (stock <= minimumStock) {
      alerts.push({
        id: `${module}-${product.id}-stock-bajo`,
        productName: product.name,
        module,
        type: 'stock-bajo',
        description: `Quedan ${stock} unidades disponibles.`,
        priority: 3,
      })
    }

    const days = getDaysUntilExpiration(product.expiration)

    if (days !== null && days < 0) {
      alerts.push({
        id: `${module}-${product.id}-vencido`,
        productName: product.name,
        module,
        type: 'vencido',
        description: 'El producto tiene la fecha de vencimiento superada.',
        priority: 0,
      })
    } else if (days !== null && days <= EXPIRATION_WARNING_DAYS) {
      alerts.push({
        id: `${module}-${product.id}-por-vencer`,
        productName: product.name,
        module,
        type: 'por-vencer',
        description: `Vence en ${days} día${days === 1 ? '' : 's'}.`,
        priority: 2,
      })
    }
  })

  return alerts
}

/*  4. ETIQUETAS DE ALERTAS */

function getAlertLabel(type: ProductAlert['type']) {
  switch (type) {
    case 'agotado':
      return 'Producto agotado'
    case 'stock-bajo':
      return 'Stock bajo'
    case 'vencido':
      return 'Producto vencido'
    case 'por-vencer':
      return 'Próximo a vencer'
  }
}

/*  5. ICONOS DE ALERTAS */

function getAlertIcon(type: ProductAlert['type']) {
  switch (type) {
    case 'agotado':
      return <PackageX size={17} />
    case 'stock-bajo':
      return <PackageX size={17} />
    case 'vencido':
      return <AlertTriangle size={17} />
    case 'por-vencer':
      return <Clock size={17} />
  }
}

/*  6. COMPONENTE HEADER */

function Header({
  theme,
  onToggleTheme,
  userName,
  userUsername,
  userPhoto,
  userRole,
  onSearch,
  onLogout,
}: HeaderProps) {
  const [internalTheme, setInternalTheme] = useState<'light' | 'dark'>(
    theme ?? 'light'
  )

  const [search, setSearch] = useState('')
  const [openMenu, setOpenMenu] = useState<OpenMenu>(null)

  const [readNotificationIds, setReadNotificationIds] = useState<string[]>(
    getStoredReadNotifications
  )

  const headerActionsRef = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()

  const [drugProducts] = useSharedProducts<Product>(
    'drogueria',
    [],
    false
  )

  const [cosmeticProducts] = useSharedProducts<Product>(
    'cosmeticos',
    [],
    false
  )

  const currentTheme = theme ?? internalTheme

  /*  6.1. OBTENER TODAS LAS NOTIFICACIONES */

  const notifications = useMemo(() => {
    return [
      ...getProductAlerts(drugProducts, 'Droguería'),
      ...getProductAlerts(cosmeticProducts, 'Cosméticos'),
    ].sort((a, b) => a.priority - b.priority)
  }, [drugProducts, cosmeticProducts])

  /*  6.2. FILTRAR LAS NOTIFICACIONES NO LEÍDAS */

  const unreadNotifications = useMemo(() => {
    return notifications.filter(
      (notification) => !readNotificationIds.includes(notification.id)
    )
  }, [notifications, readNotificationIds])

  const notificationCount = unreadNotifications.length
  const totalNotificationCount = notifications.length

  /*  6.3. SINCRONIZAR NOTIFICACIONES ENTRE PESTAÑAS */

  useEffect(() => {
    const handleStorageChange = (event: StorageEvent) => {
      if (
        event.key !== READ_NOTIFICATIONS_STORAGE_KEY &&
        event.key !== null
      ) {
        return
      }

      setReadNotificationIds(getStoredReadNotifications())
    }

    window.addEventListener('storage', handleStorageChange)

    return () => {
      window.removeEventListener('storage', handleStorageChange)
    }
  }, [])

  /*  6.4. MARCAR UNA NOTIFICACIÓN COMO LEÍDA */

  const markNotificationAsRead = (notificationId: string) => {
    setReadNotificationIds((current) => {
      if (current.includes(notificationId)) return current

      const updated = [...current, notificationId]

      try {
        localStorage.setItem(
          READ_NOTIFICATIONS_STORAGE_KEY,
          JSON.stringify(updated)
        )
      } catch (error) {
        console.error('No fue posible guardar la notificación:', error)
      }

      return updated
    })
  }

  /*  6.5. MARCAR TODAS COMO LEÍDAS */

  const markAllNotificationsAsRead = () => {
    setReadNotificationIds((current) => {
      const updated = Array.from(
        new Set([
          ...current,
          ...unreadNotifications.map((notification) => notification.id),
        ])
      )

      try {
        localStorage.setItem(
          READ_NOTIFICATIONS_STORAGE_KEY,
          JSON.stringify(updated)
        )
      } catch (error) {
        console.error('No fue posible guardar las notificaciones:', error)
      }

      return updated
    })
  }

  /*  6.6. CONFIGURACIÓN DEL TEMA */

  useEffect(() => {
    if (theme) {
      setInternalTheme(theme)
      document.documentElement.setAttribute('data-theme', theme)
    }
  }, [theme])

  /*  6.7. CERRAR MENÚS */

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      const target = event.target as Node

      if (!headerActionsRef.current?.contains(target)) {
        setOpenMenu(null)
      }
    }

    const handleEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') setOpenMenu(null)
    }

    document.addEventListener('mousedown', handleOutsideClick)
    document.addEventListener('keydown', handleEscape)

    return () => {
      document.removeEventListener('mousedown', handleOutsideClick)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [])

  /*  6.8. CAMBIAR TEMA */

  const toggleTheme = () => {
    const nextTheme = currentTheme === 'light' ? 'dark' : 'light'

    if (!theme) setInternalTheme(nextTheme)

    document.documentElement.setAttribute('data-theme', nextTheme)
    onToggleTheme?.()
  }

  /*  6.9. BUSCADOR */

  const handleSearch = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      onSearch?.(search.trim())
    }
  }

  /*  6.10. MENÚS */

  const toggleMenu = (menu: Exclude<OpenMenu, null>) => {
    setOpenMenu((current) => current === menu ? null : menu)
  }

  /*  6.11. ABRIR ALERTAS */

  const openAlerts = () => {
    setOpenMenu(null)
    navigate('/alertas')
  }

  /*  6.12. LEER Y ABRIR UNA NOTIFICACIÓN */

  const handleNotificationClick = (notificationId: string) => {
    markNotificationAsRead(notificationId)
    openAlerts()
  }

  /*  6.13. FECHA ACTUAL */

  const currentDate = new Intl.DateTimeFormat('es-CO', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date())

  /*  6.14. DATOS DEL PERFIL */

  const displayName = userName || 'Perfil de usuario'
  const displayRole = userRole || 'Sin rol asignado'

  const profileAvatar = (
    <div className="profile-avatar">
      {userPhoto ? (
        <img src={userPhoto} alt={`Fotografía de ${displayName}`} />
      ) : (
        <UserRound size={21} />
      )}
    </div>
  )

  /*  7. INTERFAZ DEL HEADER */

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

      {/*  8. BUSCADOR */}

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
        {/*  9. CAMBIAR TEMA */}

        <button
          type="button"
          className="header-icon-button"
          onClick={toggleTheme}
          title={currentTheme === 'light' ? 'Modo oscuro' : 'Modo claro'}
          aria-label="Cambiar tema"
        >
          {currentTheme === 'light'
            ? <Moon size={19} />
            : <Sun size={19} />}
        </button>

        {/*  10. NOTIFICACIONES */}

        <div className="header-dropdown-container">
          <button
            type="button"
            className="header-icon-button notification-button"
            onClick={() => toggleMenu('notifications')}
            aria-label={`Notificaciones sin leer: ${notificationCount}`}
            aria-expanded={openMenu === 'notifications'}
            aria-haspopup="true"
          >
            <Bell size={19} />

            {notificationCount > 0 && (
              <span className="notification-dot">
                {notificationCount > 99 ? '99+' : notificationCount}
              </span>
            )}
          </button>

          {openMenu === 'notifications' && (
            <div
              className="header-dropdown notification-dropdown"
              role="dialog"
              aria-label="Notificaciones"
            >
              <div className="dropdown-heading">
                <div>
                  <h3>Notificaciones</h3>
                  <span>
                    {notificationCount === 0
                      ? 'No tienes notificaciones pendientes'
                      : `${notificationCount} sin leer`}
                  </span>
                </div>

                <span className="notification-heading-icon">
                  <Bell size={17} />
                </span>
              </div>

              {notificationCount === 0 ? (
                <div className="notification-empty">
                  <span className="notification-empty-icon">
                    <CheckCheck size={21} />
                  </span>

                  <strong>
                    {totalNotificationCount > 0
                      ? '¡Ya leíste todas!'
                      : 'Todo está al día'}
                  </strong>

                  <p>
                    {totalNotificationCount > 0
                      ? 'No tienes notificaciones pendientes de lectura.'
                      : 'No hay alertas de inventario en este momento.'}
                  </p>
                </div>
              ) : (
                <>
                  <div className="notification-list">
                    {unreadNotifications.slice(0, 6).map((notification) => (
                      <button
                        type="button"
                        className={`notification-item notification-${notification.type}`}
                        key={notification.id}
                        onClick={() =>
                          handleNotificationClick(notification.id)
                        }
                      >
                        <span className="notification-item-icon">
                          {getAlertIcon(notification.type)}
                        </span>

                        <span className="notification-item-content">
                          <strong>{notification.productName}</strong>
                          <span>{getAlertLabel(notification.type)}</span>
                          <small>
                            {notification.module} · {notification.description}
                          </small>
                        </span>
                      </button>
                    ))}
                  </div>

                  {notificationCount > 6 && (
                    <p className="notification-more">
                      Y {notificationCount - 6} alerta
                      {notificationCount - 6 === 1 ? '' : 's'} más.
                    </p>
                  )}

                  <button
                    type="button"
                    className="notification-view-all"
                    onClick={markAllNotificationsAsRead}
                  >
                    <CheckCheck size={16} />
                    Marcar todas como leídas
                  </button>

                  <button
                    type="button"
                    className="notification-view-all"
                    onClick={openAlerts}
                  >
                    Ver todas las alertas
                    <ExternalLink size={15} />
                  </button>
                </>
              )}
            </div>
          )}
        </div>

        {/*  11. PERFIL DEL USUARIO */}

        <div className="header-dropdown-container">
          <button
            type="button"
            className="header-profile"
            onClick={() => toggleMenu('profile')}
            aria-expanded={openMenu === 'profile'}
            aria-haspopup="true"
          >
            {profileAvatar}

            <div className="profile-information">
              <strong>{displayName}</strong>
              <span>{displayRole}</span>
            </div>

            <ChevronDown
              className={`profile-chevron ${openMenu === 'profile' ? 'is-open' : ''}`}
              size={16}
            />
          </button>

          {openMenu === 'profile' && (
            <div
              className="header-dropdown profile-dropdown"
              role="dialog"
              aria-label="Menú de perfil"
            >
              <div className="profile-dropdown-info">
                <div className="profile-dropdown-avatar">
                  {userPhoto ? (
                    <img
                      src={userPhoto}
                      alt={`Fotografía de ${displayName}`}
                    />
                  ) : (
                    <UserRound size={22} />
                  )}
                </div>

                <div className="profile-dropdown-text">
                  <strong>{displayName}</strong>
                  <span>{displayRole}</span>

                  {userUsername && (
                    <small>@{userUsername}</small>
                  )}
                </div>
              </div>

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
