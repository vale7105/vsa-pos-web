/*  1. IMPORTACIONES */

import { createWorkbook as createExcelWorkbook } from './excelService'

const createExcelSheet = (
  workbook: ReturnType<typeof createExcelWorkbook>,
  name: string,
  headers: string[],
  rows: unknown[][],
) => {
  const sheet = workbook.addWorksheet(name)
  sheet.addRow(headers)
  rows.forEach((row) => sheet.addRow(row))
  return sheet
}

const downloadExcel = async (
  workbook: ReturnType<typeof createExcelWorkbook>,
  filename: string,
): Promise<void> => {
  const buffer = await workbook.xlsx.writeBuffer()
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')

  link.href = url
  link.download = filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`
  link.click()
  URL.revokeObjectURL(url)
}

/*  2. TIPOS DE CAJA */

export type CashPaymentMethod =
  | 'Efectivo'
  | 'Transferencia'
  | 'QR'

export type CashExportSaleItem = {
  name: string
  barcode?: string
  quantity: number
  unitPrice: number
  subtotal: number
}

export type CashExportSale = {
  id: string
  receiptNumber: string
  date: string
  customerName?: string
  paymentMethod: CashPaymentMethod
  total: number
  cashierName?: string
  items: CashExportSaleItem[]
}

export type CashExportMovement = {
  id: string
  type: 'Ingreso' | 'Retiro'
  description: string
  amount: number
  date: string
}

export type CashExportSession = {
  id: string
  openedAt: string
  closedAt?: string
  initialCash: number
  status: 'Abierta' | 'Cerrada'
  countedCash?: number
  expectedCash?: number
  difference?: number
  cashierName?: string
  movements: CashExportMovement[]
  sales: CashExportSale[]
}

/*  3. FORMATO DE FECHAS Y MONEDA */

const formatDate = (value?: string): string => {
  if (!value) return 'No disponible'

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) return 'No disponible'

  return new Intl.DateTimeFormat('es-CO', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(date)
}

const currency = (value: number): number => {
  return Number(value || 0)
}

/*  4. FILTRAR JORNADAS POR FECHA */

const filterSessionsByDate = (
  sessions: CashExportSession[],
  fromDate?: string,
  toDate?: string,
): CashExportSession[] => {
  return sessions.filter((session) => {
    const sessionDate = new Date(session.openedAt)

    if (Number.isNaN(sessionDate.getTime())) return false

    if (fromDate) {
      const start = new Date(`${fromDate}T00:00:00`)

      if (sessionDate < start) return false
    }

    if (toDate) {
      const end = new Date(`${toDate}T23:59:59.999`)

      if (sessionDate > end) return false
    }

    return true
  })
}

/*  5. RESUMEN DE UNA JORNADA */

const getSessionSummary = (session: CashExportSession) => {
  const cashSales = session.sales
    .filter((sale) => sale.paymentMethod === 'Efectivo')
    .reduce((total, sale) => total + sale.total, 0)

  const transferSales = session.sales
    .filter((sale) => sale.paymentMethod === 'Transferencia')
    .reduce((total, sale) => total + sale.total, 0)

  const qrSales = session.sales
    .filter((sale) => sale.paymentMethod === 'QR')
    .reduce((total, sale) => total + sale.total, 0)

  const incomes = session.movements
    .filter((movement) => movement.type === 'Ingreso')
    .reduce((total, movement) => total + movement.amount, 0)

  const withdrawals = session.movements
    .filter((movement) => movement.type === 'Retiro')
    .reduce((total, movement) => total + movement.amount, 0)

  const totalSales = cashSales + transferSales + qrSales

  const expectedCash =
    session.initialCash +
    cashSales +
    incomes -
    withdrawals

  return {
    cashSales,
    transferSales,
    qrSales,
    incomes,
    withdrawals,
    totalSales,
    expectedCash,
    countedCash: session.countedCash ?? 0,
    difference: session.difference ?? 0,
  }
}

/*  6. CONSOLIDAR PRODUCTOS VENDIDOS */

const getProductSummary = (sessions: CashExportSession[]) => {
  const products = new Map<
    string,
    {
      name: string
      barcode: string
      quantity: number
      total: number
    }
  >()

  sessions.forEach((session) => {
    session.sales.forEach((sale) => {
      sale.items.forEach((item) => {
        const key = item.barcode || item.name
        const existing = products.get(key)

        if (existing) {
          existing.quantity += item.quantity
          existing.total += item.subtotal
        } else {
          products.set(key, {
            name: item.name,
            barcode: item.barcode || '',
            quantity: item.quantity,
            total: item.subtotal,
          })
        }
      })
    })
  })

  return Array.from(products.values())
}

/*  7. EXPORTAR EXCEL DE CAJA */

export const exportCashSessionsExcel = async (
  sessions: CashExportSession[],
  options?: {
    filename?: string
    fromDate?: string
    toDate?: string
  },
): Promise<void> => {
  const filteredSessions = filterSessionsByDate(
    sessions,
    options?.fromDate,
    options?.toDate,
  )

  const workbook = createExcelWorkbook()

  workbook.title = 'Reporte de Caja VALERY POS'
  workbook.subject = 'Resumen de jornadas, ventas y movimientos de caja'

  /*  8. HOJA DE RESUMEN GENERAL */

  const summaryRows = filteredSessions.map((session) => {
    const summary = getSessionSummary(session)

    return [
      session.id,
      formatDate(session.openedAt),
      formatDate(session.closedAt),
      session.cashierName || 'No registrado',
      session.status,
      currency(session.initialCash),
      currency(summary.cashSales),
      currency(summary.transferSales),
      currency(summary.qrSales),
      currency(summary.totalSales),
      currency(summary.incomes),
      currency(summary.withdrawals),
      currency(summary.expectedCash),
      currency(summary.countedCash),
      currency(summary.difference),
    ]
  })

  const summarySheet = createExcelSheet(
    workbook,
    'Resumen general',
    [
      'Jornada',
      'Apertura',
      'Cierre',
      'Cajero',
      'Estado',
      'Base inicial',
      'Ventas efectivo',
      'Ventas transferencia',
      'Ventas QR',
      'Total ventas',
      'Ingresos',
      'Retiros',
      'Efectivo esperado',
      'Efectivo contado',
      'Diferencia',
    ],
    summaryRows,
  )

  summarySheet.getColumn(4).width = 22

  for (let column = 6; column <= 15; column += 1) {
    summarySheet.getColumn(column).numFmt = '"$"#,##0'
    summarySheet.getColumn(column).width = 19
  }

  /*  9. HOJA DE PRODUCTOS VENDIDOS */

  const productRows = getProductSummary(filteredSessions).map((product) => [
    product.name,
    product.barcode,
    product.quantity,
    currency(product.total),
  ])

  const productSheet = createExcelSheet(
    workbook,
    'Productos vendidos',
    [
      'Producto',
      'Código de barras',
      'Cantidad vendida',
      'Total vendido',
    ],
    productRows,
  )

  productSheet.getColumn(1).width = 30
  productSheet.getColumn(2).width = 22
  productSheet.getColumn(4).numFmt = '"$"#,##0'

  /*  10. UNA HOJA POR JORNADA */

  filteredSessions.forEach((session, index) => {
    const summary = getSessionSummary(session)

    const sheetName = `Jornada ${index + 1}`

    const rows = [
      ['Identificador', session.id],
      ['Cajero', session.cashierName || 'No registrado'],
      ['Estado', session.status],
      ['Fecha de apertura', formatDate(session.openedAt)],
      ['Fecha de cierre', formatDate(session.closedAt)],
      ['Base inicial', currency(session.initialCash)],
      ['Ventas en efectivo', currency(summary.cashSales)],
      ['Ventas por transferencia', currency(summary.transferSales)],
      ['Ventas por QR', currency(summary.qrSales)],
      ['Total de ventas', currency(summary.totalSales)],
      ['Ingresos manuales', currency(summary.incomes)],
      ['Retiros manuales', currency(summary.withdrawals)],
      ['Efectivo esperado', currency(summary.expectedCash)],
      ['Efectivo contado', currency(summary.countedCash)],
      ['Diferencia', currency(summary.difference)],
      [],
      ['MOVIMIENTOS DE CAJA'],
      ['Tipo', 'Descripción', 'Fecha', 'Valor'],
      ...session.movements.map((movement) => [
        movement.type,
        movement.description,
        formatDate(movement.date),
        currency(movement.amount),
      ]),
      [],
      ['VENTAS DE LA JORNADA'],
      [
        'Recibo',
        'Fecha',
        'Cliente',
        'Método de pago',
        'Cajero',
        'Total',
      ],
      ...session.sales.map((sale) => [
        sale.receiptNumber,
        formatDate(sale.date),
        sale.customerName || 'Cliente general',
        sale.paymentMethod,
        sale.cashierName || session.cashierName || 'No registrado',
        currency(sale.total),
      ]),
    ]

    const sheet = createExcelSheet(
      workbook,
      sheetName,
      ['Concepto', 'Detalle', 'Información', 'Valor'],
      rows,
    )

    sheet.getColumn(1).width = 26
    sheet.getColumn(2).width = 30
    sheet.getColumn(3).width = 25
    sheet.getColumn(4).width = 19

    sheet.getColumn(4).numFmt = '"$"#,##0'
  })

  /*  11. DESCARGAR ARCHIVO */

  await downloadExcel(
    workbook,
    options?.filename || 'reporte-caja-valery',
  )
}