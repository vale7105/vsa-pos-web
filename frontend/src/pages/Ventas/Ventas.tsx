import { useEffect, useMemo, useState } from 'react'
import type { FormEvent, KeyboardEvent } from 'react'
import {
  Search,
  ScanBarcode,
  ShoppingCart,
  Plus,
  Minus,
  Trash2,
  Pill,
  Sparkles,
  Package,
  UserRound,
  Banknote,
  ArrowLeftRight,
  QrCode,
  CreditCard,
  ReceiptText,
  History,
  Printer,
  X,
  CheckCircle2,
  AlertTriangle,
  ClipboardList,
  FileText,
  FileSpreadsheet,
  UserCheck,
} from 'lucide-react'
import { useSharedProducts } from '../../services/sharedProducts'
import { getLocalSession } from '../../auth/localAuth'
import type { AuthSession } from '../../auth/localAuth'
import {
  getCashSessions,
  getActiveShift,
  subscribeCashManagement,
} from '../../services/cashManagement'
import './Ventas.css'

type ProductModule = 'drogueria' | 'cosmeticos'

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

type Customer = {
  id: string
  name: string
  documentType: 'CC' | 'CE' | 'TI' | 'NIT' | 'Pasaporte'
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

type SaleItem = {
  productId: number
  module: ProductModule
  name: string
  description: string
  barcode: string
  batch: string
  expiration: string
  quantity: number
  unitPrice: number
  subtotal: number
}

type CartItem = SaleItem & {
  availableStock: number
}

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
  customerId: string | null
  customerName: string
  customerDocument: string
  items: SaleItem[]
  subtotal: number
  total: number
  paymentMethod: PaymentMethod
  amountReceived: number
  change: number
  status: 'Completada'

  sellerId?: string
  sellerName?: string
  sellerUsername?: string
  sellerRole?: string

  cashSessionId?: string
  shiftId?: string
}

type CatalogProduct = {
  id: number
  module: ProductModule
  name: string
  brand: string
  category: string
  presentation: string
  extra: string
  barcode: string
  batch: string
  salePrice: number
  stock: number
  expiration: string
  image: string
}

interface VentasProps {
  session?: AuthSession | null
}

const EMPTY_DRUGS: DrugProduct[] = []
const EMPTY_COSMETICS: CosmeticProduct[] = []

const SALES_STORAGE_KEY = 'valery-pos-sales'
const CUSTOMERS_STORAGE_KEY = 'valery-pos-customers'

const formatCOP = (value: number) =>
  new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(value || 0)

const formatDateTime = (value: string) => {
  if (!value) return '—'

  return new Date(value).toLocaleString('es-CO', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

const getExpirationState = (expiration: string) => {
  if (!expiration) return 'Sin vencimiento'

  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const date = new Date(`${expiration}T00:00:00`)

  if (Number.isNaN(date.getTime())) return 'Fecha inválida'
  if (date.getTime() < today.getTime()) return 'Vencido'

  return 'Vigente'
}

const readSales = (): Sale[] => {
  try {
    const stored = localStorage.getItem(SALES_STORAGE_KEY)
    if (!stored) return []

    const parsed = JSON.parse(stored)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

const readCustomers = (): Customer[] => {
  try {
    const stored = localStorage.getItem(CUSTOMERS_STORAGE_KEY)
    if (!stored) return []

    const parsed = JSON.parse(stored)

    if (!Array.isArray(parsed)) return []

    return parsed.filter(
      (customer: Customer) => customer.status !== 'Inactivo',
    )
  } catch {
    return []
  }
}

function createReceiptNumber() {
  const date = new Date()
  const year = String(date.getFullYear()).slice(-2)
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  const time = String(date.getTime()).slice(-6)

  return `VLY-${year}${month}${day}-${time}`
}

function escapeHTML(value: unknown): string {
  return String(value ?? '').replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    }

    return entities[character]
  })
}

function getSaleProducts(sale: Sale): string {
  return sale.items
    .map(
      (item) =>
        `${item.name} x ${item.quantity} (${formatCOP(item.subtotal)})`,
    )
    .join(' | ')
}

/*
  CONTEXTO DE CAJA
  Calcula usuario, caja abierta y turno activo con la MISMA lógica
  que usa el módulo Caja, para que Ventas y Caja nunca se contradigan:
  - Usuario: la sesión recibida por props o, si no hay, getLocalSession().
  - Caja abierta: la sesión con estado 'Abierta' (getCashSessions).
  - Turno activo: el que devuelve getActiveShift() para el usuario.
  - blockReason: explica por qué no se puede vender.
*/
function resolveCashContext(providedSession?: AuthSession | null) {
  const user = providedSession ?? getLocalSession()

  const session =
    getCashSessions().find((item) => item.status === 'Abierta') ?? null

  const shift =
    user && session ? getActiveShift(session, user.userId) : null

  // Quién tiene actualmente el turno activo en la caja abierta
  const shiftHolder =
    session?.shifts.find((item) => item.status === 'Activo')?.worker ?? null

  const hasPendingDelivery = Boolean(
    session?.deliveries.some((item) => item.status === 'Pendiente'),
  )

  let blockReason = ''

  if (!user) {
    blockReason = 'No hay una sesión iniciada. Inicia sesión nuevamente.'
  } else if (!session) {
    blockReason = 'No hay una caja abierta. Ábrela en el módulo Caja.'
  } else if (!shift) {
    if (shiftHolder && shiftHolder.userId !== user.userId) {
      blockReason = `La caja está a cargo de ${shiftHolder.fullName} (${shiftHolder.username}). Tú ingresaste como ${user.fullName} (${user.username}). Inicia sesión con esa cuenta o pídele que te entregue el turno.`
    } else if (hasPendingDelivery) {
      blockReason =
        'Hay una entrega de turno pendiente. Confirma la recepción o cancela la entrega en el módulo Caja.'
    } else {
      blockReason = 'No tienes un turno activo en la caja abierta.'
    }
  }

  return {
    user,
    session,
    shift,
    blockReason,
    canSell: Boolean(user && session && shift),
  }
}

export default function Ventas({ session: providedSession }: VentasProps) {
  const [drugProducts, setDrugProducts] =
    useSharedProducts<DrugProduct>('drogueria', EMPTY_DRUGS, false)

  const [cosmeticProducts, setCosmeticProducts] =
    useSharedProducts<CosmeticProduct>('cosmeticos', EMPTY_COSMETICS, false)

  const [sales, setSales] = useState<Sale[]>(readSales)
  const [customers, setCustomers] = useState<Customer[]>(readCustomers)

  const [cart, setCart] = useState<CartItem[]>([])
  const [search, setSearch] = useState('')
  const [barcode, setBarcode] = useState('')
  const [moduleFilter, setModuleFilter] =
    useState<'Todos' | ProductModule>('Todos')

  const [customerId, setCustomerId] = useState('')
  const [paymentMethod, setPaymentMethod] =
    useState<PaymentMethod>('Efectivo')
  const [amountReceived, setAmountReceived] = useState('')
  const [paymentConfirmed, setPaymentConfirmed] = useState(false)

  const [activeTab, setActiveTab] =
    useState<'venta' | 'historial'>('venta')

  const [message, setMessage] = useState('')
  const [messageType, setMessageType] =
    useState<'success' | 'error' | 'info'>('info')

  const [selectedSale, setSelectedSale] = useState<Sale | null>(null)
  const [showReceipt, setShowReceipt] = useState(false)
  const [isConfirming, setIsConfirming] = useState(false)

  // 1. ACTUALIZACIÓN DE CAJA Y TURNOS
  const [, setCashRevision] = useState(0)

  // Misma lógica que usa el módulo Caja
  const cashContext = resolveCashContext(providedSession)

  const authSession = cashContext.user
  const hasActiveCashShift = cashContext.canSell

  const sellerName = authSession?.fullName ?? ''
  const sellerUsername = authSession?.username ?? ''

  // 2. GUARDAR VENTAS Y NOTIFICAR A CAJA
  useEffect(() => {
    localStorage.setItem(SALES_STORAGE_KEY, JSON.stringify(sales))

    window.dispatchEvent(
      new Event('valery-pos-sales-updated'),
    )
  }, [sales])

  // 3. ESCUCHAR CAMBIOS EN CAJA (en esta pestaña y en otras)
  useEffect(() => {
    const refreshCashState = () => {
      setCashRevision((current) => current + 1)
    }

    const unsubscribe = subscribeCashManagement(refreshCashState)

    window.addEventListener('storage', refreshCashState)

    return () => {
      unsubscribe()
      window.removeEventListener('storage', refreshCashState)
    }
  }, [])

  // 4. ACTUALIZAR CLIENTES
  useEffect(() => {
    const refreshCustomers = () => {
      setCustomers(readCustomers())
    }

    window.addEventListener('storage', refreshCustomers)
    window.addEventListener(
      'valery-pos-customers-updated',
      refreshCustomers,
    )

    return () => {
      window.removeEventListener('storage', refreshCustomers)
      window.removeEventListener(
        'valery-pos-customers-updated',
        refreshCustomers,
      )
    }
  }, [])

  // 5. CATÁLOGO COMPARTIDO
  const catalog = useMemo<CatalogProduct[]>(() => {
    const drugs: CatalogProduct[] = drugProducts.map((product) => ({
      id: product.id,
      module: 'drogueria',
      name: product.name,
      brand: product.laboratory,
      category: product.category,
      presentation: product.presentation,
      extra: product.concentration,
      barcode: product.barcode,
      batch: product.batch,
      salePrice: product.salePrice,
      stock: product.stock,
      expiration: product.expiration,
      image: product.image,
    }))

    const cosmetics: CatalogProduct[] = cosmeticProducts.map((product) => ({
      id: product.id,
      module: 'cosmeticos',
      name: product.name,
      brand: product.brand,
      category: product.category,
      presentation: product.presentation,
      extra: product.variant || product.type,
      barcode: product.barcode,
      batch: product.batch,
      salePrice: product.salePrice,
      stock: product.stock,
      expiration: product.expiration,
      image: product.image,
    }))

    return [...drugs, ...cosmetics]
  }, [drugProducts, cosmeticProducts])

  const filteredProducts = useMemo(() => {
    const term = search.trim().toLowerCase()

    return catalog.filter((product) => {
      const matchesModule =
        moduleFilter === 'Todos' || product.module === moduleFilter

      const matchesSearch =
        !term ||
        product.name.toLowerCase().includes(term) ||
        product.brand.toLowerCase().includes(term) ||
        product.barcode.toLowerCase().includes(term) ||
        product.category.toLowerCase().includes(term)

      return matchesModule && matchesSearch
    })
  }, [catalog, search, moduleFilter])

  // 6. TOTALES
  const subtotal = cart.reduce(
    (sum, item) => sum + item.unitPrice * item.quantity,
    0,
  )

  const total = subtotal
  const received = Number(amountReceived) || 0
  const change = Math.max(0, received - total)

  const totalUnits = cart.reduce(
    (sum, item) => sum + item.quantity,
    0,
  )

  const todaySales = sales.filter((sale) => {
    const saleDate = new Date(sale.date)
    const today = new Date()

    return saleDate.toDateString() === today.toDateString()
  })

  const todayTotal = todaySales.reduce(
    (sum, sale) => sum + sale.total,
    0,
  )

  const selectedCustomer = customers.find(
    (customer) => customer.id === customerId,
  )

  const isCardPayment =
    paymentMethod === 'Tarjeta débito' ||
    paymentMethod === 'Tarjeta crédito'

  function showFeedback(
    text: string,
    type: 'success' | 'error' | 'info' = 'info',
  ) {
    setMessage(text)
    setMessageType(type)
  }

  function changePaymentMethod(method: PaymentMethod) {
    setPaymentMethod(method)
    setPaymentConfirmed(false)
    setAmountReceived('')
    setMessage('')
  }

  function findCurrentProduct(
    module: ProductModule,
    productId: number,
  ): CatalogProduct | undefined {
    return catalog.find(
      (product) =>
        product.module === module && product.id === productId,
    )
  }

  // 7. AGREGAR PRODUCTOS
  function addProduct(product: CatalogProduct) {
    if (!hasActiveCashShift) {
      showFeedback(
        cashContext.blockReason ||
          'No tienes un turno de caja activo. Debes recibir o abrir caja antes de vender.',
        'error',
      )
      return
    }

    if (product.stock <= 0) {
      showFeedback(
        `${product.name} no tiene existencias disponibles.`,
        'error',
      )
      return
    }

    if (getExpirationState(product.expiration) === 'Vencido') {
      showFeedback(
        `${product.name} está vencido y no se puede agregar a la venta.`,
        'error',
      )
      return
    }

    const existing = cart.find(
      (item) =>
        item.productId === product.id &&
        item.module === product.module,
    )

    const currentQuantity = existing?.quantity ?? 0

    if (currentQuantity >= product.stock) {
      showFeedback(
        `No hay suficientes unidades de ${product.name}. Existencias: ${product.stock}.`,
        'error',
      )
      return
    }

    const description = [
      product.brand,
      product.presentation,
      product.extra,
    ]
      .filter(Boolean)
      .join(' · ')

    setCart((current) => {
      const alreadyAdded = current.find(
        (item) =>
          item.productId === product.id &&
          item.module === product.module,
      )

      if (alreadyAdded) {
        return current.map((item) =>
          item.productId === product.id &&
          item.module === product.module
            ? {
                ...item,
                quantity: item.quantity + 1,
                subtotal: (item.quantity + 1) * item.unitPrice,
                availableStock: product.stock,
              }
            : item,
        )
      }

      return [
        ...current,
        {
          productId: product.id,
          module: product.module,
          name: product.name,
          description,
          barcode: product.barcode,
          batch: product.batch,
          expiration: product.expiration,
          quantity: 1,
          unitPrice: product.salePrice,
          subtotal: product.salePrice,
          availableStock: product.stock,
        },
      ]
    })

    showFeedback(`${product.name} agregado al carrito.`, 'success')
  }

  // 8. BÚSQUEDA POR CÓDIGO DE BARRAS
  function searchByBarcode(code: string) {
    const normalized = code.trim()

    if (!normalized) {
      showFeedback('Escanea o escribe un código de barras.', 'error')
      return
    }

    if (!hasActiveCashShift) {
      showFeedback(
        cashContext.blockReason ||
          'No tienes un turno de caja activo. Debes recibir o abrir caja antes de vender.',
        'error',
      )
      return
    }

    const product = catalog.find(
      (item) => item.barcode.trim() === normalized,
    )

    if (!product) {
      showFeedback(
        'No encontramos ese código en Droguería ni en Cosméticos.',
        'error',
      )
      return
    }

    addProduct(product)
    setBarcode('')
    setSearch('')
  }

  function handleBarcodeKeyDown(
    event: KeyboardEvent<HTMLInputElement>,
  ) {
    if (event.key === 'Enter') {
      event.preventDefault()
      searchByBarcode(barcode)
    }
  }

  // 9. MODIFICAR CANTIDADES
  function updateQuantity(item: CartItem, newQuantity: number) {
    if (newQuantity <= 0) {
      removeFromCart(item)
      return
    }

    const product = findCurrentProduct(item.module, item.productId)

    if (!product) {
      showFeedback(
        'El producto ya no está disponible en el catálogo.',
        'error',
      )
      return
    }

    if (newQuantity > product.stock) {
      showFeedback(
        `Solo hay ${product.stock} unidades disponibles de ${product.name}.`,
        'error',
      )
      return
    }

    setCart((current) =>
      current.map((cartItem) =>
        cartItem.productId === item.productId &&
        cartItem.module === item.module
          ? {
              ...cartItem,
              quantity: newQuantity,
              availableStock: product.stock,
              unitPrice: product.salePrice,
              subtotal: product.salePrice * newQuantity,
            }
          : cartItem,
      ),
    )

    setMessage('')
  }

  function removeFromCart(item: CartItem) {
    setCart((current) =>
      current.filter(
        (cartItem) =>
          !(
            cartItem.productId === item.productId &&
            cartItem.module === item.module
          ),
      ),
    )

    showFeedback(`${item.name} se retiró del carrito.`, 'info')
  }

  function clearCart() {
    if (cart.length === 0) return

    const confirmed = window.confirm(
      '¿Deseas vaciar todos los productos del carrito?',
    )

    if (!confirmed) return

    setCart([])
    setAmountReceived('')
    setPaymentConfirmed(false)
    setMessage('')
  }

  // 10. INFORMACIÓN DEL CLIENTE
  function getCustomerInformation() {
    if (!selectedCustomer) {
      return {
        id: null,
        name: 'Consumidor final',
        document: 'No registrado',
      }
    }

    return {
      id: selectedCustomer.id,
      name: selectedCustomer.name,
      document: `${selectedCustomer.documentType} ${selectedCustomer.documentNumber}`,
    }
  }

  // 11. VALIDAR VENTA Y TURNO
  function validateSale() {
    const { session, shift, user, blockReason } =
      resolveCashContext(providedSession)

    if (!user) {
      showFeedback(
        'No se encontró una sesión de usuario. Inicia sesión nuevamente.',
        'error',
      )
      return false
    }

    if (!session) {
      showFeedback(
        'No hay una caja abierta. Debes abrir la caja antes de registrar ventas.',
        'error',
      )
      return false
    }

    if (!shift) {
      showFeedback(
        blockReason ||
          'No tienes un turno de caja activo. Solicita la recepción de caja antes de vender.',
        'error',
      )
      return false
    }

    if (cart.length === 0) {
      showFeedback(
        'Agrega al menos un producto antes de continuar.',
        'error',
      )
      return false
    }

    for (const item of cart) {
      const currentProduct = findCurrentProduct(
        item.module,
        item.productId,
      )

      if (!currentProduct) {
        showFeedback(
          `${item.name} ya no existe en el catálogo. Retíralo del carrito.`,
          'error',
        )
        return false
      }

      if (getExpirationState(currentProduct.expiration) === 'Vencido') {
        showFeedback(
          `${item.name} está vencido. No se puede completar la venta.`,
          'error',
        )
        return false
      }

      if (currentProduct.stock < item.quantity) {
        showFeedback(
          `Existencias insuficientes para ${item.name}. Disponibles: ${currentProduct.stock}.`,
          'error',
        )
        return false
      }

      if (currentProduct.salePrice !== item.unitPrice) {
        showFeedback(
          `El precio de ${item.name} cambió. Retíralo y agrégalo nuevamente para actualizar el valor.`,
          'error',
        )
        return false
      }

      if (item.quantity <= 0) {
        showFeedback(
          `La cantidad de ${item.name} no es válida.`,
          'error',
        )
        return false
      }
    }

    if (paymentMethod === 'Efectivo') {
      if (received < total || received <= 0) {
        showFeedback(
          'El dinero recibido debe ser igual o superior al total de la venta.',
          'error',
        )
        return false
      }
    } else if (!paymentConfirmed) {
      showFeedback(
        `Confirma que recibiste el pago por ${paymentMethod.toLowerCase()}.`,
        'error',
      )
      return false
    }

    return true
  }

  // 12. CONFIRMAR Y REGISTRAR VENTA
  function confirmSale(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (isConfirming || !validateSale()) return

    setIsConfirming(true)

    try {
      const {
        user: currentUser,
        session: currentCashSession,
        shift: currentShift,
      } = resolveCashContext(providedSession)

      if (!currentUser || !currentCashSession || !currentShift) {
        showFeedback(
          'No se pudo verificar el usuario, la caja abierta o tu turno activo. No se registró la venta.',
          'error',
        )
        return
      }

      const customer = getCustomerInformation()

      const saleItems: SaleItem[] = cart.map((item) => ({
        productId: item.productId,
        module: item.module,
        name: item.name,
        description: item.description,
        barcode: item.barcode,
        batch: item.batch,
        expiration: item.expiration,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        subtotal: item.unitPrice * item.quantity,
      }))

      const saleTotal = saleItems.reduce(
        (sum, item) => sum + item.subtotal,
        0,
      )

      const now = new Date().toISOString()
      const receiptNumber = createReceiptNumber()

      const newSale: Sale = {
        id: `${Date.now()}`,
        receiptNumber,
        date: now,
        customerId: customer.id,
        customerName: customer.name,
        customerDocument: customer.document,
        items: saleItems,
        subtotal: saleTotal,
        total: saleTotal,
        paymentMethod,
        amountReceived:
          paymentMethod === 'Efectivo' ? received : saleTotal,
        change:
          paymentMethod === 'Efectivo'
            ? Math.max(0, received - saleTotal)
            : 0,
        status: 'Completada',

        // RESPONSABLE DE LA VENTA
        sellerId: currentUser.userId,
        sellerName: currentUser.fullName,
        sellerUsername: currentUser.username,
        sellerRole: currentUser.role,

        // CAJA Y TURNO (para que aparezca en el resumen de Caja)
        cashSessionId: currentCashSession.id,
        shiftId: currentShift.id,
      }

      const drugItems = saleItems.filter(
        (item) => item.module === 'drogueria',
      )

      const cosmeticItems = saleItems.filter(
        (item) => item.module === 'cosmeticos',
      )

      // DESCONTAR EXISTENCIAS DE DROGUERÍA
      if (drugItems.length > 0) {
        setDrugProducts((current) =>
          current.map((product) => {
            const soldItem = drugItems.find(
              (item) => item.productId === product.id,
            )

            return soldItem
              ? {
                  ...product,
                  stock: product.stock - soldItem.quantity,
                }
              : product
          }),
        )
      }

      // DESCONTAR EXISTENCIAS DE COSMÉTICOS
      if (cosmeticItems.length > 0) {
        setCosmeticProducts((current) =>
          current.map((product) => {
            const soldItem = cosmeticItems.find(
              (item) => item.productId === product.id,
            )

            return soldItem
              ? {
                  ...product,
                  stock: product.stock - soldItem.quantity,
                }
              : product
          }),
        )
      }

      setSales((current) => [newSale, ...current])
      setSelectedSale(newSale)
      setShowReceipt(true)
      setCart([])
      setAmountReceived('')
      setCustomerId('')
      setPaymentMethod('Efectivo')
      setPaymentConfirmed(false)
      setMessage('')
      setActiveTab('venta')
    } catch {
      showFeedback(
        'Ocurrió un problema al registrar la venta. Verifica los datos e inténtalo nuevamente.',
        'error',
      )
    } finally {
      setIsConfirming(false)
    }
  }

  // 13. COMPROBANTES
  function openSaleReceipt(sale: Sale) {
    setSelectedSale(sale)
    setShowReceipt(true)
  }

  function printReceipt() {
    window.print()
  }

  // 14. EXPORTAR HISTORIAL A EXCEL
  function exportSalesToExcel() {
    if (sales.length === 0) {
      showFeedback('No hay ventas para exportar.', 'error')
      return
    }

    const headers = [
      'Comprobante',
      'Fecha',
      'Cliente',
      'Documento',
      'Cajero',
      'Usuario',
      'Caja',
      'Turno',
      'Productos',
      'Cantidad de unidades',
      'Subtotal',
      'Método de pago',
      'Dinero recibido',
      'Cambio',
      'Total',
      'Estado',
    ]

    const rows = sales.map((sale) => [
      sale.receiptNumber,
      formatDateTime(sale.date),
      sale.customerName,
      sale.customerDocument,
      sale.sellerName || 'No identificado',
      sale.sellerUsername || '—',
      sale.cashSessionId || '—',
      sale.shiftId || '—',
      getSaleProducts(sale),
      sale.items.reduce((sum, item) => sum + item.quantity, 0),
      sale.subtotal,
      sale.paymentMethod,
      sale.amountReceived,
      sale.change,
      sale.total,
      sale.status,
    ])

    const escapeCSV = (value: unknown) =>
      `"${String(value ?? '').replace(/"/g, '""')}"`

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
    link.download = `VALERY_Historial_Ventas_${new Date()
      .toISOString()
      .slice(0, 10)}.csv`

    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)

    showFeedback(
      'El historial se exportó correctamente para abrirlo en Excel.',
      'success',
    )
  }

  // 15. EXPORTAR HISTORIAL A PDF
  function exportSalesToPDF() {
    if (sales.length === 0) {
      showFeedback('No hay ventas para exportar.', 'error')
      return
    }

    const printWindow = window.open('', '_blank')

    if (!printWindow) {
      showFeedback(
        'El navegador bloqueó la ventana del PDF. Permite las ventanas emergentes e inténtalo nuevamente.',
        'error',
      )
      return
    }

    const totalGeneral = sales.reduce(
      (sum, sale) => sum + sale.total,
      0,
    )

    const totalUnitsGeneral = sales.reduce(
      (sum, sale) =>
        sum +
        sale.items.reduce((itemSum, item) => itemSum + item.quantity, 0),
      0,
    )

    const tableRows = sales
      .map((sale) => {
        const products = sale.items
          .map(
            (item) =>
              `<div class="product-line">
                <strong>${escapeHTML(item.name)}</strong>
                <span>${item.quantity} unidad(es) · ${escapeHTML(formatCOP(item.subtotal))}</span>
              </div>`,
          )
          .join('')

        return `
          <tr>
            <td>
              <strong>${escapeHTML(sale.receiptNumber)}</strong>
              <small>${escapeHTML(formatDateTime(sale.date))}</small>
            </td>
            <td>
              <strong>${escapeHTML(sale.customerName)}</strong>
              <small>${escapeHTML(sale.customerDocument)}</small>
            </td>
            <td>${products}</td>
            <td>${escapeHTML(sale.paymentMethod)}</td>
            <td>${escapeHTML(sale.sellerName || 'No identificado')}</td>
            <td class="amount">${escapeHTML(formatCOP(sale.total))}</td>
            <td>${escapeHTML(sale.status)}</td>
          </tr>
        `
      })
      .join('')

    const html = `
      <!DOCTYPE html>
      <html lang="es">
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>Historial de ventas - VALERY POS</title>
        <style>
          * { box-sizing: border-box; }
          body {
            font-family: Arial, sans-serif;
            color: #24352f;
            margin: 28px;
            font-size: 11px;
          }
          header {
            border-bottom: 3px solid #258568;
            padding-bottom: 16px;
            margin-bottom: 20px;
          }
          h1 {
            color: #176b52;
            font-size: 22px;
            margin: 0 0 6px;
          }
          header p { margin: 4px 0; color: #68766f; }
          .summary {
            display: grid;
            grid-template-columns: repeat(3, 1fr);
            gap: 12px;
            margin: 18px 0 22px;
          }
          .summary div {
            border: 1px solid #dce8e2;
            border-radius: 8px;
            padding: 12px;
          }
          .summary span {
            display: block;
            color: #68766f;
            margin-bottom: 6px;
          }
          .summary strong {
            font-size: 16px;
            color: #176b52;
          }
          table {
            width: 100%;
            border-collapse: collapse;
          }
          th {
            background: #eaf4ef;
            color: #245a48;
            text-align: left;
            padding: 9px 7px;
            border: 1px solid #dce8e2;
          }
          td {
            padding: 9px 7px;
            border: 1px solid #e1e8e4;
            vertical-align: top;
          }
          tr { page-break-inside: avoid; }
          td small {
            display: block;
            color: #748078;
            margin-top: 4px;
          }
          .product-line { margin-bottom: 6px; }
          .product-line span {
            display: block;
            color: #68766f;
            margin-top: 2px;
          }
          .amount { font-weight: bold; white-space: nowrap; }
          footer {
            margin-top: 22px;
            padding-top: 10px;
            border-top: 1px solid #dce8e2;
            color: #68766f;
            text-align: center;
          }
          @media print {
            body { margin: 12mm; }
            .no-print { display: none; }
          }
        </style>
      </head>
      <body>
        <header>
          <h1>DROGUERÍA Y COLMENA VALERY</h1>
          <p>VALERY POS · Informe de historial de ventas</p>
          <p>Fecha de generación: ${escapeHTML(formatDateTime(new Date().toISOString()))}</p>
          <p>Ventas incluidas: ${sales.length}</p>
        </header>

        <section class="summary">
          <div>
            <span>Total de ventas</span>
            <strong>${sales.length}</strong>
          </div>
          <div>
            <span>Unidades vendidas</span>
            <strong>${totalUnitsGeneral}</strong>
          </div>
          <div>
            <span>Valor total vendido</span>
            <strong>${escapeHTML(formatCOP(totalGeneral))}</strong>
          </div>
        </section>

        <table>
          <thead>
            <tr>
              <th>Comprobante y fecha</th>
              <th>Cliente</th>
              <th>Productos</th>
              <th>Pago</th>
              <th>Cajero</th>
              <th>Total</th>
              <th>Estado</th>
            </tr>
          </thead>
          <tbody>
            ${tableRows}
          </tbody>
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

    showFeedback(
      'Se generó el informe. Selecciona "Guardar como PDF" en la ventana de impresión.',
      'success',
    )
  }

  return (
    <main className="sales-page">
      <header className="sales-header">
        <div className="sales-heading">
          <div className="sales-heading-icon">
            <ShoppingCart size={26} />
          </div>

          <div>
            <span className="sales-eyebrow">VALERY POS</span>
            <h1>Ventas</h1>
            <p>
              Registra compras, administra el carrito y genera comprobantes.
            </p>
          </div>
        </div>

        <div className="sales-header-summary">
          <div>
            <span>Ventas de hoy</span>
            <strong>{todaySales.length}</strong>
          </div>

          <div>
            <span>Total vendido hoy</span>
            <strong>{formatCOP(todayTotal)}</strong>
          </div>
        </div>
      </header>

      {/* 16. INFORMACIÓN DEL CAJERO */}
      <section className="sales-cash-session-status">
        {hasActiveCashShift ? (
          <>
            <div className="sales-cash-session-icon">
              <UserCheck size={21} />
            </div>

            <div>
              <strong>Turno de caja activo</strong>
              <span>
                Responsable: {sellerName} · Usuario: {sellerUsername}
              </span>
            </div>

            <span className="sales-cash-session-badge">
              <CheckCircle2 size={14} />
              Habilitado
            </span>
          </>
        ) : (
          <>
            <div className="sales-cash-session-icon inactive">
              <AlertTriangle size={21} />
            </div>

            <div>
              <strong>No tienes un turno de caja activo</strong>
              <span>{cashContext.blockReason}</span>
            </div>

            <span className="sales-cash-session-badge inactive">
              Sin caja
            </span>
          </>
        )}
      </section>

      <nav className="sales-tabs" aria-label="Secciones de ventas">
        <button
          type="button"
          className={activeTab === 'venta' ? 'active' : ''}
          onClick={() => setActiveTab('venta')}
        >
          <ShoppingCart size={18} />
          Nueva venta
        </button>

        <button
          type="button"
          className={activeTab === 'historial' ? 'active' : ''}
          onClick={() => setActiveTab('historial')}
        >
          <History size={18} />
          Historial de ventas
          <span>{sales.length}</span>
        </button>
      </nav>

      {/* 17. EXPORTACIONES */}
      <div className="sales-export-actions">
        <button
          type="button"
          className="sales-export-pdf"
          onClick={exportSalesToPDF}
          disabled={sales.length === 0}
          title={
            sales.length === 0
              ? 'Todavía no hay ventas para exportar'
              : 'Exportar el historial completo en PDF'
          }
        >
          <FileText size={17} />
          Exportar PDF
        </button>

        <button
          type="button"
          className="sales-export-excel"
          onClick={exportSalesToExcel}
          disabled={sales.length === 0}
          title={
            sales.length === 0
              ? 'Todavía no hay ventas para exportar'
              : 'Exportar el historial completo para Excel'
          }
        >
          <FileSpreadsheet size={17} />
          Exportar Excel
        </button>
      </div>

      {activeTab === 'venta' && (
        <section className="sales-workspace">
          <div className="sales-products-panel">
            <div className="sales-section-heading">
              <div>
                <h2>Seleccionar productos</h2>
                <p>Busca por nombre, marca o código de barras.</p>
              </div>

              <span className="sales-catalog-count">
                {catalog.length} referencias
              </span>
            </div>

            <div className="sales-barcode-search">
              <div className="sales-barcode-input">
                <ScanBarcode size={21} />
                <input
                  value={barcode}
                  onChange={(event) => setBarcode(event.target.value)}
                  onKeyDown={handleBarcodeKeyDown}
                  placeholder="Escanea o escribe el código de barras..."
                  aria-label="Buscar producto por código de barras"
                  disabled={!hasActiveCashShift}
                />
              </div>

              <button
                type="button"
                onClick={() => searchByBarcode(barcode)}
                disabled={!barcode.trim() || !hasActiveCashShift}
              >
                <Search size={17} />
                Consultar
              </button>
            </div>

            <div className="sales-product-filters">
              <label className="sales-search-input">
                <Search size={18} />

                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Buscar producto, marca o categoría..."
                />

                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    aria-label="Limpiar búsqueda"
                  >
                    <X size={16} />
                  </button>
                )}
              </label>

              <select
                value={moduleFilter}
                onChange={(event) =>
                  setModuleFilter(
                    event.target.value as 'Todos' | ProductModule,
                  )
                }
                aria-label="Filtrar por catálogo"
              >
                <option value="Todos">Todos los catálogos</option>
                <option value="drogueria">Droguería</option>
                <option value="cosmeticos">Cosméticos</option>
              </select>
            </div>

            <div className="sales-product-grid">
              {filteredProducts.map((product) => {
                const isExpired =
                  getExpirationState(product.expiration) === 'Vencido'

                const isOutOfStock = product.stock <= 0

                return (
                  <article
                    className={`sales-product-card ${
                      isOutOfStock || isExpired ? 'unavailable' : ''
                    }`}
                    key={`${product.module}-${product.id}`}
                  >
                    <div
                      className={`sales-product-image ${product.module}`}
                    >
                      {product.image ? (
                        <img src={product.image} alt={product.name} />
                      ) : product.module === 'drogueria' ? (
                        <Pill size={27} />
                      ) : (
                        <Sparkles size={27} />
                      )}

                      <span
                        className={`sales-module-tag ${product.module}`}
                      >
                        {product.module === 'drogueria'
                          ? 'Droguería'
                          : 'Cosméticos'}
                      </span>
                    </div>

                    <div className="sales-product-info">
                      <span className="sales-product-category">
                        {product.category}
                      </span>

                      <h3>{product.name}</h3>
                      <p>{product.brand}</p>

                      <div className="sales-product-details">
                        <span>
                          {product.presentation || 'Sin presentación'}
                        </span>

                        <span>
                          {product.stock > 0
                            ? `${product.stock} disponibles`
                            : 'Agotado'}
                        </span>
                      </div>

                      {isExpired && (
                        <span className="sales-expired-warning">
                          <AlertTriangle size={13} />
                          Producto vencido
                        </span>
                      )}

                      <div className="sales-product-bottom">
                        <strong>{formatCOP(product.salePrice)}</strong>

                        <button
                          type="button"
                          onClick={() => addProduct(product)}
                          disabled={
                            isOutOfStock ||
                            isExpired ||
                            !hasActiveCashShift
                          }
                          aria-label={`Agregar ${product.name}`}
                        >
                          <Plus size={17} />
                          Agregar
                        </button>
                      </div>
                    </div>
                  </article>
                )
              })}

              {filteredProducts.length === 0 && (
                <div className="sales-empty-products">
                  <Package size={34} />
                  <strong>No se encontraron productos</strong>
                  <p>Prueba con otro nombre, marca o código.</p>
                </div>
              )}
            </div>
          </div>

          <aside className="sales-cart-panel">
            <div className="sales-cart-heading">
              <div className="sales-cart-title-icon">
                <ShoppingCart size={20} />
              </div>

              <div>
                <h2>Carrito de venta</h2>
                <p>{totalUnits} unidades seleccionadas</p>
              </div>

              {cart.length > 0 && (
                <button
                  type="button"
                  className="sales-clear-cart"
                  onClick={clearCart}
                  title="Vaciar carrito"
                  aria-label="Vaciar carrito"
                >
                  <Trash2 size={17} />
                </button>
              )}
            </div>

            <div className="sales-cart-items">
              {cart.length > 0 ? (
                cart.map((item) => (
                  <article
                    className="sales-cart-item"
                    key={`${item.module}-${item.productId}`}
                  >
                    <div
                      className={`sales-cart-item-icon ${item.module}`}
                    >
                      {item.module === 'drogueria' ? (
                        <Pill size={19} />
                      ) : (
                        <Sparkles size={19} />
                      )}
                    </div>

                    <div className="sales-cart-item-info">
                      <strong>{item.name}</strong>

                      <span>
                        {item.description || 'Sin descripción adicional'}
                      </span>

                      <small>
                        {formatCOP(item.unitPrice)} por unidad
                      </small>

                      <div className="sales-quantity-control">
                        <button
                          type="button"
                          onClick={() =>
                            updateQuantity(item, item.quantity - 1)
                          }
                          aria-label={`Disminuir ${item.name}`}
                        >
                          <Minus size={14} />
                        </button>

                        <span>{item.quantity}</span>

                        <button
                          type="button"
                          onClick={() =>
                            updateQuantity(item, item.quantity + 1)
                          }
                          disabled={
                            item.quantity >= item.availableStock
                          }
                          aria-label={`Aumentar ${item.name}`}
                        >
                          <Plus size={14} />
                        </button>
                      </div>
                    </div>

                    <div className="sales-cart-item-total">
                      <strong>
                        {formatCOP(item.unitPrice * item.quantity)}
                      </strong>

                      <button
                        type="button"
                        onClick={() => removeFromCart(item)}
                        aria-label={`Eliminar ${item.name}`}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </article>
                ))
              ) : (
                <div className="sales-empty-cart">
                  <div>
                    <ShoppingCart size={30} />
                  </div>

                  <strong>Tu carrito está vacío</strong>

                  <p>
                    Selecciona productos del catálogo para comenzar una venta.
                  </p>
                </div>
              )}
            </div>

            <form className="sales-checkout" onSubmit={confirmSale}>
              <div className="sales-customer-field">
                <label htmlFor="sales-customer">
                  <UserRound size={16} />
                  Cliente
                </label>

                <select
                  id="sales-customer"
                  value={customerId}
                  onChange={(event) => setCustomerId(event.target.value)}
                >
                  <option value="">Consumidor final</option>

                  {customers.map((customer) => (
                    <option key={customer.id} value={customer.id}>
                      {customer.name} · {customer.documentNumber}
                    </option>
                  ))}
                </select>

                <small>
                  Puedes registrar la venta como consumidor final sin crear
                  un cliente.
                </small>
              </div>

              <div className="sales-total-lines">
                <div>
                  <span>Unidades</span>
                  <strong>{totalUnits}</strong>
                </div>

                <div>
                  <span>Subtotal</span>
                  <strong>{formatCOP(subtotal)}</strong>
                </div>

                <div className="sales-grand-total">
                  <span>Total a pagar</span>
                  <strong>{formatCOP(total)}</strong>
                </div>
              </div>

              <div className="sales-payment-section">
                <span className="sales-payment-label">
                  Método de pago
                </span>

                <div className="sales-payment-options">
                  <button
                    type="button"
                    className={
                      paymentMethod === 'Efectivo' ? 'selected' : ''
                    }
                    onClick={() => changePaymentMethod('Efectivo')}
                  >
                    <Banknote size={18} />
                    Efectivo
                  </button>

                  <button
                    type="button"
                    className={
                      paymentMethod === 'Transferencia' ? 'selected' : ''
                    }
                    onClick={() => changePaymentMethod('Transferencia')}
                  >
                    <ArrowLeftRight size={18} />
                    Transferencia
                  </button>

                  <button
                    type="button"
                    className={paymentMethod === 'QR' ? 'selected' : ''}
                    onClick={() => changePaymentMethod('QR')}
                  >
                    <QrCode size={18} />
                    QR
                  </button>

                  <button
                    type="button"
                    className={isCardPayment ? 'selected' : ''}
                    onClick={() =>
                      changePaymentMethod(
                        paymentMethod === 'Tarjeta crédito'
                          ? 'Tarjeta crédito'
                          : 'Tarjeta débito',
                      )
                    }
                  >
                    <CreditCard size={18} />
                    Tarjeta
                  </button>
                </div>

                {isCardPayment && (
                  <div className="sales-card-type-fields">
                    <span className="sales-card-type-label">
                      Tipo de tarjeta
                    </span>

                    <div className="sales-card-type-options">
                      <button
                        type="button"
                        className={
                          paymentMethod === 'Tarjeta débito'
                            ? 'selected'
                            : ''
                        }
                        onClick={() =>
                          changePaymentMethod('Tarjeta débito')
                        }
                      >
                        <CreditCard size={16} />
                        Débito
                      </button>

                      <button
                        type="button"
                        className={
                          paymentMethod === 'Tarjeta crédito'
                            ? 'selected'
                            : ''
                        }
                        onClick={() =>
                          changePaymentMethod('Tarjeta crédito')
                        }
                      >
                        <CreditCard size={16} />
                        Crédito
                      </button>
                    </div>
                  </div>
                )}

                {paymentMethod === 'Efectivo' && (
                  <div className="sales-cash-fields">
                    <label htmlFor="sales-cash-received">
                      Dinero recibido
                    </label>

                    <div className="sales-money-input">
                      <span>$</span>

                      <input
                        id="sales-cash-received"
                        type="number"
                        min="0"
                        step="1"
                        value={amountReceived}
                        onChange={(event) =>
                          setAmountReceived(event.target.value)
                        }
                        placeholder="Escribe el valor recibido"
                      />
                    </div>

                    <div className="sales-change-row">
                      <span>Cambio</span>

                      <strong
                        className={
                          received >= total && total > 0 ? 'valid' : ''
                        }
                      >
                        {formatCOP(change)}
                      </strong>
                    </div>
                  </div>
                )}

                {paymentMethod !== 'Efectivo' && (
                  <div className="sales-payment-confirmation">
                    <p className="sales-noncash-note">
                      <AlertTriangle size={16} />
                      Verifica que el pago haya sido recibido y aprobado
                      antes de completar la venta.
                    </p>

                    <label>
                      <input
                        type="checkbox"
                        checked={paymentConfirmed}
                        onChange={(event) =>
                          setPaymentConfirmed(event.target.checked)
                        }
                      />

                      Confirmo que recibí y verifiqué el pago por{' '}
                      {paymentMethod.toLowerCase()}.
                    </label>
                  </div>
                )}
              </div>

              {message && (
                <div className={`sales-feedback ${messageType}`}>
                  {messageType === 'success' ? (
                    <CheckCircle2 size={17} />
                  ) : (
                    <AlertTriangle size={17} />
                  )}

                  <span>{message}</span>
                </div>
              )}

              <button
                type="submit"
                className="sales-confirm-button"
                disabled={
                  cart.length === 0 ||
                  isConfirming ||
                  !hasActiveCashShift
                }
              >
                <CheckCircle2 size={19} />
                {isConfirming
                  ? 'Registrando venta...'
                  : !hasActiveCashShift
                    ? 'Caja sin turno activo'
                    : 'Confirmar venta'}
              </button>

              <p className="sales-checkout-note">
                Al confirmar, las existencias se descuentan automáticamente
                de su catálogo.
              </p>
            </form>
          </aside>
        </section>
      )}

      {/* 18. HISTORIAL DE VENTAS */}
      {activeTab === 'historial' && (
        <section className="sales-history-card">
          <div className="sales-section-heading">
            <div>
              <h2>Historial de ventas</h2>
              <p>
                Consulta las ventas registradas en este dispositivo.
              </p>
            </div>

            <span className="sales-catalog-count">
              {sales.length} ventas registradas
            </span>
          </div>

          {message && (
            <div className={`sales-feedback ${messageType}`}>
              {messageType === 'success' ? (
                <CheckCircle2 size={17} />
              ) : (
                <AlertTriangle size={17} />
              )}
              <span>{message}</span>
            </div>
          )}

          {sales.length > 0 ? (
            <div className="sales-history-table-wrap">
              <table className="sales-history-table">
                <thead>
                  <tr>
                    <th>Comprobante</th>
                    <th>Fecha</th>
                    <th>Cliente</th>
                    <th>Cajero</th>
                    <th>Productos</th>
                    <th>Pago</th>
                    <th>Total</th>
                    <th>Estado</th>
                    <th>Comprobante</th>
                  </tr>
                </thead>

                <tbody>
                  {sales.map((sale) => (
                    <tr key={sale.id}>
                      <td>
                        <strong>{sale.receiptNumber}</strong>
                      </td>

                      <td>{formatDateTime(sale.date)}</td>

                      <td>
                        <div className="sales-history-customer">
                          <strong>{sale.customerName}</strong>
                          <small>{sale.customerDocument}</small>
                        </div>
                      </td>

                      <td>
                        <div className="sales-history-customer">
                          <strong>
                            {sale.sellerName || 'No identificado'}
                          </strong>
                          <small>
                            {sale.sellerUsername || 'Venta anterior'}
                          </small>
                        </div>
                      </td>

                      <td>
                        {sale.items.reduce(
                          (sum, item) => sum + item.quantity,
                          0,
                        )}{' '}
                        unidades
                      </td>

                      <td>{sale.paymentMethod}</td>

                      <td className="sales-history-total">
                        {formatCOP(sale.total)}
                      </td>

                      <td>
                        <span className="sales-completed-pill">
                          Completada
                        </span>
                      </td>

                      <td>
                        <button
                          type="button"
                          className="sales-view-receipt"
                          onClick={() => openSaleReceipt(sale)}
                        >
                          <ReceiptText size={16} />
                          Ver
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="sales-history-empty">
              <div>
                <ClipboardList size={34} />
              </div>

              <strong>Aún no hay ventas registradas</strong>

              <p>
                Cuando confirmes una venta, aparecerá aquí su información.
              </p>

              <button
                type="button"
                onClick={() => setActiveTab('venta')}
              >
                <Plus size={16} />
                Crear primera venta
              </button>
            </div>
          )}
        </section>
      )}

      {/* 19. COMPROBANTE DE VENTA */}
      {showReceipt && selectedSale && (
        <div
          className="sales-receipt-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setShowReceipt(false)
            }
          }}
        >
          <section
            className="sales-receipt-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="sales-receipt-title"
          >
            <header className="sales-receipt-modal-header">
              <div>
                <span>VENTA REGISTRADA</span>
                <h2 id="sales-receipt-title">
                  Comprobante de venta
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setShowReceipt(false)}
                aria-label="Cerrar comprobante"
              >
                <X size={20} />
              </button>
            </header>

            <div
              className="sales-receipt-paper"
              id="sales-print-receipt"
            >
              <div className="sales-receipt-brand">
                <div className="sales-receipt-logo">
                  <Sparkles size={23} />
                </div>

                <h2>DROGUERÍA Y COLMENA VALERY</h2>
                <p>Comprobante de venta</p>
              </div>

              <div className="sales-receipt-meta">
                <div>
                  <span>Comprobante</span>
                  <strong>{selectedSale.receiptNumber}</strong>
                </div>

                <div>
                  <span>Fecha</span>
                  <strong>{formatDateTime(selectedSale.date)}</strong>
                </div>

                <div>
                  <span>Cliente</span>
                  <strong>{selectedSale.customerName}</strong>
                </div>

                <div>
                  <span>Documento</span>
                  <strong>{selectedSale.customerDocument}</strong>
                </div>

                <div>
                  <span>Cajero responsable</span>
                  <strong>
                    {selectedSale.sellerName || 'No identificado'}
                  </strong>
                </div>

                <div>
                  <span>Usuario</span>
                  <strong>
                    {selectedSale.sellerUsername || '—'}
                  </strong>
                </div>

                <div>
                  <span>Turno</span>
                  <strong>{selectedSale.shiftId || '—'}</strong>
                </div>
              </div>

              <div className="sales-receipt-items">
                <div className="sales-receipt-table-heading">
                  <span>Producto</span>
                  <span>Cant.</span>
                  <span>Subtotal</span>
                </div>

                {selectedSale.items.map((item, index) => (
                  <div
                    className="sales-receipt-line"
                    key={`${item.productId}-${item.module}-${index}`}
                  >
                    <div>
                      <strong>{item.name}</strong>
                      <small>{item.description}</small>
                      <small>{formatCOP(item.unitPrice)} c/u</small>
                    </div>

                    <span>{item.quantity}</span>
                    <strong>{formatCOP(item.subtotal)}</strong>
                  </div>
                ))}
              </div>

              <div className="sales-receipt-totals">
                <div>
                  <span>Subtotal</span>
                  <strong>{formatCOP(selectedSale.subtotal)}</strong>
                </div>

                <div className="sales-receipt-total">
                  <span>Total</span>
                  <strong>{formatCOP(selectedSale.total)}</strong>
                </div>

                <div>
                  <span>Forma de pago</span>
                  <strong>{selectedSale.paymentMethod}</strong>
                </div>

                {selectedSale.paymentMethod === 'Efectivo' && (
                  <>
                    <div>
                      <span>Recibido</span>
                      <strong>
                        {formatCOP(selectedSale.amountReceived)}
                      </strong>
                    </div>

                    <div>
                      <span>Cambio</span>
                      <strong>
                        {formatCOP(selectedSale.change)}
                      </strong>
                    </div>
                  </>
                )}
              </div>

              <div className="sales-receipt-footer">
                <strong>¡Gracias por tu compra!</strong>

                <span>
                  Conserva este comprobante para futuras consultas.
                </span>

                <small>
                  Comprobante interno de venta. No corresponde a factura
                  electrónica DIAN.
                </small>
              </div>
            </div>

            <footer className="sales-receipt-actions">
              <button
                type="button"
                className="sales-receipt-close"
                onClick={() => setShowReceipt(false)}
              >
                Cerrar
              </button>

              <button
                type="button"
                className="sales-receipt-print"
                onClick={printReceipt}
              >
                <Printer size={17} />
                Imprimir comprobante
              </button>
            </footer>
          </section>
        </div>
      )}
    </main>
  )
}