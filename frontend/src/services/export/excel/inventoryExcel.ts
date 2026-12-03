
import ExcelJS from 'exceljs'

import {
  createWorkbook,
  downloadWorkbook,
  styleSheet,
  type ExcelColumn,
} from './excelService'

/*  1. TIPOS DE PRODUCTOS */

export type DrugInventoryProduct = {
  id: number
  name: string
  laboratory: string
  barcode: string
  category: string
  presentation: string
  concentration: string
  batch: string
  purchasePrice: number
  salePrice: number
  stock: number
  minimumStock: number
  expiration: string
}

export type CosmeticInventoryProduct = {
  id: number
  name: string
  type: string
  brand: string
  barcode: string
  category: string
  presentation: string
  variant: string
  batch: string
  purchasePrice: number
  salePrice: number
  stock: number
  minimumStock: number
  expiration: string
}

/*  2. CONVERSIÓN SEGURA DE FECHAS */

function parseDate(value: string): Date | null {
  if (!value) return null

  const date = new Date(`${value}T00:00:00`)

  if (Number.isNaN(date.getTime())) {
    return null
  }

  return date
}

/*  3. COLUMNAS DE FARMACÉUTICOS */

const drugColumns: ExcelColumn[] = [
  { header: 'Código', key: 'id', type: 'integer', width: 12 },
  { header: 'Producto', key: 'name', width: 30 },
  { header: 'Laboratorio', key: 'laboratory', width: 20 },
  { header: 'Código de barras', key: 'barcode', width: 20 },
  { header: 'Categoría', key: 'category', width: 22 },
  { header: 'Presentación', key: 'presentation', width: 20 },
  { header: 'Concentración', key: 'concentration', width: 18 },
  { header: 'Lote', key: 'batch', width: 16 },
  { header: 'Precio de compra', key: 'purchasePrice', type: 'currency', total: true },
  { header: 'Precio de venta', key: 'salePrice', type: 'currency' },
  { header: 'Existencias', key: 'stock', type: 'integer', total: true },
  { header: 'Stock mínimo', key: 'minimumStock', type: 'integer' },
  { header: 'Vencimiento', key: 'expiration', type: 'date' },
]

/*  4. COLUMNAS DE COSMÉTICOS */

const cosmeticColumns: ExcelColumn[] = [
  { header: 'Código', key: 'id', type: 'integer', width: 12 },
  { header: 'Producto', key: 'name', width: 30 },
  { header: 'Tipo', key: 'type', width: 18 },
  { header: 'Marca', key: 'brand', width: 20 },
  { header: 'Código de barras', key: 'barcode', width: 20 },
  { header: 'Categoría', key: 'category', width: 22 },
  { header: 'Presentación', key: 'presentation', width: 20 },
  { header: 'Variante', key: 'variant', width: 18 },
  { header: 'Lote', key: 'batch', width: 16 },
  { header: 'Precio de compra', key: 'purchasePrice', type: 'currency', total: true },
  { header: 'Precio de venta', key: 'salePrice', type: 'currency' },
  { header: 'Existencias', key: 'stock', type: 'integer', total: true },
  { header: 'Stock mínimo', key: 'minimumStock', type: 'integer' },
  { header: 'Vencimiento', key: 'expiration', type: 'date' },
]

/*  5. CONFIGURACIÓN DE HOJAS */

function createInventorySheet<T extends object>(
  workbook: ExcelJS.Workbook,
  sheetName: string,
  title: string,
  products: T[],
  columns: ExcelColumn[],
  tabColor: string,
): void {
  const worksheet = workbook.addWorksheet(sheetName)

  worksheet.properties.tabColor = {
    argb: tabColor,
  }

  worksheet.addRow([])
  worksheet.addRow([])
  worksheet.addRow([])

  const headerRow = worksheet.addRow(
    columns.map((column) => column.header),
  )

  const dataStartRow = headerRow.number + 1

  products.forEach((product) => {
    const record = product as Record<string, unknown>

    const row = columns.map((column) => {
      const value = record[column.key]

      if (column.type === 'date') {
        return parseDate(String(value ?? ''))
      }

      if (
        column.type === 'currency' ||
        column.type === 'number' ||
        column.type === 'integer'
      ) {
        const numericValue = Number(value ?? 0)
        return Number.isFinite(numericValue) ? numericValue : 0
      }

      return value ?? ''
    })

    worksheet.addRow(row)
  })

  styleSheet(worksheet, {
    title,
    subtitle: `Total de productos: ${products.length}`,
    columns,
    headerRow: headerRow.number,
    dataStartRow,
    totalLabel: 'TOTALES',
    stockCondition: {
      stockKey: 'stock',
      minimumStockKey: 'minimumStock',
    },
  })
}

/*  6. EXPORTAR INVENTARIO COMPLETO */

export async function exportInventoryExcel(
  drugProducts: DrugInventoryProduct[],
  cosmeticProducts: CosmeticInventoryProduct[],
): Promise<void> {
  const workbook = createWorkbook()

  createInventorySheet(
    workbook,
    'Farmacéuticos',
    'Inventario - Droguería Valery',
    drugProducts,
    drugColumns,
    '3978D5',
  )

  createInventorySheet(
    workbook,
    'Cosméticos',
    'Inventario - Colmena Valery',
    cosmeticProducts,
    cosmeticColumns,
    '7956C9',
  )

  await downloadWorkbook(
    workbook,
    `Inventario_VALERY_POS_${new Date().toISOString().slice(0, 10)}.xlsx`,
  )
}
