/*  1. TIPOS GENERALES DE EXPORTACIÓN E IMPORTACIÓN */

export type ExportFormat = 'pdf' | 'xlsx'

export type ExcelCellValue =
  | string
  | number
  | boolean
  | Date
  | null
  | undefined

export type ExportColumn<T> = {
  header: string
  key: keyof T | string
  width?: number
}

export type PdfColumn = {
  header: string
  dataKey: string
}

export type PdfTableOptions = {
  title: string
  subtitle?: string
  filename?: string
  orientation?: 'portrait' | 'landscape'
  columns: PdfColumn[]
  rows: Record<string, ExcelCellValue>[]
}

export type InventoryExportProduct = {
  id: number
  name: string
  barcode: string
  category: string
  brand?: string
  laboratory?: string
  type?: string
  presentation?: string
  concentration?: string
  variant?: string
  batch?: string
  purchasePrice: number
  salePrice: number
  stock: number
  minimumStock: number
  expiration?: string
  module?: string
}

export type InventoryImportRow = {
  name: string
  barcode: string
  category: string
  brandOrLaboratory: string
  presentation: string
  batch: string
  purchasePrice: number
  salePrice: number
  stock: number
  minimumStock: number
  expiration: string
  module: 'drogueria' | 'cosmeticos'
}

export type ImportValidationError = {
  row: number
  field: string
  message: string
}

export type ExcelImportResult<T> = {
  data: T[]
  errors: ImportValidationError[]
  totalRows: number
  validRows: number
  invalidRows: number
}