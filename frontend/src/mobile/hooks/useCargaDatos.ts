import { useEffect, useState } from 'react'
import { ApiError } from '../api/apiClient'

interface Estado<T> {
  datos: T | null
  cargando: boolean
  error: ApiError | null
  lento: boolean
  actualizadoEn: Date | null
}

/*Carga datos de la API y entrega los estados que necesita cada pantalla: cargando, lento (servidor despertando), error y datos.
 */
export function useCargaDatos<T>(cargar: () => Promise<T>, dependencias: unknown[] = []) {
  const [estado, setEstado] = useState<Estado<T>>({
    datos: null,
    cargando: true,
    error: null,
    lento: false,
    actualizadoEn: null,
  })
  const [version, setVersion] = useState(0)

  useEffect(() => {
    let activo = true

    setEstado((anterior) => ({ ...anterior, cargando: true, error: null, lento: false }))

    const temporizador = setTimeout(() => {
      if (activo) {
        setEstado((anterior) => (anterior.cargando ? { ...anterior, lento: true } : anterior))
      }
    }, 4000)

    cargar()
      .then((datos) => {
        if (!activo) return
        setEstado({ datos, cargando: false, error: null, lento: false, actualizadoEn: new Date() })
      })
      .catch((error: unknown) => {
        if (!activo) return
        const errorApi =
          error instanceof ApiError
            ? error
            : new ApiError('servidor', 'Algo salió mal. Intenta de nuevo.')
        setEstado((anterior) => ({ ...anterior, cargando: false, lento: false, error: errorApi }))
      })

    return () => {
      activo = false
      clearTimeout(temporizador)
    }
  }, [...dependencias, version])

  return { ...estado, recargar: () => setVersion((v) => v + 1) }
}