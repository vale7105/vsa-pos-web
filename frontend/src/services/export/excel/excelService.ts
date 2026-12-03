
import ExcelJS from 'exceljs'

/*  1. TIPOS DEL SERVICIO */

export type ExcelColumn = {
  header: string
  key: string
  width?: number
  type?: 'text' | 'number' | 'currency' | 'date' | 'integer'
  total?: boolean
  align?: 'left' | 'center' | 'right'
}

export type ConditionalStockOptions = {
  stockKey: string
  minimumStockKey: string
}

export type StyleSheetOptions = {
  title: string
  subtitle?: string
  generatedAt?: Date
  columns: ExcelColumn[]
  headerRow?: number
  dataStartRow?: number
  totalLabel?: string
  stockCondition?: ConditionalStockOptions
}

/*  2. PALETA OFICIAL */

const COLORS = {
  blue: '3978D5',
  lightBlue: 'EEF3FB',
  purple: 'E8DFF7',
  purpleDark: '7956C9',
  green: 'D9EEDC',
  greenText: '276738',
  yellow: 'FFF0C2',
  yellowText: '806000',
  white: 'FFFFFF',
  gray: 'D5D9E0',
  text: '263445',
}

/*  3. FORMATOS */

const FORMATS = {
  currency: '$ #,##0;[Black]-$ #,##0',
  date: 'dd/mm/yyyy',
  integer: '#,##0',
  number: '#,##0.00',
}

/*  4. CONVERSIÓN DE COLUMNAS A LETRAS */

function getColumnLetter(columnNumber: number): string {
  let dividend = columnNumber
  let columnName = ''

  while (dividend > 0) {
    const modulo = (dividend - 1) % 26
    columnName = String.fromCharCode(65 + modulo) + columnName
    dividend = Math.floor((dividend - modulo) / 26)
  }

  return columnName
}

/*  5. FORMATO DE CELDAS */

function getNumberFormat(type?: ExcelColumn['type']): string | undefined {
  switch (type) {
    case 'currency':
      return FORMATS.currency
    case 'date':
      return FORMATS.date
    case 'integer':
      return FORMATS.integer
    case 'number':
      return FORMATS.number
    default:
      return undefined
  }
}

/*  6. ESTILOS REUTILIZABLES DE HOJA */

export function styleSheet(
  worksheet: ExcelJS.Worksheet,
  options: StyleSheetOptions,
): void {
  const headerRow = options.headerRow ?? 4
  const dataStartRow = options.dataStartRow ?? headerRow + 1

  const lastColumn = options.columns.length
  const lastColumnLetter = getColumnLetter(lastColumn)
  const lastDataRow = worksheet.rowCount

  /*  6.1 CONFIGURACIÓN GENERAL */

  worksheet.properties.defaultRowHeight = 21
  worksheet.properties.tabColor = {
    argb: COLORS.blue,
  }

  worksheet.views = [
    {
      state: 'frozen',
      ySplit: headerRow,
      topLeftCell: `A${headerRow + 1}`,
    },
  ]

  worksheet.pageSetup = {
    paperSize: 9,
    orientation: 'landscape',
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
    margins: {
      left: 0.25,
      right: 0.25,
      top: 0.5,
      bottom: 0.5,
      header: 0.2,
      footer: 0.2,
    },
  }

  worksheet.pageSetup.printArea =
    `A1:${lastColumnLetter}${Math.max(lastDataRow, headerRow)}`

  /*  6.2 FUENTE GENERAL */

  worksheet.eachRow((row) => {
    row.eachCell((cell) => {
      cell.font = {
        name: 'Calibri',
        size: 11,
        color: {
          argb: COLORS.text,
        },
      }

      cell.alignment = {
        vertical: 'middle',
        wrapText: true,
      }
    })
  })

  /*  6.3 TÍTULO */

  worksheet.mergeCells(1, 1, 1, lastColumn)

  const titleCell = worksheet.getCell(1, 1)
  titleCell.value = options.title
  titleCell.font = {
    name: 'Calibri',
    size: 18,
    bold: true,
    color: {
      argb: COLORS.blue,
    },
  }
  titleCell.alignment = {
    horizontal: 'center',
    vertical: 'middle',
  }

  worksheet.getRow(1).height = 34

  /*  6.4 FECHA Y SUBTÍTULO */

  worksheet.mergeCells(2, 1, 2, lastColumn)

  const subtitleCell = worksheet.getCell(2, 1)
  const generatedAt = options.generatedAt ?? new Date()

  subtitleCell.value =
    `${options.subtitle ? `${options.subtitle} | ` : ''}` +
    `Generado: ${generatedAt.toLocaleString('es-CO')}`

  subtitleCell.font = {
    name: 'Calibri',
    size: 10,
    italic: true,
    color: {
      argb: '667085',
    },
  }

  subtitleCell.alignment = {
    horizontal: 'center',
    vertical: 'middle',
  }

  worksheet.getRow(2).height = 24

  /*  6.5 ENCABEZADOS */

  const header = worksheet.getRow(headerRow)
  header.height = 34

  options.columns.forEach((column, index) => {
    const cell = header.getCell(index + 1)
    cell.value = column.header

    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: {
        argb: COLORS.blue,
      },
    }

    cell.font = {
      name: 'Calibri',
      size: 11,
      bold: true,
      color: {
        argb: COLORS.white,
      },
    }

    cell.alignment = {
      horizontal: 'center',
      vertical: 'middle',
      wrapText: true,
    }

    cell.border = {
      top: { style: 'thin', color: { argb: COLORS.gray } },
      bottom: { style: 'thin', color: { argb: COLORS.gray } },
      left: { style: 'thin', color: { argb: COLORS.gray } },
      right: { style: 'thin', color: { argb: COLORS.gray } },
    }
  })

  /*  6.6 FILAS DE DATOS */

  for (let rowNumber = dataStartRow; rowNumber <= lastDataRow; rowNumber++) {
    const row = worksheet.getRow(rowNumber)

    row.height = 23

    options.columns.forEach((column, index) => {
      const cell = row.getCell(index + 1)

      cell.font = {
        name: 'Calibri',
        size: 11,
        color: {
          argb: COLORS.text,
        },
      }

      cell.alignment = {
        horizontal:
          column.align ??
          (column.type === 'number' ||
          column.type === 'currency' ||
          column.type === 'integer'
            ? 'right'
            : column.type === 'date'
              ? 'center'
              : 'left'),
        vertical: 'middle',
      }

      const numberFormat = getNumberFormat(column.type)

      if (numberFormat) {
        cell.numFmt = numberFormat
      }

      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: {
          argb:
            (rowNumber - dataStartRow) % 2 === 0
              ? COLORS.white
              : COLORS.lightBlue,
        },
      }

      cell.border = {
        top: { style: 'thin', color: { argb: COLORS.gray } },
        bottom: { style: 'thin', color: { argb: COLORS.gray } },
        left: { style: 'thin', color: { argb: COLORS.gray } },
        right: { style: 'thin', color: { argb: COLORS.gray } },
      }
    })
  }

  /*  6.7 FORMATO CONDICIONAL DE STOCK */

  if (options.stockCondition && lastDataRow >= dataStartRow) {
    const stockColumnIndex = options.columns.findIndex(
      (column) => column.key === options.stockCondition?.stockKey,
    )

    const minimumColumnIndex = options.columns.findIndex(
      (column) => column.key === options.stockCondition?.minimumStockKey,
    )

    if (stockColumnIndex >= 0 && minimumColumnIndex >= 0) {
      const stockLetter = getColumnLetter(stockColumnIndex + 1)
      const minimumLetter = getColumnLetter(minimumColumnIndex + 1)
      const range = `${stockLetter}${dataStartRow}:${stockLetter}${lastDataRow}`

      worksheet.addConditionalFormatting({
        ref: range,
        rules: [
          {
            type: 'expression',
            priority: 1,
            formulae: [
              `AND($${stockLetter}${dataStartRow}>0,$${stockLetter}${dataStartRow}>$${minimumLetter}${dataStartRow})`,
            ],
            style: {
              fill: {
                type: 'pattern',
                pattern: 'solid',
                bgColor: { argb: COLORS.green },
              },
              font: {
                color: { argb: COLORS.greenText },
                bold: true,
              },
            },
          },
          {
            type: 'expression',
            priority: 2,
            formulae: [
              `AND($${stockLetter}${dataStartRow}>0,$${stockLetter}${dataStartRow}<=$${minimumLetter}${dataStartRow})`,
            ],
            style: {
              fill: {
                type: 'pattern',
                pattern: 'solid',
                bgColor: { argb: COLORS.yellow },
              },
              font: {
                color: { argb: COLORS.yellowText },
                bold: true,
              },
            },
          },
        ],
      })
    }
  }

  /*  6.8 FILA DE TOTALES CON FÓRMULAS */

  const totalColumns = options.columns
    .map((column, index) => ({
      ...column,
      index: index + 1,
    }))
    .filter((column) => column.total)

  if (totalColumns.length > 0) {
    const totalRowNumber = lastDataRow + 1
    const totalRow = worksheet.getRow(totalRowNumber)

    totalRow.getCell(1).value = options.totalLabel ?? 'TOTALES'

    options.columns.forEach((column, index) => {
      if (!column.total) return

      const letter = getColumnLetter(index + 1)

      totalRow.getCell(index + 1).value = {
        formula:
          `SUM(${letter}${dataStartRow}:${letter}${lastDataRow})`,
      }

      const numberFormat = getNumberFormat(column.type)

      if (numberFormat) {
        totalRow.getCell(index + 1).numFmt = numberFormat
      }
    })

    totalRow.height = 27

    totalRow.eachCell((cell) => {
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: {
          argb: COLORS.purple,
        },
      }

      cell.font = {
        name: 'Calibri',
        size: 11,
        bold: true,
        color: {
          argb: COLORS.purpleDark,
        },
      }

      cell.border = {
        top: { style: 'thin', color: { argb: COLORS.gray } },
        bottom: { style: 'thin', color: { argb: COLORS.gray } },
        left: { style: 'thin', color: { argb: COLORS.gray } },
        right: { style: 'thin', color: { argb: COLORS.gray } },
      }
    })

    worksheet.pageSetup.printArea =
      `A1:${lastColumnLetter}${totalRowNumber}`
  }

  /*  6.9 FILTROS AUTOMÁTICOS */

  if (lastDataRow >= dataStartRow) {
    worksheet.autoFilter = {
      from: {
        row: headerRow,
        column: 1,
      },
      to: {
        row: lastDataRow,
        column: lastColumn,
      },
    }
  }

  /*  6.10 ANCHOS DE COLUMNAS */

  options.columns.forEach((column, index) => {
    const letter = getColumnLetter(index + 1)
    const headerLength = column.header.length

    let maximumLength = headerLength

    for (let rowNumber = dataStartRow; rowNumber <= lastDataRow; rowNumber++) {
      const value = worksheet.getCell(rowNumber, index + 1).value
      const textValue =
        value === null || value === undefined
          ? ''
          : String(value)

      maximumLength = Math.max(maximumLength, textValue.length)
    }

    worksheet.getColumn(letter).width =
      column.width ?? Math.min(Math.max(maximumLength + 3, 14), 34)
  })
}

/*  7. CREACIÓN DEL LIBRO */

export function createWorkbook(): ExcelJS.Workbook {
  const workbook = new ExcelJS.Workbook()

  workbook.creator = 'VALERY POS'
  workbook.lastModifiedBy = 'VALERY POS'
  workbook.created = new Date()
  workbook.modified = new Date()
  workbook.subject = 'Reportes del sistema VALERY POS'
  workbook.company = 'Droguería y Colmena Valery'

  return workbook
}

/*  8. DESCARGA DEL ARCHIVO */

export async function downloadWorkbook(
  workbook: ExcelJS.Workbook,
  fileName: string,
): Promise<void> {
  const buffer = await workbook.xlsx.writeBuffer()

  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })

  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')

  link.href = url
  link.download = fileName.endsWith('.xlsx')
    ? fileName
    : `${fileName}.xlsx`

  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)

  URL.revokeObjectURL(url)
}
