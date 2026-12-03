export type Periodo = 'dia' | 'semana' | 'mes'

export interface RangoFechas {
  desde: string
  hasta: string
}

export interface RangosDelPeriodo {
  actual: RangoFechas
  anterior: RangoFechas
}

function dosDigitos(n: number) {
  return String(n).padStart(2, '0')
}

/** Convierte una fecha a AAAA-MM-DD usando la hora del celular. */
export function aTextoFecha(fecha: Date): string {
  return `${fecha.getFullYear()}-${dosDigitos(fecha.getMonth() + 1)}-${dosDigitos(fecha.getDate())}`
}

/** Lee AAAA-MM-DD como fecha local (sin correrse un día). */
export function desdeTextoFecha(texto: string): Date {
  const [anio, mes, dia] = texto.slice(0, 10).split('-').map(Number)
  return new Date(anio, mes - 1, dia)
}

function sumarDias(fecha: Date, dias: number): Date {
  return new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate() + dias)
}

export function rangosDelPeriodo(periodo: Periodo, hoy: Date = new Date()): RangosDelPeriodo {
  const dia = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate())

  if (periodo === 'dia') {
    const ayer = sumarDias(dia, -1)
    return {
      actual: { desde: aTextoFecha(dia), hasta: aTextoFecha(dia) },
      anterior: { desde: aTextoFecha(ayer), hasta: aTextoFecha(ayer) },
    }
  }

  if (periodo === 'semana') {
    const diasDesdeLunes = (dia.getDay() + 6) % 7
    const lunes = sumarDias(dia, -diasDesdeLunes)
    const lunesPasado = sumarDias(lunes, -7)
    return {
      actual: { desde: aTextoFecha(lunes), hasta: aTextoFecha(dia) },
      anterior: {
        desde: aTextoFecha(lunesPasado),
        hasta: aTextoFecha(sumarDias(lunesPasado, diasDesdeLunes)),
      },
    }
  }

  const primeroDelMes = new Date(dia.getFullYear(), dia.getMonth(), 1)
  const primeroMesPasado = new Date(dia.getFullYear(), dia.getMonth() - 1, 1)
  const ultimoDiaMesPasado = new Date(dia.getFullYear(), dia.getMonth(), 0).getDate()
  const diaComparable = Math.min(dia.getDate(), ultimoDiaMesPasado)

  return {
    actual: { desde: aTextoFecha(primeroDelMes), hasta: aTextoFecha(dia) },
    anterior: {
      desde: aTextoFecha(primeroMesPasado),
      hasta: aTextoFecha(
        new Date(primeroMesPasado.getFullYear(), primeroMesPasado.getMonth(), diaComparable),
      ),
    },
  }
}