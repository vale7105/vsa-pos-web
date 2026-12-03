/*  1. IMPORTACIONES */

import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'

import type {
  PdfTableOptions,
} from '../types/exportTypes'

/*  2. CONFIGURACIÓN GENERAL */

const PRIMARY_COLOR: [number, number, number] = [57, 120, 213]

const TEXT_COLOR: [number, number, number] = [45, 55, 72]

/*  3. FORMATO DE FECHA */

export const formatPdfDate = (date: Date | string = new Date()): string => {
  const parsedDate = new Date(date)

  if (Number.isNaN(parsedDate.getTime())) {
    return 'Fecha no disponible'
  }

  return new Intl.DateTimeFormat('es-CO', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(parsedDate)
}

/*  4. CREAR DOCUMENTO PDF */

export const createPdfDocument = (
  orientation: 'portrait' | 'landscape' = 'portrait',
): jsPDF => {
  return new jsPDF({
    orientation,
    unit: 'mm',
    format: 'a4',
  })
}

/*  5. ENCABEZADO DEL DOCUMENTO */

export const addPdfHeader = (
  doc: jsPDF,
  title: string,
  subtitle?: string,
): number => {
  const pageWidth = doc.internal.pageSize.getWidth()

  doc.setFillColor(...PRIMARY_COLOR)
  doc.rect(0, 0, pageWidth, 27, 'F')

  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(16)

  doc.text('VALERY POS', 14, 11)

  doc.setFontSize(12)
  doc.text(title, 14, 19)

  let nextY = 35

  if (subtitle) {
    doc.setTextColor(...TEXT_COLOR)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)

    doc.text(subtitle, 14, nextY)
    nextY += 7
  }

  doc.setTextColor(...TEXT_COLOR)
  doc.setFontSize(8)

  doc.text(
    `Generado: ${formatPdfDate()}`,
    pageWidth - 14,
    19,
    { align: 'right' },
  )

  return nextY
}

/*  6. AGREGAR TABLA AL PDF */

export const addPdfTable = (
  doc: jsPDF,
  options: PdfTableOptions,
  startY: number,
): void => {
  autoTable(doc, {
    startY,
    head: [
      options.columns.map((column) => column.header),
    ],
    body: options.rows.map((row) =>
      options.columns.map((column) => {
        const value = row[column.dataKey]

        return value === null || value === undefined
          ? ''
          : String(value)
      }),
    ),
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8,
      cellPadding: 2.5,
      textColor: TEXT_COLOR,
      overflow: 'linebreak',
    },
    headStyles: {
      fillColor: PRIMARY_COLOR,
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    alternateRowStyles: {
      fillColor: [245, 248, 252],
    },
    margin: {
      left: 14,
      right: 14,
      bottom: 20,
    },
  })
}

/*  7. PIE DE PÁGINA */

export const addPdfFooter = (doc: jsPDF): void => {
  const pageCount = doc.getNumberOfPages()

  for (let page = 1; page <= pageCount; page += 1) {
    doc.setPage(page)

    const pageWidth = doc.internal.pageSize.getWidth()
    const pageHeight = doc.internal.pageSize.getHeight()

    doc.setDrawColor(220, 225, 232)
    doc.line(14, pageHeight - 15, pageWidth - 14, pageHeight - 15)

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(110, 120, 135)

    doc.text(
      'VALERY POS - Documento de uso interno',
      14,
      pageHeight - 9,
    )

    doc.text(
      `Página ${page} de ${pageCount}`,
      pageWidth - 14,
      pageHeight - 9,
      { align: 'right' },
    )
  }
}

/*  8. DESCARGAR DOCUMENTO PDF */

export const downloadPdf = (
  doc: jsPDF,
  filename: string,
): void => {
  const finalName = filename.toLowerCase().endsWith('.pdf')
    ? filename
    : `${filename}.pdf`

  doc.save(finalName)
}

/*  9. EXPORTAR TABLA GENERAL A PDF */

export const exportTableToPdf = (
  options: PdfTableOptions,
): void => {
  const doc = createPdfDocument(options.orientation)

  const startY = addPdfHeader(
    doc,
    options.title,
    options.subtitle,
  )

  addPdfTable(doc, options, startY)
  addPdfFooter(doc)

  downloadPdf(
    doc,
    options.filename || 'reporte-valery-pos',
  )
}