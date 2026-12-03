const formatoPesosColombianos = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  maximumFractionDigits: 0,
})

const formatoNumeroColombiano = new Intl.NumberFormat('es-CO', {
  maximumFractionDigits: 2,
})

export function formatoPesos(valor: number): string {
  return formatoPesosColombianos.format(valor)
}

export function formatoNumero(valor: number): string {
  return formatoNumeroColombiano.format(valor)
}

export function formatoFechaCorta(texto: string): string {
  return new Intl.DateTimeFormat('es-CO', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
    .format(new Date(texto))
    .replace(/\./g, '')
    .replace(/ de /g, ' ')
}


export function formatoHora(fecha: Date): string {
  return new Intl.DateTimeFormat('es-CO', { hour: 'numeric', minute: '2-digit' }).format(fecha)
}

const NOMBRES_FORMA_PAGO: Record<string, string> = {
  cash: 'Efectivo',
  debit_card: 'Tarjeta débito',
  credit_card: 'Tarjeta crédito',
  bank_transfer: 'Transferencia',
  other: 'Otro',
}

export function nombreFormaPago(codigo: string): string {
  return NOMBRES_FORMA_PAGO[codigo] ?? codigo
}

/** Variación porcentual contra el periodo anterior. Devuelve null si no hay con qué comparar. */
export function variacionPorcentual(actual: number, anterior: number): number | null {
  if (anterior === 0) return null
  return ((actual - anterior) / anterior) * 100
}