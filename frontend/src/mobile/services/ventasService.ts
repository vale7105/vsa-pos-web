import { apiGet } from '../api/apiClient'
import type { LineaVenta, ResumenVentaDia, RespuestaAbc } from '../api/types'

/** Ventas por día y forma de pago. Fechas en formato AAAA-MM-DD. */
export function resumenVentas(desde: string, hasta: string, formaPago?: string) {
  return apiGet<ResumenVentaDia[]>('/reportes/ventas', { desde, hasta, formaPago })
}

interface FiltrosDetalle {
  desde: string
  hasta: string
  categoriaId?: string
  productoId?: string
  formaPago?: string
  /** De 1 a 1000. La API no devuelve más de 1000 líneas. */
  limite?: number
}

export function detalleVentas({ limite = 1000, ...filtros }: FiltrosDetalle) {
  return apiGet<LineaVenta[]>('/reportes/ventas/detalle', { ...filtros, limite })
}

/** Clasificación ABC de un mes (formato AAAA-MM). */
export function clasificacionAbc(mes: string) {
  return apiGet<RespuestaAbc>('/reportes/clasificacion-abc', { mes })
}