import { apiGet } from '../api/apiClient'
import type {
  AlertaReabastecimiento,
  AlertaVencimiento,
  ExistenciaProducto,
  LoteInventario,
  MovimientoInventario,
  PerdidaInventario,
  SugerenciaReabastecimiento,
} from '../api/types'

/** Existencias por producto (el servidor las guarda 30 segundos). */
export function listarExistencias() {
  return apiGet<ExistenciaProducto[]>('/inventario/existencias')
}

/** Lotes ordenados por vencimiento. */
export function listarLotes(productoId?: string) {
  return apiGet<LoteInventario[]>('/inventario/lotes', { productoId })
}

/** Lotes que vencen en 30 días o menos. Administrador. */
export function listarAlertasVencimiento() {
  return apiGet<AlertaVencimiento[]>('/inventario/alertas-vencimiento')
}

/* Productos en punto de reorden. Administrador. */
export function listarAlertasReabastecimiento() {
  return apiGet<AlertaReabastecimiento[]>('/inventario/alertas-reabastecimiento')
}

export function listarSugerenciasReabastecimiento() {
  return apiGet<SugerenciaReabastecimiento[]>('/inventario/sugerencias-reabastecimiento')
}

/* Kárdex de movimientos. `limite` va de 1 a 1000. */
export function listarMovimientos(desde: string, hasta: string, limite = 200) {
  return apiGet<MovimientoInventario[]>('/reportes/movimientos-inventario', {
    desde,
    hasta,
    limite,
  })
}

export function listarPerdidas(desde: string, hasta: string) {
  return apiGet<PerdidaInventario[]>('/reportes/perdidas', { desde, hasta })
}