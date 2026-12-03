import { useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  Bell,
  BellRing,
  Check,
  CheckCheck,
  Clock,
  Package,
  PackageX,
  Search,
  RefreshCw,
  CalendarDays,
  Eye,
  Filter,
  ClipboardList,
  ArrowRight,
  X,
  CheckCircle2,
  CircleAlert,
  Pill,
  Sparkles,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useSharedProducts } from '../../services/sharedProducts'
import './Alertas.css'

/*  1. TIPOS DE PRODUCTOS */

type DrugProduct = {
  id: number
  name: string
  laboratory: string
  barcode: string
  category: string
  presentation: string
  concentration: string
  batch: string
  purchasePrice: number
  salePrice: number
  stock: number
  minimumStock: number
  expiration: string
  image: string
}

type CosmeticProduct = {
  id: number
  name: string
  type: string
  brand: string
  barcode: string
  category: string
  presentation: string
  variant: string
  batch: string
  purchasePrice: number
  salePrice: number
  stock: number
  minimumStock: number
  expiration: string
  image: string
}

type AlertType = 'agotado' | 'stock-bajo' | 'vencido' | 'por-vencer'
type AlertStatus = 'pendiente' | 'revisada' | 'atendida'
type ModuleType = 'Droguería' | 'Cosméticos'

type ProductAlert = {
  id: string
  productId: number
  productName: string
  barcode: string
  category: string
  brand: string
  batch: string
  expiration: string
  stock: number
  minimumStock: number
  module: ModuleType
  type: AlertType
  daysUntilExpiration?: number
}

type AlertRecord = {
  status: AlertStatus
  updatedAt: string
}

type HistoryRecord = {
  id: string
  alertId: string
  productName: string
  module: ModuleType
  action: string
  date: string
}

const EMPTY_DRUG_PRODUCTS: DrugProduct[] = []
const EMPTY_COSMETIC_PRODUCTS: CosmeticProduct[] = []

const ALERTS_STORAGE_KEY = 'valery-pos-alert-status'
const HISTORY_STORAGE_KEY = 'valery-pos-alert-history'
const EXPIRATION_WARNING_DAYS = 60

/*  2. FUNCIONES AUXILIARES */

function readStoredAlerts(): Record<string, AlertRecord> {
  if (typeof window === 'undefined') return {}

  try {
    const stored = window.localStorage.getItem(ALERTS_STORAGE_KEY)
    return stored ? JSON.parse(stored) : {}
  } catch {
    return {}
  }
}

function readStoredHistory(): HistoryRecord[] {
  if (typeof window === 'undefined') return []

  try {
    const stored = window.localStorage.getItem(HISTORY_STORAGE_KEY)
    return stored ? JSON.parse(stored) : []
  } catch {
    return []
  }
}

function getTodayAtMidnight() {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return today
}

function getExpirationDate(value: string) {
  if (!value) return null

  const date = new Date(`${value}T00:00:00`)

  if (Number.isNaN(date.getTime())) return null

  return date
}

function getDaysUntilExpiration(value: string) {
  const expirationDate = getExpirationDate(value)

  if (!expirationDate) return null

  const difference = expirationDate.getTime() - getTodayAtMidnight().getTime()

  return Math.ceil(difference / (1000 * 60 * 60 * 24))
}

function formatDate(value: string) {
  if (!value) return 'Sin fecha registrada'

  const date = getExpirationDate(value)

  if (!date) return 'Fecha no válida'

  return date.toLocaleDateString('es-CO', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

function formatDateTime(value: string) {
  const date = new Date(value)

  if (Number.isNaN(date.getTime())) return 'Fecha no disponible'

  return date.toLocaleString('es-CO', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function getAlertTypeLabel(type: AlertType) {
  const labels: Record<AlertType, string> = {
    agotado: 'Producto agotado',
    'stock-bajo': 'Stock bajo',
    vencido: 'Producto vencido',
    'por-vencer': 'Próximo a vencer',
  }

  return labels[type]
}

function getStatusLabel(status: AlertStatus) {
  const labels: Record<AlertStatus, string> = {
    pendiente: 'Pendiente',
    revisada: 'Revisada',
    atendida: 'Atendida',
  }

  return labels[status]
}

function getProductBrand(product: DrugProduct | CosmeticProduct, module: ModuleType) {
  return module === 'Droguería'
    ? (product as DrugProduct).laboratory || 'Sin laboratorio'
    : (product as CosmeticProduct).brand || 'Sin marca'
}

/*  3. COMPONENTE PRINCIPAL */

export default function Alertas() {
  const navigate = useNavigate()

  const [drugProducts] = useSharedProducts<DrugProduct>(
    'drogueria',
    EMPTY_DRUG_PRODUCTS,
    false,
  )

  const [cosmeticProducts] = useSharedProducts<CosmeticProduct>(
    'cosmeticos',
    EMPTY_COSMETIC_PRODUCTS,
    false,
  )

  const [alertRecords, setAlertRecords] = useState<Record<string, AlertRecord>>(
    () => readStoredAlerts(),
  )

  const [history, setHistory] = useState<HistoryRecord[]>(() => readStoredHistory())

  const [search, setSearch] = useState('')
  const [moduleFilter, setModuleFilter] = useState('todos')
  const [typeFilter, setTypeFilter] = useState('todos')
  const [statusFilter, setStatusFilter] = useState('todos')
  const [activeTab, setActiveTab] = useState<'alertas' | 'historial'>('alertas')
  const [selectedAlert, setSelectedAlert] = useState<ProductAlert | null>(null)

  /*  4. SINCRONIZACIÓN DE ESTADOS LOCALES */

  useEffect(() => {
    try {
      window.localStorage.setItem(ALERTS_STORAGE_KEY, JSON.stringify(alertRecords))
    } catch (error) {
      console.error('No se pudieron guardar los estados de las alertas:', error)
    }
  }, [alertRecords])

  useEffect(() => {
    try {
      window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history))
    } catch (error) {
      console.error('No se pudo guardar el historial de alertas:', error)
    }
  }, [history])

  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key === ALERTS_STORAGE_KEY) {
        setAlertRecords(readStoredAlerts())
      }

      if (event.key === HISTORY_STORAGE_KEY) {
        setHistory(readStoredHistory())
      }
    }

    window.addEventListener('storage', handleStorage)

    return () => window.removeEventListener('storage', handleStorage)
  }, [])

  /*  5. GENERACIÓN AUTOMÁTICA DE ALERTAS */

  const alerts = useMemo(() => {
    const result: ProductAlert[] = []

    const addProductAlerts = (
      products: (DrugProduct | CosmeticProduct)[],
      module: ModuleType,
    ) => {
      products.forEach((product) => {
        const brand = getProductBrand(product, module)
        const baseAlert = {
          productId: product.id,
          productName: product.name,
          barcode: product.barcode || 'Sin código',
          category: product.category || 'Sin categoría',
          brand,
          batch: product.batch || 'Sin lote',
          expiration: product.expiration || '',
          stock: Number(product.stock) || 0,
          minimumStock: Number(product.minimumStock) || 0,
          module,
        }

        if (product.stock <= 0) {
          result.push({
            ...baseAlert,
            id: `${module}-${product.id}-agotado`,
            type: 'agotado',
          })
        } else if (product.stock <= product.minimumStock) {
          result.push({
            ...baseAlert,
            id: `${module}-${product.id}-stock-bajo`,
            type: 'stock-bajo',
          })
        }

        const daysUntilExpiration = getDaysUntilExpiration(product.expiration)

        if (daysUntilExpiration !== null) {
          if (daysUntilExpiration < 0) {
            result.push({
              ...baseAlert,
              id: `${module}-${product.id}-vencido`,
              type: 'vencido',
              daysUntilExpiration,
            })
          } else if (daysUntilExpiration <= EXPIRATION_WARNING_DAYS) {
            result.push({
              ...baseAlert,
              id: `${module}-${product.id}-por-vencer`,
              type: 'por-vencer',
              daysUntilExpiration,
            })
          }
        }
      })
    }

    addProductAlerts(drugProducts, 'Droguería')
    addProductAlerts(cosmeticProducts, 'Cosméticos')

    return result.sort((a, b) => {
      const priority: Record<AlertType, number> = {
        vencido: 1,
        agotado: 2,
        'por-vencer': 3,
        'stock-bajo': 4,
      }

      return priority[a.type] - priority[b.type]
    })
  }, [drugProducts, cosmeticProducts])

  /*  6. CONTADORES */

  const counts = useMemo(() => {
    const pending = alerts.filter(
      (alert) => (alertRecords[alert.id]?.status || 'pendiente') === 'pendiente',
    ).length

    return {
      total: alerts.length,
      agotados: alerts.filter((alert) => alert.type === 'agotado').length,
      stockBajo: alerts.filter((alert) => alert.type === 'stock-bajo').length,
      vencidos: alerts.filter((alert) => alert.type === 'vencido').length,
      porVencer: alerts.filter((alert) => alert.type === 'por-vencer').length,
      pendientes: pending,
      drogueria: alerts.filter((alert) => alert.module === 'Droguería').length,
      cosmeticos: alerts.filter((alert) => alert.module === 'Cosméticos').length,
    }
  }, [alerts, alertRecords])

  /*  7. FILTRADO DE ALERTAS */

  const filteredAlerts = useMemo(() => {
    return alerts.filter((alert) => {
      const status = alertRecords[alert.id]?.status || 'pendiente'

      const matchesSearch =
        alert.productName.toLowerCase().includes(search.toLowerCase()) ||
        alert.barcode.toLowerCase().includes(search.toLowerCase()) ||
        alert.brand.toLowerCase().includes(search.toLowerCase()) ||
        alert.category.toLowerCase().includes(search.toLowerCase())

      const matchesModule =
        moduleFilter === 'todos' || alert.module === moduleFilter

      const matchesType =
        typeFilter === 'todos' || alert.type === typeFilter

      const matchesStatus =
        statusFilter === 'todos' || status === statusFilter

      return matchesSearch && matchesModule && matchesType && matchesStatus
    })
  }, [alerts, alertRecords, search, moduleFilter, typeFilter, statusFilter])

  /*  8. REGISTRO DE ACCIONES */

  const updateAlertStatus = (
    alert: ProductAlert,
    newStatus: AlertStatus,
  ) => {
    const previousStatus = alertRecords[alert.id]?.status || 'pendiente'

    if (previousStatus === newStatus) return

    setAlertRecords((current) => ({
      ...current,
      [alert.id]: {
        status: newStatus,
        updatedAt: new Date().toISOString(),
      },
    }))

    const actionLabels: Record<AlertStatus, string> = {
      pendiente: 'Marcada como pendiente',
      revisada: 'Alerta revisada',
      atendida: 'Alerta atendida',
    }

    const historyEntry: HistoryRecord = {
      id: `${Date.now()}-${alert.id}`,
      alertId: alert.id,
      productName: alert.productName,
      module: alert.module,
      action: actionLabels[newStatus],
      date: new Date().toISOString(),
    }

    setHistory((current) => [historyEntry, ...current])
  }

  const markAllAsReviewed = () => {
    const pendingAlerts = alerts.filter(
      (alert) => (alertRecords[alert.id]?.status || 'pendiente') === 'pendiente',
    )

    if (pendingAlerts.length === 0) return

    const now = new Date().toISOString()

    setAlertRecords((current) => {
      const updated = { ...current }

      pendingAlerts.forEach((alert) => {
        updated[alert.id] = {
          status: 'revisada',
          updatedAt: now,
        }
      })

      return updated
    })

    const historyEntries = pendingAlerts.map((alert, index) => ({
      id: `${Date.now()}-${index}-${alert.id}`,
      alertId: alert.id,
      productName: alert.productName,
      module: alert.module,
      action: 'Alerta revisada',
      date: now,
    }))

    setHistory((current) => [...historyEntries, ...current])
  }

  const clearFilters = () => {
    setSearch('')
    setModuleFilter('todos')
    setTypeFilter('todos')
    setStatusFilter('todos')
  }

  const openInventory = () => {
    navigate('/inventario')
  }

  /*  9. VISTA DEL MÓDULO */

  return (
    <main className="alerts-page">
      <header className="alerts-header">
        <div className="alerts-heading">
          <div className="alerts-heading-icon">
            <BellRing size={25} />
          </div>

          <div>
            <span className="alerts-eyebrow">CENTRO DE NOTIFICACIONES</span>
            <h1>Alertas</h1>
            <p>
              Supervisa el estado de tus productos y mantén tu inventario bajo control.
            </p>
          </div>
        </div>

        <div className="alerts-header-actions">
          <div className="alerts-live-indicator">
            <span />
            Actualización automática
          </div>

          <button
            type="button"
            className="alerts-secondary-button"
            onClick={markAllAsReviewed}
            disabled={counts.pendientes === 0}
          >
            <CheckCheck size={17} />
            Revisar todas
          </button>
        </div>
      </header>

      <section className="alerts-summary-grid">
        <article className="alerts-summary-card summary-total">
          <div className="summary-card-top">
            <span className="summary-icon">
              <Bell size={21} />
            </span>
            <span className="summary-card-caption">Todas las alertas</span>
          </div>
          <strong>{counts.total}</strong>
          <span className="summary-card-description">
            Alertas detectadas actualmente
          </span>
        </article>

        <article className="alerts-summary-card summary-danger">
          <div className="summary-card-top">
            <span className="summary-icon">
              <PackageX size={21} />
            </span>
            <span className="summary-card-caption">Productos agotados</span>
          </div>
          <strong>{counts.agotados}</strong>
          <span className="summary-card-description">
            Productos sin existencias
          </span>
        </article>

        <article className="alerts-summary-card summary-warning">
          <div className="summary-card-top">
            <span className="summary-icon">
              <AlertTriangle size={21} />
            </span>
            <span className="summary-card-caption">Stock bajo</span>
          </div>
          <strong>{counts.stockBajo}</strong>
          <span className="summary-card-description">
            Necesitan reposición
          </span>
        </article>

        <article className="alerts-summary-card summary-expiration">
          <div className="summary-card-top">
            <span className="summary-icon">
              <CalendarDays size={21} />
            </span>
            <span className="summary-card-caption">Por vencer</span>
          </div>
          <strong>{counts.porVencer}</strong>
          <span className="summary-card-description">
            Vencen en los próximos 60 días
          </span>
        </article>

        <article className="alerts-summary-card summary-expired">
          <div className="summary-card-top">
            <span className="summary-icon">
              <Clock size={21} />
            </span>
            <span className="summary-card-caption">Productos vencidos</span>
          </div>
          <strong>{counts.vencidos}</strong>
          <span className="summary-card-description">
            Requieren atención inmediata
          </span>
        </article>
      </section>

      <section className="alerts-module-overview">
        <div className="alerts-module-card">
          <div className="module-overview-icon drug-icon">
            <Pill size={22} />
          </div>
          <div className="module-overview-info">
            <span>Droguería</span>
            <strong>{counts.drogueria}</strong>
            <small>alertas activas</small>
          </div>
        </div>

        <div className="alerts-module-card">
          <div className="module-overview-icon cosmetic-icon">
            <Sparkles size={22} />
          </div>
          <div className="module-overview-info">
            <span>Cosméticos</span>
            <strong>{counts.cosmeticos}</strong>
            <small>alertas activas</small>
          </div>
        </div>

        <div className="alerts-pending-card">
          <div className="pending-card-icon">
            <CircleAlert size={23} />
          </div>
          <div>
            <span>Alertas pendientes</span>
            <strong>{counts.pendientes}</strong>
            <small>Necesitan revisión</small>
          </div>
        </div>
      </section>

      <section className="alerts-content-panel">
        <div className="alerts-tabs">
          <button
            type="button"
            className={activeTab === 'alertas' ? 'active' : ''}
            onClick={() => setActiveTab('alertas')}
          >
            <Bell size={17} />
            Alertas actuales
            <span>{alerts.length}</span>
          </button>

          <button
            type="button"
            className={activeTab === 'historial' ? 'active' : ''}
            onClick={() => setActiveTab('historial')}
          >
            <ClipboardList size={17} />
            Historial
            <span>{history.length}</span>
          </button>
        </div>

        {activeTab === 'alertas' ? (
          <>
            <div className="alerts-toolbar">
              <div className="alerts-toolbar-title">
                <h2>Listado de alertas</h2>
                <p>Consulta y gestiona las novedades de tus productos.</p>
              </div>

              <button
                type="button"
                className="alerts-refresh-button"
                onClick={() => {
                  setSearch((current) => current)
                }}
              >
                <RefreshCw size={16} />
                Actualizar vista
              </button>
            </div>

            <div className="alerts-filters">
              <div className="alerts-search-box">
                <Search size={18} />
                <input
                  type="search"
                  placeholder="Buscar producto, código o marca..."
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
                {search && (
                  <button
                    type="button"
                    aria-label="Limpiar búsqueda"
                    onClick={() => setSearch('')}
                  >
                    <X size={16} />
                  </button>
                )}
              </div>

              <label className="alerts-filter-select">
                <Filter size={16} />
                <select
                  value={moduleFilter}
                  onChange={(event) => setModuleFilter(event.target.value)}
                >
                  <option value="todos">Todos los módulos</option>
                  <option value="Droguería">Droguería</option>
                  <option value="Cosméticos">Cosméticos</option>
                </select>
              </label>

              <label className="alerts-filter-select">
                <select
                  value={typeFilter}
                  onChange={(event) => setTypeFilter(event.target.value)}
                >
                  <option value="todos">Todos los tipos</option>
                  <option value="agotado">Agotados</option>
                  <option value="stock-bajo">Stock bajo</option>
                  <option value="vencido">Vencidos</option>
                  <option value="por-vencer">Próximos a vencer</option>
                </select>
              </label>

              <label className="alerts-filter-select">
                <select
                  value={statusFilter}
                  onChange={(event) => setStatusFilter(event.target.value)}
                >
                  <option value="todos">Todos los estados</option>
                  <option value="pendiente">Pendientes</option>
                  <option value="revisada">Revisadas</option>
                  <option value="atendida">Atendidas</option>
                </select>
              </label>

              <button
                type="button"
                className="alerts-clear-filters"
                onClick={clearFilters}
              >
                Limpiar
              </button>
            </div>

            <div className="alerts-results-info">
              <span>
                Mostrando <strong>{filteredAlerts.length}</strong> de{' '}
                <strong>{alerts.length}</strong> alertas
              </span>
            </div>

            {filteredAlerts.length > 0 ? (
              <div className="alerts-list">
                {filteredAlerts.map((alert) => {
                  const status = alertRecords[alert.id]?.status || 'pendiente'

                  return (
                    <article
                      className={`alert-item alert-type-${alert.type}`}
                      key={alert.id}
                    >
                      <div className={`alert-type-icon icon-${alert.type}`}>
                        {alert.type === 'agotado' && <PackageX size={22} />}
                        {alert.type === 'stock-bajo' && <AlertTriangle size={22} />}
                        {alert.type === 'vencido' && <Clock size={22} />}
                        {alert.type === 'por-vencer' && <CalendarDays size={22} />}
                      </div>

                      <div className="alert-item-main">
                        <div className="alert-item-heading">
                          <div>
                            <div className="alert-item-badges">
                              <span className={`alert-type-badge badge-${alert.type}`}>
                                {getAlertTypeLabel(alert.type)}
                              </span>
                              <span className="alert-module-badge">
                                {alert.module}
                              </span>
                            </div>

                            <h3>{alert.productName}</h3>
                            <p>
                              {alert.brand} · {alert.category}
                            </p>
                          </div>

                          <span className={`alert-status status-${status}`}>
                            {status === 'atendida' && <CheckCircle2 size={14} />}
                            {status === 'revisada' && <Eye size={14} />}
                            {status === 'pendiente' && <Clock size={14} />}
                            {getStatusLabel(status)}
                          </span>
                        </div>

                        <div className="alert-product-details">
                          <span>
                            <Package size={14} />
                            Existencias: <strong>{alert.stock}</strong>
                          </span>

                          <span>
                            <ClipboardList size={14} />
                            Mínimo: <strong>{alert.minimumStock}</strong>
                          </span>

                          <span>
                            Código: <strong>{alert.barcode}</strong>
                          </span>

                          {alert.expiration && (
                            <span>
                              <CalendarDays size={14} />
                              Vence: <strong>{formatDate(alert.expiration)}</strong>
                            </span>
                          )}

                          {alert.type === 'por-vencer' &&
                            alert.daysUntilExpiration !== undefined && (
                              <span className="alert-days-remaining">
                                {alert.daysUntilExpiration === 0
                                  ? 'Vence hoy'
                                  : `Faltan ${alert.daysUntilExpiration} días`}
                              </span>
                            )}

                          {alert.type === 'vencido' &&
                            alert.daysUntilExpiration !== undefined && (
                              <span className="alert-days-expired">
                                Vencido hace {Math.abs(alert.daysUntilExpiration)} días
                              </span>
                            )}
                        </div>

                        <div className="alert-item-actions">
                          <button
                            type="button"
                            className="alert-view-button"
                            onClick={() => setSelectedAlert(alert)}
                          >
                            <Eye size={15} />
                            Ver detalles
                          </button>

                          {status !== 'revisada' && (
                            <button
                              type="button"
                              className="alert-review-button"
                              onClick={() => updateAlertStatus(alert, 'revisada')}
                            >
                              <Check size={15} />
                              Marcar revisada
                            </button>
                          )}

                          {status !== 'atendida' && (
                            <button
                              type="button"
                              className="alert-resolve-button"
                              onClick={() => updateAlertStatus(alert, 'atendida')}
                            >
                              <CheckCheck size={15} />
                              Atendida
                            </button>
                          )}

                          {status !== 'pendiente' && (
                            <button
                              type="button"
                              className="alert-pending-button"
                              onClick={() => updateAlertStatus(alert, 'pendiente')}
                            >
                              Volver a pendiente
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  )
                })}
              </div>
            ) : (
              <div className="alerts-empty-state">
                <div className="alerts-empty-icon">
                  <Bell size={30} />
                </div>
                <h3>
                  {alerts.length === 0
                    ? 'No hay alertas por el momento'
                    : 'No se encontraron resultados'}
                </h3>
                <p>
                  {alerts.length === 0
                    ? 'Cuando un producto tenga stock bajo, esté agotado o tenga una fecha de vencimiento cercana, aparecerá aquí.'
                    : 'Prueba cambiando los filtros o el término de búsqueda.'}
                </p>
                {alerts.length > 0 && (
                  <button type="button" onClick={clearFilters}>
                    Limpiar filtros
                  </button>
                )}
                <button
                  type="button"
                  className="alerts-go-inventory"
                  onClick={openInventory}
                >
                  Ir al inventario
                  <ArrowRight size={16} />
                </button>
              </div>
            )}
          </>
        ) : (
          <div className="alerts-history-section">
            <div className="alerts-toolbar">
              <div className="alerts-toolbar-title">
                <h2>Historial de actividad</h2>
                <p>Consulta los cambios de estado realizados en las alertas.</p>
              </div>
            </div>

            {history.length > 0 ? (
              <div className="alerts-history-list">
                {history.map((record) => (
                  <article className="alerts-history-item" key={record.id}>
                    <div className="history-check-icon">
                      <CheckCircle2 size={19} />
                    </div>
                    <div className="history-item-content">
                      <strong>{record.action}</strong>
                      <span>{record.productName}</span>
                      <small>{record.module}</small>
                    </div>
                    <time>{formatDateTime(record.date)}</time>
                  </article>
                ))}
              </div>
            ) : (
              <div className="alerts-empty-state history-empty">
                <div className="alerts-empty-icon">
                  <ClipboardList size={30} />
                </div>
                <h3>Aún no hay actividad registrada</h3>
                <p>
                  Cuando marques una alerta como revisada o atendida, aparecerá
                  aquí el registro de esa acción.
                </p>
              </div>
            )}
          </div>
        )}
      </section>

      <footer className="alerts-footer">
        <div>
          <span className="alerts-footer-dot" />
          <span>
            Los datos se consultan desde los catálogos locales de productos.
          </span>
        </div>
        <span>Próximos a vencer: {EXPIRATION_WARNING_DAYS} días</span>
      </footer>

      {selectedAlert && (
        <div
          className="alert-modal-backdrop"
          onClick={() => setSelectedAlert(null)}
        >
          <section
            className="alert-detail-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="alert-detail-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="alert-modal-header">
              <div>
                <span className="alerts-eyebrow">DETALLE DE LA NOTIFICACIÓN</span>
                <h2 id="alert-detail-title">Información del producto</h2>
              </div>
              <button
                type="button"
                aria-label="Cerrar detalles"
                onClick={() => setSelectedAlert(null)}
              >
                <X size={21} />
              </button>
            </div>

            <div className="alert-modal-product">
              <div className={`alert-type-icon icon-${selectedAlert.type}`}>
                <AlertTriangle size={23} />
              </div>
              <div>
                <h3>{selectedAlert.productName}</h3>
                <p>{selectedAlert.module}</p>
              </div>
            </div>

            <div className="alert-detail-grid">
              <div>
                <span>Tipo de alerta</span>
                <strong>{getAlertTypeLabel(selectedAlert.type)}</strong>
              </div>
              <div>
                <span>Estado</span>
                <strong>
                  {getStatusLabel(
                    alertRecords[selectedAlert.id]?.status || 'pendiente',
                  )}
                </strong>
              </div>
              <div>
                <span>Marca / Laboratorio</span>
                <strong>{selectedAlert.brand}</strong>
              </div>
              <div>
                <span>Categoría</span>
                <strong>{selectedAlert.category}</strong>
              </div>
              <div>
                <span>Código de barras</span>
                <strong>{selectedAlert.barcode}</strong>
              </div>
              <div>
                <span>Lote</span>
                <strong>{selectedAlert.batch}</strong>
              </div>
              <div>
                <span>Existencias actuales</span>
                <strong>{selectedAlert.stock}</strong>
              </div>
              <div>
                <span>Stock mínimo</span>
                <strong>{selectedAlert.minimumStock}</strong>
              </div>
              <div>
                <span>Fecha de vencimiento</span>
                <strong>{formatDate(selectedAlert.expiration)}</strong>
              </div>
            </div>

            <div className="alert-modal-actions">
              <button
                type="button"
                className="alerts-secondary-button"
                onClick={() => setSelectedAlert(null)}
              >
                Cerrar
              </button>
              <button
                type="button"
                className="alert-resolve-button"
                onClick={() => {
                  updateAlertStatus(selectedAlert, 'atendida')
                  setSelectedAlert(null)
                }}
              >
                <CheckCheck size={16} />
                Marcar como atendida
              </button>
              <button
                type="button"
                className="alert-go-inventory-button"
                onClick={() => {
                  setSelectedAlert(null)
                  openInventory()
                }}
              >
                Ir al inventario
                <ArrowRight size={16} />
              </button>
            </div>
          </section>
        </div>
      )}
    </main>
  )
}