import { useState } from 'react'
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
  Receipt,
  UserPlus,
  Wallet,
  FileText,
  ArrowDownToLine,
  ArrowUpFromLine,
  RotateCcw,
} from 'lucide-react'

import type { LucideIcon } from 'lucide-react'
import './Dashboard.css'

type DashboardView = 'inicio' | 'inventario' | 'proveedores' | 'clientes'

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

/* =====================================================
   TARJETAS DE INDICADORES
===================================================== */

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

/* =====================================================
   GRÁFICA DE BARRAS
===================================================== */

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

          <span className="dashboard-chart-label">
            {item.label}
          </span>
        </div>
      ))}
    </div>
  )
}

/* =====================================================
   PESTAÑAS DEL DASHBOARD
===================================================== */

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

/* =====================================================
   FORMATO DE MONEDA COLOMBIANA
===================================================== */

const formatCOP = (value: number) =>
  new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(value)

/* =====================================================
   COMPONENTE PRINCIPAL
===================================================== */

function Dashboard() {
  const [currentView, setCurrentView] =
    useState<DashboardView>('inicio')

  const [incomePeriod, setIncomePeriod] = useState<
    'day' | 'week' | 'month'
  >('week')

  /* INGRESOS */

  const incomeData: Record<'day' | 'week' | 'month', ChartItem[]> = {
    day: [
      { label: '8 AM', value: 120000 },
      { label: '10 AM', value: 280000 },
      { label: '12 PM', value: 190000 },
      { label: '2 PM', value: 350000 },
      { label: '4 PM', value: 260000 },
      { label: '6 PM', value: 420000 },
    ],
    week: [
      { label: 'Lun', value: 450000 },
      { label: 'Mar', value: 620000 },
      { label: 'Mié', value: 380000 },
      { label: 'Jue', value: 750000 },
      { label: 'Vie', value: 580000 },
      { label: 'Sáb', value: 900000 },
      { label: 'Dom', value: 300000 },
    ],
    month: [
      { label: 'Sem. 1', value: 2200000 },
      { label: 'Sem. 2', value: 3100000 },
      { label: 'Sem. 3', value: 2700000 },
      { label: 'Sem. 4', value: 3900000 },
    ],
  }

  const currentIncomeData = incomeData[incomePeriod]

  const totalIncome = currentIncomeData.reduce(
    (total, item) => total + item.value,
    0,
  )

  /* INDICADORES GENERALES */

  const generalIndicators: IndicatorCardProps[] = [
    {
      title: 'Ventas de hoy',
      value: formatCOP(0),
      description: 'Total de ventas del día',
      Icon: ShoppingCart,
      color: 'blue',
    },
    {
      title: 'Ventas de la semana',
      value: formatCOP(0),
      description: 'Acumulado de la semana',
      Icon: CalendarDays,
      color: 'teal',
    },
    {
      title: 'Ventas del mes',
      value: formatCOP(0),
      description: 'Acumulado mensual',
      Icon: ChartNoAxesColumnIncreasing,
      color: 'green',
    },
    {
      title: 'Transacciones',
      value: '0',
      description: 'Ventas realizadas',
      Icon: ClipboardList,
      color: 'purple',
    },
  ]

  /* INVENTARIO */

  const inventoryIndicators: IndicatorCardProps[] = [
    {
      title: 'Productos registrados',
      value: '0',
      description: 'Referencias en el sistema',
      Icon: Package,
      color: 'blue',
    },
    {
      title: 'Productos disponibles',
      value: '0',
      description: 'Con existencias en bodega',
      Icon: PackageCheck,
      color: 'green',
    },
    {
      title: 'Stock bajo',
      value: '0',
      description: 'Necesitan reposición',
      Icon: AlertTriangle,
      color: 'teal',
    },
    {
      title: 'Productos agotados',
      value: '0',
      description: 'Sin existencias',
      Icon: PackageX,
      color: 'purple',
    },
  ]

  const inventoryMovement: ChartItem[] = [
    { label: 'Lun', value: 18 },
    { label: 'Mar', value: 25 },
    { label: 'Mié', value: 14 },
    { label: 'Jue', value: 32 },
    { label: 'Vie', value: 27 },
    { label: 'Sáb', value: 40 },
    { label: 'Dom', value: 12 },
  ]

  const inventoryAlerts = [
    {
      product: 'Acetaminofén 500 mg',
      category: 'Droguería',
      quantity: 5,
      minimum: 20,
      status: 'Stock bajo',
    },
    {
      product: 'Alcohol antiséptico',
      category: 'Droguería',
      quantity: 0,
      minimum: 10,
      status: 'Agotado',
    },
    {
      product: 'Protector solar',
      category: 'Cosméticos',
      quantity: 4,
      minimum: 12,
      status: 'Stock bajo',
    },
    {
      product: 'Crema hidratante',
      category: 'Cosméticos',
      quantity: 8,
      minimum: 10,
      status: 'Por vencer',
    },
  ]

  /* PROVEEDORES */

  const supplierIndicators: IndicatorCardProps[] = [
    {
      title: 'Proveedores registrados',
      value: '0',
      description: 'Proveedores activos',
      Icon: Truck,
      color: 'blue',
    },
    {
      title: 'Mercancía recibida',
      value: '0',
      description: 'Recepciones del período',
      Icon: ArrowDownToLine,
      color: 'green',
    },
    {
      title: 'Pedidos pendientes',
      value: '0',
      description: 'Pendientes por recibir',
      Icon: Clock,
      color: 'teal',
    },
    {
      title: 'Devoluciones',
      value: '0',
      description: 'Mercancía devuelta',
      Icon: RotateCcw,
      color: 'purple',
    },
  ]

  const supplierMovement: ChartItem[] = [
    { label: 'Lun', value: 4 },
    { label: 'Mar', value: 7 },
    { label: 'Mié', value: 3 },
    { label: 'Jue', value: 8 },
    { label: 'Vie', value: 6 },
    { label: 'Sáb', value: 9 },
    { label: 'Dom', value: 2 },
  ]

  const supplierOrders = [
    {
      supplier: 'Distribuidora Central',
      order: 'PED-00025',
      date: '30/11/2026',
      amount: formatCOP(850000),
      status: 'Pendiente',
    },
    {
      supplier: 'Comercializadora del Valle',
      order: 'PED-00024',
      date: '29/11/2026',
      amount: formatCOP(620000),
      status: 'Recibido',
    },
    {
      supplier: 'Drogas y Suministros',
      order: 'PED-00023',
      date: '28/11/2026',
      amount: formatCOP(430000),
      status: 'En proceso',
    },
  ]

  /* CLIENTES */

  const customerIndicators: IndicatorCardProps[] = [
    {
      title: 'Clientes registrados',
      value: '0',
      description: 'Registros en el sistema',
      Icon: Users,
      color: 'blue',
    },
    {
      title: 'Clientes nuevos',
      value: '0',
      description: 'Registros del período',
      Icon: UserPlus,
      color: 'green',
    },
    {
      title: 'Compras realizadas',
      value: '0',
      description: 'Transacciones de clientes',
      Icon: ShoppingCart,
      color: 'teal',
    },
    {
      title: 'Total comprado',
      value: formatCOP(0),
      description: 'Valor acumulado de compras',
      Icon: Wallet,
      color: 'purple',
    },
  ]

  const customerPurchases: ChartItem[] = [
    { label: 'Lun', value: 12 },
    { label: 'Mar', value: 18 },
    { label: 'Mié', value: 10 },
    { label: 'Jue', value: 22 },
    { label: 'Vie', value: 17 },
    { label: 'Sáb', value: 28 },
    { label: 'Dom', value: 8 },
  ]

  const frequentCustomers = [
    {
      name: 'María Fernanda López',
      purchases: 12,
      total: formatCOP(450000),
      lastPurchase: '30/11/2026',
    },
    {
      name: 'Laura Martínez',
      purchases: 9,
      total: formatCOP(320000),
      lastPurchase: '29/11/2026',
    },
    {
      name: 'Andrea Ramírez',
      purchases: 7,
      total: formatCOP(275000),
      lastPurchase: '28/11/2026',
    },
  ]

  /* PRODUCTOS MÁS VENDIDOS */

  const topProducts = [
    {
      name: 'Acetaminofén 500 mg',
      module: 'Droguería',
      quantity: 125,
      revenue: 625000,
    },
    {
      name: 'Vitamina C',
      module: 'Droguería',
      quantity: 98,
      revenue: 490000,
    },
    {
      name: 'Labial hidratante',
      module: 'Cosméticos',
      quantity: 85,
      revenue: 425000,
    },
    {
      name: 'Protector solar',
      module: 'Cosméticos',
      quantity: 72,
      revenue: 360000,
    },
  ]

  /* ÚLTIMAS VENTAS */

  const recentSales = [
    {
      invoice: 'FAC-000125',
      date: '30/11/2026',
      time: '10:35 a. m.',
      customer: 'María Fernanda López',
      seller: 'María Edith',
      module: 'Droguería',
      total: 85000,
    },
    {
      invoice: 'FAC-000124',
      date: '30/11/2026',
      time: '10:18 a. m.',
      customer: 'Cliente general',
      seller: 'Valeria',
      module: 'Cosméticos',
      total: 62000,
    },
    {
      invoice: 'FAC-000123',
      date: '30/11/2026',
      time: '09:52 a. m.',
      customer: 'Laura Martínez',
      seller: 'María Edith',
      module: 'Droguería',
      total: 43500,
    },
  ]

  /* FUNCIONES AUXILIARES */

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
          : status === 'Por vencer'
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

  /* =====================================================
     VISTA PRINCIPAL
  ===================================================== */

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
                  ? 'Resumen de compras, pedidos y mercancía de proveedores'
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

      {/* =================================================
         INICIO
      ================================================= */}

      {currentView === 'inicio' && (
        <>
          <section className="dashboard-overview">
            <div className="dashboard-section-heading">
              <div>
                <h2>Resumen de ventas</h2>
                <p>Indicadores principales del negocio</p>
              </div>
            </div>

            {renderIndicators(generalIndicators)}
          </section>

          <section className="dashboard-home-grid">

            {/* INGRESOS DEL NEGOCIO */}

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
                <small>Valores ilustrativos de demostración</small>
              </div>

              <BarChart
                data={currentIncomeData}
                color="blue"
                formatValue={formatCOP}
              />
            </article>

            {/* PRODUCTOS MÁS VENDIDOS */}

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
                      <tr key={product.name}>
                        <td>
                          <div className="table-date">
                            <span className="table-main-text">
                              {product.name}
                            </span>
                            {renderModuleBadge(product.module)}
                          </div>
                        </td>

                        <td>{product.quantity}</td>

                        <td className="table-main-text">
                          {formatCOP(product.revenue)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </article>

            {/* ÚLTIMAS VENTAS */}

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
                      <th>Vendedor</th>
                      <th>Total</th>
                    </tr>
                  </thead>

                  <tbody>
                    {recentSales.map((sale) => (
                      <tr key={sale.invoice}>
                        <td>
                          <div className="table-date">
                            <span className="table-main-text">
                              {sale.invoice}
                            </span>
                            <small>{sale.customer}</small>
                            <small>{sale.date} · {sale.time}</small>
                          </div>
                        </td>

                        <td>{sale.seller}</td>

                        <td className="table-main-text">
                          {formatCOP(sale.total)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </article>

          </section>

          <section className="dashboard-footer-note">
            <div>
              <strong>Información del negocio</strong>
              <p>
                Utiliza los paneles superiores para consultar con mayor
                detalle el inventario, los proveedores y los clientes.
              </p>
            </div>
          </section>
        </>
      )}

      {/* =================================================
         INVENTARIO
      ================================================= */}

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
                  <h2>Movimiento de inventario</h2>
                  <p>Movimientos registrados durante la semana</p>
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
                  <strong>0</strong>
                </div>

                <div>
                  <span className="summary-list-icon warning">
                    <AlertTriangle size={19} />
                  </span>
                  <span>Stock bajo</span>
                  <strong>0</strong>
                </div>

                <div>
                  <span className="summary-list-icon unavailable">
                    <PackageX size={19} />
                  </span>
                  <span>Agotados</span>
                  <strong>0</strong>
                </div>

                <div>
                  <span className="summary-list-icon expiry">
                    <Clock size={19} />
                  </span>
                  <span>Próximos a vencer</span>
                  <strong>0</strong>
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
                    <th>Categoría</th>
                    <th>Existencias</th>
                    <th>Stock mínimo</th>
                    <th>Estado</th>
                  </tr>
                </thead>

                <tbody>
                  {inventoryAlerts.map((alert) => (
                    <tr key={alert.product}>
                      <td className="table-main-text">{alert.product}</td>
                      <td>{renderModuleBadge(alert.category)}</td>
                      <td>{alert.quantity}</td>
                      <td>{alert.minimum}</td>
                      <td>{renderStatus(alert.status)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="dashboard-footer-note">
            <div>
              <strong>Operaciones de inventario</strong>
              <p>
                Para registrar entradas, entregas, ajustes o movimientos
                de productos, utiliza la opción Inventario del menú lateral.
              </p>
            </div>
          </section>
        </>
      )}

      {/* =================================================
         PROVEEDORES
      ================================================= */}

      {currentView === 'proveedores' && (
        <>
          <section className="dashboard-overview">
            <div className="dashboard-section-heading">
              <div>
                <h2>Resumen de proveedores</h2>
                <p>Indicadores de compras y recepción de mercancía</p>
              </div>
            </div>

            {renderIndicators(supplierIndicators)}
          </section>

          <section className="dashboard-two-columns">
            <article className="dashboard-panel">
              <div className="dashboard-section-heading">
                <div>
                  <h2>Mercancía recibida</h2>
                  <p>Recepciones registradas durante la semana</p>
                </div>
              </div>

              <BarChart data={supplierMovement} color="purple" />
            </article>

            <article className="dashboard-panel supplier-summary-panel">
              <div className="dashboard-section-heading">
                <div>
                  <h2>Actividad de compras</h2>
                  <p>Resumen del período</p>
                </div>
              </div>

              <div className="summary-list">
                <div>
                  <span className="summary-list-icon available">
                    <ArrowDownToLine size={19} />
                  </span>
                  <span>Mercancía recibida</span>
                  <strong>0</strong>
                </div>

                <div>
                  <span className="summary-list-icon warning">
                    <Clock size={19} />
                  </span>
                  <span>Pedidos pendientes</span>
                  <strong>0</strong>
                </div>

                <div>
                  <span className="summary-list-icon expiry">
                    <ArrowUpFromLine size={19} />
                  </span>
                  <span>Mercancía devuelta</span>
                  <strong>0</strong>
                </div>

                <div>
                  <span className="summary-list-icon unavailable">
                    <Receipt size={19} />
                  </span>
                  <span>Compras registradas</span>
                  <strong>0</strong>
                </div>
              </div>
            </article>
          </section>

          <section className="dashboard-content-section">
            <div className="dashboard-section-heading">
              <div>
                <h2>Pedidos recientes</h2>
                <p>Seguimiento de pedidos a proveedores</p>
              </div>
            </div>

            <div className="dashboard-table-container">
              <table className="dashboard-table">
                <thead>
                  <tr>
                    <th>Proveedor</th>
                    <th>Número de pedido</th>
                    <th>Fecha</th>
                    <th>Valor</th>
                    <th>Estado</th>
                  </tr>
                </thead>

                <tbody>
                  {supplierOrders.map((order) => (
                    <tr key={order.order}>
                      <td className="table-main-text">{order.supplier}</td>
                      <td>{order.order}</td>
                      <td>{order.date}</td>
                      <td className="table-main-text">{order.amount}</td>
                      <td>{renderStatus(order.status)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="dashboard-footer-note">
            <div>
              <strong>Operaciones de proveedores</strong>
              <p>
                Para registrar proveedores, crear pedidos, recibir mercancía
                o gestionar devoluciones, utiliza la opción Proveedores del
                menú lateral.
              </p>
            </div>
          </section>
        </>
      )}

      {/* =================================================
         CLIENTES
      ================================================= */}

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
                  <p>Compras realizadas durante la semana</p>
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
                  <strong>0</strong>
                </div>

                <div>
                  <span className="summary-list-icon warning">
                    <ShoppingCart size={19} />
                  </span>
                  <span>Compras realizadas</span>
                  <strong>0</strong>
                </div>

                <div>
                  <span className="summary-list-icon expiry">
                    <Wallet size={19} />
                  </span>
                  <span>Valor de compras</span>
                  <strong>{formatCOP(0)}</strong>
                </div>

                <div>
                  <span className="summary-list-icon unavailable">
                    <FileText size={19} />
                  </span>
                  <span>Facturas generadas</span>
                  <strong>0</strong>
                </div>
              </div>
            </article>
          </section>

          <section className="dashboard-content-section">
            <div className="dashboard-section-heading">
              <div>
                <h2>Clientes frecuentes</h2>
                <p>Clientes con mayor actividad de compra</p>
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
                      <td className="table-main-text">{customer.total}</td>
                      <td>{customer.lastPurchase}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="dashboard-footer-note">
            <div>
              <strong>Administración de clientes</strong>
              <p>
                Para registrar clientes, actualizar sus datos y gestionar
                su información, utiliza la opción Usuarios del menú lateral.
              </p>
            </div>
          </section>
        </>
      )}

    </main>
  )
}

export default Dashboard
