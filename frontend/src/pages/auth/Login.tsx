
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  Store,
  ShoppingCart,
  Users,
  ChartNoAxesCombined,
  LockKeyhole,
  Mail,
  Eye,
  EyeOff,
  Moon,
  Sun,
  ShieldCheck,
  Settings,
  ArrowRight,
  Info,
  CheckCircle2,
} from 'lucide-react'

import {
  loginLocalUser,
  saveLocalSession,
  type AuthSession,
} from '../../auth/localAuth'

import type { UserRole } from '../../config/permissions'

import './Auth.css'

interface LoginProps {
  theme: 'light' | 'dark'
  onToggleTheme: () => void
  onLogin: (session: AuthSession) => void
}

function Login({ theme, onToggleTheme, onLogin }: LoginProps) {
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [rememberMe, setRememberMe] = useState(true)
  const [selectedRole, setSelectedRole] = useState<UserRole | ''>('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleRoleSelection = (role: UserRole) => {
    setSelectedRole(role)
    setError('')
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')

    if (!identifier.trim() || !password) {
      setError('Ingresa tu usuario y contraseña.')
      return
    }

    if (!selectedRole) {
      setError('Selecciona tu perfil de acceso para continuar.')
      return
    }

    try {
      setLoading(true)

      const session = await loginLocalUser(identifier, password)

      if (session.role !== selectedRole) {
        setError(
          'El perfil seleccionado no corresponde a esta cuenta. Verifica tu perfil e inténtalo nuevamente.'
        )
        return
      }

      saveLocalSession(session)
      onLogin(session)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No fue posible iniciar sesión.'
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className={`auth-page ${theme === 'dark' ? 'auth-dark' : 'auth-light'}`}>

      {/*  1. PANEL DE IDENTIDAD */}

      <section className="auth-brand-panel">
        <div className="auth-brand-decoration auth-decoration-one" />
        <div className="auth-brand-decoration auth-decoration-two" />
        <div className="auth-brand-decoration auth-decoration-three" />

        <div className="auth-brand-content">

          <div className="auth-brand-icon">
            <Store size={25} />
          </div>

          <div className="auth-brand-heading">
            <span>Droguería & Colmena</span>
            <h1>VALERY POS</h1>
            <p>
              Salud, bienestar y belleza
              <br />
              en un solo lugar.
            </p>
          </div>

          <div className="auth-features-card">
            <h3>Droguería + Cosméticos</h3>

            <div className="auth-feature">
              <span className="auth-feature-icon">
                <ShoppingCart size={18} />
              </span>
              <span>Ventas · Inventario · FEFO</span>
            </div>

            <div className="auth-feature">
              <span className="auth-feature-icon">
                <Users size={18} />
              </span>
              <span>Clientes · Caja · Reportes</span>
            </div>

            <div className="auth-feature">
              <span className="auth-feature-icon">
                <ChartNoAxesCombined size={18} />
              </span>
              <span>Proyección de demanda</span>
            </div>
          </div>

        </div>

        <footer className="auth-brand-footer">
          © 2026 Valery POS · Gestión inteligente
        </footer>
      </section>

      {/*  2. PANEL DEL FORMULARIO */}

      <section className="auth-form-panel">

        <button
          type="button"
          className="auth-theme-button"
          onClick={onToggleTheme}
        >
          {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
          {theme === 'dark' ? 'Modo claro' : 'Modo oscuro'}
        </button>

        <div className="auth-card">

          <header className="auth-card-header">
            <h2>Iniciar sesión</h2>
            <p>Ingresa con tu usuario o correo para continuar.</p>
          </header>

          <form onSubmit={handleSubmit}>

            {/*  3. CAMPO DE USUARIO */}

            <div className="auth-field">
              <label htmlFor="login-identifier">
                Usuario o correo
              </label>

              <div className="auth-input-wrapper">
                <Mail size={17} />

                <input
                  id="login-identifier"
                  type="text"
                  placeholder="Ingresa tu usuario o correo"
                  value={identifier}
                  onChange={(event) => setIdentifier(event.target.value)}
                  autoComplete="username"
                  required
                />
              </div>
            </div>

            {/*  4. CAMPO DE CONTRASEÑA */}

            <div className="auth-field">
              <label htmlFor="login-password">
                Contraseña
              </label>

              <div className="auth-input-wrapper">
                <LockKeyhole size={17} />

                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Ingresa tu contraseña"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  autoComplete="current-password"
                  required
                />

                <button
                  type="button"
                  className="auth-password-toggle"
                  onClick={() => setShowPassword((current) => !current)}
                  aria-label={
                    showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'
                  }
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            {/*  5. SELECCIÓN DEL PERFIL DE ACCESO */}

            <div className="auth-field">
              <label>Selecciona tu perfil de acceso</label>

              <div className="auth-roles">

                <button
                  type="button"
                  className={`auth-role-card auth-role-selectable ${
                    selectedRole === 'Administrador' ? 'auth-role-selected' : ''
                  }`}
                  onClick={() => handleRoleSelection('Administrador')}
                  aria-pressed={selectedRole === 'Administrador'}
                  disabled={loading}
                  style={{
                    cursor: loading ? 'not-allowed' : 'pointer',
                    border: selectedRole === 'Administrador'
                      ? '2px solid var(--auth-primary, #7655d6)'
                      : undefined,
                    background: selectedRole === 'Administrador'
                      ? 'var(--auth-role-selected-bg, rgba(118, 85, 214, 0.12))'
                      : undefined,
                    position: 'relative',
                  }}
                >
                  {selectedRole === 'Administrador' && (
                    <CheckCircle2
                      size={17}
                      className="auth-role-check"
                    />
                  )}

                  <span className="auth-role-icon">
                    <ShieldCheck size={18} />
                  </span>
                  <strong>Administradora</strong>
                  <small>Acceso completo</small>
                </button>

                <button
                  type="button"
                  className={`auth-role-card auth-role-selectable ${
                    selectedRole === 'Ingeniería' ? 'auth-role-selected' : ''
                  }`}
                  onClick={() => handleRoleSelection('Ingeniería')}
                  aria-pressed={selectedRole === 'Ingeniería'}
                  disabled={loading}
                  style={{
                    cursor: loading ? 'not-allowed' : 'pointer',
                    border: selectedRole === 'Ingeniería'
                      ? '2px solid var(--auth-primary, #7655d6)'
                      : undefined,
                    background: selectedRole === 'Ingeniería'
                      ? 'var(--auth-role-selected-bg, rgba(118, 85, 214, 0.12))'
                      : undefined,
                    position: 'relative',
                  }}
                >
                  {selectedRole === 'Ingeniería' && (
                    <CheckCircle2
                      size={17}
                      className="auth-role-check"
                    />
                  )}

                  <span className="auth-role-icon">
                    <Settings size={18} />
                  </span>
                  <strong>Ingeniero</strong>
                  <small>Administración y supervisión</small>
                </button>

                <button
                  type="button"
                  className={`auth-role-card auth-role-selectable ${
                    selectedRole === 'Cajera' ? 'auth-role-selected' : ''
                  }`}
                  onClick={() => handleRoleSelection('Cajera')}
                  aria-pressed={selectedRole === 'Cajera'}
                  disabled={loading}
                  style={{
                    cursor: loading ? 'not-allowed' : 'pointer',
                    border: selectedRole === 'Cajera'
                      ? '2px solid var(--auth-primary, #7655d6)'
                      : undefined,
                    background: selectedRole === 'Cajera'
                      ? 'var(--auth-role-selected-bg, rgba(118, 85, 214, 0.12))'
                      : undefined,
                    position: 'relative',
                  }}
                >
                  {selectedRole === 'Cajera' && (
                    <CheckCircle2
                      size={17}
                      className="auth-role-check"
                    />
                  )}

                  <span className="auth-role-icon">
                    <ShoppingCart size={18} />
                  </span>
                  <strong>Cajera</strong>
                  <small>Ventas y caja autorizadas</small>
                </button>

              </div>

              {selectedRole && (
                <p className="auth-role-hint">
                  Perfil seleccionado: <strong>{selectedRole}</strong>
                </p>
              )}
            </div>

            {/*  6. OPCIONES DE ACCESO */}

            <div className="auth-options">
              <label className="auth-remember">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(event) => setRememberMe(event.target.checked)}
                />
                <span>Recordarme</span>
              </label>

              <Link to="/recuperar-contrasena">
                ¿Olvidaste tu contraseña?
              </Link>
            </div>

            {/*  7. MENSAJES DE VALIDACIÓN */}

            {error && (
              <div className="auth-error" role="alert">
                {error}
              </div>
            )}

            {/*  8. BOTÓN DE INGRESO */}

            <button
              type="submit"
              className="auth-submit-button"
              disabled={loading}
            >
              {loading ? 'Ingresando...' : 'Ingresar al sistema'}
              {!loading && <ArrowRight size={18} />}
            </button>

            {/*  9. INFORMACIÓN DEL PROTOTIPO */}

            <div className="auth-information">
              <Info size={17} />
              <p>
                Prototipo de acceso local. Los permisos se asignan
                según el perfil registrado. La autenticación definitiva
                se conectará con Supabase.
              </p>
            </div>

          </form>

          {/*  10. REGISTRO DE USUARIOS */}

          <div className="auth-register-link">
            ¿No tienes una cuenta?
            <Link to="/registro">Crear usuario</Link>
          </div>

          {/*  11. PIE DEL FORMULARIO */}

          <div className="auth-card-footer">
            <Link to="/recuperar-contrasena">
              Recuperar acceso
            </Link>
            <span>¿Necesitas ayuda? Contacta al administrador</span>
          </div>

          <div className="auth-version">
            Versión 1.0 · Droguería & Colmena Valery · Cali
          </div>

        </div>
      </section>
    </main>
  )
}

export default Login
