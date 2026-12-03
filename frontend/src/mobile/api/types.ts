export type Uuid = string

/** Formas de pago */
export type FormaPago = 'cash' | 'debit_card' | 'credit_card' | 'bank_transfer' | 'other'

/*  Catálogo  */

export interface Producto {
  id: Uuid
  barcode: string | null
  name: string
  description: string | null
  image_path: string | null
  category_id: Uuid
  sale_price: number
  unit_of_measure: string
  minimum_stock: number
  reorder_point: number
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface Categoria {
  id: Uuid
  name: string
  description: string | null
}

/*  Inventario  */

export interface ExistenciaProducto {
  product_id: Uuid
  product_name: string
  barcode: string | null
  category_id: Uuid
  recorded_quantity: number
  sellable_quantity: number
  minimum_stock: number
  reorder_point: number
}

export type EstadoLote = 'active' | 'blocked' | 'retired'

export interface LoteInventario {
  id: Uuid
  product_id: Uuid
  supplier_id: Uuid
  lot_code: string
  expiration_date: string
  quantity_on_hand: number
  status: EstadoLote
  received_at: string
}

export type NivelAlertaVencimiento = 'expired' | '7_days' | '15_days' | '30_days'

export interface AlertaVencimiento {
  lot_id: Uuid
  product_id: Uuid
  product_name: string
  lot_code: string
  expiration_date: string
  quantity_on_hand: number
  days_until_expiry: number
  alert_level: NivelAlertaVencimiento
}

export interface AlertaReabastecimiento {
  product_id: Uuid
  product_name: string
  barcode: string | null
  recorded_quantity: number
  sellable_quantity: number
  minimum_stock: number
  reorder_point: number
}
export interface SugerenciaReabastecimiento {
  [campo: string]: unknown
  product_id?: Uuid
  product_name?: string
  suggested_quantity?: number
}

export type TipoMovimiento =
  | 'receipt'
  | 'sale'
  | 'sale_void'
  | 'adjustment_in'
  | 'adjustment_out'

export interface MovimientoInventario {
  id: Uuid
  product_id: Uuid
  lot_id: Uuid
  movement_type: TipoMovimiento
  quantity_delta: number
  reference_type: string | null
  reference_id: Uuid | null
  reason: string | null
  actor_id: Uuid | null
  created_at: string
}

export interface PerdidaInventario {
  movement_id: Uuid
  created_at: string
  product_id: Uuid
  product_name: string
  lot_id: Uuid
  lot_code: string
  movement_type: string
  quantity_delta: number
  reason: string | null
  reason_code: string | null
  unit_cost: number | null
  total_cost: number | null
}

/*  Proveedores  */

export interface Proveedor {
  id: Uuid
  name: string
  tax_id: string | null
  contact_name: string | null
  email: string | null
  phone: string | null
  address: string | null
  lead_time_days: number
  notes: string | null
  is_active: boolean
  created_at: string
}

export interface ProductoDeProveedor {
  supplier_id: Uuid
  product_id: Uuid
  supplier_sku: string | null
  is_preferred: boolean
  products: {
    id: Uuid
    name: string
    barcode: string | null
    is_active: boolean
  }
}

/*  Reportes  */

export interface ResumenVentaDia {
  sale_date: string
  payment_method: string
  sale_count: number
  total_amount: number
}

export interface LineaVenta {
  sale_id: Uuid
  created_at: string
  payment_method: string
  product_id: Uuid
  category_id: Uuid | null
  product_name: string
  category_name: string
  quantity: number
  unit_price: number
  line_total: number
}

export interface ClasificacionAbc {
  product_id: Uuid
  period_start: string
  period_end: string
  classification: 'A' | 'B' | 'C'
  revenue: number
  computed_at: string
}

export interface RespuestaAbc {
  mes: string
  productosClasificados: number
  yaCalculada: boolean
  clasificaciones: ClasificacionAbc[]
}

/*  Errores  */

export interface ProblemaApi {
  type?: string
  title?: string
  status?: number
  detail?: string
  instance?: string
  timestamp?: string
  codigo?: number
  errors?: { campo?: string; mensaje?: string }[]
}