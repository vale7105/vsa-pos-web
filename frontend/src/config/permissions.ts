export type UserRole = 'Administrador' | 'Ingeniería' | 'Cajera'

export interface RolePermissions {
  dashboard: boolean
  drogueria: boolean
  cosmeticos: boolean
  ventas: boolean
  caja: boolean
  inventario: boolean
  manageInventory: boolean
  proveedores: boolean
  recepcionMercancia: boolean
  reportes: boolean
  alertas: boolean
  usuarios: boolean
  configuracion: boolean
  technicalTools: boolean
}

export const rolePermissions: Record<UserRole, RolePermissions> = {
  Administrador: {
    dashboard: true,
    drogueria: true,
    cosmeticos: true,
    ventas: true,
    caja: true,
    inventario: true,
    manageInventory: true,
    proveedores: true,
    recepcionMercancia: true,
    reportes: true,
    alertas: true,
    usuarios: true,
    configuracion: true,
    technicalTools: false,
  },

  Ingeniería: {
    dashboard: true,
    drogueria: true,
    cosmeticos: true,
    ventas: true,
    caja: true,
    inventario: true,
    manageInventory: true,
    proveedores: true,
    recepcionMercancia: true,
    reportes: true,
    alertas: true,
    usuarios: true,
    configuracion: true,
    technicalTools: true,
  },

  Cajera: {
    dashboard: true,
    drogueria: false,
    cosmeticos: false,
    ventas: true,
    caja: true,
    inventario: true,
    manageInventory: false,
    proveedores: false,
    recepcionMercancia: false,
    reportes: false,
    alertas: true,
    usuarios: true,
    configuracion: false,
    technicalTools: false,
  },
}