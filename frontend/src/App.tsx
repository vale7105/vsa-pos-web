
import { lazy, Suspense, useEffect, useState } from 'react'
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  Link,
  useNavigate,
} from 'react-router-dom'

import MainLayout from './components/layout/MainLayout'

import Dashboard from './pages/Dashboard/Dashboard'
import Drogueria from './pages/Drogueria/Drogueria'
import Inventario from './pages/Inventario/Inventario'
import Proveedores from './pages/Proveedores/Proveedores'
import RecepcionMercancia from './pages/RecepcionMercancia/RecepcionMercancia'
import Cosmeticos from './pages/Cosmeticos/Cosmeticos'
import Alertas from './pages/Alertas/Alertas'
import Configuracion from './pages/Configuracion/Configuracion'
import Reportes from './pages/Reportes/Reportes'
import Usuarios from './pages/Usuarios/Usuarios'
import Ventas from './pages/Ventas/Ventas'
import Caja from './pages/Caja/Caja'

import Login from './pages/auth/Login'
import Register from './pages/auth/Register'
import RecoverPassword from './pages/auth/RecoverPassword'

import {
  type UserRole,
  rolePermissions,
} from './config/permissions'

import {
  type AuthSession,
  getLocalSession,
  clearLocalSession,
} from './auth/localAuth'

import './App.css'

// PWA: la aplicación móvil se carga únicamente al entrar a /m.
const MobileApp = lazy(() => import('./mobile/MobileApp'))

/*  1. PÁGINA NO ENCONTRADA */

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

/*  2. CONTROL DE ACCESO */

function AccessDenied() {
  return <Navigate to="/dashboard" replace />
}

/*  3. CONTENIDO PRINCIPAL DE LA APLICACIÓN */

interface AppContentProps {
  theme: 'light' | 'dark'
  setTheme: React.Dispatch<React.SetStateAction<'light' | 'dark'>>
}

function AppContent({ theme, setTheme }: AppContentProps) {
  const navigate = useNavigate()

  /*  3.1. RECUPERAR SESIÓN LOCAL */

  const [session, setSession] = useState<AuthSession | null>(() => {
    return getLocalSession()
  })

  /*  3.2. PERMISOS DEL USUARIO */

  const userRole: UserRole | null = session?.role ?? null

  const permissions = userRole
    ? rolePermissions[userRole]
    : null

  /*  3.3. CAMBIAR TEMA */

  const handleToggleTheme = () => {
    setTheme((current) =>
      current === 'light' ? 'dark' : 'light'
    )
  }

  /*  3.4. INICIAR SESIÓN */

  const handleLogin = (newSession: AuthSession) => {
    setSession(newSession)
    navigate('/dashboard', { replace: true })
  }

  /*  3.5. REGISTRAR CUENTA */

  const handleRegister = (newSession: AuthSession) => {
    setSession(newSession)
    navigate('/dashboard', { replace: true })
  }

  /*  3.6. CERRAR SESIÓN */

  const handleLogout = () => {
    clearLocalSession()
    setSession(null)
    navigate('/login', { replace: true })
  }

  /*  4. RUTAS DE AUTENTICACIÓN */

  return (
    <Routes>

      {/*  4.1. INICIO DE SESIÓN */}

      <Route
        path="/login"
        element={
          session ? (
            <Navigate to="/dashboard" replace />
          ) : (
            <Login
              theme={theme}
              onToggleTheme={handleToggleTheme}
              onLogin={handleLogin}
            />
          )
        }
      />

      {/*  4.2. REGISTRO */}

      <Route
        path="/registro"
        element={
          session ? (
            <Navigate to="/dashboard" replace />
          ) : (
            <Register
              theme={theme}
              onToggleTheme={handleToggleTheme}
              onRegister={handleRegister}
            />
          )
        }
      />

      {/*  4.3. RECUPERAR CONTRASEÑA */}

      <Route
        path="/recuperar-contrasena"
        element={
          session ? (
            <Navigate to="/dashboard" replace />
          ) : (
            <RecoverPassword
              theme={theme}
              onToggleTheme={handleToggleTheme}
            />
          )
        }
      />

      {/*  5. PWA MÓVIL ADMINISTRATIVA */}

      <Route
        path="/m/*"
        element={
          !session ? (
            <Navigate to="/login" replace />
          ) : session.role !== 'Administrador' ? (
            <Navigate to="/dashboard" replace />
          ) : (
            <Suspense fallback={null}>
              <MobileApp />
            </Suspense>
          )
        }
      />

      {/*  6. APLICACIÓN DE ESCRITORIO PROTEGIDA */}

      <Route
        path="*"
        element={
          !session || !permissions || !userRole ? (
            <Navigate to="/login" replace />
          ) : (
            <MainLayout
              theme={theme}
              onToggleTheme={handleToggleTheme}
              userName={session.fullName}
              userUsername={session.username}
              userRole={userRole}
              onLogout={handleLogout}
            >
              <Routes>

                {/*  6.1. INICIO */}

                <Route
                  path="/"
                  element={
                    <Navigate to="/dashboard" replace />
                  }
                />

                {/*  6.2. DASHBOARD */}

                <Route
                  path="/dashboard"
                  element={
                    permissions.dashboard
                      ? <Dashboard />
                      : <AccessDenied />
                  }
                />

                {/*  6.3. DROGUERÍA */}

                <Route
                  path="/drogueria"
                  element={
                    permissions.drogueria
                      ? <Drogueria />
                      : <AccessDenied />
                  }
                />

                {/*  6.4. COSMÉTICOS */}

                <Route
                  path="/cosmeticos"
                  element={
                    permissions.cosmeticos
                      ? <Cosmeticos />
                      : <AccessDenied />
                  }
                />

                {/*  6.5. VENTAS */}

                <Route
                  path="/ventas"
                  element={
                    permissions.ventas
                      ? <Ventas />
                      : <AccessDenied />
                  }
                />

                {/*  6.6. CAJA */}

                <Route
                  path="/caja"
                  element={
                    permissions.caja
                      ? <Caja />
                      : <AccessDenied />
                  }
                />

                {/*  6.7. INVENTARIO */}

                <Route
                  path="/inventario"
                  element={
                    permissions.inventario
                      ? <Inventario userRole={userRole} />
                      : <AccessDenied />
                  }
                />

                {/*  6.8. RECEPCIÓN DE MERCANCÍA */}

                <Route
                  path="/recepcion-mercancia"
                  element={
                    permissions.recepcionMercancia
                      ? <RecepcionMercancia />
                      : <AccessDenied />
                  }
                />

                {/*  6.9. PROVEEDORES */}

                <Route
                  path="/proveedores"
                  element={
                    permissions.proveedores
                      ? <Proveedores />
                      : <AccessDenied />
                  }
                />

                {/*  6.10. REPORTES */}

                <Route
                  path="/reportes"
                  element={
                    permissions.reportes
                      ? <Reportes />
                      : <AccessDenied />
                  }
                />

                {/*  6.11. ALERTAS */}

                <Route
                  path="/alertas"
                  element={
                    permissions.alertas
                      ? <Alertas />
                      : <AccessDenied />
                  }
                />

                {/*  6.12. CLIENTES */}

                <Route
                  path="/usuarios"
                  element={
                    permissions.usuarios
                      ? <Usuarios />
                      : <AccessDenied />
                  }
                />

                {/*  6.13. CONFIGURACIÓN */}

                <Route
                  path="/configuracion"
                  element={
                    permissions.configuracion
                      ? <Configuracion />
                      : <AccessDenied />
                  }
                />

                {/*  6.14. RUTA NO ENCONTRADA */}

                <Route
                  path="*"
                  element={<NotFoundPage />}
                />

              </Routes>
            </MainLayout>
          )
        }
      />

    </Routes>
  )
}

/*  7. APLICACIÓN PRINCIPAL */

function App() {

  /*  7.1. CONFIGURACIÓN DEL TEMA */

  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const savedTheme = localStorage.getItem('valery-pos-theme')

    return savedTheme === 'dark' ? 'dark' : 'light'
  })

  /*  7.2. GUARDAR TEMA */

  useEffect(() => {
    localStorage.setItem('valery-pos-theme', theme)
    document.documentElement.setAttribute('data-theme', theme)
  }, [theme])

  /*  7.3. ESCUCHAR CAMBIOS DE TEMA */

  useEffect(() => {
    const handleThemeChange = (event: Event) => {
      const customEvent = event as CustomEvent<'light' | 'dark'>

      setTheme(customEvent.detail)
    }

    window.addEventListener(
      'valery-pos-theme-change',
      handleThemeChange
    )

    return () => {
      window.removeEventListener(
        'valery-pos-theme-change',
        handleThemeChange
      )
    }
  }, [])

  /*  8. ESTRUCTURA DE NAVEGACIÓN */

  return (
    <BrowserRouter>
      <AppContent
        theme={theme}
        setTheme={setTheme}
      />
    </BrowserRouter>
  )
}

export default App
