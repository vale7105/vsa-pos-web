import { useEffect, useSyncExternalStore } from 'react'
import type { Dispatch, SetStateAction } from 'react'

/*  1. TIPOS DEL ALMACENAMIENTO COMPARTIDO */

export type ProductModule = 'drogueria' | 'cosmeticos'

export type SharedProductBase = {
  id: number
  barcode: string
}

type SharedProductsState = {
  drogueria: unknown[]
  cosmeticos: unknown[]
  initialized: ProductModule[]
}

const STORAGE_KEY = 'valery-pos-shared-products'

/*  2. ESTADO INTERNO */

const emptyState: SharedProductsState = {
  drogueria: [],
  cosmeticos: [],
  initialized: [],
}

let cachedState: SharedProductsState | null = null

const listeners = new Set<() => void>()

/*  3. LECTURA DEL ALMACENAMIENTO */

function readStorage(): SharedProductsState {
  if (typeof window === 'undefined') {
    return { ...emptyState }
  }

  try {
    const saved = window.localStorage.getItem(STORAGE_KEY)

    if (!saved) return { ...emptyState }

    const parsed = JSON.parse(saved)

    return {
      drogueria: Array.isArray(parsed.drogueria)
        ? parsed.drogueria
        : [],
      cosmeticos: Array.isArray(parsed.cosmeticos)
        ? parsed.cosmeticos
        : [],
      initialized: Array.isArray(parsed.initialized)
        ? parsed.initialized
        : [],
    }
  } catch {
    return { ...emptyState }
  }
}

function getState(): SharedProductsState {
  if (!cachedState) {
    cachedState = readStorage()
  }

  return cachedState
}

/*  4. GUARDAR CAMBIOS */

function saveState(nextState: SharedProductsState) {
  cachedState = nextState

  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(nextState),
      )
    }
  } catch (error) {
    console.error(
      'No fue posible guardar los productos compartidos:',
      error,
    )
  }

  listeners.forEach((listener) => listener())
}

/*  5. SUSCRIPCIÓN A CAMBIOS */

function subscribe(listener: () => void) {
  listeners.add(listener)

  return () => {
    listeners.delete(listener)
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key !== STORAGE_KEY && event.key !== null) return

    cachedState = null
    listeners.forEach((listener) => listener())
  })
}

/*  6. INICIALIZAR CATÁLOGOS */

function initializeModule<T extends SharedProductBase>(
  module: ProductModule,
  initialProducts: T[],
) {
  const currentState = getState()

  if (currentState.initialized.includes(module)) return

  saveState({
    ...currentState,
    [module]: initialProducts,
    initialized: [...currentState.initialized, module],
  })
}

/*  7. OBTENER PRODUCTOS DE UN MÓDULO */

export function getSharedProducts<T extends SharedProductBase>(
  module: ProductModule,
): T[] {
  return getState()[module] as T[]
}

/*  8. ACTUALIZAR PRODUCTOS DE UN MÓDULO */

export function setSharedProducts<T extends SharedProductBase>(
  module: ProductModule,
  update: SetStateAction<T[]>,
) {
  const currentState = getState()
  const currentProducts = currentState[module] as T[]

  const nextProducts =
    typeof update === 'function'
      ? (update as (previous: T[]) => T[])(currentProducts)
      : update

  saveState({
    ...currentState,
    [module]: nextProducts,
    initialized: currentState.initialized.includes(module)
      ? currentState.initialized
      : [...currentState.initialized, module],
  })
}

/*  9. HOOK COMPARTIDO */

export function useSharedProducts<T extends SharedProductBase>(
  module: ProductModule,
  initialProducts: T[],
  initialize = true,
): [T[], Dispatch<SetStateAction<T[]>>] {
  const products = useSyncExternalStore(
    subscribe,
    () => getSharedProducts<T>(module),
    () => initialProducts,
  )

  useEffect(() => {
    if (initialize) {
      initializeModule(module, initialProducts)
    }
  }, [module, initialProducts, initialize])

  const updateProducts: Dispatch<SetStateAction<T[]>> = (update) => {
    setSharedProducts<T>(module, update)
  }

  return [products, updateProducts]
}

/*  10. CONSULTAR TODOS LOS PRODUCTOS */

export function getAllSharedProducts() {
  const state = getState()

  return [
    ...state.drogueria.map((product) => ({
      ...(product as Record<string, unknown>),
      module: 'Droguería' as const,
    })),
    ...state.cosmeticos.map((product) => ({
      ...(product as Record<string, unknown>),
      module: 'Cosméticos' as const,
    })),
  ]
}

/*  11. LIMPIAR ALMACENAMIENTO */

export function clearSharedProducts() {
  saveState({ ...emptyState })
}