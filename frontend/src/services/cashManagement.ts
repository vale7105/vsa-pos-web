
import type { AuthSession } from '../auth/localAuth'

/*  1. TIPOS DE CAJA Y TURNOS */

export type CashStatus = 'Abierta' | 'Cerrada'

export type ShiftStatus = 'Activo' | 'Entregado' | 'Finalizado'

export type CashMovementType = 'Ingreso' | 'Retiro'

export type CashPaymentMethod =
  | 'Efectivo'
  | 'Transferencia'
  | 'QR'
  | 'Tarjeta débito'
  | 'Tarjeta crédito'

export interface CashDenomination {
  denomination: number
  quantity: number
  subtotal: number
}

export interface CashCount {
  denominations: CashDenomination[]
  total: number
  countedAt: string
}

export interface CashWorker {
  userId: string
  fullName: string
  username: string
  role: AuthSession['role']
}

export interface CashShift {
  id: string
  cashSessionId: string
  worker: CashWorker
  startedAt: string
  endedAt?: string
  status: ShiftStatus
  openingCount: CashCount
  closingCount?: CashCount
  receivedFrom?: string
  deliveredTo?: string
  notes?: string
}

export interface CashDelivery {
  id: string
  cashSessionId: string
  fromShiftId: string
  toShiftId: string
  deliveredBy: CashWorker
  receivedBy?: CashWorker
  deliveredCount: CashCount
  receivedCount?: CashCount
  difference?: number
  status: 'Pendiente' | 'Aceptada' | 'Rechazada'
  createdAt: string
  confirmedAt?: string
  notes?: string
}

export interface CashMovement {
  id: string
  cashSessionId: string
  shiftId: string
  worker: CashWorker
  type: CashMovementType
  description: string
  amount: number
  createdAt: string
}

export interface CashSession {
  id: string
  openedAt: string
  openedBy: CashWorker
  initialCount: CashCount
  status: CashStatus
  shifts: CashShift[]
  deliveries: CashDelivery[]
  movements: CashMovement[]
  closedAt?: string
  closedBy?: CashWorker
  finalCount?: CashCount
  expectedCash?: number
  difference?: number
}

/*  2. CONFIGURACIÓN DEL ALMACENAMIENTO */

const STORAGE_KEY = 'valery-pos-cash-management'

const UPDATE_EVENT = 'valery-pos-cash-management-updated'

const DENOMINATIONS = [
  100000,
  50000,
  20000,
  10000,
  5000,
  2000,
  1000,
  500,
  200,
  100,
  50,
]

/*  3. UTILIDADES */

function createId(): string {
  if (globalThis.crypto?.randomUUID) {
    return globalThis.crypto.randomUUID()
  }

  return `cash-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

function now(): string {
  return new Date().toISOString()
}

function readSessions(): CashSession[] {
  if (typeof window === 'undefined') return []

  try {
    const saved = localStorage.getItem(STORAGE_KEY)

    if (!saved) return []

    const parsed = JSON.parse(saved)

    return Array.isArray(parsed) ? parsed as CashSession[] : []
  } catch {
    return []
  }
}

function saveSessions(sessions: CashSession[]): void {
  if (typeof window === 'undefined') return

  localStorage.setItem(STORAGE_KEY, JSON.stringify(sessions))

  window.dispatchEvent(new CustomEvent(UPDATE_EVENT))
}

function getWorker(session: AuthSession): CashWorker {
  return {
    userId: session.userId,
    fullName: session.fullName,
    username: session.username,
    role: session.role,
  }
}

/*  4. CONTEO DE BILLETES Y MONEDAS */

export function createCashCount(
  quantities: Record<number, number>,
): CashCount {
  const denominations = DENOMINATIONS.map((denomination) => {
    const quantity = Math.max(
      0,
      Math.floor(Number(quantities[denomination]) || 0),
    )

    return {
      denomination,
      quantity,
      subtotal: denomination * quantity,
    }
  })

  return {
    denominations,
    total: denominations.reduce(
      (sum, item) => sum + item.subtotal,
      0,
    ),
    countedAt: now(),
  }
}

export function getEmptyCashCount(): CashCount {
  return createCashCount({})
}

export function getCashDenominations(): number[] {
  return [...DENOMINATIONS]
}

/*  5. CONSULTAS DE CAJA */

export function getCashSessions(): CashSession[] {
  return readSessions().sort(
    (a, b) =>
      new Date(b.openedAt).getTime() -
      new Date(a.openedAt).getTime(),
  )
}

export function getActiveCashSession(): CashSession | null {
  return readSessions().find(
    (session) => session.status === 'Abierta',
  ) ?? null
}

export function getActiveShift(
  cashSession: CashSession,
  userId: string,
): CashShift | null {
  return cashSession.shifts.find(
    (shift) =>
      shift.worker.userId === userId &&
      shift.status === 'Activo',
  ) ?? null
}

export function subscribeCashManagement(
  listener: () => void,
): () => void {
  if (typeof window === 'undefined') return () => undefined

  window.addEventListener(UPDATE_EVENT, listener)

  const handleStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY || event.key === null) {
      listener()
    }
  }

  window.addEventListener('storage', handleStorage)

  return () => {
    window.removeEventListener(UPDATE_EVENT, listener)
    window.removeEventListener('storage', handleStorage)
  }
}

/*  6. APERTURA DE CAJA */

export function openCashSession(
  auth: AuthSession,
  initialCount: CashCount,
): CashSession {
  if (initialCount.total < 0) {
    throw new Error('El efectivo inicial no puede ser negativo.')
  }

  const sessions = readSessions()

  if (sessions.some((session) => session.status === 'Abierta')) {
    throw new Error('Ya existe una caja abierta.')
  }

  const worker = getWorker(auth)

  const shift: CashShift = {
    id: createId(),
    cashSessionId: '',
    worker,
    startedAt: now(),
    status: 'Activo',
    openingCount: initialCount,
  }

  const cashSession: CashSession = {
    id: createId(),
    openedAt: now(),
    openedBy: worker,
    initialCount,
    status: 'Abierta',
    shifts: [],
    deliveries: [],
    movements: [],
  }

  shift.cashSessionId = cashSession.id
  cashSession.shifts = [shift]

  saveSessions([cashSession, ...sessions])

  return cashSession
}

/*  7. ENTREGA DE TURNO */

export function deliverCashShift(
  auth: AuthSession,
  deliveredCount: CashCount,
  notes = '',
): CashDelivery {
  const sessions = readSessions()

  const cashSession = sessions.find(
    (item) => item.status === 'Abierta',
  )

  if (!cashSession) {
    throw new Error('No hay una caja abierta.')
  }

  const worker = getWorker(auth)

  const activeShift = getActiveShift(
    cashSession,
    auth.userId,
  )

  if (!activeShift) {
    throw new Error('No tienes un turno activo en esta caja.')
  }

  if (cashSession.deliveries.some(
    (delivery) => delivery.status === 'Pendiente',
  )) {
    throw new Error('Ya existe una entrega pendiente de confirmar.')
  }

  const delivery: CashDelivery = {
    id: createId(),
    cashSessionId: cashSession.id,
    fromShiftId: activeShift.id,
    toShiftId: '',
    deliveredBy: worker,
    receivedBy: worker,
    deliveredCount,
    status: 'Pendiente',
    createdAt: now(),
    notes,
  }

  activeShift.status = 'Entregado'
  activeShift.endedAt = now()

  cashSession.deliveries.push(delivery)

  saveSessions(sessions)

  return delivery
}

/*  8. RECEPCIÓN DE TURNO */

export function receiveCashShift(
  auth: AuthSession,
  receivedCount: CashCount,
  notes = '',
): CashShift {
  const sessions = readSessions()

  const cashSession = sessions.find(
    (item) => item.status === 'Abierta',
  )

  if (!cashSession) {
    throw new Error('No hay una caja abierta.')
  }

  const worker = getWorker(auth)

  if (cashSession.shifts.some(
    (shift) =>
      shift.worker.userId === auth.userId &&
      shift.status === 'Activo',
  )) {
    throw new Error('Ya tienes un turno activo.')
  }

  const delivery = cashSession.deliveries.find(
    (item) => item.status === 'Pendiente',
  )

  if (!delivery) {
    throw new Error('No hay una entrega pendiente.')
  }

  if (delivery.deliveredBy.userId === auth.userId) {
    throw new Error('La persona que entrega no puede confirmar su propia recepción.')
  }

  const shift: CashShift = {
    id: createId(),
    cashSessionId: cashSession.id,
    worker,
    startedAt: now(),
    status: 'Activo',
    openingCount: receivedCount,
    receivedFrom: delivery.deliveredBy.fullName,
  }

  delivery.toShiftId = shift.id
  delivery.receivedBy = worker
  delivery.receivedCount = receivedCount
  delivery.difference =
    receivedCount.total - delivery.deliveredCount.total
  delivery.status = 'Aceptada'
  delivery.confirmedAt = now()
  delivery.notes = notes || delivery.notes

  cashSession.shifts.push(shift)

  saveSessions(sessions)

  return shift
}

/*  9. REGISTRO DE MOVIMIENTOS */

export function registerCashMovement(
  auth: AuthSession,
  type: CashMovementType,
  description: string,
  amount: number,
): CashMovement {
  const sessions = readSessions()

  const cashSession = sessions.find(
    (item) => item.status === 'Abierta',
  )

  if (!cashSession) {
    throw new Error('No hay una caja abierta.')
  }

  const activeShift = getActiveShift(
    cashSession,
    auth.userId,
  )

  if (!activeShift) {
    throw new Error('No tienes un turno activo.')
  }

  if (!description.trim()) {
    throw new Error('Escribe una descripción del movimiento.')
  }

  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error('El valor debe ser mayor que cero.')
  }

  const movement: CashMovement = {
    id: createId(),
    cashSessionId: cashSession.id,
    shiftId: activeShift.id,
    worker: getWorker(auth),
    type,
    description: description.trim(),
    amount,
    createdAt: now(),
  }

  cashSession.movements.push(movement)

  saveSessions(sessions)

  return movement
}

/*  10. CÁLCULO DE EFECTIVO ESPERADO */

export function calculateExpectedCash(
  cashSession: CashSession,
  cashSales: number,
): number {
  const incomes = cashSession.movements
    .filter((movement) => movement.type === 'Ingreso')
    .reduce((sum, movement) => sum + movement.amount, 0)

  const withdrawals = cashSession.movements
    .filter((movement) => movement.type === 'Retiro')
    .reduce((sum, movement) => sum + movement.amount, 0)

  return (
    cashSession.initialCount.total +
    cashSales +
    incomes -
    withdrawals
  )
}

/*  11. CIERRE DEFINITIVO */
export function closeCashSession(
  auth: AuthSession,
  finalCount: CashCount,
  cashSales: number,
): CashSession {
  const sessions = readSessions()

  const cashSession = sessions.find(
    (item) => item.status === 'Abierta',
  )

  if (!cashSession) {
    throw new Error('No hay una caja abierta.')
  }

  const worker = getWorker(auth)

  const activeShift = getActiveShift(
    cashSession,
    auth.userId,
  )

  if (!activeShift) {
    throw new Error('Debes tener un turno activo para cerrar la caja.')
  }

  const otherActiveShift = cashSession.shifts.find(
    (shift) =>
      shift.status === 'Activo' &&
      shift.worker.userId !== auth.userId,
  )

  if (otherActiveShift) {
    throw new Error(
      'No puedes cerrar la caja mientras otra trabajadora tenga un turno activo.',
    )
  }

  if (
    cashSession.deliveries.some(
      (delivery) => delivery.status === 'Pendiente',
    )
  ) {
    throw new Error('No puedes cerrar la caja con entregas pendientes.')
  }

  const expectedCash = calculateExpectedCash(
    cashSession,
    cashSales,
  )

  activeShift.status = 'Finalizado'
  activeShift.endedAt = now()
  activeShift.closingCount = finalCount

  cashSession.status = 'Cerrada'
  cashSession.closedAt = now()
  cashSession.closedBy = worker
  cashSession.finalCount = finalCount
  cashSession.expectedCash = expectedCash
  cashSession.difference = finalCount.total - expectedCash

  saveSessions(sessions)

  return cashSession
}

/*  12. CANCELAR ENTREGA PENDIENTE */

export function cancelPendingDelivery(
  auth: AuthSession,
): void {
  const sessions = readSessions()

  const cashSession = sessions.find(
    (item) => item.status === 'Abierta',
  )

  if (!cashSession) {
    throw new Error('No hay una caja abierta.')
  }

  const delivery = cashSession.deliveries.find(
    (item) => item.status === 'Pendiente',
  )

  if (!delivery) {
    throw new Error('No existe una entrega pendiente.')
  }

  if (delivery.deliveredBy.userId !== auth.userId) {
    throw new Error('Solo quien entrega puede cancelar esta entrega.')
  }

  const previousShift = cashSession.shifts.find(
    (shift) => shift.id === delivery.fromShiftId,
  )

  if (previousShift) {
    previousShift.status = 'Activo'
    previousShift.endedAt = undefined
  }

  cashSession.deliveries = cashSession.deliveries.filter(
    (item) => item.id !== delivery.id,
  )

  saveSessions(sessions)
}

/*  13. HISTORIAL POR TRABAJADORA */

export function getWorkerCashHistory(
  userId: string,
): CashShift[] {
  return getCashSessions()
    .flatMap((cashSession) => cashSession.shifts)
    .filter((shift) => shift.worker.userId === userId)
    .sort(
      (a, b) =>
        new Date(b.startedAt).getTime() -
        new Date(a.startedAt).getTime(),
    )
}

/*  14. CONSULTAR RESPONSABLE DE CAJA */

export function getCashResponsible(
  cashSession: CashSession,
): CashWorker | null {
  const activeShift = cashSession.shifts.find(
    (shift) => shift.status === 'Activo',
  )

  return activeShift?.worker ?? cashSession.closedBy ?? null
}
