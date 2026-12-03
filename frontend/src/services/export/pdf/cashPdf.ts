/*  1. IMPORTACIONES */

import {
  createPdfDocument,
  addPdfHeader,
  addPdfTable,
  addPdfFooter,
  downloadPdf,
} from './pdfService'

import type {
  CashExportSession,
  CashExportSale,
} from '../excel/cashExcel'

/*  2. FORMATO DE MONEDA */

const formatCurrency = (value: number): string => {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(value || 0)
}

/*  3. FORMATO DE FECHA */

const formatDate = (value?: string): string => {
  if (!value) return 'No disponible'

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) return 'No disponible'

  return new Intl.DateTimeFormat('es-CO', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date)
}

/*  4. CALCULAR RESUMEN DE VENTAS */

const calculateSales = (sales: CashExportSale[]) => {
  const cash = sales
    .filter((sale) => sale.paymentMethod === 'Efectivo')
    .reduce((total, sale) => total + sale.total, 0)

  const transfer = sales
    .filter((sale) => sale.paymentMethod === 'Transferencia')
    .reduce((total, sale) => total + sale.total, 0)

  const qr = sales
    .filter((sale) => sale.paymentMethod === 'QR')
    .reduce((total, sale) => total + sale.total, 0)

  return {
    cash,
    transfer,
    qr,
    total: cash + transfer + qr,
  }
}

/*  5. EXPORTAR CIERRE DE CAJA A PDF */

export const exportCashClosurePdf = (
  session: CashExportSession,
  sales: CashExportSale[] = session.sales,
  cashierName?: string,
): void => {
  const doc = createPdfDocument('portrait')

  const summary = calculateSales(sales)

  const incomes = session.movements
    .filter((movement) => movement.type === 'Ingreso')
    .reduce((total, movement) => total + movement.amount, 0)

  const withdrawals = session.movements
    .filter((movement) => movement.type === 'Retiro')
    .reduce((total, movement) => total + movement.amount, 0)

  const expectedCash =
    session.initialCash +
    summary.cash +
    incomes -
    withdrawals

  const countedCash = session.countedCash ?? 0
  const difference = countedCash - expectedCash

  /*  6. ENCABEZADO */

  const startY = addPdfHeader(
    doc,
    'COMPROBANTE DE CIERRE DE CAJA',
    `Jornada ${session.id}`,
  )

  /*  7. INFORMACIÓN DE LA JORNADA */

  const rows = [
    {
      concept: 'Responsable',
      value: cashierName || session.cashierName || 'No registrado',
    },
    {
      concept: 'Fecha de apertura',
      value: formatDate(session.openedAt),
    },
    {
      concept: 'Fecha de cierre',
      value: formatDate(session.closedAt),
    },
    {
      concept: 'Estado',
      value: session.status,
    },
    {
      concept: 'Base inicial',
      value: formatCurrency(session.initialCash),
    },
    {
      concept: 'Ventas en efectivo',
      value: formatCurrency(summary.cash),
    },
    {
      concept: 'Ventas por transferencia',
      value: formatCurrency(summary.transfer),
    },
    {
      concept: 'Ventas por QR',
      value: formatCurrency(summary.qr),
    },
    {
      concept: 'Total de ventas',
      value: formatCurrency(summary.total),
    },
    {
      concept: 'Ingresos manuales',
      value: formatCurrency(incomes),
    },
    {
      concept: 'Retiros manuales',
      value: formatCurrency(withdrawals),
    },
    {
      concept: 'Efectivo esperado',
      value: formatCurrency(expectedCash),
    },
    {
      concept: 'Efectivo contado',
      value: formatCurrency(countedCash),
    },
    {
      concept: 'Diferencia',
      value: formatCurrency(difference),
    },
  ]

  addPdfTable(
    doc,
    {
      title: 'Resumen de cierre',
      columns: [
        { header: 'Concepto', dataKey: 'concept' },
        { header: 'Valor', dataKey: 'value' },
      ],
      rows,
    },
    startY,
  )

  /*  8. MOVIMIENTOS DE CAJA */

  const movementRows = session.movements.map((movement) => ({
    type: movement.type,
    description: movement.description,
    date: formatDate(movement.date),
    amount: formatCurrency(movement.amount),
  }))

  const movementStartY =
    (doc as any).lastAutoTable?.finalY + 10 || startY + 100

  if (movementRows.length > 0) {
    addPdfTable(
      doc,
      {
        title: 'Movimientos registrados',
        columns: [
          { header: 'Tipo', dataKey: 'type' },
          { header: 'Descripción', dataKey: 'description' },
          { header: 'Fecha', dataKey: 'date' },
          { header: 'Valor', dataKey: 'amount' },
        ],
        rows: movementRows,
      },
      movementStartY,
    )
  }

  /*  9. VENTAS DE LA JORNADA */

  const saleRows = sales.map((sale) => ({
    receipt: sale.receiptNumber,
    date: formatDate(sale.date),
    customer: sale.customerName || 'Cliente general',
    payment: sale.paymentMethod,
    total: formatCurrency(sale.total),
  }))

  const salesStartY =
    (doc as any).lastAutoTable?.finalY + 10 ||
    movementStartY + 30

  if (saleRows.length > 0) {
    addPdfTable(
      doc,
      {
        title: 'Ventas registradas',
        columns: [
          { header: 'Recibo', dataKey: 'receipt' },
          { header: 'Fecha', dataKey: 'date' },
          { header: 'Cliente', dataKey: 'customer' },
          { header: 'Pago', dataKey: 'payment' },
          { header: 'Total', dataKey: 'total' },
        ],
        rows: saleRows,
      },
      salesStartY,
    )
  }

  /*  10. PIE DE PÁGINA Y DESCARGA */

  addPdfFooter(doc)

  downloadPdf(
    doc,
    `cierre-caja-${session.id}`,
  )
}