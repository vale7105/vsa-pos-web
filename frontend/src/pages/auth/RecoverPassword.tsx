
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  Store,
  Mail,
  ArrowRight,
  ArrowLeft,
  Moon,
  Sun,
  ShieldCheck,
  CheckCircle2,
} from 'lucide-react'

interface RecoverPasswordProps {
  theme: 'light' | 'dark'
  onToggleTheme: () => void
}

function RecoverPassword({
  theme,
  onToggleTheme,
}: RecoverPasswordProps) {
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [submitted, setSubmitted] = useState(false)

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setMessage('')
    
    if (!email.trim()) {
      setMessage('Ingresa el correo electrónico de tu cuenta.')
      return
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setMessage('Ingresa un correo electrónico válido.')
      return
    }

    setSubmitted(true)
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
            <h3>Protege tu cuenta</h3>

            <div className="auth-feature">
              <span className="auth-feature-icon">
                <ShieldCheck size={18} />
              </span>
              <span>Acceso personal y seguro</span>
            </div>

            <div className="auth-feature">
              <span className="auth-feature-icon">
                <Mail size={18} />
              </span>
              <span>Recuperación mediante correo</span>
            </div>
          </div>
        </div>

        <footer className="auth-brand-footer">
          © 2026 Valery POS · Gestión inteligente
        </footer>
      </section>

      {/* PANEL DE RECUPERACIÓN */}

      <section className="auth-form-panel">

        <button
          type="button"
          className="auth-theme-button"
          onClick={onToggleTheme}
        >
          {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
          {theme === 'dark' ? 'Modo claro' : 'Modo oscuro'}
        </button>

        <div className="auth-card auth-recover-card">

          {!submitted ? (
            <>
              <div className="auth-recover-icon">
                <Mail size={25} />
              </div>

              <header className="auth-card-header">
                <h2>Recuperar contraseña</h2>
                <p>
                  Ingresa el correo electrónico asociado a tu cuenta
                  para iniciar el proceso de recuperación.
                </p>
              </header>

              <form onSubmit={handleSubmit}>
                <div className="auth-field">
                  <label htmlFor="recover-email">
                    Correo electrónico
                  </label>

                  <div className="auth-input-wrapper">
                    <Mail size={17} />

                    <input
                      id="recover-email"
                      type="email"
                      placeholder="ejemplo@correo.com"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      autoComplete="email"
                      required
                    />
                  </div>
                </div>

                {message && (
                  <div className="auth-error" role="alert">
                    {message}
                  </div>
                )}

                <div className="auth-information">
                  <ShieldCheck size={18} />
                  <p>
                    La recuperación mediante correo estará disponible
                    cuando se conecte el servicio de autenticación
                    de Supabase.
                  </p>
                </div>

                <button
                  type="submit"
                  className="auth-submit-button"
                >
                  Continuar
                  <ArrowRight size={18} />
                </button>
              </form>

              <div className="auth-register-link">
                <Link to="/login">
                  <ArrowLeft size={14} />
                  Volver al inicio de sesión
                </Link>
              </div>
            </>
          ) : (
            <div className="auth-recover-success">
              <div className="auth-recover-success-icon">
                <CheckCircle2 size={35} />
              </div>

              <h2>Solicitud preparada</h2>

              <p>
                El correo se ha ingresado correctamente.
                Cuando conectemos Supabase, se enviarán las
                instrucciones de recuperación a tu dirección registrada.
              </p>

              <div className="auth-information">
                <InfoIcon />
                <p>
                  Esta versión local no envía correos ni cambia
                  contraseñas todavía.
                </p>
              </div>

              <Link to="/login" className="auth-submit-button auth-back-button">
                Volver al inicio de sesión
              </Link>
            </div>
          )}

          <div className="auth-version">
            Versión 1.0 · Droguería & Colmena Valery · Cali
          </div>

        </div>
      </section>
    </main>
  )
}

function InfoIcon() {
  return <ShieldCheck size={18} />
}

export default RecoverPassword
