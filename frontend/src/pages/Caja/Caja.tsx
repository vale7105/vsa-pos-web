import { useEffect, useMemo, useState, } from 'react'
import type { FormEvent } from 'react'
import {
  Wallet,
  LockKeyhole,
  LockKeyholeOpen,
  Banknote,
  Coins,
  ArrowDownCircle,
  ArrowUpCircle,
  ArrowLeftRight,
  QrCode,
  Clock3,
  ClipboardList,
  CheckCircle2,
  AlertTriangle,
  Plus,
  X,
  History,
  Calculator,
  FileSpreadsheet,
  FileText,
  Users,
  HandCoins,
  Minus,
} from 'lucide-react'
import './Caja.css'

import {
  exportCashSessionsExcel,
} from '../../services/export/excel/cashExcel'

import type {
  CashExportSession,
  CashExportSale,
} from '../../services/export/excel/cashExcel'

import {
  exportCashClosurePdf,
} from '../../services/export/pdf/cashPdf'

import {
  getLocalSession,
} from '../../auth/localAuth'

import type {
  AuthSession,
} from '../../auth/localAuth'

import {
  getCashSessions,
  getActiveCashSession,
  getActiveShift,
  subscribeCashManagement,
  getCashDenominations,
  createCashCount,
  openCashSession,
  deliverCashShift,
  receiveCashShift,
  registerCashMovement,
  calculateExpectedCash,
  closeCashSession,
  cancelPendingDelivery,
} from '../../services/cashManagement'

import type {
  CashSession,
  CashMovement,
} from '../../services/cashManagement'

/*  1. TIPOS */

type PaymentMethod =
  | 'Efectivo'
  | 'Transferencia'
  | 'QR'
  | 'Tarjeta débito'
  | 'Tarjeta crédito'

type Sale = {
  id: string
  receiptNumber: string
  date: string
  total: number
  paymentMethod: PaymentMethod
  status: 'Completada'
  cashSessionId?: string
  cashierId?: string
}

/*  2. ALMACENAMIENTO */

const SALES_STORAGE_KEY = 'valery-pos-sales'

/*  3. FORMATO DE MONEDA */

const formatCOP = (value: number) =>
  new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(value || 0)

/*  4. FORMATO DE FECHA */

const formatDateTime = (value?: string) => {
  if (!value) return '—'

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) return '—'

  return date.toLocaleString('es-CO', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

/*  5. LEER VENTAS */

function readSales(): Sale[] {
  try {
    const value = localStorage.getItem(SALES_STORAGE_KEY)
    const parsed = value ? JSON.parse(value) : []

    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}
/*  6. COMPONENTE DE CONTEO (billetes a la izquierda, monedas a la derecha) */

// Desde este valor hacia arriba se cuentan como billetes; por debajo, como monedas.
const BILL_MIN_VALUE = 1000

const pluralize = (count: number, singular: string, plural: string) =>
  `${count} ${count === 1 ? singular : plural}`

interface CashCountFieldsProps {
  title: string
  value: Record<number, number>
  onChange: (value: Record<number, number>) => void
}

function CashCountFields({
  title,
  value,
  onChange,
}: CashCountFieldsProps) {
  const denominations = getCashDenominations()

  const bills = denominations
    .filter((denomination) => denomination >= BILL_MIN_VALUE)
    .sort((a, b) => b - a)

  const coins = denominations
    .filter((denomination) => denomination < BILL_MIN_VALUE)
    .sort((a, b) => b - a)

  const amountOf = (list: number[]) =>
    list.reduce(
      (sum, denomination) =>
        sum + denomination * (value[denomination] || 0),
      0,
    )

  const piecesOf = (list: number[]) =>
    list.reduce(
      (sum, denomination) => sum + (value[denomination] || 0),
      0,
    )

  const billsTotal = amountOf(bills)
  const coinsTotal = amountOf(coins)
  const billsCount = piecesOf(bills)
  const coinsCount = piecesOf(coins)
  const total = billsTotal + coinsTotal

  const setQuantity = (denomination: number, quantity: number) => {
    onChange({
      ...value,
      [denomination]: Math.max(0, Math.floor(quantity) || 0),
    })
  }

  const renderRow = (denomination: number, unit: string) => {
    const quantity = value[denomination] || 0

    return (
      <div
        className={`cash-denomination-row${quantity > 0 ? ' has-quantity' : ''}`}
        key={denomination}
      >
        <div className="cash-denomination-label">
          <span className="cash-denomination-value">
            {formatCOP(denomination)}
          </span>

          <span className="cash-denomination-amount">
            {quantity > 0
              ? `Subtotal ${formatCOP(denomination * quantity)}`
              : 'Sin contar'}
          </span>
        </div>

        <div className="cash-quantity-control">
          <button
            type="button"
            aria-label={`Quitar uno de ${formatCOP(denomination)}`}
            onClick={() => setQuantity(denomination, quantity - 1)}
            disabled={quantity === 0}
          >
            <Minus size={17} />
          </button>

          <input
            type="number"
            inputMode="numeric"
            min="0"
            step="1"
            value={quantity === 0 ? '' : quantity}
            placeholder="0"
            aria-label={`Cantidad de ${unit} de ${formatCOP(denomination)}`}
            onChange={(event) =>
              setQuantity(denomination, Number(event.target.value))
            }
          />

          <button
            type="button"
            aria-label={`Agregar uno de ${formatCOP(denomination)}`}
            onClick={() => setQuantity(denomination, quantity + 1)}
          >
            <Plus size={17} />
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="cash-denomination-section">
      <h3>{title}</h3>

      <div className="cash-denomination-columns">
        <div className="cash-denomination-column bills">
          <h4 className="cash-denomination-heading">
            <Banknote size={18} />
            Billetes
          </h4>

          {bills.map((denomination) => renderRow(denomination, 'billetes'))}

          <div className="cash-denomination-subtotal">
            <div>
              <span>Total billetes</span>
              <small>{pluralize(billsCount, 'billete', 'billetes')}</small>
            </div>

            <strong>{formatCOP(billsTotal)}</strong>
          </div>
        </div>

        <div className="cash-denomination-column coins">
          <h4 className="cash-denomination-heading">
            <Coins size={18} />
            Monedas
          </h4>

          {coins.map((denomination) => renderRow(denomination, 'monedas'))}

          <div className="cash-denomination-subtotal">
            <div>
              <span>Total monedas</span>
              <small>{pluralize(coinsCount, 'moneda', 'monedas')}</small>
            </div>

            <strong>{formatCOP(coinsTotal)}</strong>
          </div>
        </div>
      </div>

      <div className="cash-denomination-total">
        <div>
          <span>Total contado</span>
          <small>
            {pluralize(billsCount, 'billete', 'billetes')} y{' '}
            {pluralize(coinsCount, 'moneda', 'monedas')}
          </small>
        </div>

        <strong>{formatCOP(total)}</strong>
      </div>
    </div>
  )
}

/*  8. COMPONENTE CAJA */

interface CajaProps {
  session?: AuthSession | null
}

export default function Caja({
  session: providedSession,
}: CajaProps) {
  const authSession = providedSession ?? getLocalSession()

  const [sales, setSales] = useState<Sale[]>(readSales)

  const [sessions, setSessions] = useState<CashSession[]>(
    getCashSessions,
  )

  const [openingValues, setOpeningValues] = useState<
    Record<number, number>
  >({})

  const [deliveryValues, setDeliveryValues] = useState<
    Record<number, number>
  >({})

  const [receivedValues, setReceivedValues] = useState<
    Record<number, number>
  >({})

  const [finalValues, setFinalValues] = useState<
    Record<number, number>
  >({})

  const [movementType, setMovementType] =
    useState<'Ingreso' | 'Retiro'>('Ingreso')

  const [movementDescription, setMovementDescription] = useState('')
  const [movementAmount, setMovementAmount] = useState('')
  const [showMovementForm, setShowMovementForm] = useState(false)

  const [activeTab, setActiveTab] =
    useState<'resumen' | 'historial'>('resumen')

  const [feedback, setFeedback] = useState('')
  const [feedbackType, setFeedbackType] =
    useState<'success' | 'error' | 'info'>('info')

  const [showCloseConfirmation, setShowCloseConfirmation] =
    useState(false)

  const [showDeliveryForm, setShowDeliveryForm] = useState(false)
  const [showReceiveForm, setShowReceiveForm] = useState(false)

  const [deliveryNotes, setDeliveryNotes] = useState('')
  const [receivedNotes, setReceivedNotes] = useState('')

  const [exportFromDate, setExportFromDate] = useState('')
  const [exportToDate, setExportToDate] = useState('')
  const [exporting, setExporting] = useState(false)

  /*  9. ACTUALIZAR INFORMACIÓN */

  function refreshCash() {
    setSessions(getCashSessions())
  }

  useEffect(() => {
    const refreshSales = () => {
      setSales(readSales())
    }

    const refreshAll = () => {
      refreshSales()
      refreshCash()
    }

    window.addEventListener('storage', refreshAll)
    window.addEventListener(
      'valery-pos-sales-updated',
      refreshSales,
    )

    const unsubscribe = subscribeCashManagement(refreshCash)

    return () => {
      window.removeEventListener('storage', refreshAll)
      window.removeEventListener(
        'valery-pos-sales-updated',
        refreshSales,
      )
      unsubscribe()
    }
  }, [])

  /*  10. CAJA Y TURNO ACTUAL */

  const activeSession = useMemo(
    () => sessions.find((item) => item.status === 'Abierta') ?? null,
    [sessions],
  )

  const activeShift = activeSession && authSession
    ? getActiveShift(activeSession, authSession.userId)
    : null

  const pendingDelivery = activeSession?.deliveries.find(
    (delivery) => delivery.status === 'Pendiente',
  )

  const canReceiveDelivery = Boolean(
    pendingDelivery &&
    authSession &&
    pendingDelivery.deliveredBy.userId !== authSession.userId,
  )

  /*  11. VENTAS DE LA JORNADA */

  const sessionSales = useMemo(() => {
    if (!activeSession) return []

    const openedAt = new Date(activeSession.openedAt).getTime()

    return sales.filter((sale) => {
      const saleTime = new Date(sale.date).getTime()

      const belongsToSession = sale.cashSessionId
        ? sale.cashSessionId === activeSession.id
        : saleTime >= openedAt

      return (
        sale.status === 'Completada' &&
        belongsToSession
      )
    })
  }, [sales, activeSession])

  /*  12. TOTALES POR MEDIO DE PAGO */

  const cashSales = sessionSales
    .filter((sale) => sale.paymentMethod === 'Efectivo')
    .reduce((sum, sale) => sum + sale.total, 0)

  const transferSales = sessionSales
    .filter((sale) => sale.paymentMethod === 'Transferencia')
    .reduce((sum, sale) => sum + sale.total, 0)

  const qrSales = sessionSales
    .filter((sale) => sale.paymentMethod === 'QR')
    .reduce((sum, sale) => sum + sale.total, 0)

  const debitSales = sessionSales
    .filter((sale) => sale.paymentMethod === 'Tarjeta débito')
    .reduce((sum, sale) => sum + sale.total, 0)

  const creditSales = sessionSales
    .filter((sale) => sale.paymentMethod === 'Tarjeta crédito')
    .reduce((sum, sale) => sum + sale.total, 0)

  const totalSales = sessionSales.reduce(
    (sum, sale) => sum + sale.total,
    0,
  )

  /*  13. MOVIMIENTOS */

  const movements: CashMovement[] =
    activeSession?.movements ?? []

  const manualIncome = movements
    .filter((movement) => movement.type === 'Ingreso')
    .reduce((sum, movement) => sum + movement.amount, 0)

  const manualWithdrawals = movements
    .filter((movement) => movement.type === 'Retiro')
    .reduce((sum, movement) => sum + movement.amount, 0)

  /*  14. EFECTIVO ESPERADO */

  const expectedCash = activeSession
    ? calculateExpectedCash(activeSession, cashSales)
    : 0

  const finalCountTotal = getCashDenominations().reduce(
    (sum, denomination) =>
      sum + denomination * (finalValues[denomination] || 0),
    0,
  )

  const cashDifference = finalCountTotal - expectedCash

  /*  15. HISTORIAL */

  const history = [...sessions].sort(
    (a, b) =>
      new Date(b.openedAt).getTime() -
      new Date(a.openedAt).getTime(),
  )

  /*  16. MENSAJES */

  function showMessage(
    message: string,
    type: 'success' | 'error' | 'info' = 'info',
  ) {
    setFeedback(message)
    setFeedbackType(type)
  }

  /*  17. OBTENER VENTAS DE UNA JORNADA */

  function getSalesForSession(session: CashSession): Sale[] {
    const openedAt = new Date(session.openedAt).getTime()

    const closedAt = session.closedAt
      ? new Date(session.closedAt).getTime()
      : Date.now()

    return sales.filter((sale) => {
      const saleTime = new Date(sale.date).getTime()

      const belongsToSession = sale.cashSessionId
        ? sale.cashSessionId === session.id
        : saleTime >= openedAt && saleTime <= closedAt

      return (
        sale.status === 'Completada' &&
        belongsToSession
      )
    })
  }

  /*  18. PREPARAR JORNADA PARA EXPORTAR */

  function prepareSessionForExport(
    session: CashSession,
  ): CashExportSession {
    const sessionSalesForExport = getSalesForSession(session)

    const cashTotal = sessionSalesForExport
      .filter((sale) => sale.paymentMethod === 'Efectivo')
      .reduce((sum, sale) => sum + sale.total, 0)

    const calculatedExpected = calculateExpectedCash(
      session,
      cashTotal,
    )

    const exportedSales: CashExportSale[] =
      sessionSalesForExport.map((sale) => ({
        id: sale.id,
        receiptNumber: sale.receiptNumber,
        date: sale.date,
        paymentMethod: sale.paymentMethod as CashExportSale['paymentMethod'],
        total: sale.total,
        items: [],
      }))

    return {
      id: session.id,
      openedAt: session.openedAt,
      closedAt: session.closedAt,
      initialCash: session.initialCount.total,
      status: session.status,
      countedCash: session.finalCount?.total,
      expectedCash: session.expectedCash ?? calculatedExpected,
      difference: session.difference,
      movements: session.movements.map((movement) => ({
        id: movement.id,
        type: movement.type,
        description: movement.description,
        amount: movement.amount,
        date: movement.createdAt,
      })),
      sales: exportedSales,
    }
  }

  /*  19. EXPORTAR PDF */

  function handleExportPdf(session: CashSession) {
    try {
      exportCashClosurePdf(prepareSessionForExport(session))

      showMessage(
        'El comprobante PDF se generó correctamente.',
        'success',
      )
    } catch (error) {
      console.error('Error al exportar PDF:', error)

      showMessage(
        'No fue posible generar el PDF.',
        'error',
      )
    }
  }

  /*  20. EXPORTAR EXCEL */

  async function handleExportExcel() {
    if (
      exportFromDate &&
      exportToDate &&
      exportFromDate > exportToDate
    ) {
      showMessage(
        'La fecha inicial no puede ser posterior a la fecha final.',
        'error',
      )
      return
    }

    try {
      setExporting(true)

      const exportSessions = sessions.map((session) =>
        prepareSessionForExport(session),
      )

      await exportCashSessionsExcel(exportSessions, {
        filename: 'reporte-caja-valery',
        fromDate: exportFromDate || undefined,
        toDate: exportToDate || undefined,
      })

      showMessage(
        'El reporte Excel se descargó correctamente.',
        'success',
      )
    } catch (error) {
      console.error('Error al exportar Excel:', error)

      showMessage(
        'No fue posible generar el archivo Excel.',
        'error',
      )
    } finally {
      setExporting(false)
    }
  }

  /*  21. ABRIR CAJA */

  function handleOpenCash(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!authSession) {
      showMessage('Debes iniciar sesión para abrir la caja.', 'error')
      return
    }

    if (activeSession) {
      showMessage('Ya existe una caja abierta.', 'error')
      return
    }

    try {
      const initialCount = createCashCount(openingValues)

      openCashSession(authSession, initialCount)

      setOpeningValues({})
      refreshCash()

      showMessage('Caja abierta correctamente.', 'success')
    } catch (error) {
      showMessage(
        error instanceof Error
          ? error.message
          : 'No fue posible abrir la caja.',
        'error',
      )
    }
  }

  /*  22. REGISTRAR MOVIMIENTO */

  function handleRegisterMovement(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault()

    if (!authSession || !activeSession) {
      showMessage('No hay una caja abierta.', 'error')
      return
    }

    const amount = Number(movementAmount)

    try {
      if (movementType === 'Retiro' && amount > expectedCash) {
        showMessage(
          'El retiro supera el efectivo disponible en caja.',
          'error',
        )
        return
      }

      registerCashMovement(
        authSession,
        movementType,
        movementDescription,
        amount,
      )

      setMovementDescription('')
      setMovementAmount('')
      setShowMovementForm(false)
      refreshCash()

      showMessage(
        'Movimiento registrado correctamente.',
        'success',
      )
    } catch (error) {
      showMessage(
        error instanceof Error
          ? error.message
          : 'No fue posible registrar el movimiento.',
        'error',
      )
    }
  }

  /*  23. ENTREGAR TURNO */

  function handleDelivery(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!authSession) return

    try {
      const count = createCashCount(deliveryValues)

      deliverCashShift(
        authSession,
        count,
        deliveryNotes,
      )

      setDeliveryValues({})
      setDeliveryNotes('')
      setShowDeliveryForm(false)
      refreshCash()

      showMessage(
        'Entrega registrada. Está pendiente de confirmación por la siguiente trabajadora.',
        'success',
      )
    } catch (error) {
      showMessage(
        error instanceof Error
          ? error.message
          : 'No fue posible registrar la entrega.',
        'error',
      )
    }
  }

  /*  24. RECIBIR TURNO */

  function handleReceive(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!authSession) return

    try {
      const count = createCashCount(receivedValues)

      const shift = receiveCashShift(
        authSession,
        count,
        receivedNotes,
      )

      setReceivedValues({})
      setReceivedNotes('')
      setShowReceiveForm(false)
      refreshCash()

      const delivery = getActiveCashSession()?.deliveries.find(
        (item) => item.toShiftId === shift.id,
      )

      if (delivery && delivery.difference !== 0) {
        showMessage(
          `Turno recibido. Diferencia en la entrega: ${formatCOP(delivery.difference ?? 0)}.`,
          'info',
        )
      } else {
        showMessage('Turno recibido correctamente.', 'success')
      }
    } catch (error) {
      showMessage(
        error instanceof Error
          ? error.message
          : 'No fue posible recibir el turno.',
        'error',
      )
    }
  }

  /*  25. CANCELAR ENTREGA */

  function handleCancelDelivery() {
    if (!authSession) return

    try {
      cancelPendingDelivery(authSession)
      refreshCash()

      showMessage(
        'La entrega pendiente fue cancelada.',
        'success',
      )
    } catch (error) {
      showMessage(
        error instanceof Error
          ? error.message
          : 'No fue posible cancelar la entrega.',
        'error',
      )
    }
  }

  /*  26. CERRAR CAJA */

  function handleCloseCash(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!authSession || !activeSession) return

    try {
      const count = createCashCount(finalValues)

      closeCashSession(
        authSession,
        count,
        cashSales,
      )

      setFinalValues({})
      setShowCloseConfirmation(false)
      refreshCash()

      showMessage(
        'La caja se cerró correctamente.',
        'success',
      )
    } catch (error) {
      showMessage(
        error instanceof Error
          ? error.message
          : 'No fue posible cerrar la caja.',
        'error',
      )
    }
  }

  /*  27. INTERFAZ */

  return (
    <main className="cash-page">
      <header className="cash-header">
        <div className="cash-heading">
          <div className="cash-heading-icon">
            <Wallet size={27} />
          </div>

          <div>
            <span className="cash-eyebrow">VALERY POS</span>
            <h1>Caja</h1>
            <p>
              Controla el efectivo, los turnos, las entregas y el cierre.
            </p>
          </div>
        </div>

        <div className={`cash-status ${activeSession ? 'is-open' : 'is-closed'}`}>
          {activeSession
            ? <LockKeyholeOpen size={18} />
            : <LockKeyhole size={18} />}

          <span>
            {activeSession ? 'Caja abierta' : 'Caja cerrada'}
          </span>
        </div>
      </header>

      <nav className="cash-tabs">
        <button
          type="button"
          className={activeTab === 'resumen' ? 'active' : ''}
          onClick={() => setActiveTab('resumen')}
        >
          <Wallet size={18} />
          Caja actual
        </button>

        <button
          type="button"
          className={activeTab === 'historial' ? 'active' : ''}
          onClick={() => setActiveTab('historial')}
        >
          <History size={18} />
          Historial
          <span>{sessions.length}</span>
        </button>
      </nav>

      {feedback && (
        <div className={`cash-feedback ${feedbackType}`}>
          {feedbackType === 'success'
            ? <CheckCircle2 size={18} />
            : <AlertTriangle size={18} />}

          <span>{feedback}</span>

          <button
            type="button"
            onClick={() => setFeedback('')}
            aria-label="Cerrar mensaje"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {activeTab === 'resumen' && (
        <>
          {!activeSession ? (
            <section className="cash-opening-card">
              <div className="cash-opening-icon">
                <LockKeyholeOpen size={28} />
              </div>

              <div className="cash-opening-copy">
                <h2>Iniciar jornada de caja</h2>
                <p>
                  Cuenta los billetes y monedas disponibles para registrar
                  el efectivo inicial de la jornada.
                </p>
              </div>

              <form
                className="cash-opening-form"
                onSubmit={handleOpenCash}
              >
                <CashCountFields
                  title="Conteo inicial de efectivo"
                  value={openingValues}
                  onChange={setOpeningValues}
                />

                <button type="submit">
                  <LockKeyholeOpen size={18} />
                  Abrir caja
                </button>
              </form>
            </section>
          ) : (
            <>
              <section className="cash-session-banner">
                <div>
                  <span>JORNADA EN CURSO</span>
                  <h2>Control de caja activo</h2>

                  <p>
                    <Clock3 size={15} />
                    Apertura: {formatDateTime(activeSession.openedAt)}
                  </p>

                  <p>
                    <Users size={15} />
                    Responsable actual:{' '}
                    {activeShift?.worker.fullName ??
                      'Pendiente de recibir turno'}
                  </p>
                </div>

                <div className="cash-export-actions">
                  <button
                    type="button"
                    className="cash-add-movement"
                    onClick={() => handleExportPdf(activeSession)}
                  >
                    <FileText size={17} />
                    Exportar PDF
                  </button>

                  {activeShift && (
                    <>
                      <button
                        type="button"
                        className="cash-add-movement"
                        onClick={() => setShowDeliveryForm(true)}
                      >
                        <ArrowLeftRight size={17} />
                        Entregar turno
                      </button>

                      <button
                        type="button"
                        className="cash-close-button"
                        onClick={() => setShowCloseConfirmation(true)}
                      >
                        <LockKeyhole size={17} />
                        Cerrar caja
                      </button>
                    </>
                  )}
                </div>
              </section>

              {pendingDelivery && (
                <section className="cash-panel cash-delivery-panel">
                  <div className="cash-panel-heading">
                    <div>
                      <h2>Entrega de turno pendiente</h2>
                      <p>
                        {pendingDelivery.deliveredBy.fullName} entregó
                        el efectivo. Falta confirmar la recepción.
                      </p>
                    </div>

                    <HandCoins size={24} />
                  </div>

                  <div className="cash-delivery-summary">
                    <div>
                      <span>Dinero entregado</span>
                      <strong>
                        {formatCOP(pendingDelivery.deliveredCount.total)}
                      </strong>
                    </div>

                    <div>
                      <span>Entregado por</span>
                      <strong>
                        {pendingDelivery.deliveredBy.fullName}
                      </strong>
                    </div>
                  </div>

                  {canReceiveDelivery && (
                    <button
                      type="button"
                      className="cash-add-movement"
                      onClick={() => setShowReceiveForm(!showReceiveForm)}
                    >
                      <CheckCircle2 size={17} />
                      Confirmar recepción
                    </button>
                  )}

                  {pendingDelivery.deliveredBy.userId === authSession?.userId && (
                    <button
                      type="button"
                      className="cash-clear-filter"
                      onClick={handleCancelDelivery}
                    >
                      <X size={16} />
                      Cancelar entrega pendiente
                    </button>
                  )}

                  {showReceiveForm && canReceiveDelivery && (
                    <form
                      className="cash-movement-form"
                      onSubmit={handleReceive}
                    >
                      <CashCountFields
                        title="Conteo del dinero recibido"
                        value={receivedValues}
                        onChange={setReceivedValues}
                      />

                      <label htmlFor="cash-receive-notes">
                        Observaciones
                      </label>

                      <textarea
                        id="cash-receive-notes"
                        value={receivedNotes}
                        onChange={(event) =>
                          setReceivedNotes(event.target.value)
                        }
                        placeholder="Observaciones de la entrega..."
                      />

                      <button type="submit" className="cash-save-movement">
                        <CheckCircle2 size={17} />
                        Confirmar y recibir caja
                      </button>
                    </form>
                  )}
                </section>
              )}

              {showDeliveryForm && activeShift && (
                <section className="cash-panel cash-delivery-panel">
                  <div className="cash-panel-heading">
                    <div>
                      <h2>Entregar turno</h2>
                      <p>
                        Cuenta el efectivo físico antes de entregar la caja.
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowDeliveryForm(false)}
                      aria-label="Cerrar entrega"
                    >
                      <X size={18} />
                    </button>
                  </div>

                  <form
                    className="cash-movement-form"
                    onSubmit={handleDelivery}
                  >
                    <CashCountFields
                      title="Conteo de efectivo entregado"
                      value={deliveryValues}
                      onChange={setDeliveryValues}
                    />

                    <label htmlFor="cash-delivery-notes">
                      Observaciones
                    </label>

                    <textarea
                      id="cash-delivery-notes"
                      value={deliveryNotes}
                      onChange={(event) =>
                        setDeliveryNotes(event.target.value)
                      }
                      placeholder="Observaciones de la entrega..."
                    />

                    <button type="submit" className="cash-save-movement">
                      <ArrowLeftRight size={17} />
                      Registrar entrega
                    </button>
                  </form>
                </section>
              )}

              <section className="cash-summary-grid">
                <article className="cash-summary-card opening">
                  <div className="cash-summary-icon">
                    <Wallet size={21} />
                  </div>

                  <span>Base inicial</span>
                  <strong>
                    {formatCOP(activeSession.initialCount.total)}
                  </strong>
                  <small>Dinero al abrir la caja</small>
                </article>

                <article className="cash-summary-card cash-income">
                  <div className="cash-summary-icon">
                    <Banknote size={21} />
                  </div>

                  <span>Ventas en efectivo</span>
                  <strong>{formatCOP(cashSales)}</strong>
                  <small>
                    {sessionSales.filter(
                      (sale) => sale.paymentMethod === 'Efectivo',
                    ).length} ventas
                  </small>
                </article>

                <article className="cash-summary-card transfer">
                  <div className="cash-summary-icon">
                    <ArrowLeftRight size={21} />
                  </div>

                  <span>Transferencias</span>
                  <strong>{formatCOP(transferSales)}</strong>
                  <small>No forman parte del efectivo físico</small>
                </article>

                <article className="cash-summary-card qr">
                  <div className="cash-summary-icon">
                    <QrCode size={21} />
                  </div>

                  <span>Pagos QR</span>
                  <strong>{formatCOP(qrSales)}</strong>
                  <small>No forman parte del efectivo físico</small>
                </article>
              </section>

              <section className="cash-main-grid">
                <div className="cash-panel cash-movements-panel">
                  <div className="cash-panel-heading">
                    <div>
                      <h2>Movimientos de caja</h2>
                      <p>Registra ingresos o retiros de efectivo.</p>
                    </div>

                    {activeShift && (
                      <button
                        type="button"
                        className="cash-add-movement"
                        onClick={() => setShowMovementForm(true)}
                      >
                        <Plus size={17} />
                        Registrar
                      </button>
                    )}
                  </div>

                  {showMovementForm && activeShift && (
                    <form
                      className="cash-movement-form"
                      onSubmit={handleRegisterMovement}
                    >
                      <div className="cash-form-title">
                        <strong>Nuevo movimiento</strong>

                        <button
                          type="button"
                          onClick={() => setShowMovementForm(false)}
                          aria-label="Cerrar formulario"
                        >
                          <X size={17} />
                        </button>
                      </div>

                      <div className="cash-movement-types">
                        <button
                          type="button"
                          className={
                            movementType === 'Ingreso'
                              ? 'selected income'
                              : ''
                          }
                          onClick={() => setMovementType('Ingreso')}
                        >
                          <ArrowDownCircle size={17} />
                          Ingreso
                        </button>

                        <button
                          type="button"
                          className={
                            movementType === 'Retiro'
                              ? 'selected withdrawal'
                              : ''
                          }
                          onClick={() => setMovementType('Retiro')}
                        >
                          <ArrowUpCircle size={17} />
                          Retiro
                        </button>
                      </div>

                      <label htmlFor="cash-movement-description">
                        Motivo
                      </label>

                      <input
                        id="cash-movement-description"
                        value={movementDescription}
                        onChange={(event) =>
                          setMovementDescription(event.target.value)
                        }
                        placeholder="Ej. Compra de sencillo..."
                      />

                      <label htmlFor="cash-movement-amount">
                        Valor
                      </label>

                      <div className="cash-money-input">
                        <span>$</span>

                        <input
                          id="cash-movement-amount"
                          type="number"
                          min="1"
                          step="1"
                          value={movementAmount}
                          onChange={(event) =>
                            setMovementAmount(event.target.value)
                          }
                          placeholder="Valor del movimiento"
                        />
                      </div>

                      <button
                        type="submit"
                        className="cash-save-movement"
                      >
                        <CheckCircle2 size={17} />
                        Guardar movimiento
                      </button>
                    </form>
                  )}

                  {movements.length > 0 ? (
                    <div className="cash-movement-list">
                      {movements.slice().reverse().map((movement) => (
                        <article
                          className="cash-movement-row"
                          key={movement.id}
                        >
                          <div
                            className={`cash-movement-icon ${
                              movement.type === 'Ingreso'
                                ? 'income'
                                : 'withdrawal'
                            }`}
                          >
                            {movement.type === 'Ingreso'
                              ? <ArrowDownCircle size={19} />
                              : <ArrowUpCircle size={19} />}
                          </div>

                          <div className="cash-movement-info">
                            <strong>{movement.description}</strong>
                            <span>
                              {movement.type} · {formatDateTime(movement.createdAt)}
                            </span>
                            <small>
                              Responsable: {movement.worker.fullName}
                            </small>
                          </div>

                          <strong
                            className={
                              movement.type === 'Ingreso'
                                ? 'positive'
                                : 'negative'
                            }
                          >
                            {movement.type === 'Ingreso' ? '+' : '−'}
                            {formatCOP(movement.amount)}
                          </strong>
                        </article>
                      ))}
                    </div>
                  ) : (
                    <div className="cash-empty-state">
                      <ClipboardList size={30} />
                      <strong>No hay movimientos registrados</strong>
                      <p>
                        Los ingresos y retiros manuales aparecerán aquí.
                      </p>
                    </div>
                  )}
                </div>

                <aside className="cash-panel cash-calculation-panel">
                  <div className="cash-panel-heading">
                    <div>
                      <h2>Resumen del efectivo</h2>
                      <p>
                        Dinero que debería estar físicamente en caja.
                      </p>
                    </div>

                    <Calculator size={21} />
                  </div>

                  <div className="cash-calculation-lines">
                    <div>
                      <span>Base inicial</span>
                      <strong>
                        {formatCOP(activeSession.initialCount.total)}
                      </strong>
                    </div>

                    <div>
                      <span>Ventas en efectivo</span>
                      <strong className="positive">
                        + {formatCOP(cashSales)}
                      </strong>
                    </div>

                    <div>
                      <span>Ingresos manuales</span>
                      <strong className="positive">
                        + {formatCOP(manualIncome)}
                      </strong>
                    </div>

                    <div>
                      <span>Retiros manuales</span>
                      <strong className="negative">
                        − {formatCOP(manualWithdrawals)}
                      </strong>
                    </div>
                  </div>

                  <div className="cash-expected-total">
                    <span>Efectivo esperado</span>
                    <strong>{formatCOP(expectedCash)}</strong>
                  </div>

                  <div className="cash-other-payments">
                    <span>Otros medios de pago</span>
                    <strong>
                      {formatCOP(
                        transferSales + qrSales + debitSales + creditSales,
                      )}
                    </strong>

                    <small>
                      Transferencias: {formatCOP(transferSales)} · QR:{' '}
                      {formatCOP(qrSales)}
                    </small>
                    <small>
                      Tarjetas: {formatCOP(debitSales + creditSales)}
                    </small>
                  </div>

                  <div className="cash-total-sales">
                    <span>Total vendido en la jornada</span>
                    <strong>{formatCOP(totalSales)}</strong>
                  </div>
                </aside>
              </section>

              <section className="cash-panel cash-history-panel">
                <div className="cash-panel-heading">
                  <div>
                    <h2>Turnos de la jornada</h2>
                    <p>Responsables que han administrado esta caja.</p>
                  </div>

                  <Users size={22} />
                </div>

                <div className="cash-shift-list">
                  {activeSession.shifts.map((shift) => (
                    <article className="cash-movement-row" key={shift.id}>
                      <div className="cash-movement-icon income">
                        <Users size={19} />
                      </div>

                      <div className="cash-movement-info">
                        <strong>{shift.worker.fullName}</strong>
                        <span>
                          Inicio: {formatDateTime(shift.startedAt)}
                        </span>
                        <small>
                          {shift.worker.role} · {shift.status}
                        </small>
                      </div>

                      <span className="cash-history-status open">
                        {shift.status}
                      </span>
                    </article>
                  ))}
                </div>
              </section>
            </>
          )}
        </>
      )}

      {activeTab === 'historial' && (
        <section className="cash-panel cash-history-panel">
          <div className="cash-panel-heading">
            <div>
              <h2>Historial de cajas</h2>
              <p>
                Consulta las jornadas, responsables y resultados de cierre.
              </p>
            </div>

            <span className="cash-history-count">
              {sessions.length} jornadas
            </span>
          </div>

          <div className="cash-export-filters">
            <div>
              <label htmlFor="cash-export-from">Desde</label>
              <input
                id="cash-export-from"
                type="date"
                value={exportFromDate}
                onChange={(event) => setExportFromDate(event.target.value)}
              />
            </div>

            <div>
              <label htmlFor="cash-export-to">Hasta</label>
              <input
                id="cash-export-to"
                type="date"
                value={exportToDate}
                onChange={(event) => setExportToDate(event.target.value)}
              />
            </div>

            <button
              type="button"
              className="cash-add-movement"
              onClick={handleExportExcel}
              disabled={exporting || sessions.length === 0}
            >
              <FileSpreadsheet size={17} />
              {exporting ? 'Generando Excel...' : 'Exportar Excel'}
            </button>

            {(exportFromDate || exportToDate) && (
              <button
                type="button"
                className="cash-clear-filter"
                onClick={() => {
                  setExportFromDate('')
                  setExportToDate('')
                }}
              >
                <X size={16} />
                Limpiar fechas
              </button>
            )}
          </div>

          {history.length > 0 ? (
            <div className="cash-history-table-wrap">
              <table className="cash-history-table">
                <thead>
                  <tr>
                    <th>Apertura</th>
                    <th>Responsable inicial</th>
                    <th>Responsable cierre</th>
                    <th>Cierre</th>
                    <th>Base inicial</th>
                    <th>Efectivo esperado</th>
                    <th>Efectivo contado</th>
                    <th>Diferencia</th>
                    <th>Estado</th>
                    <th>Comprobante</th>
                  </tr>
                </thead>

                <tbody>
                  {history.map((cashSession) => (
                    <tr key={cashSession.id}>
                      <td>{formatDateTime(cashSession.openedAt)}</td>

                      <td>{cashSession.openedBy.fullName}</td>

                      <td>{cashSession.closedBy?.fullName ?? '—'}</td>

                      <td>{formatDateTime(cashSession.closedAt)}</td>

                      <td>
                        {formatCOP(cashSession.initialCount.total)}
                      </td>

                      <td>
                        {cashSession.expectedCash !== undefined
                          ? formatCOP(cashSession.expectedCash)
                          : 'En curso'}
                      </td>

                      <td>
                        {cashSession.finalCount
                          ? formatCOP(cashSession.finalCount.total)
                          : '—'}
                      </td>

                      <td>
                        {cashSession.difference !== undefined ? (
                          <strong
                            className={
                              cashSession.difference >= 0
                                ? 'positive'
                                : 'negative'
                            }
                          >
                            {cashSession.difference > 0 ? '+' : ''}
                            {formatCOP(cashSession.difference)}
                          </strong>
                        ) : '—'}
                      </td>

                      <td>
                        <span
                          className={`cash-history-status ${
                            cashSession.status === 'Abierta'
                              ? 'open'
                              : 'closed'
                          }`}
                        >
                          {cashSession.status}
                        </span>
                      </td>

                      <td>
                        <button
                          type="button"
                          className="cash-row-export"
                          onClick={() => handleExportPdf(cashSession)}
                          title="Exportar comprobante PDF"
                        >
                          <FileText size={17} />
                          PDF
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="cash-empty-state cash-history-empty">
              <History size={34} />
              <strong>Aún no hay jornadas registradas</strong>
              <p>
                Cuando abras la caja, podrás consultar aquí su historial.
              </p>
            </div>
          )}
        </section>
      )}

      {showCloseConfirmation && activeSession && (
        <div className="cash-modal-overlay">
          <section
            className="cash-close-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="cash-close-title"
          >
            <header>
              <div className="cash-modal-icon">
                <LockKeyhole size={22} />
              </div>

              <button
                type="button"
                onClick={() => setShowCloseConfirmation(false)}
                aria-label="Cerrar"
              >
                <X size={19} />
              </button>
            </header>

            <h2 id="cash-close-title">Cierre definitivo de caja</h2>

            <p>
              Cuenta los billetes y monedas disponibles. El sistema comparará
              el total con el efectivo esperado.
            </p>

            <div className="cash-close-summary">
              <span>Efectivo esperado</span>
              <strong>{formatCOP(expectedCash)}</strong>
            </div>

            <form onSubmit={handleCloseCash}>
              <CashCountFields
                title="Conteo final de efectivo"
                value={finalValues}
                onChange={setFinalValues}
              />

              <div
                className={`cash-difference-preview ${
                  cashDifference === 0
                    ? 'balanced'
                    : cashDifference > 0
                      ? 'surplus'
                      : 'shortage'
                }`}
              >
                <span>
                  {cashDifference === 0
                    ? 'Caja cuadrada'
                    : cashDifference > 0
                      ? 'Sobrante'
                      : 'Faltante'}
                </span>

                <strong>
                  {cashDifference > 0 ? '+' : ''}
                  {formatCOP(cashDifference)}
                </strong>
              </div>

              <div className="cash-modal-actions">
                <button
                  type="button"
                  className="cash-cancel-button"
                  onClick={() => setShowCloseConfirmation(false)}
                >
                  Cancelar
                </button>

                <button
                  type="submit"
                  className="cash-confirm-close"
                >
                  <LockKeyhole size={17} />
                  Confirmar cierre
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </main>
  )
}