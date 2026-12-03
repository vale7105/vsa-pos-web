
import { NavLink } from 'react-router-dom'
import './Sidebar.css'

import {
  LayoutDashboard,
  Pill,
  Sparkles,
  ShoppingCart,
  Wallet,
  Package,
  Truck,
  PackageCheck,
  Bell,
  BarChart3,
  Users,
  Settings,
  Store,
  LockKeyhole,
} from 'lucide-react'

import type { UserRole } from '../../config/permissions'
import { rolePermissions } from '../../config/permissions'

interface SidebarProps {
  userRole: UserRole
}

const menuGroups = [
  {
    title: 'PRINCIPAL',
    items: [
      {
        name: 'Dashboard',
        path: '/dashboard',
        icon: LayoutDashboard,
        permission: 'dashboard',
      },
    ],
  },
  {
    title: 'OPERACIONES',
    items: [
      {
        name: 'Droguería',
        path: '/drogueria',
        icon: Pill,
        permission: 'drogueria',
      },
      {
        name: 'Cosméticos ',
        path: '/cosmeticos',
        icon: Sparkles,
        permission: 'cosmeticos',
      },
      {
        name: 'Ventas',
        path: '/ventas',
        icon: ShoppingCart,
        permission: 'ventas',
      },
      {
        name: 'Caja',
        path: '/caja',
        icon: Wallet,
        permission: 'caja',
      },
      {
        name: 'Inventario',
        path: '/inventario',
        icon: Package,
        permission: 'inventario',
      },
      {
        name: 'Proveedores',
        path: '/proveedores',
        icon: Truck,
        permission: 'proveedores',
      },
      {
        name: 'Recepción de mercancía',
        path: '/recepcion-mercancia',
        icon: PackageCheck,
        permission: 'recepcionMercancia',
      },
    ],
  },
  {
    title: 'GESTIÓN',
    items: [
      {
        name: 'Reportes',
        path: '/reportes',
        icon: BarChart3,
        permission: 'reportes',
      },
      {
        name: 'Alertas',
        path: '/alertas',
        icon: Bell,
        permission: 'alertas',
      },
      {
        name: 'Usuarios',
        path: '/usuarios',
        icon: Users,
        permission: 'usuarios',
      },
      {
        name: 'Configuración',
        path: '/configuracion',
        icon: Settings,
        permission: 'configuracion',
      },
    ],
  },
] as const

function Sidebar({ userRole }: SidebarProps) {
  const permissions = rolePermissions[userRole]

  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <div className="brand-icon">
          <Store size={25} />
        </div>

        <div>
          <h2>VALERY POS</h2>
          <span>Sistema de gestión</span>
        </div>
      </div>

      <nav className="sidebar-nav">
        {menuGroups.map((group) => (
          <div className="menu-group" key={group.title}>
            <span className="menu-title">{group.title}</span>

            {group.items.map((item) => {
              const Icon = item.icon
              const hasAccess = permissions[item.permission]

              if (!hasAccess) {
                return (
                  <div
                    key={item.path}
                    className="menu-link menu-link-disabled"
                    aria-disabled="true"
                  >
                    <Icon size={19} strokeWidth={1.8} />

                    <span>{item.name}</span>

                    <LockKeyhole
                      className="menu-lock-icon"
                      size={14}
                    />
                  </div>
                )
              }

              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  end
                  className={({ isActive }) =>
                    `menu-link ${isActive ? 'active' : ''}`
                  }
                >
                  <Icon size={19} strokeWidth={1.8} />
                  <span>{item.name}</span>
                </NavLink>
              )
            })}
          </div>
        ))}
      </nav>

      <div className="sidebar-footer">
        <span>VALERY POS</span>
        <small>Gestión inteligente</small>
      </div>
    </aside>
  )
}

export default Sidebar
