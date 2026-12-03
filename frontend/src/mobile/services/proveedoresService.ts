import { apiGet } from '../api/apiClient'
import type { ProductoDeProveedor, Proveedor } from '../api/types'

/** Solo administrador. */
export function listarProveedores(activos = true) {
  return apiGet<Proveedor[]>('/proveedores', { activos })
}

export function listarProductosDeProveedor(proveedorId: string) {
  return apiGet<ProductoDeProveedor[]>(`/proveedores/${proveedorId}/productos`)
}