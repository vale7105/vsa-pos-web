
import { useEffect, useMemo, useState } from 'react'
import {
  LayoutDashboard,
  Package,
  Truck,
  Users,
  ShoppingCart,
  CalendarDays,
  ChartNoAxesColumnIncreasing,
  ClipboardList,
  PackageCheck,
  AlertTriangle,
  PackageX,
  Clock,
  UserPlus,
  Wallet,
  FileText,
  ArrowDownToLine,
  RotateCcw,
} from 'lucide-react'

import type { LucideIcon } from 'lucide-react'
import { useSharedProducts } from '../../services/sharedProducts'
import './Dashboard.css'

type DashboardView = 'inicio' | 'inventario' | 'proveedores' | 'clientes'
type IncomePeriod = 'day' | 'week' | 'month'

interface IndicatorCardProps {
  title: string
  value: string
  description: string
  Icon: LucideIcon
  color: string
}

interface ChartItem {
  label: string
  value: number
}

interface DashboardProduct {
  id: number
  name: string
  barcode: string
  category?: string
  stock: number
  minimumStock: number
  expiration?: string
  salePrice: number
  laboratory?: string
  brand?: string
  module: 'Droguería' | 'Cosméticos'
}

interface SaleItem {
  productId: number
  module: 'drogueria' | 'cosmeticos'
  name: string
  description: string
  barcode: string
  batch: string
  expiration: string
  quantity: number
  unitPrice: number
  subtotal: number
}

interface Sale {
  id: string
  receiptNumber: string
  date: string
  customerId: string | null
  customerName: string
  customerDocument: string
  items: SaleItem[]
  subtotal: number
  total: number
  paymentMethod: string
  amountReceived: number
  change: number
  status: 'Completada'
}

interface Customer {
  id: string
  name: string
  documentType: string
  documentNumber: string
  phone: string
  email: string
  address: string
  notes: string
  status: 'Activo' | 'Inactivo'
  createdAt: string
  purchaseCount: number
  totalSpent: number
}

interface Supplier {
  id: number
  name: string
  identification: string
  phone: string
  email: string
  address: string
  contact: string
  products: string[]
  orders: number
  received: number
  status: 'Activo' | 'Inactivo'
  createdAt: string
  updatedAt: string
}

const SALES_STORAGE_KEY = 'valery-pos-sales'
const CUSTOMERS_STORAGE_KEY = 'valery-pos-customers'
const SUPPLIERS_STORAGE_KEY = 'valery-pos-suppliers'
const INVENTORY_HISTORY_KEY = 'valery-pos-inventory-history'

const EMPTY_DRUG_PRODUCTS: DashboardProduct[] = []
const EMPTY_COSMETIC_PRODUCTS: DashboardProduct[] = []

/*  1. LECTURA SEGURA DEL ALMACENAMIENTO */

function readStorage<T>(key: string): T[] {
  try {
    const saved = localStorage.getItem(key)
    if (!saved) return []

    const parsed = JSON.parse(saved)
    return Array.isArray(parsed) ? parsed : []
  } catch (error) {
    console.error(`No se pudo leer ${key}:`, error)
    return []
  }
}

/*  2. FECHAS Y FORMATO */

function formatCOP(value: number) {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(Number(value) || 0)
}

function parseDate(value: string) {
  if (!value) return null

  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

function formatDate(value: string) {
  const date = parseDate(value)
  if (!date) return 'Sin fecha'

  return date.toLocaleDateString('es-CO')
}

function formatTime(value: string) {
  const date = parseDate(value)
  if (!date) return ''

  return date.toLocaleTimeString('es-CO', {
    hour: '2-digit',
    minute: '2-digit',
  })
}

function getLocalDateKey(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

function getStartOfWeek(date: Date) {
  const result = new Date(date)
  result.setHours(0, 0, 0, 0)

  const day = result.getDay()
  const difference = day === 0 ? -6 : 1 - day

  result.setDate(result.getDate() + difference)
  return result
}

function isSameDay(first: Date, second: Date) {
  return getLocalDateKey(first) === getLocalDateKey(second)
}

function isInCurrentWeek(date: Date, today: Date) {
  const start = getStartOfWeek(today)
  const end = new Date(start)
  end.setDate(end.getDate() + 7)

  return date >= start && date < end
}

function isInCurrentMonth(date: Date, today: Date) {
  return (
    date.getFullYear() === today.getFullYear() &&
    date.getMonth() === today.getMonth()
  )
}

/*  3. ESTADO DE LOS PRODUCTOS */

function getProductStatus(product: DashboardProduct) {
  if (product.stock <= 0) return 'Agotado'
  if (product.stock <= product.minimumStock) return 'Stock bajo'

  if (product.expiration) {
    const today = new Date()
    today.setHours(0, 0, 0, 0)

    const expiration = new Date(`${product.expiration}T00:00:00`)

    if (!Number.isNaN(expiration.getTime())) {
      const days = Math.ceil(
        (expiration.getTime() - today.getTime()) / 86400000,
      )

      if (days < 0) return 'Vencido'
      if (days <= 60) return 'Próximo a vencer'
    }
  }

  return 'Disponible'
}

/*  4. TARJETAS DE INDICADORES */

function IndicatorCard({
  title,
  value,
  description,
  Icon,
  color,
}: IndicatorCardProps) {
  return (
    <article className={`sales-indicator ${color}`}>
      <div className="indicator-top">
        <span className="indicator-title">{title}</span>
        <div className="indicator-icon">
          <Icon size={24} strokeWidth={2.2} />
        </div>
      </div>

      <strong className="indicator-value">{value}</strong>
      <span className="indicator-description">{description}</span>
    </article>
  )
}

/*  5. GRÁFICA DE BARRAS */

interface BarChartProps {
  data: ChartItem[]
  color?: string
  formatValue?: (value: number) => string
}

function BarChart({
  data,
  color = 'blue',
  formatValue,
}: BarChartProps) {
  const maxValue = Math.max(...data.map((item) => item.value), 1)

  return (
    <div className={`dashboard-chart ${color}`}>
      {data.map((item) => (
        <div className="dashboard-chart-group" key={item.label}>
          <span className="dashboard-chart-value">
            {formatValue
              ? formatValue(item.value)
              : item.value.toLocaleString('es-CO')}
          </span>

          <div className="dashboard-chart-track">
            <div
              className="dashboard-chart-bar"
              style={{
                height: `${(item.value / maxValue) * 100}%`,
              }}
            />
          </div>

          <span className="dashboard-chart-label">{item.label}</span>
        </div>
      ))}
    </div>
  )
}

/*  6. PESTAÑAS */

interface DashboardTabProps {
  view: DashboardView
  currentView: DashboardView
  title: string
  Icon: LucideIcon
  onClick: (view: DashboardView) => void
}

function DashboardTab({
  view,
  currentView,
  title,
  Icon,
  onClick,
}: DashboardTabProps) {
  return (
    <button
      type="button"
      className={`dashboard-tab ${view} ${
        currentView === view ? 'active' : ''
      }`}
      onClick={() => onClick(view)}
      aria-pressed={currentView === view}
    >
      <Icon size={20} />
      <span>{title}</span>
    </button>
  )
}

/*  7. COMPONENTE PRINCIPAL */

function Dashboard() {
  const [currentView, setCurrentView] =
    useState<DashboardView>('inicio')

  const [incomePeriod, setIncomePeriod] =
    useState<IncomePeriod>('week')

  const [refreshKey, setRefreshKey] = useState(0)

  /*  8. CATÁLOGOS COMPARTIDOS */

  const [drugProducts] = useSharedProducts<DashboardProduct>(
    'drogueria',
    EMPTY_DRUG_PRODUCTS,
    false,
  )

  const [cosmeticProducts] = useSharedProducts<DashboardProduct>(
    'cosmeticos',
    EMPTY_COSMETIC_PRODUCTS,
    false,
  )

  /*  9. ACTUALIZACIÓN DE INFORMACIÓN LOCAL */

  useEffect(() => {
    const refreshData = () => {
      setRefreshKey((current) => current + 1)
    }

    const handleStorage = (event: StorageEvent) => {
      if (
        !event.key ||
        [
          SALES_STORAGE_KEY,
          CUSTOMERS_STORAGE_KEY,
          SUPPLIERS_STORAGE_KEY,
          INVENTORY_HISTORY_KEY,
        ].includes(event.key)
      ) {
        refreshData()
      }
    }

    window.addEventListener('storage', handleStorage)
    window.addEventListener('focus', refreshData)
    window.addEventListener('valery-pos-sales-updated', refreshData)
    window.addEventListener('valery-pos-customers-updated', refreshData)
    window.addEventListener('valery-pos-suppliers-updated', refreshData)

    return () => {
      window.removeEventListener('storage', handleStorage)
      window.removeEventListener('focus', refreshData)
      window.removeEventListener('valery-pos-sales-updated', refreshData)
      window.removeEventListener('valery-pos-customers-updated', refreshData)
      window.removeEventListener('valery-pos-suppliers-updated', refreshData)
    }
  }, [])

  /*  10. DATOS REALES DE LOCALSTORAGE */

  const sales = useMemo(
    () => readStorage<Sale>(SALES_STORAGE_KEY),
    [refreshKey],
  )

  const customers = useMemo(
    () => readStorage<Customer>(CUSTOMERS_STORAGE_KEY),
    [refreshKey],
  )

  const suppliers = useMemo(
    () => readStorage<Supplier>(SUPPLIERS_STORAGE_KEY),
    [refreshKey],
  )

  const inventoryHistory = useMemo(
    () => readStorage<{
      id: number
      date: string
      difference: number
    }>(INVENTORY_HISTORY_KEY),
    [refreshKey],
  )

  /*  11. UNIFICAR PRODUCTOS */

  const products = useMemo<DashboardProduct[]>(() => {
    const drogueria = drugProducts.map((product) => ({
      ...product,
      module: 'Droguería' as const,
      stock: Number(product.stock) || 0,
      minimumStock: Number(product.minimumStock) || 0,
      salePrice: Number(product.salePrice) || 0,
    }))

    const cosmeticos = cosmeticProducts.map((product) => ({
      ...product,
      module: 'Cosméticos' as const,
      stock: Number(product.stock) || 0,
      minimumStock: Number(product.minimumStock) || 0,
      salePrice: Number(product.salePrice) || 0,
    }))

    return [...drogueria, ...cosmeticos]
  }, [drugProducts, cosmeticProducts])

  /*  12. FECHAS DEL PERÍODO */

  const today = new Date()

  const todaySales = sales.filter((sale) => {
    const date = parseDate(sale.date)
    return date && isSameDay(date, today)
  })

  const weekSales = sales.filter((sale) => {
    const date = parseDate(sale.date)
    return date && isInCurrentWeek(date, today)
  })

  const monthSales = sales.filter((sale) => {
    const date = parseDate(sale.date)
    return date && isInCurrentMonth(date, today)
  })

  const totalToday = todaySales.reduce(
    (total, sale) => total + (Number(sale.total) || 0),
    0,
  )

  const totalWeek = weekSales.reduce(
    (total, sale) => total + (Number(sale.total) || 0),
    0,
  )

  const totalMonth = monthSales.reduce(
    (total, sale) => total + (Number(sale.total) || 0),
    0,
  )

  /*  13. GRÁFICA DE INGRESOS */

  const incomeData = useMemo<Record<IncomePeriod, ChartItem[]>>(() => {
    const dayHours = [
      { label: '8 AM', hour: 8 },
      { label: '10 AM', hour: 10 },
      { label: '12 PM', hour: 12 },
      { label: '2 PM', hour: 14 },
      { label: '4 PM', hour: 16 },
      { label: '6 PM', hour: 18 },
    ]

    const dailyData = dayHours.map((slot) => ({
      label: slot.label,
      value: todaySales.reduce((total, sale) => {
        const date = parseDate(sale.date)
        if (!date) return total

        const saleHour = date.getHours()
        return saleHour >= slot.hour && saleHour < slot.hour + 2
          ? total + (Number(sale.total) || 0)
          : total
      }, 0),
    }))

    const weekdays = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']

    const weeklyData = weekdays.map((label, index) => {
      const start = getStartOfWeek(today)
      const targetDate = new Date(start)
      targetDate.setDate(start.getDate() + index)
      const targetKey = getLocalDateKey(targetDate)

      return {
        label,
        value: weekSales.reduce((total, sale) => {
          const date = parseDate(sale.date)
          return date && getLocalDateKey(date) === targetKey
            ? total + (Number(sale.total) || 0)
            : total
        }, 0),
      }
    })

    const monthlyData = Array.from({ length: 4 }, (_, index) => {
      const weekNumber = index + 1

      return {
        label: `Sem. ${weekNumber}`,
        value: monthSales.reduce((total, sale) => {
          const date = parseDate(sale.date)
          if (!date) return total

          const saleWeek = Math.min(
            Math.ceil(date.getDate() / 7),
            4,
          )

          return saleWeek === weekNumber
            ? total + (Number(sale.total) || 0)
            : total
        }, 0),
      }
    })

    return {
      day: dailyData,
      week: weeklyData,
      month: monthlyData,
    }
  }, [sales, refreshKey])

  const currentIncomeData = incomeData[incomePeriod]

  const totalIncome = currentIncomeData.reduce(
    (total, item) => total + item.value,
    0,
  )

  /*  14. INDICADORES GENERALES */

  const generalIndicators: IndicatorCardProps[] = [
    {
      title: 'Ventas de hoy',
      value: formatCOP(totalToday),
      description: `${todaySales.length} transacciones realizadas hoy`,
      Icon: ShoppingCart,
      color: 'blue',
    },
    {
      title: 'Ventas de la semana',
      value: formatCOP(totalWeek),
      description: `${weekSales.length} transacciones esta semana`,
      Icon: CalendarDays,
      color: 'teal',
    },
    {
      title: 'Ventas del mes',
      value: formatCOP(totalMonth),
      description: `${monthSales.length} transacciones este mes`,
      Icon: ChartNoAxesColumnIncreasing,
      color: 'green',
    },
    {
      title: 'Transacciones',
      value: String(sales.length),
      description: 'Ventas registradas en el sistema',
      Icon: ClipboardList,
      color: 'purple',
    },
  ]

  /*  15. INDICADORES DE INVENTARIO */

  const availableCount = products.filter(
    (product) => product.stock > 0,
  ).length

  const lowStockProducts = products.filter(
    (product) =>
      product.stock > 0 &&
      product.stock <= product.minimumStock,
  )

  const outOfStockProducts = products.filter(
    (product) => product.stock <= 0,
  )

  const expiringProducts = products.filter((product) => {
    const status = getProductStatus(product)
    return status === 'Próximo a vencer' || status === 'Vencido'
  })

  const inventoryIndicators: IndicatorCardProps[] = [
    {
      title: 'Productos registrados',
      value: String(products.length),
      description: 'Referencias en el sistema',
      Icon: Package,
      color: 'blue',
    },
    {
      title: 'Productos disponibles',
      value: String(availableCount),
      description: 'Referencias con existencias',
      Icon: PackageCheck,
      color: 'green',
    },
    {
      title: 'Stock bajo',
      value: String(lowStockProducts.length),
      description: 'Necesitan reposición',
      Icon: AlertTriangle,
      color: 'teal',
    },
    {
      title: 'Productos agotados',
      value: String(outOfStockProducts.length),
      description: 'Sin existencias',
      Icon: PackageX,
      color: 'purple',
    },
  ]

  const inventoryMovement: ChartItem[] = useMemo(() => {
    const weekdays = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']
    const start = getStartOfWeek(today)

    return weekdays.map((label, index) => {
      const target = new Date(start)
      target.setDate(start.getDate() + index)
      const key = getLocalDateKey(target)

      return {
        label,
        value: inventoryHistory
          .filter((item) => {
            const date = parseDate(item.date)
            return date && getLocalDateKey(date) === key
          })
          .length,
      }
    })
  }, [inventoryHistory, refreshKey])

  const inventoryAlerts = products
    .filter((product) => getProductStatus(product) !== 'Disponible')
    .sort((a, b) => {
      const priority = (product: DashboardProduct) => {
        const status = getProductStatus(product)
        if (status === 'Agotado') return 0
        if (status === 'Vencido') return 1
        if (status === 'Stock bajo') return 2
        return 3
      }

      return priority(a) - priority(b)
    })

  /*  16. INDICADORES DE PROVEEDORES */

  const activeSuppliers = suppliers.filter(
    (supplier) => supplier.status === 'Activo',
  )

  const supplierProductsCount = suppliers.reduce(
    (total, supplier) =>
      total + (Array.isArray(supplier.products) ? supplier.products.length : 0),
    0,
  )

  const supplierIndicators: IndicatorCardProps[] = [
    {
      title: 'Proveedores registrados',
      value: String(suppliers.length),
      description: `${activeSuppliers.length} proveedores activos`,
      Icon: Truck,
      color: 'blue',
    },
    {
      title: 'Proveedores activos',
      value: String(activeSuppliers.length),
      description: 'Disponibles en el directorio',
      Icon: PackageCheck,
      color: 'green',
    },
    {
      title: 'Productos asociados',
      value: String(supplierProductsCount),
      description: 'Referencias asociadas a proveedores',
      Icon: Package,
      color: 'teal',
    },
    {
      title: 'Proveedores inactivos',
      value: String(suppliers.length - activeSuppliers.length),
      description: 'Registros inactivos',
      Icon: Clock,
      color: 'purple',
    },
  ]

  const supplierMovement: ChartItem[] = [
    { label: 'Lun', value: 0 },
    { label: 'Mar', value: 0 },
    { label: 'Mié', value: 0 },
    { label: 'Jue', value: 0 },
    { label: 'Vie', value: 0 },
    { label: 'Sáb', value: 0 },
    { label: 'Dom', value: 0 },
  ]

  /*  17. INDICADORES DE CLIENTES */

  const activeCustomers = customers.filter(
    (customer) => customer.status === 'Activo',
  )

  const newCustomers = customers.filter((customer) => {
    const date = parseDate(customer.createdAt)
    if (!date) return false

    const difference = today.getTime() - date.getTime()
    return difference >= 0 && difference <= 30 * 86400000
  })

  const customerSales = sales.filter(
    (sale) => Boolean(sale.customerId),
  )

  const totalCustomerPurchases = customerSales.reduce(
    (total, sale) => total + (Number(sale.total) || 0),
    0,
  )

  const customerIndicators: IndicatorCardProps[] = [
    {
      title: 'Clientes registrados',
      value: String(activeCustomers.length),
      description: 'Clientes activos en el sistema',
      Icon: Users,
      color: 'blue',
    },
    {
      title: 'Clientes nuevos',
      value: String(newCustomers.length),
      description: 'Registros de los últimos 30 días',
      Icon: UserPlus,
      color: 'green',
    },
    {
      title: 'Compras realizadas',
      value: String(customerSales.length),
      description: 'Ventas asociadas a clientes registrados',
      Icon: ShoppingCart,
      color: 'teal',
    },
    {
      title: 'Total comprado',
      value: formatCOP(totalCustomerPurchases),
      description: 'Valor de compras de clientes registrados',
      Icon: Wallet,
      color: 'purple',
    },
  ]

  const customerPurchases: ChartItem[] = useMemo(() => {
    const weekdays = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']
    const start = getStartOfWeek(today)

    return weekdays.map((label, index) => {
      const target = new Date(start)
      target.setDate(start.getDate() + index)
      const key = getLocalDateKey(target)

      return {
        label,
        value: customerSales.filter((sale) => {
          const date = parseDate(sale.date)
          return date && getLocalDateKey(date) === key
        }).length,
      }
    })
  }, [sales, refreshKey])

  const frequentCustomers = useMemo(() => {
    const customerTotals = new Map<
      string,
      {
        purchases: number
        total: number
        lastPurchase: string
      }
    >()

    customerSales.forEach((sale) => {
      if (!sale.customerId) return

      const current = customerTotals.get(sale.customerId) || {
        purchases: 0,
        total: 0,
        lastPurchase: '',
      }

      const saleDate = parseDate(sale.date)
      const previousDate = parseDate(current.lastPurchase)

      current.purchases += 1
      current.total += Number(sale.total) || 0

      if (
        saleDate &&
        (!previousDate || saleDate.getTime() > previousDate.getTime())
      ) {
        current.lastPurchase = sale.date
      }

      customerTotals.set(sale.customerId, current)
    })

    return customers
      .filter((customer) => customer.status === 'Activo')
      .map((customer) => {
        const totals = customerTotals.get(customer.id)

        return {
          name: customer.name,
          purchases: totals?.purchases || 0,
          total: totals?.total || 0,
          lastPurchase: totals?.lastPurchase || '',
        }
      })
      .filter((customer) => customer.purchases > 0)
      .sort((a, b) => b.total - a.total)
      .slice(0, 5)
  }, [customers, sales, refreshKey])

  /*  18. PRODUCTOS MÁS VENDIDOS */

  const topProducts = useMemo(() => {
    const productTotals = new Map<
      string,
      {
        name: string
        module: string
        quantity: number
        revenue: number
      }
    >()

    sales.forEach((sale) => {
      sale.items?.forEach((item) => {
        const key = `${item.module}-${item.productId}`

        const current = productTotals.get(key) || {
          name: item.name,
          module:
            item.module === 'drogueria' ? 'Droguería' : 'Cosméticos',
          quantity: 0,
          revenue: 0,
        }

        current.quantity += Number(item.quantity) || 0
        current.revenue += Number(item.subtotal) || 0

        productTotals.set(key, current)
      })
    })

    return Array.from(productTotals.values())
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, 5)
  }, [sales, refreshKey])

  /*  19. ÚLTIMAS VENTAS */

  const recentSales = useMemo(
    () =>
      [...sales]
        .sort((a, b) => {
          const dateA = parseDate(a.date)?.getTime() || 0
          const dateB = parseDate(b.date)?.getTime() || 0
          return dateB - dateA
        })
        .slice(0, 5),
    [sales, refreshKey],
  )

  /*  20. FUNCIONES AUXILIARES DE INTERFAZ */

  const renderIndicators = (indicators: IndicatorCardProps[]) => (
    <div className="sales-indicators">
      {indicators.map((indicator) => (
        <IndicatorCard key={indicator.title} {...indicator} />
      ))}
    </div>
  )

  const renderModuleBadge = (module: string) => (
    <span
      className={`product-module ${
        module === 'Droguería' ? 'pharmacy-module' : 'cosmetics-module'
      }`}
    >
      {module}
    </span>
  )

  const renderStatus = (status: string) => {
    const statusClass =
      status === 'Agotado'
        ? 'out-of-stock'
        : status === 'Stock bajo'
          ? 'low-stock'
          : status === 'Vencido' || status === 'Próximo a vencer'
            ? 'near-expiry'
            : status === 'Recibido'
              ? 'received'
              : status === 'Pendiente'
                ? 'pending'
                : 'in-progress'

    return (
      <span className={`dashboard-status ${statusClass}`}>
        {status}
      </span>
    )
  }

  /*  21. VISTA PRINCIPAL */

  return (
    <main className="dashboard-page">
      <section className="dashboard-heading">
        <div>
          <h1>
            {currentView === 'inicio'
              ? 'Dashboard general'
              : currentView === 'inventario'
                ? 'Dashboard de inventario'
                : currentView === 'proveedores'
                  ? 'Dashboard de proveedores'
                  : 'Dashboard de clientes'}
          </h1>

          <p>
            {currentView === 'inicio'
              ? 'Resumen de la actividad y administración del negocio'
              : currentView === 'inventario'
                ? 'Consulta el estado y comportamiento de las existencias'
                : currentView === 'proveedores'
                  ? 'Resumen del directorio de proveedores'
                  : 'Consulta el registro y la actividad de tus clientes'}
          </p>
        </div>
      </section>

      <nav className="dashboard-tabs" aria-label="Paneles del dashboard">
        <DashboardTab
          view="inicio"
          currentView={currentView}
          title="Inicio"
          Icon={LayoutDashboard}
          onClick={setCurrentView}
        />

        <DashboardTab
          view="inventario"
          currentView={currentView}
          title="Inventario"
          Icon={Package}
          onClick={setCurrentView}
        />

        <DashboardTab
          view="proveedores"
          currentView={currentView}
          title="Proveedores"
          Icon={Truck}
          onClick={setCurrentView}
        />

        <DashboardTab
          view="clientes"
          currentView={currentView}
          title="Clientes"
          Icon={Users}
          onClick={setCurrentView}
        />
      </nav>

      {/*  22. INICIO */}

      {currentView === 'inicio' && (
        <>
          <section className="dashboard-overview">
            <div className="dashboard-section-heading">
              <div>
                <h2>Resumen de ventas</h2>
                <p>Indicadores calculados a partir de las ventas registradas</p>
              </div>
            </div>

            {renderIndicators(generalIndicators)}
          </section>

          <section className="dashboard-home-grid">
            <article className="dashboard-panel income-panel dashboard-home-main">
              <div className="income-heading">
                <div>
                  <h2>Ingresos del negocio</h2>
                  <p>Comportamiento de los ingresos según el período</p>
                </div>

                <div className="income-filters">
                  <button
                    type="button"
                    className={incomePeriod === 'day' ? 'active' : ''}
                    onClick={() => setIncomePeriod('day')}
                  >
                    Día
                  </button>

                  <button
                    type="button"
                    className={incomePeriod === 'week' ? 'active' : ''}
                    onClick={() => setIncomePeriod('week')}
                  >
                    Semana
                  </button>

                  <button
                    type="button"
                    className={incomePeriod === 'month' ? 'active' : ''}
                    onClick={() => setIncomePeriod('month')}
                  >
                    Mes
                  </button>
                </div>
              </div>

              <div className="chart-summary">
                <span>Ingresos del período</span>
                <strong>{formatCOP(totalIncome)}</strong>
                <small>Calculado con las ventas registradas</small>
              </div>

              <BarChart
                data={currentIncomeData}
                color="blue"
                formatValue={formatCOP}
              />
            </article>

            <article className="compact-section dashboard-home-products">
              <div className="dashboard-section-heading">
                <div>
                  <h2>Productos más vendidos</h2>
                  <p>Referencias con mayor movimiento</p>
                </div>
              </div>

              <div className="dashboard-table-container">
                <table className="dashboard-table">
                  <thead>
                    <tr>
                      <th>Producto</th>
                      <th>Unidades</th>
                      <th>Ingresos</th>
                    </tr>
                  </thead>

                  <tbody>
                    {topProducts.map((product) => (
                      <tr key={`${product.module}-${product.name}`}>
                        <td>
                          <div className="table-date">
                            <span className="table-main-text">{product.name}</span>
                            {renderModuleBadge(product.module)}
                          </div>
                        </td>
                        <td>{product.quantity}</td>
                        <td className="table-main-text">
                          {formatCOP(product.revenue)}
                        </td>
                      </tr>
                    ))}

                    {topProducts.length === 0 && (
                      <tr>
                        <td colSpan={3}>
                          <div className="dashboard-empty">
                            Aún no hay productos vendidos.
                          </div>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </article>

            <article className="compact-section dashboard-home-sales">
              <div className="dashboard-section-heading">
                <div>
                  <h2>Últimas ventas</h2>
                  <p>Transacciones recientes</p>
                </div>
              </div>

              <div className="dashboard-table-container">
                <table className="dashboard-table">
                  <thead>
                    <tr>
                      <th>Factura / Cliente</th>
                      <th>Fecha</th>
                      <th>Total</th>
                    </tr>
                  </thead>

                  <tbody>
                    {recentSales.map((sale) => (
                      <tr key={sale.id}>
                        <td>
                          <div className="table-date">
                            <span className="table-main-text">
                              {sale.receiptNumber || sale.id}
                            </span>
                            <small>{sale.customerName || 'Consumidor final'}</small>
                          </div>
                        </td>

                        <td>
                          <div className="table-date">
                            <span>{formatDate(sale.date)}</span>
                            <small>{formatTime(sale.date)}</small>
                          </div>
                        </td>

                        <td className="table-main-text">
                          {formatCOP(sale.total)}
                        </td>
                      </tr>
                    ))}

                    {recentSales.length === 0 && (
                      <tr>
                        <td colSpan={3}>
                          <div className="dashboard-empty">
                            Aún no hay ventas registradas.
                          </div>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </article>
          </section>

          <section className="dashboard-footer-note">
            <div>
              <strong>Información del negocio</strong>
              <p>
                Los indicadores se actualizan con los registros guardados
                en VALERY POS. Utiliza los paneles superiores para consultar
                el inventario, los proveedores y los clientes.
              </p>
            </div>
          </section>
        </>
      )}

      {/*  23. INVENTARIO */}

      {currentView === 'inventario' && (
        <>
          <section className="dashboard-overview">
            <div className="dashboard-section-heading">
              <div>
                <h2>Estado del inventario</h2>
                <p>Indicadores generales de las existencias</p>
              </div>
            </div>

            {renderIndicators(inventoryIndicators)}
          </section>

          <section className="dashboard-two-columns">
            <article className="dashboard-panel">
              <div className="dashboard-section-heading">
                <div>
                  <h2>Ajustes de inventario</h2>
                  <p>Correcciones registradas durante la semana</p>
                </div>
              </div>

              <BarChart data={inventoryMovement} color="green" />
            </article>

            <article className="dashboard-panel inventory-summary-panel">
              <div className="dashboard-section-heading">
                <div>
                  <h2>Resumen de existencias</h2>
                  <p>Estado de los productos registrados</p>
                </div>
              </div>

              <div className="summary-list">
                <div>
                  <span className="summary-list-icon available">
                    <PackageCheck size={19} />
                  </span>
                  <span>Disponibles</span>
                  <strong>{availableCount}</strong>
                </div>

                <div>
                  <span className="summary-list-icon warning">
                    <AlertTriangle size={19} />
                  </span>
                  <span>Stock bajo</span>
                  <strong>{lowStockProducts.length}</strong>
                </div>

                <div>
                  <span className="summary-list-icon unavailable">
                    <PackageX size={19} />
                  </span>
                  <span>Agotados</span>
                  <strong>{outOfStockProducts.length}</strong>
                </div>

                <div>
                  <span className="summary-list-icon expiry">
                    <Clock size={19} />
                  </span>
                  <span>Próximos a vencer o vencidos</span>
                  <strong>{expiringProducts.length}</strong>
                </div>
              </div>
            </article>
          </section>

          <section className="dashboard-content-section">
            <div className="dashboard-section-heading">
              <div>
                <h2>Alertas de existencias</h2>
                <p>Productos que necesitan atención</p>
              </div>
            </div>

            <div className="dashboard-table-container">
              <table className="dashboard-table">
                <thead>
                  <tr>
                    <th>Producto</th>
                    <th>Módulo</th>
                    <th>Existencias</th>
                    <th>Stock mínimo</th>
                    <th>Estado</th>
                  </tr>
                </thead>

                <tbody>
                  {inventoryAlerts.map((product) => (
                    <tr key={`${product.module}-${product.id}`}>
                      <td className="table-main-text">{product.name}</td>
                      <td>{renderModuleBadge(product.module)}</td>
                      <td>{product.stock}</td>
                      <td>{product.minimumStock}</td>
                      <td>{renderStatus(getProductStatus(product))}</td>
                    </tr>
                  ))}

                  {inventoryAlerts.length === 0 && (
                    <tr>
                      <td colSpan={5}>
                        <div className="dashboard-empty">
                          No hay productos con alertas de existencias.
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section className="dashboard-footer-note">
            <div>
              <strong>Operaciones de inventario</strong>
              <p>
                Los datos se consultan directamente de los catálogos de
                Droguería y Cosméticos. Para modificar existencias, utiliza
                la opción Inventario del menú lateral.
              </p>
            </div>
          </section>
        </>
      )}

      {/*  24. PROVEEDORES */}

      {currentView === 'proveedores' && (
        <>
          <section className="dashboard-overview">
            <div className="dashboard-section-heading">
              <div>
                <h2>Resumen de proveedores</h2>
                <p>Información del directorio de proveedores registrados</p>
              </div>
            </div>

            {renderIndicators(supplierIndicators)}
          </section>

          <section className="dashboard-two-columns">
            <article className="dashboard-panel">
              <div className="dashboard-section-heading">
                <div>
                  <h2>Recepciones de mercancía</h2>
                  <p>
                    Este gráfico se habilitará cuando se conecte el historial
                    de recepción.
                  </p>
                </div>
              </div>

              <BarChart data={supplierMovement} color="purple" />
            </article>

            <article className="dashboard-panel supplier-summary-panel">
              <div className="dashboard-section-heading">
                <div>
                  <h2>Directorio de proveedores</h2>
                  <p>Estado de los registros</p>
                </div>
              </div>

              <div className="summary-list">
                <div>
                  <span className="summary-list-icon available">
                    <Truck size={19} />
                  </span>
                  <span>Proveedores activos</span>
                  <strong>{activeSuppliers.length}</strong>
                </div>

                <div>
                  <span className="summary-list-icon warning">
                    <Package size={19} />
                  </span>
                  <span>Productos asociados</span>
                  <strong>{supplierProductsCount}</strong>
                </div>

                <div>
                  <span className="summary-list-icon expiry">
                    <ArrowDownToLine size={19} />
                  </span>
                  <span>Recepciones registradas</span>
                  <strong>—</strong>
                </div>

                <div>
                  <span className="summary-list-icon unavailable">
                    <RotateCcw size={19} />
                  </span>
                  <span>Devoluciones registradas</span>
                  <strong>—</strong>
                </div>
              </div>
            </article>
          </section>

          <section className="dashboard-content-section">
            <div className="dashboard-section-heading">
              <div>
                <h2>Proveedores registrados</h2>
                <p>Información guardada en el directorio de proveedores</p>
              </div>
            </div>

            <div className="dashboard-table-container">
              <table className="dashboard-table">
                <thead>
                  <tr>
                    <th>Proveedor</th>
                    <th>Identificación</th>
                    <th>Contacto</th>
                    <th>Productos asociados</th>
                    <th>Estado</th>
                  </tr>
                </thead>

                <tbody>
                  {suppliers.map((supplier) => (
                    <tr key={supplier.id}>
                      <td className="table-main-text">{supplier.name}</td>
                      <td>{supplier.identification || '—'}</td>
                      <td>
                        <div className="table-date">
                          <span>{supplier.contact || 'Sin contacto'}</span>
                          <small>{supplier.phone || 'Sin teléfono'}</small>
                        </div>
                      </td>
                      <td>
                        {Array.isArray(supplier.products)
                          ? supplier.products.length
                          : 0}
                      </td>
                      <td>
                        {renderStatus(supplier.status === 'Activo' ? 'Recibido' : 'Pendiente')}
                      </td>
                    </tr>
                  ))}

                  {suppliers.length === 0 && (
                    <tr>
                      <td colSpan={5}>
                        <div className="dashboard-empty">
                          Aún no hay proveedores registrados.
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section className="dashboard-footer-note">
            <div>
              <strong>Operaciones de proveedores</strong>
              <p>
                El directorio se consulta desde el módulo Proveedores.
                Los pedidos, recepciones y devoluciones se mostrarán aquí
                cuando se conecten sus respectivos registros.
              </p>
            </div>
          </section>
        </>
      )}

      {/*  25. CLIENTES */}

      {currentView === 'clientes' && (
        <>
          <section className="dashboard-overview">
            <div className="dashboard-section-heading">
              <div>
                <h2>Resumen de clientes</h2>
                <p>Indicadores de registro y actividad de compra</p>
              </div>
            </div>

            {renderIndicators(customerIndicators)}
          </section>

          <section className="dashboard-two-columns">
            <article className="dashboard-panel">
              <div className="dashboard-section-heading">
                <div>
                  <h2>Actividad de compra</h2>
                  <p>Compras realizadas por clientes registrados durante la semana</p>
                </div>
              </div>

              <BarChart data={customerPurchases} color="teal" />
            </article>

            <article className="dashboard-panel customer-summary-panel">
              <div className="dashboard-section-heading">
                <div>
                  <h2>Actividad de clientes</h2>
                  <p>Resumen de registros y compras</p>
                </div>
              </div>

              <div className="summary-list">
                <div>
                  <span className="summary-list-icon available">
                    <UserPlus size={19} />
                  </span>
                  <span>Clientes nuevos</span>
                  <strong>{newCustomers.length}</strong>
                </div>

                <div>
                  <span className="summary-list-icon warning">
                    <ShoppingCart size={19} />
                  </span>
                  <span>Compras realizadas</span>
                  <strong>{customerSales.length}</strong>
                </div>

                <div>
                  <span className="summary-list-icon expiry">
                    <Wallet size={19} />
                  </span>
                  <span>Valor de compras</span>
                  <strong>{formatCOP(totalCustomerPurchases)}</strong>
                </div>

                <div>
                  <span className="summary-list-icon unavailable">
                    <FileText size={19} />
                  </span>
                  <span>Facturas registradas</span>
                  <strong>
                    {customerSales.filter((sale) => Boolean(sale.receiptNumber)).length}
                  </strong>
                </div>
              </div>
            </article>
          </section>

          <section className="dashboard-content-section">
            <div className="dashboard-section-heading">
              <div>
                <h2>Clientes frecuentes</h2>
                <p>Clientes con mayor valor de compras registradas</p>
              </div>
            </div>

            <div className="dashboard-table-container">
              <table className="dashboard-table">
                <thead>
                  <tr>
                    <th>Cliente</th>
                    <th>Compras realizadas</th>
                    <th>Total comprado</th>
                    <th>Última compra</th>
                  </tr>
                </thead>

                <tbody>
                  {frequentCustomers.map((customer) => (
                    <tr key={customer.name}>
                      <td className="table-main-text">{customer.name}</td>
                      <td>{customer.purchases}</td>
                      <td className="table-main-text">
                        {formatCOP(customer.total)}
                      </td>
                      <td>
                        {customer.lastPurchase
                          ? formatDate(customer.lastPurchase)
                          : 'Sin compras'}
                      </td>
                    </tr>
                  ))}

                  {frequentCustomers.length === 0 && (
                    <tr>
                      <td colSpan={4}>
                        <div className="dashboard-empty">
                          Todavía no hay compras asociadas a clientes registrados.
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section className="dashboard-footer-note">
            <div>
              <strong>Administración de clientes</strong>
              <p>
                Las compras se relacionan mediante el identificador del
                cliente registrado. Las ventas a consumidor final no se
                suman a las compras de clientes registrados.
              </p>
            </div>
          </section>
        </>
      )}
    </main>
  )
}

export default Dashboard
