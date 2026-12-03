import { useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'

import {
  AlertTriangle,
  Barcode,
  CalendarDays,
  Check,
  ChevronDown,
  Clock3,
  History,
  Package,
  PackageX,
  Pencil,
  Search,
  SlidersHorizontal,
  Tag,
  X,
  ClipboardList,
  ArrowDownUp,
  FileText,
  ScanBarcode,
} from 'lucide-react'

import type { UserRole } from '../../config/permissions'
import { rolePermissions } from '../../config/permissions'

import './Inventario.css'

interface InventarioProps {
  userRole: UserRole
}

type ModuleType = 'Droguería' | 'Cosméticos'

type Product = {
  id: number
  code: string
  barcode: string
  name: string
  description: string
  module: ModuleType
  category: string
  brand: string
  supplier: string
  batch: string
  expiration: string
  quantity: number
  minStock: number
  purchasePrice: number
  salePrice: number
  image: string
}

type AdjustmentReason =
  | 'Diferencia en conteo físico'
  | 'Error de registro anterior'
  | 'Pérdida o daño de productos'
  | 'Entrada de mercancía no registrada'
  | 'Salida no registrada'
  | 'Corrección de lote'
  | 'Otro motivo'

type InventoryHistory = {
  id: number
  productId: number
  productName: string
  code: string
  module: ModuleType
  previousQuantity: number
  newQuantity: number
  difference: number
  previousBatch: string
  newBatch: string
  previousExpiration: string
  newExpiration: string
  previousMinStock: number
  newMinStock: number
  reason: AdjustmentReason
  note: string
  date: string
  responsible: string
}

type AdjustmentForm = {
  quantity: number
  minStock: number
  batch: string
  expiration: string
  reason: AdjustmentReason | ''
  note: string
}

const emptyAdjustment: AdjustmentForm = {
  quantity: 0,
  minStock: 0,
  batch: '',
  expiration: '',
  reason: '',
  note: '',
}

const initialProducts: Product[] = [
  {
    id: 1,
    code: 'DRG-001',
    barcode: '',
    name: 'Acetaminofén 500 mg',
    description: 'Caja x 20 tabletas',
    module: 'Droguería',
    category: 'Medicamentos',
    brand: 'Genfar',
    supplier: 'Proveedor principal',
    batch: 'L-2026A',
    expiration: '2027-08-15',
    quantity: 37,
    minStock: 15,
    purchasePrice: 3500,
    salePrice: 5500,
    image: '',
  },
  {
    id: 2,
    code: 'DRG-002',
    barcode: '',
    name: 'Ibuprofeno 400 mg',
    description: 'Blíster x 10 cápsulas',
    module: 'Droguería',
    category: 'Medicamentos',
    brand: 'MK',
    supplier: 'Proveedor principal',
    batch: 'L-2026C',
    expiration: '2027-06-22',
    quantity: 17,
    minStock: 10,
    purchasePrice: 3000,
    salePrice: 4800,
    image: '',
  },
  {
    id: 3,
    code: 'DRG-003',
    barcode: '',
    name: 'Alcohol antiséptico 70%',
    description: 'Frasco x 350 ml',
    module: 'Droguería',
    category: 'Antisépticos',
    brand: 'JGB',
    supplier: 'Proveedor principal',
    batch: 'L-2026B',
    expiration: '2027-03-10',
    quantity: 4,
    minStock: 12,
    purchasePrice: 4200,
    salePrice: 6200,
    image: '',
  },
  {
    id: 4,
    code: 'DRG-004',
    barcode: '',
    name: 'Vitamina C + Zinc',
    description: 'Tubo x 10 efervescentes',
    module: 'Droguería',
    category: 'Vitaminas',
    brand: 'Genérico',
    supplier: 'Proveedor principal',
    batch: 'L-2026D',
    expiration: '2027-10-05',
    quantity: 25,
    minStock: 10,
    purchasePrice: 9500,
    salePrice: 14500,
    image: '',
  },
  {
    id: 5,
    code: 'DRG-009',
    barcode: '',
    name: 'Suero oral pediátrico fresa',
    description: 'Frasco x 500 ml',
    module: 'Droguería',
    category: 'Hidratación',
    brand: 'Pedialyte',
    supplier: 'Proveedor principal',
    batch: 'L-2025Z',
    expiration: '2026-12-20',
    quantity: 16,
    minStock: 10,
    purchasePrice: 5200,
    salePrice: 7800,
    image: '',
  },
  {
    id: 6,
    code: 'COS-001',
    barcode: '',
    name: 'Protector solar FPS 50+',
    description: 'Gel toque seco x 50 g',
    module: 'Cosméticos',
    category: 'Cuidado facial',
    brand: 'Nailen',
    supplier: 'Proveedor cosméticos',
    batch: 'C-8841',
    expiration: '2027-11-01',
    quantity: 10,
    minStock: 8,
    purchasePrice: 32000,
    salePrice: 48000,
    image: '',
  },
  {
    id: 7,
    code: 'COS-002',
    barcode: '',
    name: 'Shampoo hidratante',
    description: 'Frasco x 400 ml',
    module: 'Cosméticos',
    category: 'Cuidado capilar',
    brand: 'L’Mar',
    supplier: 'Proveedor cosméticos',
    batch: 'C-8842',
    expiration: '2027-09-12',
    quantity: 0,
    minStock: 8,
    purchasePrice: 12000,
    salePrice: 18500,
    image: '',
  },
]

const adjustmentReasons: AdjustmentReason[] = [
  'Diferencia en conteo físico',
  'Error de registro anterior',
  'Pérdida o daño de productos',
  'Entrada de mercancía no registrada',
  'Salida no registrada',
  'Corrección de lote',
  'Otro motivo',
]

function formatCurrency(value: number) {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(value)
}

function formatDate(date: string) {
  if (!date) return 'Sin fecha'

  const parsedDate = new Date(`${date}T00:00:00`)

  if (Number.isNaN(parsedDate.getTime())) return 'Sin fecha'

  return parsedDate.toLocaleDateString('es-CO')
}

function formatDateTime(date: string) {
  return new Date(date).toLocaleString('es-CO', {
    dateStyle: 'short',
    timeStyle: 'short',
  })
}

function getProductStatus(product: Product) {
  if (product.quantity <= 0) return 'Agotado'

  if (product.quantity <= product.minStock) {
    return 'Stock bajo'
  }

  if (product.expiration) {
    const today = new Date()
    today.setHours(0, 0, 0, 0)

    const expiration = new Date(`${product.expiration}T00:00:00`)

    const daysUntilExpiration = Math.ceil(
      (expiration.getTime() - today.getTime()) / (1000 * 60 * 60 * 24),
    )

    if (daysUntilExpiration < 0) return 'Vencido'

    if (daysUntilExpiration <= 60) return 'Próximo a vencer'
  }

  return 'Disponible'
}

function Inventario({ userRole }: InventarioProps) {
  const permissions = rolePermissions[userRole]
  const canManageInventory = permissions.manageInventory

  const [products, setProducts] = useState<Product[]>(initialProducts)
  const [history, setHistory] = useState<InventoryHistory[]>([])

  const [search, setSearch] = useState('')
  const [barcodeInput, setBarcodeInput] = useState('')
  const [barcodeMessage, setBarcodeMessage] = useState('')
  const [barcodeProductId, setBarcodeProductId] = useState<number | null>(null)

  const [moduleFilter, setModuleFilter] = useState('Todos')
  const [statusFilter, setStatusFilter] = useState('Todos')

  const [isEditorOpen, setIsEditorOpen] = useState(false)
  const [editingProduct, setEditingProduct] = useState<Product | null>(null)
  const [adjustment, setAdjustment] = useState<AdjustmentForm>(emptyAdjustment)

  const [openDropdown, setOpenDropdown] = useState<
    'module' | 'status' | 'reason' | null
  >(null)

  const [showHistory, setShowHistory] = useState(false)

  const toolbarRef = useRef<HTMLElement>(null)
  const barcodeRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      const target = event.target as Node

      if (!toolbarRef.current?.contains(target)) {
        setOpenDropdown(null)
      }
    }

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenDropdown(null)
        setIsEditorOpen(false)
      }
    }

    document.addEventListener('mousedown', handleOutsideClick)
    document.addEventListener('keydown', handleEscape)

    return () => {
      document.removeEventListener('mousedown', handleOutsideClick)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [])

  const filteredProducts = useMemo(() => {
    const searchText = search.toLowerCase().trim()

    return products.filter((product) => {
      const matchesSearch =
        !searchText ||
        product.name.toLowerCase().includes(searchText) ||
        product.code.toLowerCase().includes(searchText) ||
        product.barcode.toLowerCase().includes(searchText) ||
        product.batch.toLowerCase().includes(searchText) ||
        product.brand.toLowerCase().includes(searchText) ||
        product.category.toLowerCase().includes(searchText)

      const matchesModule =
        moduleFilter === 'Todos' || product.module === moduleFilter

      const matchesStatus =
        statusFilter === 'Todos' ||
        getProductStatus(product) === statusFilter

      return matchesSearch && matchesModule && matchesStatus
    })
  }, [products, search, moduleFilter, statusFilter])

  const lowStockCount = products.filter(
    (product) =>
      product.quantity > 0 && product.quantity <= product.minStock,
  ).length

  const outOfStockCount = products.filter(
    (product) => product.quantity <= 0,
  ).length

  const expiringCount = products.filter((product) => {
    const status = getProductStatus(product)
    return status === 'Próximo a vencer' || status === 'Vencido'
  }).length

  const totalUnits = products.reduce(
    (total, product) => total + product.quantity,
    0,
  )

  const openEditor = (product: Product) => {
    if (!canManageInventory) return

    setEditingProduct(product)
    setAdjustment({
      quantity: product.quantity,
      minStock: product.minStock,
      batch: product.batch,
      expiration: product.expiration,
      reason: '',
      note: '',
    })
    setOpenDropdown(null)
    setIsEditorOpen(true)
  }

  const closeEditor = () => {
    setIsEditorOpen(false)
    setEditingProduct(null)
    setAdjustment(emptyAdjustment)
    setOpenDropdown(null)
  }

  const handleBarcodeSearch = (event?: FormEvent<HTMLFormElement>) => {
    event?.preventDefault()

    const code = barcodeInput.trim()

    if (!code) {
      setBarcodeMessage('Escribe o escanea un código de barras.')
      setBarcodeProductId(null)
      return
    }

    const foundProduct = products.find(
      (product) =>
        product.barcode.trim().toLowerCase() === code.toLowerCase() ||
        product.code.trim().toLowerCase() === code.toLowerCase(),
    )

    if (foundProduct) {
      setBarcodeProductId(foundProduct.id)
      setBarcodeMessage(`Producto encontrado: ${foundProduct.name}`)
      setSearch(foundProduct.code)
    } else {
      setBarcodeProductId(null)
      setBarcodeMessage(
        'No se encontró esta referencia. Debe registrarse primero en Droguería o Cosméticos.',
      )
    }
  }

  const handleSaveAdjustment = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (!canManageInventory || !editingProduct) return

    if (!adjustment.reason) {
      alert('Selecciona el motivo de la corrección.')
      return
    }

    if (!adjustment.note.trim()) {
      alert('Escribe una nota explicando qué se corrigió.')
      return
    }

    if (
      !Number.isFinite(adjustment.quantity) ||
      adjustment.quantity < 0 ||
      !Number.isFinite(adjustment.minStock) ||
      adjustment.minStock < 0
    ) {
      alert('Las cantidades no pueden ser negativas.')
      return
    }

    const updatedProduct: Product = {
      ...editingProduct,
      quantity: adjustment.quantity,
      minStock: adjustment.minStock,
      batch: adjustment.batch.trim(),
      expiration: adjustment.expiration,
    }

    const historyEntry: InventoryHistory = {
      id: Date.now(),
      productId: editingProduct.id,
      productName: editingProduct.name,
      code: editingProduct.code,
      module: editingProduct.module,
      previousQuantity: editingProduct.quantity,
      newQuantity: adjustment.quantity,
      difference: adjustment.quantity - editingProduct.quantity,
      previousBatch: editingProduct.batch,
      newBatch: adjustment.batch.trim(),
      previousExpiration: editingProduct.expiration,
      newExpiration: adjustment.expiration,
      previousMinStock: editingProduct.minStock,
      newMinStock: adjustment.minStock,
      reason: adjustment.reason,
      note: adjustment.note.trim(),
      date: new Date().toISOString(),
      responsible: String(userRole),
    }

    setProducts((current) =>
      current.map((product) =>
        product.id === editingProduct.id ? updatedProduct : product,
      ),
    )

    setHistory((current) => [historyEntry, ...current])

    closeEditor()
  }

  const selectedBarcodeProduct = products.find(
    (product) => product.id === barcodeProductId,
  )

  return (
    <div className="inventory-page">
      <div className="inventory-heading">
        <div>
          <h1>Control de Inventario</h1>
          <p>
            Consulta, supervisa y corrige las existencias de Droguería y
            Cosméticos.
          </p>
        </div>

        <button
          type="button"
          className="inventory-history-button"
          onClick={() => setShowHistory((current) => !current)}
        >
          <History size={18} />
          {showHistory ? 'Ocultar historial' : 'Historial de ajustes'}
        </button>
      </div>

      {/* INDICADORES */}
      <section className="inventory-stats">
        <article className="inventory-stat-card inventory-stat-green">
          <div className="inventory-stat-top">
            <span>Total referencias</span>
            <Package size={21} />
          </div>
          <strong>{products.length}</strong>
          <small>{totalUnits} unidades en existencia</small>
        </article>

        <article className="inventory-stat-card inventory-stat-orange">
          <div className="inventory-stat-top">
            <span>Stock bajo</span>
            <AlertTriangle size={21} />
          </div>
          <strong>{lowStockCount}</strong>
          <small>Requieren revisión</small>
        </article>

        <article className="inventory-stat-card inventory-stat-blue">
          <div className="inventory-stat-top">
            <span>Agotados</span>
            <PackageX size={21} />
          </div>
          <strong>{outOfStockCount}</strong>
          <small>Sin unidades disponibles</small>
        </article>

        <article className="inventory-stat-card inventory-stat-purple">
          <div className="inventory-stat-top">
            <span>Vencimientos</span>
            <Clock3 size={21} />
          </div>
          <strong>{expiringCount}</strong>
          <small>Próximos a vencer o vencidos</small>
        </article>
      </section>

      {/* CONSULTA POR CÓDIGO DE BARRAS */}
      <section className="inventory-barcode-card">
        <div className="inventory-barcode-heading">
          <div className="inventory-barcode-icon">
            <ScanBarcode size={23} />
          </div>
          <div>
            <h3>Consulta por código de barras</h3>
            <p>Escanea el producto o escribe su código para localizarlo.</p>
          </div>
        </div>

        <form className="inventory-barcode-form" onSubmit={handleBarcodeSearch}>
          <div className="inventory-barcode-input">
            <Barcode size={19} />
            <input
              ref={barcodeRef}
              value={barcodeInput}
              onChange={(event) => setBarcodeInput(event.target.value)}
              placeholder="Escanea o escribe el código de barras..."
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  handleBarcodeSearch()
                }
              }}
            />
            {barcodeInput && (
              <button
                type="button"
                aria-label="Limpiar código"
                onClick={() => {
                  setBarcodeInput('')
                  setBarcodeMessage('')
                  setBarcodeProductId(null)
                  barcodeRef.current?.focus()
                }}
              >
                <X size={16} />
              </button>
            )}
          </div>

          <button type="submit" className="inventory-primary-button">
            <Search size={17} />
            Consultar
          </button>
        </form>

        {barcodeMessage && (
          <div
            className={`inventory-barcode-message ${
              selectedBarcodeProduct ? 'success' : 'warning'
            }`}
          >
            {selectedBarcodeProduct ? (
              <Check size={17} />
            ) : (
              <AlertTriangle size={17} />
            )}
            <span>{barcodeMessage}</span>
          </div>
        )}

        {selectedBarcodeProduct && (
          <div className="inventory-barcode-result">
            <div>
              <strong>{selectedBarcodeProduct.name}</strong>
              <span>
                {selectedBarcodeProduct.brand} · {selectedBarcodeProduct.module}
              </span>
            </div>
            <div className="inventory-barcode-stock">
              <small>Existencias</small>
              <strong>{selectedBarcodeProduct.quantity} unidades</strong>
            </div>
            {canManageInventory && (
              <button
                type="button"
                className="inventory-edit-button"
                onClick={() => openEditor(selectedBarcodeProduct)}
              >
                <Pencil size={15} />
                Corregir
              </button>
            )}
          </div>
        )}
      </section>

      {/* BÚSQUEDA Y FILTROS */}
      <section className="inventory-toolbar" ref={toolbarRef}>
        <div className="inventory-search">
          <Search size={19} />
          <input
            type="search"
            placeholder="Buscar por código, nombre, marca, laboratorio o lote..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>

        <div
          className={`inventory-select ${
            openDropdown === 'module' ? 'is-open' : ''
          }`}
        >
          <Tag size={17} />
          <button
            type="button"
            className="inventory-dropdown-trigger"
            aria-expanded={openDropdown === 'module'}
            onClick={() =>
              setOpenDropdown(openDropdown === 'module' ? null : 'module')
            }
          >
            <span>
              {moduleFilter === 'Todos' ? 'Todos los módulos' : moduleFilter}
            </span>
            <ChevronDown size={16} />
          </button>

          {openDropdown === 'module' && (
            <div className="inventory-dropdown-options">
              {['Todos', 'Droguería', 'Cosméticos'].map((option) => (
                <button
                  type="button"
                  className={`inventory-dropdown-option ${
                    moduleFilter === option ? 'selected' : ''
                  }`}
                  key={option}
                  onClick={() => {
                    setModuleFilter(option)
                    setOpenDropdown(null)
                  }}
                >
                  <span>
                    {option === 'Todos' ? 'Todos los módulos' : option}
                  </span>
                  {moduleFilter === option && <Check size={16} />}
                </button>
              ))}
            </div>
          )}
        </div>

        <div
          className={`inventory-select ${
            openDropdown === 'status' ? 'is-open' : ''
          }`}
        >
          <SlidersHorizontal size={17} />
          <button
            type="button"
            className="inventory-dropdown-trigger"
            aria-expanded={openDropdown === 'status'}
            onClick={() =>
              setOpenDropdown(openDropdown === 'status' ? null : 'status')
            }
          >
            <span>
              {statusFilter === 'Todos' ? 'Todos los estados' : statusFilter}
            </span>
            <ChevronDown size={16} />
          </button>

          {openDropdown === 'status' && (
            <div className="inventory-dropdown-options">
              {[
                'Todos',
                'Disponible',
                'Stock bajo',
                'Agotado',
                'Próximo a vencer',
                'Vencido',
              ].map((option) => (
                <button
                  type="button"
                  className={`inventory-dropdown-option ${
                    statusFilter === option ? 'selected' : ''
                  }`}
                  key={option}
                  onClick={() => {
                    setStatusFilter(option)
                    setOpenDropdown(null)
                  }}
                >
                  <span>
                    {option === 'Todos' ? 'Todos los estados' : option}
                  </span>
                  {statusFilter === option && <Check size={16} />}
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* TABLA */}
      <section className="inventory-table-card">
        <div className="inventory-table-title">
          <div>
            <h3>Existencias registradas</h3>
            <p>Consulta las referencias de los dos módulos.</p>
          </div>
          <span>{filteredProducts.length} resultados</span>
        </div>

        <div className="inventory-table-scroll">
          <table className="inventory-table">
            <thead>
              <tr>
                <th>PRODUCTO</th>
                <th>CÓDIGO</th>
                <th>MÓDULO</th>
                <th>MARCA / LABORATORIO</th>
                <th>LOTE / VENCIMIENTO</th>
                <th>EXISTENCIAS</th>
                <th>PRECIO VENTA</th>
                <th>ESTADO</th>
                {canManageInventory && <th>ACCIÓN</th>}
              </tr>
            </thead>

            <tbody>
              {filteredProducts.map((product) => {
                const status = getProductStatus(product)

                const stockPercentage =
                  product.minStock > 0
                    ? Math.min(
                        (product.quantity / (product.minStock * 2)) * 100,
                        100,
                      )
                    : product.quantity > 0
                      ? 100
                      : 0

                return (
                  <tr key={product.id}>
                    <td>
                      <div className="inventory-product-cell">
                        <div className="inventory-product-image">
                          {product.image ? (
                            <img src={product.image} alt={product.name} />
                          ) : (
                            <Package size={22} />
                          )}
                        </div>
                        <div className="inventory-product-info">
                          <strong>{product.name}</strong>
                          <small>{product.description || 'Sin descripción'}</small>
                        </div>
                      </div>
                    </td>

                    <td className="inventory-code">{product.code}</td>

                    <td>
                      <span
                        className={`inventory-module-badge ${
                          product.module === 'Droguería'
                            ? 'module-drugstore'
                            : 'module-cosmetics'
                        }`}
                      >
                        {product.module}
                      </span>
                    </td>

                    <td>
                      <div className="inventory-brand-cell">
                        <strong>{product.brand || 'Sin marca'}</strong>
                        <small>{product.category || 'Sin categoría'}</small>
                      </div>
                    </td>

                    <td>
                      <div className="inventory-batch">
                        <strong>{product.batch || 'Sin lote'}</strong>
                        <small>
                          <CalendarDays size={12} />
                          {formatDate(product.expiration)}
                        </small>
                      </div>
                    </td>

                    <td>
                      <div className="inventory-stock">
                        <span>
                          <strong>{product.quantity}</strong> / mín.{' '}
                          {product.minStock}
                        </span>
                        <div className="inventory-stock-track">
                          <div
                            className={`inventory-stock-fill ${
                              status === 'Agotado'
                                ? 'stock-empty'
                                : status === 'Stock bajo'
                                  ? 'stock-low'
                                  : status === 'Próximo a vencer' ||
                                      status === 'Vencido'
                                    ? 'stock-expiring'
                                    : ''
                            }`}
                            style={{ width: `${stockPercentage}%` }}
                          />
                        </div>
                      </div>
                    </td>

                    <td className="inventory-price">
                      {formatCurrency(product.salePrice)}
                    </td>

                    <td>
                      <span
                        className={`inventory-status-badge status-${status
                          .toLowerCase()
                          .replaceAll(' ', '-')}`}
                      >
                        {status}
                      </span>
                    </td>

                    {canManageInventory && (
                      <td>
                        <div className="inventory-actions">
                          <button
                            type="button"
                            title="Corregir inventario"
                            aria-label={`Corregir inventario de ${product.name}`}
                            onClick={() => openEditor(product)}
                          >
                            <Pencil size={16} />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                )
              })}

              {filteredProducts.length === 0 && (
                <tr>
                  <td colSpan={canManageInventory ? 9 : 8}>
                    <div className="inventory-empty">
                      <Package size={34} />
                      <strong>No se encontraron productos</strong>
                      <span>
                        Prueba con otro término de búsqueda o cambia los filtros.
                      </span>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="inventory-table-footer">
          Mostrando {filteredProducts.length} de {products.length} referencias
        </div>
      </section>

      {/* HISTORIAL */}
      {showHistory && (
        <section className="inventory-history-card">
          <div className="inventory-history-heading">
            <div>
              <h3>
                <History size={19} />
                Historial de correcciones
              </h3>
              <p>Registro de los ajustes realizados en las existencias.</p>
            </div>
            <span>{history.length} movimientos</span>
          </div>

          {history.length === 0 ? (
            <div className="inventory-empty inventory-history-empty">
              <ClipboardList size={34} />
              <strong>Aún no hay correcciones registradas</strong>
              <span>
                Cuando se realice un ajuste, aparecerá aquí su información y
                justificación.
              </span>
            </div>
          ) : (
            <div className="inventory-history-list">
              {history.map((item) => (
                <article className="inventory-history-item" key={item.id}>
                  <div className="inventory-history-icon">
                    <ArrowDownUp size={19} />
                  </div>

                  <div className="inventory-history-main">
                    <div className="inventory-history-product">
                      <strong>{item.productName}</strong>
                      <span>{item.code} · {item.module}</span>
                    </div>

                    <div className="inventory-history-quantities">
                      <span>Anterior: <strong>{item.previousQuantity}</strong></span>
                      <span>Nuevo: <strong>{item.newQuantity}</strong></span>
                      <span
                        className={
                          item.difference > 0
                            ? 'difference-positive'
                            : item.difference < 0
                              ? 'difference-negative'
                              : ''
                        }
                      >
                        Diferencia: <strong>
                          {item.difference > 0 ? '+' : ''}
                          {item.difference}
                        </strong>
                      </span>
                    </div>

                    <div className="inventory-history-reason">
                      <strong>{item.reason}</strong>
                      <p>
                        <FileText size={14} />
                        {item.note}
                      </p>
                    </div>

                    {(item.previousBatch !== item.newBatch ||
                      item.previousExpiration !== item.newExpiration ||
                      item.previousMinStock !== item.newMinStock) && (
                      <div className="inventory-history-extra">
                        {item.previousBatch !== item.newBatch && (
                          <span>
                            Lote: {item.previousBatch || 'Sin lote'} →{' '}
                            {item.newBatch || 'Sin lote'}
                          </span>
                        )}
                        {item.previousExpiration !== item.newExpiration && (
                          <span>
                            Vencimiento: {formatDate(item.previousExpiration)} →{' '}
                            {formatDate(item.newExpiration)}
                          </span>
                        )}
                        {item.previousMinStock !== item.newMinStock && (
                          <span>
                            Stock mínimo: {item.previousMinStock} →{' '}
                            {item.newMinStock}
                          </span>
                        )}
                      </div>
                    )}

                    <div className="inventory-history-meta">
                      <span>{formatDateTime(item.date)}</span>
                      <span>Responsable: {item.responsible}</span>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* EDITOR DE INVENTARIO */}
      {isEditorOpen && editingProduct && canManageInventory && (
        <div
          className="inventory-modal-overlay"
          onMouseDown={closeEditor}
        >
          <section
            className="inventory-modal inventory-editor-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="inventory-editor-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="inventory-modal-heading">
              <div>
                <h2 id="inventory-editor-title">Corregir inventario</h2>
                <p>
                  Ajusta las existencias y deja constancia del motivo del cambio.
                </p>
              </div>

              <button
                type="button"
                className="inventory-modal-close"
                onClick={closeEditor}
                aria-label="Cerrar editor"
              >
                <X size={21} />
              </button>
            </div>

            <div className="inventory-editor-product">
              <div className="inventory-editor-product-icon">
                <Package size={25} />
              </div>
              <div>
                <strong>{editingProduct.name}</strong>
                <span>
                  {editingProduct.code} · {editingProduct.brand} ·{' '}
                  {editingProduct.module}
                </span>
                <small>{editingProduct.category}</small>
              </div>
            </div>

            <div className="inventory-current-stock">
              <span>Existencias registradas actualmente</span>
              <strong>{editingProduct.quantity} unidades</strong>
            </div>

            <form onSubmit={handleSaveAdjustment}>
              <div className="inventory-form-grid">
                <label>
                  Cantidad física corregida *
                  <input
                    type="number"
                    min="0"
                    required
                    value={adjustment.quantity}
                    onChange={(event) =>
                      setAdjustment((current) => ({
                        ...current,
                        quantity: Number(event.target.value),
                      }))
                    }
                  />
                </label>

                <label>
                  Stock mínimo *
                  <input
                    type="number"
                    min="0"
                    required
                    value={adjustment.minStock}
                    onChange={(event) =>
                      setAdjustment((current) => ({
                        ...current,
                        minStock: Number(event.target.value),
                      }))
                    }
                  />
                </label>

                <label>
                  Lote
                  <input
                    value={adjustment.batch}
                    onChange={(event) =>
                      setAdjustment((current) => ({
                        ...current,
                        batch: event.target.value,
                      }))
                    }
                    placeholder="Número de lote"
                  />
                </label>

                <label>
                  Fecha de vencimiento
                  <input
                    type="date"
                    value={adjustment.expiration}
                    onChange={(event) =>
                      setAdjustment((current) => ({
                        ...current,
                        expiration: event.target.value,
                      }))
                    }
                  />
                </label>
              </div>

              <div className="inventory-adjustment-preview">
                <span>Diferencia del ajuste</span>
                <strong
                  className={
                    adjustment.quantity - editingProduct.quantity > 0
                      ? 'difference-positive'
                      : adjustment.quantity - editingProduct.quantity < 0
                        ? 'difference-negative'
                        : ''
                  }
                >
                  {adjustment.quantity - editingProduct.quantity > 0 ? '+' : ''}
                  {adjustment.quantity - editingProduct.quantity} unidades
                </strong>
              </div>

              <div className="inventory-editor-reason-field">
                <label htmlFor="inventory-adjustment-reason">
                  Motivo de la corrección *
                </label>

                <div
                  className={`inventory-select inventory-reason-select ${
                    openDropdown === 'reason' ? 'is-open' : ''
                  }`}
                >
                  <ClipboardList size={17} />
                  <button
                    type="button"
                    className="inventory-dropdown-trigger"
                    aria-expanded={openDropdown === 'reason'}
                    onClick={() =>
                      setOpenDropdown(
                        openDropdown === 'reason' ? null : 'reason',
                      )
                    }
                  >
                    <span>
                      {adjustment.reason || 'Selecciona el motivo'}
                    </span>
                    <ChevronDown size={16} />
                  </button>

                  {openDropdown === 'reason' && (
                    <div className="inventory-dropdown-options">
                      {adjustmentReasons.map((reason) => (
                        <button
                          type="button"
                          className={`inventory-dropdown-option ${
                            adjustment.reason === reason ? 'selected' : ''
                          }`}
                          key={reason}
                          onClick={() => {
                            setAdjustment((current) => ({
                              ...current,
                              reason,
                            }))
                            setOpenDropdown(null)
                          }}
                        >
                          <span>{reason}</span>
                          {adjustment.reason === reason && (
                            <Check size={16} />
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <label className="inventory-note-field">
                Nota de la corrección *
                <textarea
                  required
                  rows={4}
                  maxLength={500}
                  value={adjustment.note}
                  onChange={(event) =>
                    setAdjustment((current) => ({
                      ...current,
                      note: event.target.value,
                    }))
                  }
                  placeholder="Describe qué se corrigió y por qué. Ej.: Se realizó un nuevo conteo físico y se encontraron 5 unidades adicionales."
                />
                <small>
                  {adjustment.note.length}/500 caracteres. Esta nota quedará
                  registrada en el historial.
                </small>
              </label>

              <div className="inventory-editor-warning">
                <AlertTriangle size={17} />
                <span>
                  Al guardar, se actualizarán las existencias y se registrará
                  esta corrección en el historial.
                </span>
              </div>

              <div className="inventory-modal-actions">
                <button
                  type="button"
                  className="inventory-secondary-button"
                  onClick={closeEditor}
                >
                  Cancelar
                </button>

                <button
                  type="submit"
                  className="inventory-primary-button"
                >
                  <Check size={17} />
                  Guardar corrección
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  )
}

export default Inventario