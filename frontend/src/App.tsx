
import { useEffect, useState } from 'react'
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  Link,
} from 'react-router-dom'

import MainLayout from './components/layout/MainLayout'

import Dashboard from './pages/Dashboard/Dashboard'
import Drogueria from './pages/Drogueria/Drogueria'
import Inventario from './pages/Inventario/Inventario'
import Proveedores from './pages/Proveedores/Proveedores'
import RecepcionMercancia from './pages/RecepcionMercancia/RecepcionMercancia'
import Cosmeticos from './pages/Cosmeticos/Cosmeticos'

import {
  type UserRole,
  rolePermissions,
} from './config/permissions'

import './App.css'

const roleProfiles: Record<
  UserRole,
  { name: string; role: UserRole }
> = {
  Administrador: {
    name: 'Administrador',
    role: 'Administrador',
  },
  Ingeniería: {
    name: 'Ingeniería',
    role: 'Ingeniería',
  },
  Cajera: {
    name: 'Cajera',
    role: 'Cajera',
  },
}

function ModulePlaceholder({ title }: { title: string }) {
  return (
    <div className="module-placeholder">
      <h1>{title}</h1>
      <p>Aquí construiremos el módulo de {title}.</p>
    </div>
  )
}

function NotFoundPage() {
  return (
    <div style={{ textAlign: 'center', padding: '60px 20px' }}>
      <h1 style={{ fontSize: '64px', margin: 0 }}>404</h1>
      <h2>Página no encontrada</h2>
      <p>La página que buscas no existe o no está disponible.</p>

      <Link to="/dashboard" className="btn-primary">
        Volver al Dashboard
      </Link>
    </div>
  )
}

function AccessDenied() {
  return <Navigate to="/dashboard" replace />
}

function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const savedTheme = localStorage.getItem('valery-pos-theme')
    return savedTheme === 'dark' ? 'dark' : 'light'
  })
  
  const [userRole, setUserRole] =
    useState<UserRole>('Administrador')

  const currentUser = roleProfiles[userRole]
  const permissions = rolePermissions[userRole]

  useEffect(() => {
    localStorage.setItem('valery-pos-theme', theme)
    document.documentElement.setAttribute('data-theme', theme)
  }, [theme])

  const handleToggleTheme = () => {
    setTheme((current) =>
      current === 'light' ? 'dark' : 'light',
    )
  }

  const handleRoleChange = (role: string) => {
    if (role in roleProfiles) {
      setUserRole(role as UserRole)
    }
  }

  return (
    <BrowserRouter>
      <MainLayout
        theme={theme}
        onToggleTheme={handleToggleTheme}
        userName={currentUser.name}
        userRole={currentUser.role}
        onRoleChange={handleRoleChange}
      >
        <Routes>
          <Route
            path="/"
            element={<Navigate to="/dashboard" replace />}
          />

          <Route
            path="/dashboard"
            element={
              permissions.dashboard
                ? <Dashboard />
                : <AccessDenied />
            }
          />

          {/* MÓDULO DROGUERÍA */}
          <Route
            path="/drogueria"
            element={
              permissions.drogueria
                ? <Drogueria />
                : <AccessDenied />
            }
          />

          <Route
            path="/cosmeticos"
            element={
              permissions.cosmeticos
                ? <Cosmeticos />
                : <AccessDenied />
            }
          />

          <Route
            path="/ventas"
            element={
              permissions.ventas
                ? <ModulePlaceholder title="Ventas" />
                : <AccessDenied />
            }
          />

          <Route
            path="/caja"
            element={
              permissions.caja
                ? <ModulePlaceholder title="Caja" />
                : <AccessDenied />
            }
          />

          <Route
            path="/inventario"
            element={
              permissions.inventario
                ? <Inventario userRole={userRole} />
                : <AccessDenied />
            }
          />

          {/* RECEPCIÓN DE MERCANCÍA */}
          <Route
            path="/recepcion-mercancia"
            element={
              permissions.recepcionMercancia
                ? <RecepcionMercancia />
                : <AccessDenied />
            }
          />

          <Route
            path="/proveedores"
            element={
              permissions.proveedores
                ? <Proveedores />
                : <AccessDenied />
            }
          />

          <Route
            path="/reportes"
            element={
              permissions.reportes
                ? <ModulePlaceholder title="Reportes" />
                : <AccessDenied />
            }
          />

          <Route
            path="/alertas"
            element={
              permissions.alertas
                ? <ModulePlaceholder title="Alertas" />
                : <AccessDenied />
            }
          />

          <Route
            path="/usuarios"
            element={
              permissions.usuarios
                ? <ModulePlaceholder title="Usuarios" />
                : <AccessDenied />
            }
          />

          <Route
            path="/configuracion"
            element={
              permissions.configuracion
                ? <ModulePlaceholder title="Configuración" />
                : <AccessDenied />
            }
          />

          <Route
            path="*"
            element={<NotFoundPage />}
          />
        </Routes>
      </MainLayout>
    </BrowserRouter>
  )
}

export default App
