import { AlertCircle, CheckCircle2, Loader2, RefreshCw, Server } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

import { sondearServidor } from '../api/apiClient'
import { API_CONFIGURADA, API_URL } from '../config/env'

/** Pantalla temporal */
function MobilePruebaApi() {
  const [datos, setDatos] = useState<number | null>(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<Error | null>(null)
  const [lento, setLento] = useState(false)
  const [intento, setIntento] = useState(0)
  const recargar = () => setIntento((actual) => actual + 1)

  useEffect(() => {
    let activo = true
    setCargando(true)
    setError(null)
    setLento(false)

    const temporizador = window.setTimeout(() => {
      if (activo) setLento(true)
    }, 8000)

    sondearServidor()
      .then((respuesta) => {
        if (activo) setDatos(respuesta)
      })
      .catch((motivo: unknown) => {
        if (activo) {
          setError(motivo instanceof Error ? motivo : new Error(String(motivo)))
        }
      })
      .finally(() => {
        if (activo) setCargando(false)
      })

    return () => {
      activo = false
      window.clearTimeout(temporizador)
    }
  }, [intento])

  let textoEstado = ''
  if (cargando) {
    textoEstado = lento
      ? 'Despertando el servidor, puede tardar hasta un minuto…'
      : 'Conectando…'
  } else if (error) {
    textoEstado = error.message
  } else if (datos === 401) {
    textoEstado = 'Servidor activo. Pide iniciar sesión, y eso es lo esperado por ahora.'
  } else {
    textoEstado = `Servidor activo (respuesta ${datos ?? ''})`
  }

  return (
    <main className="m-page">
      <div className="m-card">
        <div className="m-logo" aria-hidden="true">
          <Server size={36} />
        </div>
        <h1 className="m-title">Prueba de conexión</h1>
        <p className="m-subtitle">Comprueba que la app llega al servidor</p>

        <ul className="m-status-list">
          <li className="m-status">
            <Server size={20} aria-hidden="true" />
            <span style={{ wordBreak: 'break-all' }}>
              {API_CONFIGURADA ? API_URL : 'Falta VITE_API_BASE_URL en el archivo .env'}
            </span>
          </li>

          <li className="m-status">
            {cargando ? (
              <Loader2 size={20} aria-hidden="true" />
            ) : error ? (
              <AlertCircle size={20} aria-hidden="true" />
            ) : (
              <CheckCircle2 size={20} aria-hidden="true" />
            )}
            <span>{textoEstado}</span>
          </li>
        </ul>

        <div
          style={{
            display: 'flex',
            gap: 8,
            justifyContent: 'center',
            flexWrap: 'wrap',
            marginTop: 16,
          }}
        >
          <button type="button" className="m-btn m-btn-primary" onClick={recargar}>
            <RefreshCw size={18} aria-hidden="true" />
            <span>Probar otra vez</span>
          </button>
          <Link to="/m" className="m-btn m-btn-ghost">
            <span>Volver al inicio</span>
          </Link>
        </div>
      </div>
    </main>
  )
}

export default MobilePruebaApi