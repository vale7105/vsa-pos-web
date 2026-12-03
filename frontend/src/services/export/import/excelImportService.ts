/*  1. IMPORTACIONES */

import ExcelJS from 'exceljs'

/*  2. TIPOS */

export type ImportedExcelData = {
  sheetName: string
  headers: string[]
  rows: Record<string, unknown>[]
}

/*  3. NORMALIZAR ENCABEZADOS */

export const normalizeExcelHeader = (value: unknown): string => {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '')
}

/*  4. CONVERTIR VALORES DE CELDAS */

const getCellValue = (cell: ExcelJS.Cell): unknown => {
  const value = cell.value

  if (value === null || value === undefined) {
    return ''
  }

  if (value instanceof Date) {
    return value.toISOString().slice(0, 10)
  }

  if (typeof value === 'object') {
    if ('text' in value && typeof value.text === 'string') {
      return value.text
    }

    if ('result' in value) {
      return value.result
    }

    return cell.text
  }

  return value
}

/*  5. LEER ARCHIVO EXCEL */

export const readExcelFile = async (
  file: File,
): Promise<ImportedExcelData[]> => {
  const extension = file.name.split('.').pop()?.toLowerCase()

  if (extension !== 'xlsx') {
    throw new Error('El archivo debe tener formato .xlsx')
  }

  const workbook = new ExcelJS.Workbook()
  const buffer = await file.arrayBuffer()

  await workbook.xlsx.load(buffer)

  if (workbook.worksheets.length === 0) {
    throw new Error('El archivo no contiene hojas de cálculo.')
  }

  const result: ImportedExcelData[] = []

  workbook.worksheets.forEach((worksheet) => {
    const headerRow = worksheet.getRow(1)

    const headers: string[] = []

    headerRow.eachCell({ includeEmpty: true }, (cell, columnNumber) => {
      headers[columnNumber - 1] = String(cell.value ?? '').trim()
    })

    const normalizedHeaders = headers.map(normalizeExcelHeader)

    const rows: Record<string, unknown>[] = []

    worksheet.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return

      const record: Record<string, unknown> = {}

      normalizedHeaders.forEach((header, index) => {
        if (!header) return

        record[header] = getCellValue(
          row.getCell(index + 1),
        )
      })

      const hasContent = Object.values(record).some(
        (value) => value !== '',
      )

      if (hasContent) {
        rows.push(record)
      }
    })

    result.push({
      sheetName: worksheet.name,
      headers,
      rows,
    })
  })

  return result
}

/*  6. VALIDAR EXTENSIÓN */

export const isExcelFile = (file: File): boolean => {
  return /\.(xlsx)$/i.test(file.name)
}