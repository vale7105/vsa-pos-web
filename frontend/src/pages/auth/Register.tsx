
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  Store,
  User,
  Mail,
  LockKeyhole,
  Eye,
  EyeOff,
  ArrowRight,
  ShieldCheck,
  Moon,
  Sun,
} from 'lucide-react'

import {
  registerLocalUser,
  saveLocalSession,
  type AuthSession,
} from '../../auth/localAuth'

interface RegisterProps {
  theme: 'light' | 'dark'
  onToggleTheme: () => void
  onRegister: (session: AuthSession) => void
}

function Register({
  theme,
  onToggleTheme,
  onRegister,
}: RegisterProps) {
  const [fullName, setFullName] = useState('')
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [acceptedTerms, setAcceptedTerms] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')

    if (
      !fullName.trim() ||
      !username.trim() ||
      !email.trim() ||
      !password ||
      !confirmPassword
    ) {
      setError('Completa todos los campos obligatorios.')
      return
    }

    if (password !== confirmPassword) {
      setError('Las contraseñas no coinciden.')
      return
    }

    if (!acceptedTerms) {
      setError('Debes aceptar las condiciones para continuar.')
      return
    }

    try {
      setLoading(true)

      const session = await registerLocalUser({
        fullName,
        username,
        email,
        password,
      })

      saveLocalSession(session)
      onRegister(session)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No fue posible crear tu cuenta.'
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className={`auth-page ${theme === 'dark' ? 'auth-dark' : 'auth-light'}`}>

      {/* PANEL DE IDENTIDAD */}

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
            <h3>Tu cuenta en VALERY POS</h3>

            <div className="auth-feature">
              <span className="auth-feature-icon">
                <User size={18} />
              </span>
              <span>Acceso personal al sistema</span>
            </div>

            <div className="auth-feature">
              <span className="auth-feature-icon">
                <ShieldCheck size={18} />
              </span>
              <span>Permisos según tu perfil</span>
            </div>

            <div className="auth-feature">
              <span className="auth-feature-icon">
                <Mail size={18} />
              </span>
              <span>Correo para recuperar tu cuenta</span>
            </div>
          </div>
        </div>

        <footer className="auth-brand-footer">
          © 2026 Valery POS · Gestión inteligente
        </footer>
      </section>

      {/* FORMULARIO DE REGISTRO */}

      <section className="auth-form-panel">

        <button
          type="button"
          className="auth-theme-button"
          onClick={onToggleTheme}
        >
          {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
          {theme === 'dark' ? 'Modo claro' : 'Modo oscuro'}
        </button>

        <div className="auth-card auth-register-card">

          <header className="auth-card-header">
            <h2>Crear una cuenta</h2>
            <p>Registra tus datos para ingresar a VALERY POS.</p>
          </header>

          <form onSubmit={handleSubmit}>

            <div className="auth-field">
              <label htmlFor="register-name">Nombre completo</label>

              <div className="auth-input-wrapper">
                <User size={17} />
                <input
                  id="register-name"
                  type="text"
                  placeholder="Ej. María Pérez"
                  value={fullName}
                  onChange={(event) => setFullName(event.target.value)}
                  autoComplete="name"
                  required
                />
              </div>
            </div>

            <div className="auth-field">
              <label htmlFor="register-username">Nombre de usuario</label>

              <div className="auth-input-wrapper">
                <User size={17} />
                <input
                  id="register-username"
                  type="text"
                  placeholder="Crea tu nombre de usuario"
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  autoComplete="username"
                  required
                />
              </div>
            </div>

            <div className="auth-field">
              <label htmlFor="register-email">Correo electrónico</label>

              <div className="auth-input-wrapper">
                <Mail size={17} />
                <input
                  id="register-email"
                  type="email"
                  placeholder="ejemplo@correo.com"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  autoComplete="email"
                  required
                />
              </div>
            </div>

            <div className="auth-field">
              <label htmlFor="register-password">Contraseña</label>

              <div className="auth-input-wrapper">
                <LockKeyhole size={17} />
                <input
                  id="register-password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Mínimo 8 caracteres"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  autoComplete="new-password"
                  minLength={8}
                  required
                />

                <button
                  type="button"
                  className="auth-password-toggle"
                  onClick={() => setShowPassword((current) => !current)}
                  aria-label="Mostrar u ocultar contraseña"
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <div className="auth-field">
              <label htmlFor="register-confirm-password">
                Confirmar contraseña
              </label>

              <div className="auth-input-wrapper">
                <LockKeyhole size={17} />
                <input
                  id="register-confirm-password"
                  type={showConfirmPassword ? 'text' : 'password'}
                  placeholder="Repite tu contraseña"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  autoComplete="new-password"
                  required
                />

                <button
                  type="button"
                  className="auth-password-toggle"
                  onClick={() =>
                    setShowConfirmPassword((current) => !current)
                  }
                  aria-label="Mostrar u ocultar confirmación"
                >
                  {showConfirmPassword
                    ? <EyeOff size={18} />
                    : <Eye size={18} />}
                </button>
              </div>
            </div>

            <div className="auth-information">
              <ShieldCheck size={18} />
              <p>
                Tu cuenta se creará automáticamente con el perfil
                <strong> Cajera</strong> y sus permisos correspondientes.
              </p>
            </div>

            <label className="auth-remember auth-terms">
              <input
                type="checkbox"
                checked={acceptedTerms}
                onChange={(event) => setAcceptedTerms(event.target.checked)}
              />
              <span>Acepto las condiciones de uso del sistema.</span>
            </label>

            {error && (
              <div className="auth-error" role="alert">
                {error}
              </div>
            )}

            <button
              type="submit"
              className="auth-submit-button"
              disabled={loading}
            >
              {loading ? 'Creando cuenta...' : 'Crear mi cuenta'}
              {!loading && <ArrowRight size={18} />}
            </button>

          </form>

          <div className="auth-register-link">
            ¿Ya tienes una cuenta?
            <Link to="/login">Iniciar sesión</Link>
          </div>

          <div className="auth-version">
            Versión 1.0 · Droguería & Colmena Valery · Cali
          </div>

        </div>
      </section>
    </main>
  )
}

export default Register
