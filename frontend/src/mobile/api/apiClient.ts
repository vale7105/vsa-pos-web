import { API_CONFIGURADA, API_URL } from '../config/env'
import type { ProblemaApi } from './types'

/*  Sesión  */

type ProveedorDeToken = () => Promise<string | null>

let obtenerToken: ProveedorDeToken = async () => null

export function registrarProveedorDeToken(proveedor: ProveedorDeToken) {
  obtenerToken = proveedor
}

/*  Errores en español sencillo  */

export type TipoError =
  | 'sin-configurar'
  | 'sin-conexion'
  | 'tiempo-agotado'
  | 'sesion'
  | 'permiso'
  | 'no-encontrado'
  | 'datos'
  | 'servidor'

export class ApiError extends Error {
  tipo: TipoError
  estado: number | null

  constructor(tipo: TipoError, mensaje: string, estado: number | null = null) {
    super(mensaje)
    this.name = 'ApiError'
    this.tipo = tipo
    this.estado = estado
  }
}

/*  Ajustes  */

const TIEMPO_MAXIMO_MS = 45_000
const ESPERA_ENTRE_INTENTOS_MS = 4_000
const ESTADOS_REINTENTABLES = new Set([502, 503, 504])

type Parametros = Record<string, string | number | boolean | null | undefined>

/*  Utilidades internas  */

function esperar(ms: number) {
  return new Promise<void>((resolver) => setTimeout(resolver, ms))
}

function armarUrl(ruta: string, parametros?: Parametros): string {
  if (!API_CONFIGURADA) {
    throw new ApiError(
      'sin-configurar',
      'Falta configurar la dirección del servidor (VITE_API_BASE_URL).',
    )
  }

  const url = new URL(`${API_URL}${ruta}`, window.location.origin)
  if (parametros) {
    for (const [clave, valor] of Object.entries(parametros)) {
      if (valor !== undefined && valor !== null && valor !== '') {
        url.searchParams.set(clave, String(valor))
      }
    }
  }

  return url.toString()
}

async function fetchConTiempoMaximo(url: string, init: RequestInit): Promise<Response> {
  const controlador = new AbortController()
  const temporizador = setTimeout(() => controlador.abort(), TIEMPO_MAXIMO_MS)

  try {
    return await fetch(url, { ...init, signal: controlador.signal })
  } finally {
    clearTimeout(temporizador)
  }
}

/** Envía la petición. Reintentar si el servidor está despertando o no hay respuesta. */
async function enviar(url: string, init: RequestInit, reintentos: number): Promise<Response> {
  let intento = 0

  for (;;) {
    try {
      const respuesta = await fetchConTiempoMaximo(url, init)

      if (ESTADOS_REINTENTABLES.has(respuesta.status) && intento < reintentos) {
        intento += 1
        await esperar(ESPERA_ENTRE_INTENTOS_MS)
        continue
      }

      return respuesta
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        throw new ApiError(
          'tiempo-agotado',
          'El servidor está tardando en responder. Intenta de nuevo en un minuto.',
        )
      }

      if (!navigator.onLine) {
        throw new ApiError('sin-conexion', 'No hay internet en este momento.')
      }

      if (intento < reintentos) {
        intento += 1
        await esperar(ESPERA_ENTRE_INTENTOS_MS)
        continue
      }

      throw new ApiError(
        'sin-conexion',
        'No pudimos conectar con el servidor. Revisa tu internet e intenta de nuevo.',
      )
    }
  }
}

async function leerProblema(respuesta: Response): Promise<ProblemaApi | null> {
  try {
    return (await respuesta.json()) as ProblemaApi
  } catch {
    return null
  }
}

async function crearErrorDeRespuesta(respuesta: Response): Promise<ApiError> {
  const problema = await leerProblema(respuesta)
  const estado = respuesta.status

  if (estado === 401) {
    return new ApiError('sesion', 'Tu sesión venció. Vuelve a entrar.', estado)
  }
  if (estado === 403) {
    return new ApiError('permiso', 'Tu usuario no tiene permiso para ver esto.', estado)
  }
  if (estado === 404) {
    return new ApiError('no-encontrado', 'No encontramos lo que buscas.', estado)
  }
  if (estado === 400 || estado === 409) {
    return new ApiError(
      'datos',
      problema?.detail ?? 'Hay datos que no son válidos. Revísalos e intenta de nuevo.',
      estado,
    )
  }

  return new ApiError(
    'servidor',
    'El servidor tuvo un problema. Intenta de nuevo en un momento.',
    estado,
  )
}

async function leerCuerpo<T>(respuesta: Response): Promise<T> {
  const texto = await respuesta.text()
  return (texto ? JSON.parse(texto) : null) as T
}

async function cabeceras(conCuerpo: boolean): Promise<HeadersInit> {
  const token = await obtenerToken()

  return {
    Accept: 'application/json',
    ...(conCuerpo ? { 'Content-Type': 'application/json' } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  }
}

/*  Funciones públicas  */

/* Consulta datos (GET). */
export async function apiGet<T>(ruta: string, parametros?: Parametros): Promise<T> {
  const url = armarUrl(ruta, parametros)
  const respuesta = await enviar(url, { method: 'GET', headers: await cabeceras(false) }, 2)

  if (!respuesta.ok) throw await crearErrorDeRespuesta(respuesta)
  return leerCuerpo<T>(respuesta)
}

/* Registra datos (POST).*/
export async function apiPost<T>(ruta: string, cuerpo: unknown): Promise<T> {
  const url = armarUrl(ruta)
  const respuesta = await enviar(
    url,
    { method: 'POST', headers: await cabeceras(true), body: JSON.stringify(cuerpo) },
    0,
  )

  if (!respuesta.ok) throw await crearErrorDeRespuesta(respuesta)
  return leerCuerpo<T>(respuesta)
}

/*Comprueba que el servidor responde (sin usar sesión).
 Devuelve el código HTTP: 401 es lo esperado, significa "servidor despierto, falta iniciar sesión".
 */
export async function sondearServidor(): Promise<number> {
  const url = armarUrl('/categorias')
  const respuesta = await enviar(url, { method: 'GET', headers: { Accept: 'application/json' } }, 2)

  if (respuesta.status >= 500) {
    throw new ApiError('servidor', 'El servidor respondió con un problema.', respuesta.status)
  }

  return respuesta.status
}