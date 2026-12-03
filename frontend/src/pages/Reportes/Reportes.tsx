import { useEffect, useMemo, useState } from 'react'
import {
  BarChart3,
  TrendingUp,
  Package,
  ShoppingBag,
  AlertTriangle,
  CalendarDays,
  Printer,
  Search,
  Pill,
  Sparkles,
  Boxes,
  CircleDollarSign,
  FileSpreadsheet,
  FileText,
  Clock,
  CheckCircle2,
  XCircle,
  Info,
  RefreshCw,
} from 'lucide-react'

import { useSharedProducts } from '../../services/sharedProducts'
import './Reportes.css'

type ModuleFilter = 'Todos' | 'Droguería' | 'Cosméticos'
type ReportTab = 'general' | 'inventario' | 'ventas'
type SalesPeriod = 'todos' | 'hoy' | '7dias' | '30dias'

interface DrugProduct {
  id: number
  name: string
  laboratory?: string
  barcode: string
  category?: string
  presentation?: string
  batch?: string
  purchasePrice?: number
  salePrice?: number
  stock?: number
  minimumStock?: number
  expiration?: string
}

interface CosmeticProduct {
  id: number
  name: string
  type?: string
  brand?: string
  barcode: string
  category?: string
  presentation?: string
  batch?: string
  purchasePrice?: number
  salePrice?: number
  stock?: number
  minimumStock?: number
  expiration?: string
}

interface ReportProduct {
  id: number
  name: string
  module: 'Droguería' | 'Cosméticos'
  category: string
  reference: string
  stock: number
  minimumStock: number
  purchasePrice: number
  salePrice: number
  expiration: string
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
  status: string
}

const EMPTY_DRUGS: DrugProduct[] = []
const EMPTY_COSMETICS: CosmeticProduct[] = []

const SALES_STORAGE_KEY = 'valery-pos-sales'

const currency = (value: number) =>
  new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(value || 0)

const formatDate = (value: string) => {
  if (!value) return 'Sin fecha'

  const date = new Date(`${value}T00:00:00`)

  if (Number.isNaN(date.getTime())) return 'Sin fecha'

  return date.toLocaleDateString('es-CO', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

const formatDateTime = (value: string) => {
  if (!value) return 'Sin fecha'

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) return 'Sin fecha'

  return date.toLocaleString('es-CO', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

const getDaysUntil = (value: string) => {
  if (!value) return null

  const expiration = new Date(`${value}T00:00:00`)

  if (Number.isNaN(expiration.getTime())) return null

  const today = new Date()
  today.setHours(0, 0, 0, 0)

  return Math.ceil(
    (expiration.getTime() - today.getTime()) / 86400000,
  )
}

const readSales = (): Sale[] => {
  try {
    const stored = localStorage.getItem(SALES_STORAGE_KEY)

    if (!stored) return []

    const parsed = JSON.parse(stored)

    if (!Array.isArray(parsed)) return []

    return parsed.filter(
      (sale): sale is Sale =>
        sale &&
        typeof sale.id === 'string' &&
        typeof sale.date === 'string' &&
        typeof sale.total === 'number' &&
        Array.isArray(sale.items),
    )
  } catch {
    return []
  }
}

const escapeCSV = (value: unknown) =>
  `"${String(value ?? '').replace(/"/g, '""')}"`

const escapeHTML = (value: unknown) =>
  String(value ?? '').replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    }

    return entities[character]
  })

const Reportes = () => {
  const [drugProducts] = useSharedProducts<DrugProduct>(
    'drogueria',
    EMPTY_DRUGS,
    false,
  )

  const [cosmeticProducts] = useSharedProducts<CosmeticProduct>(
    'cosmeticos',
    EMPTY_COSMETICS,
    false,
  )

  const [sales, setSales] = useState<Sale[]>(readSales)

  const [activeTab, setActiveTab] = useState<ReportTab>('general')
  const [moduleFilter, setModuleFilter] =
    useState<ModuleFilter>('Todos')
  const [search, setSearch] = useState('')
  const [expirationFilter, setExpirationFilter] = useState('todos')
  const [salesPeriod, setSalesPeriod] =
    useState<SalesPeriod>('todos')

  /*  1. ACTUALIZAR VENTAS REGISTRADAS */

  useEffect(() => {
    const refreshSales = () => {
      setSales(readSales())
    }

    window.addEventListener('storage', refreshSales)
    window.addEventListener('focus', refreshSales)
    window.addEventListener(
      'valery-pos-sales-updated',
      refreshSales,
    )

    return () => {
      window.removeEventListener('storage', refreshSales)
      window.removeEventListener('focus', refreshSales)
      window.removeEventListener(
        'valery-pos-sales-updated',
        refreshSales,
      )
    }
  }, [])

  /*  2. UNIFICAR PRODUCTOS */

  const products = useMemo<ReportProduct[]>(() => {
    const drugs: ReportProduct[] = drugProducts.map((product) => ({
      id: product.id,
      name: product.name || 'Producto sin nombre',
      module: 'Droguería',
      category: product.category || 'Sin categoría',
      reference:
        product.laboratory || product.barcode || 'Sin referencia',
      stock: Number(product.stock) || 0,
      minimumStock: Number(product.minimumStock) || 0,
      purchasePrice: Number(product.purchasePrice) || 0,
      salePrice: Number(product.salePrice) || 0,
      expiration: product.expiration || '',
    }))

    const cosmetics: ReportProduct[] = cosmeticProducts.map(
      (product) => ({
        id: product.id,
        name: product.name || 'Producto sin nombre',
        module: 'Cosméticos',
        category:
          product.category || product.type || 'Sin categoría',
        reference:
          product.brand || product.barcode || 'Sin referencia',
        stock: Number(product.stock) || 0,
        minimumStock: Number(product.minimumStock) || 0,
        purchasePrice: Number(product.purchasePrice) || 0,
        salePrice: Number(product.salePrice) || 0,
        expiration: product.expiration || '',
      }),
    )

    return [...drugs, ...cosmetics]
  }, [drugProducts, cosmeticProducts])

  const filteredProducts = useMemo(() => {
    return products.filter((product) => {
      const matchesModule =
        moduleFilter === 'Todos' || product.module === moduleFilter

      const normalizedSearch = search.trim().toLowerCase()

      const matchesSearch =
        !normalizedSearch ||
        product.name.toLowerCase().includes(normalizedSearch) ||
        product.category.toLowerCase().includes(normalizedSearch) ||
        product.reference.toLowerCase().includes(normalizedSearch)

      return matchesModule && matchesSearch
    })
  }, [products, moduleFilter, search])

  /*  3. INDICADORES DE INVENTARIO */

  const stats = useMemo(() => {
    const totalProducts = filteredProducts.length

    const totalUnits = filteredProducts.reduce(
      (total, product) => total + product.stock,
      0,
    )

    const inventoryValue = filteredProducts.reduce(
      (total, product) =>
        total + product.stock * product.purchasePrice,
      0,
    )

    const potentialSalesValue = filteredProducts.reduce(
      (total, product) =>
        total + product.stock * product.salePrice,
      0,
    )

    const outOfStock = filteredProducts.filter(
      (product) => product.stock <= 0,
    ).length

    const lowStock = filteredProducts.filter(
      (product) =>
        product.stock > 0 &&
        product.stock <= product.minimumStock,
    ).length

    const expired = filteredProducts.filter((product) => {
      const days = getDaysUntil(product.expiration)
      return days !== null && days < 0
    }).length

    const expiringSoon = filteredProducts.filter((product) => {
      const days = getDaysUntil(product.expiration)
      return days !== null && days >= 0 && days <= 30
    }).length

    return {
      totalProducts,
      totalUnits,
      inventoryValue,
      potentialSalesValue,
      outOfStock,
      lowStock,
      expired,
      expiringSoon,
    }
  }, [filteredProducts])

  const categoryData = useMemo(() => {
    const categories = new Map<string, number>()

    filteredProducts.forEach((product) => {
      categories.set(
        product.category,
        (categories.get(product.category) || 0) + product.stock,
      )
    })

    return Array.from(categories.entries())
      .map(([name, quantity]) => ({ name, quantity }))
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, 6)
  }, [filteredProducts])

  const maximumCategory = Math.max(
    ...categoryData.map((item) => item.quantity),
    1,
  )

  const expirationProducts = useMemo(() => {
    return filteredProducts
      .filter((product) => product.expiration)
      .filter((product) => {
        const days = getDaysUntil(product.expiration)

        if (expirationFilter === 'vencidos') {
          return days !== null && days < 0
        }

        if (expirationFilter === 'proximos') {
          return days !== null && days >= 0 && days <= 30
        }

        if (expirationFilter === 'futuros') {
          return days !== null && days > 30
        }

        return true
      })
      .sort((a, b) => {
        const daysA = getDaysUntil(a.expiration) ?? Infinity
        const daysB = getDaysUntil(b.expiration) ?? Infinity
        return daysA - daysB
      })
  }, [filteredProducts, expirationFilter])

  /*  4. FILTRAR VENTAS POR PERÍODO */

  const filteredSales = useMemo(() => {
    const now = new Date()

    return sales.filter((sale) => {
      const saleDate = new Date(sale.date)

      if (Number.isNaN(saleDate.getTime())) return false

      if (salesPeriod === 'hoy') {
        return saleDate.toDateString() === now.toDateString()
      }

      if (salesPeriod === '7dias') {
        const start = new Date()
        start.setDate(now.getDate() - 6)
        start.setHours(0, 0, 0, 0)

        return saleDate >= start && saleDate <= now
      }

      if (salesPeriod === '30dias') {
        const start = new Date()
        start.setDate(now.getDate() - 29)
        start.setHours(0, 0, 0, 0)

        return saleDate >= start && saleDate <= now
      }

      return true
    })
  }, [sales, salesPeriod])

  /*  5. INDICADORES DE VENTAS */

  const salesStats = useMemo(() => {
    const totalIncome = filteredSales.reduce(
      (sum, sale) => sum + Number(sale.total || 0),
      0,
    )

    const totalUnits = filteredSales.reduce(
      (sum, sale) =>
        sum +
        sale.items.reduce(
          (itemSum, item) => itemSum + Number(item.quantity || 0),
          0,
        ),
      0,
    )

    const paymentCounts = new Map<string, number>()

    filteredSales.forEach((sale) => {
      const method = sale.paymentMethod || 'Sin especificar'

      paymentCounts.set(
        method,
        (paymentCounts.get(method) || 0) + Number(sale.total || 0),
      )
    })

    const paymentData = Array.from(paymentCounts.entries())
      .map(([name, amount]) => ({ name, amount }))
      .sort((a, b) => b.amount - a.amount)

    const productCounts = new Map<
      string,
      { name: string; quantity: number; income: number }
    >()

    filteredSales.forEach((sale) => {
      sale.items.forEach((item) => {
        const key = `${item.module}-${item.productId}`

        const current = productCounts.get(key) || {
          name: item.name,
          quantity: 0,
          income: 0,
        }

        current.quantity += Number(item.quantity || 0)
        current.income += Number(item.subtotal || 0)

        productCounts.set(key, current)
      })
    })

    const bestProducts = Array.from(productCounts.values())
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, 5)

    const averageSale =
      filteredSales.length > 0
        ? totalIncome / filteredSales.length
        : 0

    return {
      totalIncome,
      totalSales: filteredSales.length,
      totalUnits,
      averageSale,
      paymentData,
      bestProducts,
    }
  }, [filteredSales])

  const moduleCounts = {
    drogueria: products.filter(
      (product) => product.module === 'Droguería',
    ).length,
    cosmeticos: products.filter(
      (product) => product.module === 'Cosméticos',
    ).length,
  }

  /*  6. EXPORTAR INVENTARIO A EXCEL */

  const handleExportInventory = () => {
    if (filteredProducts.length === 0) {
      window.alert('No hay productos para exportar.')
      return
    }

    const headers = [
      'Producto',
      'Módulo',
      'Categoría',
      'Referencia',
      'Existencias',
      'Stock mínimo',
      'Precio de compra',
      'Precio de venta',
      'Fecha de vencimiento',
      'Valor del inventario',
    ]

    const rows = filteredProducts.map((product) => [
      product.name,
      product.module,
      product.category,
      product.reference,
      product.stock,
      product.minimumStock,
      product.purchasePrice,
      product.salePrice,
      product.expiration,
      product.stock * product.purchasePrice,
    ])

    const csvContent = [
      headers.map(escapeCSV).join(';'),
      ...rows.map((row) => row.map(escapeCSV).join(';')),
    ].join('\r\n')

    const blob = new Blob(
      ['\uFEFF', csvContent],
      { type: 'text/csv;charset=utf-8;' },
    )

    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')

    link.href = url
    link.download = `VALERY_Reporte_Inventario_${new Date()
      .toISOString()
      .slice(0, 10)}.csv`

    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  /*  7. EXPORTAR VENTAS A EXCEL */

  const handleExportSales = () => {
    if (filteredSales.length === 0) {
      window.alert('No hay ventas en el período seleccionado.')
      return
    }

    const headers = [
      'Comprobante',
      'Fecha',
      'Cliente',
      'Documento',
      'Productos',
      'Unidades',
      'Subtotal',
      'Método de pago',
      'Dinero recibido',
      'Cambio',
      'Total',
      'Estado',
    ]

    const rows = filteredSales.map((sale) => [
      sale.receiptNumber,
      formatDateTime(sale.date),
      sale.customerName,
      sale.customerDocument,
      sale.items
        .map(
          (item) =>
            `${item.name} x ${item.quantity} (${currency(item.subtotal)})`,
        )
        .join(' | '),
      sale.items.reduce(
        (sum, item) => sum + Number(item.quantity || 0),
        0,
      ),
      sale.subtotal,
      sale.paymentMethod,
      sale.amountReceived,
      sale.change,
      sale.total,
      sale.status,
    ])

    const csvContent = [
      headers.map(escapeCSV).join(';'),
      ...rows.map((row) => row.map(escapeCSV).join(';')),
    ].join('\r\n')

    const blob = new Blob(
      ['\uFEFF', csvContent],
      { type: 'text/csv;charset=utf-8;' },
    )

    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')

    link.href = url
    link.download = `VALERY_Reporte_Ventas_${new Date()
      .toISOString()
      .slice(0, 10)}.csv`

    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  /*  8. EXPORTAR VENTAS A PDF */

  const handleExportSalesPDF = () => {
    if (filteredSales.length === 0) {
      window.alert('No hay ventas en el período seleccionado.')
      return
    }

    const printWindow = window.open('', '_blank')

    if (!printWindow) {
      window.alert(
        'El navegador bloqueó la ventana. Permite las ventanas emergentes para generar el PDF.',
      )
      return
    }

    const rows = filteredSales
      .map((sale) => {
        const productsHTML = sale.items
          .map(
            (item) => `
              <div class="product">
                <strong>${escapeHTML(item.name)}</strong>
                <span>${item.quantity} unidad(es) · ${escapeHTML(currency(item.subtotal))}</span>
              </div>
            `,
          )
          .join('')

        return `
          <tr>
            <td>
              <strong>${escapeHTML(sale.receiptNumber || sale.id)}</strong>
              <small>${escapeHTML(formatDateTime(sale.date))}</small>
            </td>
            <td>
              <strong>${escapeHTML(sale.customerName || 'Consumidor final')}</strong>
              <small>${escapeHTML(sale.customerDocument || 'No registrado')}</small>
            </td>
            <td>${productsHTML}</td>
            <td>${escapeHTML(sale.paymentMethod)}</td>
            <td class="amount">${escapeHTML(currency(sale.total))}</td>
          </tr>
        `
      })
      .join('')

    const html = `
      <!DOCTYPE html>
      <html lang="es">
      <head>
        <meta charset="UTF-8" />
        <title>Reporte de ventas - VALERY POS</title>
        <style>
          * { box-sizing: border-box; }
          body {
            margin: 25px;
            font-family: Arial, sans-serif;
            color: #263a32;
            font-size: 11px;
          }
          header {
            border-bottom: 3px solid #258568;
            padding-bottom: 14px;
            margin-bottom: 18px;
          }
          h1 {
            margin: 0 0 6px;
            color: #176b52;
            font-size: 22px;
          }
          header p {
            margin: 4px 0;
            color: #68766f;
          }
          .summary {
            display: grid;
            grid-template-columns: repeat(4, 1fr);
            gap: 10px;
            margin-bottom: 20px;
          }
          .summary-card {
            border: 1px solid #dce8e2;
            border-radius: 7px;
            padding: 11px;
          }
          .summary-card span {
            display: block;
            color: #68766f;
            margin-bottom: 7px;
          }
          .summary-card strong {
            color: #176b52;
            font-size: 15px;
          }
          table {
            width: 100%;
            border-collapse: collapse;
          }
          th {
            padding: 9px 7px;
            text-align: left;
            background: #eaf4ef;
            color: #245a48;
            border: 1px solid #dce8e2;
          }
          td {
            padding: 8px 7px;
            border: 1px solid #e1e8e4;
            vertical-align: top;
          }
          tr { page-break-inside: avoid; }
          small {
            display: block;
            margin-top: 4px;
            color: #718078;
          }
          .product { margin-bottom: 7px; }
          .product span {
            display: block;
            margin-top: 3px;
            color: #68766f;
          }
          .amount {
            white-space: nowrap;
            font-weight: bold;
          }
          footer {
            margin-top: 20px;
            padding-top: 10px;
            border-top: 1px solid #dce8e2;
            text-align: center;
            color: #68766f;
          }
          @media print {
            body { margin: 12mm; }
          }
        </style>
      </head>
      <body>
        <header>
          <h1>DROGUERÍA Y COLMENA VALERY</h1>
          <p>VALERY POS · Reporte de ventas</p>
          <p>Generado: ${escapeHTML(formatDateTime(new Date().toISOString()))}</p>
          <p>Período: ${escapeHTML(
            salesPeriod === 'hoy'
              ? 'Hoy'
              : salesPeriod === '7dias'
                ? 'Últimos 7 días'
                : salesPeriod === '30dias'
                  ? 'Últimos 30 días'
                  : 'Historial completo',
          )}</p>
        </header>

        <section class="summary">
          <div class="summary-card">
            <span>Ventas registradas</span>
            <strong>${salesStats.totalSales}</strong>
          </div>
          <div class="summary-card">
            <span>Unidades vendidas</span>
            <strong>${salesStats.totalUnits}</strong>
          </div>
          <div class="summary-card">
            <span>Ingresos</span>
            <strong>${escapeHTML(currency(salesStats.totalIncome))}</strong>
          </div>
          <div class="summary-card">
            <span>Promedio por venta</span>
            <strong>${escapeHTML(currency(salesStats.averageSale))}</strong>
          </div>
        </section>

        <table>
          <thead>
            <tr>
              <th>Comprobante y fecha</th>
              <th>Cliente</th>
              <th>Productos</th>
              <th>Método de pago</th>
              <th>Total</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>

        <footer>
          Informe generado desde VALERY POS. Documento de control interno.
        </footer>

        <script>
          window.onload = function () {
            window.print();
          };
        </script>
      </body>
      </html>
    `

    printWindow.document.open()
    printWindow.document.write(html)
    printWindow.document.close()
  }

  /*  9. ACCIONES GENERALES */

  const handlePrint = () => {
    window.print()
  }

  const refreshReport = () => {
    setSearch('')
    setModuleFilter('Todos')
    setExpirationFilter('todos')
    setSalesPeriod('todos')
    setSales(readSales())
  }

  return (
    <main className="reports-page">
      <header className="reports-header">
        <div className="reports-header-info">
          <div className="reports-eyebrow">
            <BarChart3 size={16} />
            ANÁLISIS DEL NEGOCIO
          </div>

          <h1>Reportes</h1>

          <p>
            Consulta el comportamiento de tu negocio y analiza la
            información de inventario y ventas.
          </p>
        </div>

        <div className="reports-header-actions">
          <button
            type="button"
            className="reports-button reports-button-secondary"
            onClick={refreshReport}
          >
            <RefreshCw size={17} />
            Actualizar
          </button>

          <button
            type="button"
            className="reports-button reports-button-primary"
            onClick={handlePrint}
          >
            <Printer size={17} />
            Imprimir
          </button>
        </div>
      </header>

      <section className="reports-filter-bar">
        <div className="reports-filter-heading">
          <CalendarDays size={18} />
          <span>Filtros del reporte</span>
        </div>

        <div className="reports-filter-controls">
          <label className="reports-select-wrap">
            <span>Módulo</span>
            <select
              value={moduleFilter}
              onChange={(event) =>
                setModuleFilter(event.target.value as ModuleFilter)
              }
            >
              <option value="Todos">Todos los módulos</option>
              <option value="Droguería">Droguería</option>
              <option value="Cosméticos">Cosméticos</option>
            </select>
          </label>

          <label className="reports-search">
            <Search size={18} />
            <input
              type="search"
              placeholder="Buscar producto o categoría..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
        </div>
      </section>

      <nav className="reports-tabs" aria-label="Secciones de reportes">
        <button
          type="button"
          className={activeTab === 'general' ? 'active' : ''}
          onClick={() => setActiveTab('general')}
        >
          <BarChart3 size={18} />
          Resumen general
        </button>

        <button
          type="button"
          className={activeTab === 'inventario' ? 'active' : ''}
          onClick={() => setActiveTab('inventario')}
        >
          <Package size={18} />
          Inventario
        </button>

        <button
          type="button"
          className={activeTab === 'ventas' ? 'active' : ''}
          onClick={() => setActiveTab('ventas')}
        >
          <TrendingUp size={18} />
          Ventas
        </button>
      </nav>

      {/*  10. RESUMEN GENERAL */}

      {activeTab === 'general' && (
        <div className="reports-content">
          <div className="reports-section-heading">
            <div>
              <h2>Resumen del inventario</h2>
              <p>
                Estado actual de los productos registrados en VALERY POS.
              </p>
            </div>

            <span className="reports-live-label">
              <span />
              Datos locales
            </span>
          </div>

          <section className="reports-stats-grid">
            <article className="reports-stat-card stat-blue">
              <div className="reports-stat-top">
                <span>Productos registrados</span>
                <div className="reports-stat-icon">
                  <Boxes size={21} />
                </div>
              </div>
              <strong>{stats.totalProducts}</strong>
              <small>Referencias registradas</small>
            </article>

            <article className="reports-stat-card stat-purple">
              <div className="reports-stat-top">
                <span>Unidades disponibles</span>
                <div className="reports-stat-icon">
                  <Package size={21} />
                </div>
              </div>
              <strong>{stats.totalUnits.toLocaleString('es-CO')}</strong>
              <small>Existencias actuales</small>
            </article>

            <article className="reports-stat-card stat-green">
              <div className="reports-stat-top">
                <span>Valor de inventario</span>
                <div className="reports-stat-icon">
                  <CircleDollarSign size={21} />
                </div>
              </div>
              <strong>{currency(stats.inventoryValue)}</strong>
              <small>Calculado a precio de compra</small>
            </article>

            <article className="reports-stat-card stat-pink">
              <div className="reports-stat-top">
                <span>Valor potencial de venta</span>
                <div className="reports-stat-icon">
                  <TrendingUp size={21} />
                </div>
              </div>
              <strong>{currency(stats.potentialSalesValue)}</strong>
              <small>Si se venden las existencias actuales</small>
            </article>
          </section>

          <section className="reports-alert-grid">
            <article className="reports-alert-card alert-danger">
              <div className="reports-alert-icon">
                <XCircle size={21} />
              </div>
              <div>
                <strong>{stats.outOfStock}</strong>
                <span>Productos agotados</span>
              </div>
            </article>

            <article className="reports-alert-card alert-warning">
              <div className="reports-alert-icon">
                <AlertTriangle size={21} />
              </div>
              <div>
                <strong>{stats.lowStock}</strong>
                <span>Productos con stock bajo</span>
              </div>
            </article>

            <article className="reports-alert-card alert-expired">
              <div className="reports-alert-icon">
                <Clock size={21} />
              </div>
              <div>
                <strong>{stats.expired}</strong>
                <span>Productos vencidos</span>
              </div>
            </article>

            <article className="reports-alert-card alert-info">
              <div className="reports-alert-icon">
                <CalendarDays size={21} />
              </div>
              <div>
                <strong>{stats.expiringSoon}</strong>
                <span>Vencen en los próximos 30 días</span>
              </div>
            </article>
          </section>

          <div className="reports-two-columns">
            <section className="reports-panel">
              <div className="reports-panel-heading">
                <div>
                  <h3>Existencias por categoría</h3>
                  <p>Distribución de unidades registradas.</p>
                </div>
                <BarChart3 size={21} />
              </div>

              {categoryData.length > 0 ? (
                <div className="reports-category-list">
                  {categoryData.map((item, index) => (
                    <div className="reports-category-item" key={item.name}>
                      <div className="reports-category-info">
                        <span>{item.name}</span>
                        <strong>{item.quantity} unidades</strong>
                      </div>

                      <div className="reports-progress-track">
                        <div
                          className={`reports-progress-fill progress-${index % 5}`}
                          style={{
                            width: `${(item.quantity / maximumCategory) * 100}%`,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="reports-empty">
                  <Package size={32} />
                  <strong>No hay categorías para mostrar</strong>
                  <span>Registra productos para generar este reporte.</span>
                </div>
              )}
            </section>

            <section className="reports-panel">
              <div className="reports-panel-heading">
                <div>
                  <h3>Productos por módulo</h3>
                  <p>Referencias registradas en cada sección.</p>
                </div>
                <ShoppingBag size={21} />
              </div>

              <div className="reports-module-breakdown">
                <div className="reports-module-item">
                  <div className="reports-module-icon module-drug">
                    <Pill size={23} />
                  </div>
                  <div className="reports-module-description">
                    <strong>Droguería</strong>
                    <span>Productos farmacéuticos</span>
                  </div>
                  <strong className="reports-module-number">
                    {moduleCounts.drogueria}
                  </strong>
                </div>

                <div className="reports-module-item">
                  <div className="reports-module-icon module-cosmetic">
                    <Sparkles size={23} />
                  </div>
                  <div className="reports-module-description">
                    <strong>Cosméticos</strong>
                    <span>Productos de belleza</span>
                  </div>
                  <strong className="reports-module-number">
                    {moduleCounts.cosmeticos}
                  </strong>
                </div>
              </div>

              <div className="reports-module-total">
                <span>Total de referencias</span>
                <strong>{stats.totalProducts}</strong>
              </div>
            </section>
          </div>

          <section className="reports-panel reports-table-panel">
            <div className="reports-panel-heading">
              <div>
                <h3>Productos que requieren atención</h3>
                <p>
                  Existencias agotadas o iguales o inferiores al mínimo.
                </p>
              </div>
              <AlertTriangle size={21} />
            </div>

            <div className="reports-table-container">
              <table className="reports-table">
                <thead>
                  <tr>
                    <th>Producto</th>
                    <th>Módulo</th>
                    <th>Referencia</th>
                    <th>Existencias</th>
                    <th>Stock mínimo</th>
                    <th>Estado</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredProducts
                    .filter(
                      (product) =>
                        product.stock <= product.minimumStock,
                    )
                    .slice(0, 8)
                    .map((product) => (
                      <tr key={`${product.module}-${product.id}`}>
                        <td>
                          <strong>{product.name}</strong>
                          <small>{product.category}</small>
                        </td>
                        <td>{product.module}</td>
                        <td>{product.reference}</td>
                        <td>{product.stock}</td>
                        <td>{product.minimumStock}</td>
                        <td>
                          <span
                            className={`reports-status ${
                              product.stock <= 0
                                ? 'status-danger'
                                : 'status-warning'
                            }`}
                          >
                            {product.stock <= 0
                              ? 'Agotado'
                              : 'Stock bajo'}
                          </span>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>

              {filteredProducts.filter(
                (product) => product.stock <= product.minimumStock,
              ).length === 0 && (
                <div className="reports-empty reports-table-empty">
                  <CheckCircle2 size={30} />
                  <strong>¡Todo está en orden!</strong>
                  <span>
                    No hay productos por debajo del stock mínimo.
                  </span>
                </div>
              )}
            </div>
          </section>
        </div>
      )}

      {/*  11. REPORTE DE INVENTARIO */}

      {activeTab === 'inventario' && (
        <div className="reports-content">
          <div className="reports-section-heading">
            <div>
              <h2>Reporte de inventario</h2>
              <p>
                Consulta existencias, costos y fechas de vencimiento.
              </p>
            </div>

            <button
              type="button"
              className="reports-button reports-button-primary"
              onClick={handleExportInventory}
              disabled={filteredProducts.length === 0}
            >
              <FileSpreadsheet size={17} />
              Exportar Excel
            </button>
          </div>

          <section className="reports-stats-grid reports-stats-grid-three">
            <article className="reports-stat-card stat-blue">
              <div className="reports-stat-top">
                <span>Referencias</span>
                <div className="reports-stat-icon">
                  <Boxes size={21} />
                </div>
              </div>
              <strong>{stats.totalProducts}</strong>
              <small>Productos filtrados</small>
            </article>

            <article className="reports-stat-card stat-green">
              <div className="reports-stat-top">
                <span>Unidades en existencia</span>
                <div className="reports-stat-icon">
                  <Package size={21} />
                </div>
              </div>
              <strong>{stats.totalUnits}</strong>
              <small>Unidades disponibles</small>
            </article>

            <article className="reports-stat-card stat-purple">
              <div className="reports-stat-top">
                <span>Valor de compra</span>
                <div className="reports-stat-icon">
                  <CircleDollarSign size={21} />
                </div>
              </div>
              <strong>{currency(stats.inventoryValue)}</strong>
              <small>Valor de existencias</small>
            </article>
          </section>

          <section className="reports-panel">
            <div className="reports-panel-heading reports-expiration-heading">
              <div>
                <h3>Control de vencimientos</h3>
                <p>
                  Productos registrados con fecha de vencimiento.
                </p>
              </div>

              <label className="reports-select-wrap">
                <span>Mostrar</span>
                <select
                  value={expirationFilter}
                  onChange={(event) =>
                    setExpirationFilter(event.target.value)
                  }
                >
                  <option value="todos">Todos</option>
                  <option value="vencidos">Vencidos</option>
                  <option value="proximos">Próximos a vencer</option>
                  <option value="futuros">Más de 30 días</option>
                </select>
              </label>
            </div>

            <div className="reports-table-container">
              <table className="reports-table">
                <thead>
                  <tr>
                    <th>Producto</th>
                    <th>Módulo</th>
                    <th>Lote / Referencia</th>
                    <th>Existencias</th>
                    <th>Vencimiento</th>
                    <th>Estado</th>
                  </tr>
                </thead>

                <tbody>
                  {expirationProducts.map((product) => {
                    const days = getDaysUntil(product.expiration)

                    return (
                      <tr key={`${product.module}-${product.id}`}>
                        <td>
                          <strong>{product.name}</strong>
                          <small>{product.category}</small>
                        </td>
                        <td>{product.module}</td>
                        <td>{product.reference}</td>
                        <td>{product.stock}</td>
                        <td>{formatDate(product.expiration)}</td>
                        <td>
                          <span
                            className={`reports-status ${
                              days !== null && days < 0
                                ? 'status-danger'
                                : days !== null && days <= 30
                                  ? 'status-warning'
                                  : 'status-success'
                            }`}
                          >
                            {days !== null && days < 0
                              ? `Vencido hace ${Math.abs(days)} días`
                              : days !== null && days <= 30
                                ? `${days} días restantes`
                                : 'Vigente'}
                          </span>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>

              {expirationProducts.length === 0 && (
                <div className="reports-empty reports-table-empty">
                  <CalendarDays size={30} />
                  <strong>Sin productos para mostrar</strong>
                  <span>
                    No hay productos con fechas que coincidan con este filtro.
                  </span>
                </div>
              )}
            </div>
          </section>

          <section className="reports-panel">
            <div className="reports-panel-heading">
              <div>
                <h3>Listado general de productos</h3>
                <p>Detalle de las referencias y su valoración.</p>
              </div>
            </div>

            <div className="reports-table-container">
              <table className="reports-table">
                <thead>
                  <tr>
                    <th>Producto</th>
                    <th>Módulo</th>
                    <th>Categoría</th>
                    <th>Existencias</th>
                    <th>Precio compra</th>
                    <th>Precio venta</th>
                    <th>Valor en inventario</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredProducts.map((product) => (
                    <tr key={`${product.module}-${product.id}`}>
                      <td>
                        <strong>{product.name}</strong>
                      </td>
                      <td>{product.module}</td>
                      <td>{product.category}</td>
                      <td>{product.stock}</td>
                      <td>{currency(product.purchasePrice)}</td>
                      <td>{currency(product.salePrice)}</td>
                      <td>
                        <strong>
                          {currency(
                            product.stock * product.purchasePrice,
                          )}
                        </strong>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {filteredProducts.length === 0 && (
                <div className="reports-empty reports-table-empty">
                  <Package size={30} />
                  <strong>No hay productos registrados</strong>
                  <span>
                    Prueba con otro filtro o registra productos.
                  </span>
                </div>
              )}
            </div>
          </section>
        </div>
      )}

      {/*  12. REPORTE DE VENTAS */}

      {activeTab === 'ventas' && (
        <div className="reports-content">
          <div className="reports-section-heading">
            <div>
              <h2>Reporte de ventas</h2>
              <p>
                Consulta los ingresos, las transacciones y los productos
                vendidos.
              </p>
            </div>

            <label className="reports-select-wrap">
              <span>Período</span>
              <select
                value={salesPeriod}
                onChange={(event) =>
                  setSalesPeriod(event.target.value as SalesPeriod)
                }
              >
                <option value="todos">Historial completo</option>
                <option value="hoy">Hoy</option>
                <option value="7dias">Últimos 7 días</option>
                <option value="30dias">Últimos 30 días</option>
              </select>
            </label>
          </div>

          <div className="reports-header-actions">
            <button
              type="button"
              className="reports-button reports-button-secondary"
              onClick={handleExportSalesPDF}
              disabled={filteredSales.length === 0}
            >
              <FileText size={17} />
              Exportar PDF
            </button>

            <button
              type="button"
              className="reports-button reports-button-primary"
              onClick={handleExportSales}
              disabled={filteredSales.length === 0}
            >
              <FileSpreadsheet size={17} />
              Exportar Excel
            </button>
          </div>

          <section className="reports-stats-grid">
            <article className="reports-stat-card stat-green">
              <div className="reports-stat-top">
                <span>Ingresos del período</span>
                <div className="reports-stat-icon">
                  <CircleDollarSign size={21} />
                </div>
              </div>
              <strong>{currency(salesStats.totalIncome)}</strong>
              <small>Total vendido</small>
            </article>

            <article className="reports-stat-card stat-blue">
              <div className="reports-stat-top">
                <span>Ventas realizadas</span>
                <div className="reports-stat-icon">
                  <ShoppingBag size={21} />
                </div>
              </div>
              <strong>{salesStats.totalSales}</strong>
              <small>Transacciones completadas</small>
            </article>

            <article className="reports-stat-card stat-purple">
              <div className="reports-stat-top">
                <span>Productos vendidos</span>
                <div className="reports-stat-icon">
                  <Package size={21} />
                </div>
              </div>
              <strong>{salesStats.totalUnits}</strong>
              <small>Unidades vendidas</small>
            </article>

            <article className="reports-stat-card stat-pink">
              <div className="reports-stat-top">
                <span>Promedio por venta</span>
                <div className="reports-stat-icon">
                  <TrendingUp size={21} />
                </div>
              </div>
              <strong>{currency(salesStats.averageSale)}</strong>
              <small>Valor promedio por transacción</small>
            </article>
          </section>

          {sales.length === 0 ? (
            <section className="reports-sales-notice">
              <div className="reports-sales-notice-icon">
                <Info size={27} />
              </div>

              <div>
                <h3>Aún no hay ventas registradas</h3>
                <p>
                  Cuando confirmes ventas en el módulo de Ventas,
                  aparecerán aquí automáticamente al actualizar el reporte.
                </p>
              </div>
            </section>
          ) : (
            <>
              <div className="reports-two-columns">
                <section className="reports-panel">
                  <div className="reports-panel-heading">
                    <div>
                      <h3>Ventas por método de pago</h3>
                      <p>Valor recaudado según el medio de pago.</p>
                    </div>
                    <CircleDollarSign size={21} />
                  </div>

                  {salesStats.paymentData.length > 0 ? (
                    <div className="reports-category-list">
                      {salesStats.paymentData.map((item) => {
                        const percentage =
                          salesStats.totalIncome > 0
                            ? (item.amount / salesStats.totalIncome) * 100
                            : 0

                        return (
                          <div
                            className="reports-category-item"
                            key={item.name}
                          >
                            <div className="reports-category-info">
                              <span>{item.name}</span>
                              <strong>{currency(item.amount)}</strong>
                            </div>

                            <div className="reports-progress-track">
                              <div
                                className="reports-progress-fill progress-2"
                                style={{ width: `${percentage}%` }}
                              />
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  ) : (
                    <div className="reports-empty">
                      <Info size={30} />
                      <strong>Sin métodos de pago</strong>
                    </div>
                  )}
                </section>

                <section className="reports-panel">
                  <div className="reports-panel-heading">
                    <div>
                      <h3>Productos más vendidos</h3>
                      <p>Clasificados por unidades vendidas.</p>
                    </div>
                    <TrendingUp size={21} />
                  </div>

                  {salesStats.bestProducts.length > 0 ? (
                    <div className="reports-category-list">
                      {salesStats.bestProducts.map((product, index) => (
                        <div
                          className="reports-category-item"
                          key={`${product.name}-${index}`}
                        >
                          <div className="reports-category-info">
                            <span>{product.name}</span>
                            <strong>
                              {product.quantity} unidades
                            </strong>
                          </div>

                          <small>{currency(product.income)} vendidos</small>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="reports-empty">
                      <Package size={30} />
                      <strong>No hay productos vendidos</strong>
                    </div>
                  )}
                </section>
              </div>

              <section className="reports-panel reports-table-panel">
                <div className="reports-panel-heading">
                  <div>
                    <h3>Historial de ventas</h3>
                    <p>
                      Comprobantes, clientes, productos y métodos de pago.
                    </p>
                  </div>
                  <ShoppingBag size={21} />
                </div>

                <div className="reports-table-container">
                  <table className="reports-table">
                    <thead>
                      <tr>
                        <th>Comprobante</th>
                        <th>Fecha</th>
                        <th>Cliente</th>
                        <th>Productos</th>
                        <th>Pago</th>
                        <th>Total</th>
                        <th>Estado</th>
                      </tr>
                    </thead>

                    <tbody>
                      {filteredSales.map((sale) => (
                        <tr key={sale.id}>
                          <td>
                            <strong>
                              {sale.receiptNumber || sale.id}
                            </strong>
                          </td>

                          <td>{formatDateTime(sale.date)}</td>

                          <td>
                            <strong>
                              {sale.customerName || 'Consumidor final'}
                            </strong>
                            <small>
                              {sale.customerDocument || 'No registrado'}
                            </small>
                          </td>

                          <td>
                            {sale.items.reduce(
                              (sum, item) =>
                                sum + Number(item.quantity || 0),
                              0,
                            )}{' '}
                            unidades
                          </td>

                          <td>{sale.paymentMethod || 'Sin especificar'}</td>

                          <td>
                            <strong>{currency(sale.total)}</strong>
                          </td>

                          <td>
                            <span className="reports-status status-success">
                              {sale.status || 'Completada'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  {filteredSales.length === 0 && (
                    <div className="reports-empty reports-table-empty">
                      <CalendarDays size={30} />
                      <strong>No hay ventas en este período</strong>
                      <span>
                        Selecciona otro período para consultar las ventas.
                      </span>
                    </div>
                  )}
                </div>
              </section>
            </>
          )}
        </div>
      )}

      <footer className="reports-footer">
        <div>
          <CheckCircle2 size={16} />
          <span>
            Reportes calculados con la información almacenada localmente.
          </span>
        </div>

        <span>
          VALERY POS · {new Date().toLocaleDateString('es-CO')}
        </span>
      </footer>
    </main>
  )
}

export default Reportes