/*  1. IMPORTACIONES */

import {
  readExcelFile,
} from './excelImportService'

import type {
  InventoryImportRow,
  ExcelImportResult,
  ImportValidationError,
} from '../types/exportTypes'

/*  2. OBTENER VALOR DE UNA COLUMNA */

const getValue = (
  row: Record<string, unknown>,
  ...keys: string[]
): unknown => {
  for (const key of keys) {
    if (row[key] !== undefined && row[key] !== '') {
      return row[key]
    }
  }

  return ''
}

/*  3. CONVERTIR TEXTO */

const toText = (value: unknown): string => {
  return String(value ?? '').trim()
}

/*  4. CONVERTIR NÚMEROS */

const toNumber = (value: unknown): number => {
  if (typeof value === 'number') {
    return value
  }

  const normalized = String(value ?? '')
    .replace(/\s/g, '')
    .replace(/\$/g, '')
    .replace(/\./g, '')
    .replace(',', '.')

  if (!normalized) return 0

  const result = Number(normalized)

  return Number.isFinite(result) ? result : NaN
}

/*  5. NORMALIZAR CATÁLOGO */

const normalizeModule = (
  value: unknown,
): 'drogueria' | 'cosmeticos' | null => {
  const normalized = toText(value).toLowerCase()

  if (
    normalized.includes('drogueria') ||
    normalized.includes('farmacia')
  ) {
    return 'drogueria'
  }

  if (
    normalized.includes('cosmetico') ||
    normalized.includes('colmena')
  ) {
    return 'cosmeticos'
  }

  return null
}

/*  6. VALIDAR PRODUCTOS */

export const validateInventoryRows = (
  rows: Record<string, unknown>[],
): ExcelImportResult<InventoryImportRow> => {
  const data: InventoryImportRow[] = []
  const errors: ImportValidationError[] = []

  const usedBarcodes = new Set<string>()

  rows.forEach((row, index) => {
    const rowNumber = index + 2

    const name = toText(
      getValue(row, 'producto', 'nombre', 'name'),
    )

    const barcode = toText(
      getValue(row, 'codigodebarras', 'codigo', 'barcode'),
    )

    const category = toText(
      getValue(row, 'categoria', 'category'),
    )

    const brandOrLaboratory = toText(
      getValue(
        row,
        'marcalaboratorio',
        'marca',
        'laboratorio',
        'brand',
        'laboratory',
      ),
    )

    const presentation = toText(
      getValue(row, 'presentacion', 'presentation'),
    )

    const batch = toText(
      getValue(row, 'lote', 'batch'),
    )

    const purchasePrice = toNumber(
      getValue(row, 'preciodecompra', 'preciocompra', 'purchaseprice'),
    )

    const salePrice = toNumber(
      getValue(row, 'preciodeventa', 'precioventa', 'saleprice'),
    )

    const stock = toNumber(
      getValue(row, 'existencias', 'stock', 'cantidad'),
    )

    const minimumStock = toNumber(
      getValue(row, 'existenciasminimas', 'stockminimo', 'minimumstock'),
    )

 const expiration = toText(
  getValue(
    row,
    'vencimiento',
    'fechadevencimiento',
    'expiration',
  ),
)

    const module = normalizeModule(
      getValue(row, 'catalogo', 'modulo', 'module'),
    )

    /*  7. VALIDAR CAMPOS OBLIGATORIOS */

    if (!name) {
      errors.push({
        row: rowNumber,
        field: 'Producto',
        message: 'El nombre del producto es obligatorio.',
      })
    }

    if (!barcode) {
      errors.push({
        row: rowNumber,
        field: 'Código de barras',
        message: 'El código de barras es obligatorio.',
      })
    } else if (usedBarcodes.has(barcode)) {
      errors.push({
        row: rowNumber,
        field: 'Código de barras',
        message: `El código ${barcode} está repetido en el archivo.`,
      })
    } else {
      usedBarcodes.add(barcode)
    }

    if (!category) {
      errors.push({
        row: rowNumber,
        field: 'Categoría',
        message: 'La categoría es obligatoria.',
      })
    }

    if (Number.isNaN(purchasePrice) || purchasePrice < 0) {
      errors.push({
        row: rowNumber,
        field: 'Precio de compra',
        message: 'El precio de compra no es válido.',
      })
    }

    if (Number.isNaN(salePrice) || salePrice < 0) {
      errors.push({
        row: rowNumber,
        field: 'Precio de venta',
        message: 'El precio de venta no es válido.',
      })
    }

    if (Number.isNaN(stock) || stock < 0) {
      errors.push({
        row: rowNumber,
        field: 'Existencias',
        message: 'La cantidad debe ser un número igual o mayor que cero.',
      })
    }

    if (Number.isNaN(minimumStock) || minimumStock < 0) {
      errors.push({
        row: rowNumber,
        field: 'Existencias mínimas',
        message: 'La cantidad mínima no es válida.',
      })
    }

    if (!module) {
      errors.push({
        row: rowNumber,
        field: 'Catálogo',
        message: 'Indica si el producto pertenece a Droguería o Cosméticos.',
      })
    }

    /*  8. AGREGAR FILA VÁLIDA */

    if (
      name &&
      barcode &&
      category &&
      module &&
      !Number.isNaN(purchasePrice) &&
      purchasePrice >= 0 &&
      !Number.isNaN(salePrice) &&
      salePrice >= 0 &&
      !Number.isNaN(stock) &&
      stock >= 0 &&
      !Number.isNaN(minimumStock) &&
      minimumStock >= 0 &&
      !errors.some((error) => error.row === rowNumber)
    ) {
      data.push({
        name,
        barcode,
        category,
        brandOrLaboratory,
        presentation,
        batch,
        purchasePrice,
        salePrice,
        stock,
        minimumStock,
        expiration,
        module,
      })
    }
  })

  return {
    data,
    errors,
    totalRows: rows.length,
    validRows: data.length,
    invalidRows: rows.length - data.length,
  }
}

/*  9. IMPORTAR Y VALIDAR ARCHIVO DE INVENTARIO */

export const importInventoryExcel = async (
  file: File,
): Promise<ExcelImportResult<InventoryImportRow>> => {
  const sheets = await readExcelFile(file)

  if (sheets.length === 0) {
    throw new Error('El archivo no contiene información.')
  }

  const inventorySheet =
    sheets.find((sheet) =>
      sheet.sheetName.toLowerCase().includes('inventario'),
    ) || sheets[0]

  if (inventorySheet.rows.length === 0) {
    throw new Error('La hoja seleccionada no contiene productos.')
  }

  return validateInventoryRows(inventorySheet.rows)
}