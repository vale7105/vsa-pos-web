import { apiGet } from '../api/apiClient'
import type { Categoria, Producto } from '../api/types'

export function listarCategorias() {
  return apiGet<Categoria[]>('/categorias')
}

/** Busca por nombre o código de barras. `limite` va de 1 a 200. */
export function buscarProductos(buscar?: string, limite = 100) {
  return apiGet<Producto[]>('/productos', { buscar, limite })
}