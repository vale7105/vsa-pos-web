import { supabase } from './supabase'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL

if (!API_BASE_URL) {
  throw new Error('Falta configurar VITE_API_BASE_URL')
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession()

  if (sessionError) {
    throw sessionError
  }

  if (!session) {
    throw new Error('Tu sesión ha expirado. Inicia sesión nuevamente.')
  }

  const headers = new Headers(options.headers)

  headers.set('Authorization', `Bearer ${session.access_token}`)
  headers.set('Accept', 'application/json')

  if (options.body && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json')
  }

  const endpoint = `${API_BASE_URL}/api/v1/${path.replace(/^\/+/, '')}`

  const response = await fetch(endpoint, {
    ...options,
    headers,
  })

  if (!response.ok) {
    const problem = await response.json().catch(() => null)

    throw new Error(
      problem?.detail ?? `Error de API (${response.status})`
    )
  }

  if (response.status === 204) {
    return undefined as T
  }

  return response.json() as Promise<T>
}