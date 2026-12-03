/*Dirección de la API de VALERY POS. Viene de VITE_API_BASE_URL (archivo .env).*/
function armarUrlApi(base: string | undefined): string {
  const limpia = (base ?? '').trim().replace(/\/+$/, '')
  if (!limpia) return ''
  return limpia.endsWith('/api/v1') ? limpia : `${limpia}/api/v1`
}

export const API_URL = armarUrlApi(import.meta.env.VITE_API_BASE_URL as string | undefined)

export const API_CONFIGURADA = API_URL !== ''