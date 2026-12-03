import { useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent, ChangeEvent } from 'react'
import ExcelJS from 'exceljs'
import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'

import {
  AlertTriangle,
  Barcode,
  CalendarDays,
  Clock3,
  Check,
  ChevronDown,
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
  FileSpreadsheet,
  FileDown,
  Upload,
} from 'lucide-react'

import type { UserRole } from '../../config/permissions'
import { rolePermissions } from '../../config/permissions'
import { useSharedProducts } from '../../services/sharedProducts'

import './Inventario.css'

interface InventarioProps {
  userRole: UserRole
}

type ModuleType = 'Droguería' | 'Cosméticos'

type DrugCatalogProduct = {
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

type CosmeticCatalogProduct = {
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

type Product = {
  id: number
  sourceId: number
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

const EMPTY_DRUG_PRODUCTS: DrugCatalogProduct[] = []
const EMPTY_COSMETIC_PRODUCTS: CosmeticCatalogProduct[] = []
const HISTORY_STORAGE_KEY = 'valery-pos-inventory-history'

const emptyAdjustment: AdjustmentForm = {
  quantity: 0,
  minStock: 0,
  batch: '',
  expiration: '',
  reason: '',
  note: '',
}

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
  }).format(Number(value) || 0)
}

function formatDate(date: string) {
  if (!date) return 'Sin fecha'
  const parsedDate = new Date(`${date}T00:00:00`)
  if (Number.isNaN(parsedDate.getTime())) return 'Sin fecha'
  return parsedDate.toLocaleDateString('es-CO')
}

function formatDateTime(date: string) {
  const parsed = new Date(date)
  if (Number.isNaN(parsed.getTime())) return 'Sin fecha'
  return parsed.toLocaleString('es-CO', {
    dateStyle: 'short',
    timeStyle: 'short',
  })
}

function getProductStatus(product: Product) {
  if (product.quantity <= 0) return 'Agotado'
  if (product.quantity <= product.minStock) return 'Stock bajo'

  if (product.expiration) {
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const expiration = new Date(`${product.expiration}T00:00:00`)
    const daysUntilExpiration = Math.ceil(
      (expiration.getTime() - today.getTime()) / 86400000,
    )
    if (daysUntilExpiration < 0) return 'Vencido'
    if (daysUntilExpiration <= 60) return 'Próximo a vencer'
  }

  return 'Disponible'
}

function readHistory(): InventoryHistory[] {
  try {
    const saved = localStorage.getItem(HISTORY_STORAGE_KEY)
    if (!saved) return []
    const parsed = JSON.parse(saved)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function normalizeHeader(value: unknown) {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '')
}


function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

function Inventario({ userRole }: InventarioProps) {
  const permissions = rolePermissions[userRole]
  const canManageInventory = permissions.manageInventory

  /*  1. CATÁLOGOS COMPARTIDOS */

  const [drugProducts, setDrugProducts] =
    useSharedProducts<DrugCatalogProduct>(
      'drogueria',
      EMPTY_DRUG_PRODUCTS,
      false,
    )

  const [cosmeticProducts, setCosmeticProducts] =
    useSharedProducts<CosmeticCatalogProduct>(
      'cosmeticos',
      EMPTY_COSMETIC_PRODUCTS,
      false,
    )

  /*  2. NORMALIZAR PRODUCTOS PARA INVENTARIO */

  const products: Product[] = useMemo(() => {
    const drogueria: Product[] = drugProducts.map((item) => ({
      id: item.id * 2,
      sourceId: item.id,
      code: `DRG-${String(item.id).padStart(3, '0')}`,
      barcode: item.barcode || '',
      name: item.name,
      description: [item.presentation, item.concentration]
        .filter(Boolean)
        .join(' · '),
      module: 'Droguería',
      category: item.category,
      brand: item.laboratory,
      supplier: 'Sin proveedor registrado',
      batch: item.batch,
      expiration: item.expiration,
      quantity: Number(item.stock) || 0,
      minStock: Number(item.minimumStock) || 0,
      purchasePrice: Number(item.purchasePrice) || 0,
      salePrice: Number(item.salePrice) || 0,
      image: item.image,
    }))

    const cosmeticos: Product[] = cosmeticProducts.map((item) => ({
      id: item.id * 2 + 1,
      sourceId: item.id,
      code: `COS-${String(item.id).padStart(3, '0')}`,
      barcode: item.barcode || '',
      name: item.name,
      description: [item.presentation, item.type, item.variant]
        .filter(Boolean)
        .join(' · '),
      module: 'Cosméticos',
      category: item.category,
      brand: item.brand,
      supplier: 'Sin proveedor registrado',
      batch: item.batch,
      expiration: item.expiration,
      quantity: Number(item.stock) || 0,
      minStock: Number(item.minimumStock) || 0,
      purchasePrice: Number(item.purchasePrice) || 0,
      salePrice: Number(item.salePrice) || 0,
      image: item.image,
    }))

    return [...drogueria, ...cosmeticos]
  }, [drugProducts, cosmeticProducts])

  /*  3. ESTADOS DE LA INTERFAZ */

  const [history, setHistory] = useState<InventoryHistory[]>(readHistory)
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
  const [fileMessage, setFileMessage] = useState('')
  const [fileMessageType, setFileMessageType] = useState<'success' | 'error' | ''>('')
  const toolbarRef = useRef<HTMLElement>(null)
  const barcodeRef = useRef<HTMLInputElement>(null)
  const importRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history))
    } catch (error) {
      console.error('No se pudo guardar el historial del inventario:', error)
    }
  }, [history])

  /*  4. CERRAR MENÚS Y MODALES */

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      const target = event.target as Node
      if (!toolbarRef.current?.contains(target)) setOpenDropdown(null)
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

  /*  5. BÚSQUEDA Y FILTROS */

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
        statusFilter === 'Todos' || getProductStatus(product) === statusFilter

      return matchesSearch && matchesModule && matchesStatus
    })
  }, [products, search, moduleFilter, statusFilter])

  /*  6. INDICADORES */

  const lowStockCount = products.filter(
    (product) => product.quantity > 0 && product.quantity <= product.minStock,
  ).length
  const outOfStockCount = products.filter((product) => product.quantity <= 0).length
  const expiringCount = products.filter((product) => {
    const status = getProductStatus(product)
    return status === 'Próximo a vencer' || status === 'Vencido'
  }).length
  const totalUnits = products.reduce((total, product) => total + product.quantity, 0)

  /*  7. ABRIR Y CERRAR EDITOR */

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

  /*  8. CONSULTA POR CÓDIGO DE BARRAS */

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

  /*  9. GUARDAR AJUSTE EN EL CATÁLOGO ORIGINAL */

  const handleSaveAdjustment = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!canManageInventory || !editingProduct) return

    if (!adjustment.reason) {
      window.alert('Selecciona el motivo de la corrección.')
      return
    }
    if (!adjustment.note.trim()) {
      window.alert('Escribe una nota explicando qué se corrigió.')
      return
    }
    if (
      !Number.isInteger(adjustment.quantity) ||
      adjustment.quantity < 0 ||
      !Number.isInteger(adjustment.minStock) ||
      adjustment.minStock < 0
    ) {
      window.alert('Las cantidades deben ser números enteros no negativos.')
      return
    }

    const updatedBatch = adjustment.batch.trim()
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
      newBatch: updatedBatch,
      previousExpiration: editingProduct.expiration,
      newExpiration: adjustment.expiration,
      previousMinStock: editingProduct.minStock,
      newMinStock: adjustment.minStock,
      reason: adjustment.reason,
      note: adjustment.note.trim(),
      date: new Date().toISOString(),
      responsible: String(userRole),
    }

    if (editingProduct.module === 'Droguería') {
      setDrugProducts((current) =>
        current.map((product) =>
          product.id === editingProduct.sourceId
            ? {
                ...product,
                stock: adjustment.quantity,
                minimumStock: adjustment.minStock,
                batch: updatedBatch,
                expiration: adjustment.expiration,
              }
            : product,
        ),
      )
    } else {
      setCosmeticProducts((current) =>
        current.map((product) =>
          product.id === editingProduct.sourceId
            ? {
                ...product,
                stock: adjustment.quantity,
                minimumStock: adjustment.minStock,
                batch: updatedBatch,
                expiration: adjustment.expiration,
              }
            : product,
        ),
      )
    }

    setHistory((current) => [historyEntry, ...current])
    closeEditor()
  }

  /*  10. EXPORTAR EXCEL */

  const exportExcel = async () => {
    try {
      const workbook = new ExcelJS.Workbook()
      workbook.creator = 'VALERY POS'
      workbook.created = new Date()

      const sheet = workbook.addWorksheet('Inventario')
      sheet.columns = [
        { header: 'Código interno', key: 'code', width: 16 },
        { header: 'Código de barras', key: 'barcode', width: 20 },
        { header: 'Producto', key: 'name', width: 30 },
        { header: 'Módulo', key: 'module', width: 16 },
        { header: 'Categoría', key: 'category', width: 24 },
        { header: 'Marca / Laboratorio', key: 'brand', width: 24 },
        { header: 'Lote', key: 'batch', width: 18 },
        { header: 'Vencimiento', key: 'expiration', width: 16 },
        { header: 'Existencias', key: 'quantity', width: 14 },
        { header: 'Stock mínimo', key: 'minStock', width: 14 },
        { header: 'Precio compra', key: 'purchasePrice', width: 18 },
        { header: 'Precio venta', key: 'salePrice', width: 18 },
        { header: 'Estado', key: 'status', width: 20 },
      ]

      filteredProducts.forEach((product) => {
        sheet.addRow({
          code: product.code,
          barcode: product.barcode,
          name: product.name,
          module: product.module,
          category: product.category,
          brand: product.brand,
          batch: product.batch,
          expiration: product.expiration,
          quantity: product.quantity,
          minStock: product.minStock,
          purchasePrice: product.purchasePrice,
          salePrice: product.salePrice,
          status: getProductStatus(product),
        })
      })

      const header = sheet.getRow(1)
      header.height = 28
      header.eachCell((cell) => {
        cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 }
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FF3978D5' },
        }
        cell.alignment = { vertical: 'middle', horizontal: 'center' }
      })
      sheet.autoFilter = {
        from: { row: 1, column: 1 },
        to: { row: Math.max(sheet.rowCount, 1), column: 13 },
      }
      sheet.views = [{ state: 'frozen', ySplit: 1 }]
      sheet.getColumn('purchasePrice').numFmt = '"$"#,##0'
      sheet.getColumn('salePrice').numFmt = '"$"#,##0'

      const historySheet = workbook.addWorksheet('Historial de ajustes')
      historySheet.columns = [
        { header: 'Fecha', key: 'date', width: 22 },
        { header: 'Producto', key: 'productName', width: 28 },
        { header: 'Código', key: 'code', width: 16 },
        { header: 'Módulo', key: 'module', width: 16 },
        { header: 'Cantidad anterior', key: 'previousQuantity', width: 18 },
        { header: 'Cantidad nueva', key: 'newQuantity', width: 16 },
        { header: 'Diferencia', key: 'difference', width: 14 },
        { header: 'Motivo', key: 'reason', width: 34 },
        { header: 'Nota', key: 'note', width: 48 },
        { header: 'Responsable', key: 'responsible', width: 18 },
      ]
      history.forEach((item) =>
        historySheet.addRow({
          ...item,
          date: formatDateTime(item.date),
        }),
      )
      historySheet.getRow(1).eachCell((cell) => {
        cell.font = { bold: true, color: { argb: 'FFFFFFFF' } }
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FF3978D5' },
        }
      })
      historySheet.views = [{ state: 'frozen', ySplit: 1 }]

      const buffer = await workbook.xlsx.writeBuffer()
      downloadBlob(
        new Blob([buffer as BlobPart], {
          type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        }),
        `VALERY_POS_Inventario_${new Date().toISOString().slice(0, 10)}.xlsx`,
      )
      setFileMessage('El archivo Excel se generó correctamente.')
      setFileMessageType('success')
    } catch (error) {
      console.error('Error al exportar inventario a Excel:', error)
      setFileMessage('No fue posible generar el archivo Excel.')
      setFileMessageType('error')
    }
  }

  /*  11. DESCARGAR PLANTILLA DE IMPORTACIÓN */

  const downloadImportTemplate = async () => {
    const workbook = new ExcelJS.Workbook()
    const sheet = workbook.addWorksheet('Actualización de inventario')
    sheet.columns = [
      { header: 'Código de barras', key: 'barcode', width: 22 },
      { header: 'Código interno', key: 'code', width: 18 },
      { header: 'Existencias', key: 'quantity', width: 16 },
      { header: 'Stock mínimo', key: 'minStock', width: 16 },
      { header: 'Lote', key: 'batch', width: 20 },
      { header: 'Vencimiento', key: 'expiration', width: 18 },
    ]
    sheet.addRow({
      barcode: '7700000000000',
      code: 'DRG-001',
      quantity: 20,
      minStock: 5,
      batch: 'LOTE-EJEMPLO',
      expiration: '2027-12-31',
    })
    sheet.getRow(1).eachCell((cell) => {
      cell.font = { bold: true, color: { argb: 'FFFFFFFF' } }
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF3978D5' },
      }
    })
    sheet.getRow(2).eachCell((cell) => {
      cell.font = { color: { argb: 'FF777777' }, italic: true }
    })
    const buffer = await workbook.xlsx.writeBuffer()
    downloadBlob(
      new Blob([buffer as BlobPart], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      }),
      'Plantilla_actualizacion_inventario_VALERY_POS.xlsx',
    )
  }

  /*  12. IMPORTAR ACTUALIZACIONES DESDE EXCEL */

  const handleImportExcel = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    if (!canManageInventory) {
      setFileMessage('No tienes permisos para importar inventario.')
      setFileMessageType('error')
      return
    }

    try {
      const workbook = new ExcelJS.Workbook()
      await workbook.xlsx.load(await file.arrayBuffer())
      const sheet = workbook.worksheets[0]
      if (!sheet || sheet.rowCount < 2) {
        throw new Error('El archivo no contiene filas para importar.')
      }

      const headerMap = new Map<string, number>()
      sheet.getRow(1).eachCell((cell, columnNumber) => {
        headerMap.set(normalizeHeader(cell.value), columnNumber)
      })

      const findColumn = (...names: string[]) => {
        for (const name of names) {
          const index = headerMap.get(normalizeHeader(name))
          if (index) return index
        }
        return undefined
      }

      const barcodeColumn = findColumn('Código de barras', 'barcode', 'codigo barras')
      const codeColumn = findColumn('Código interno', 'code', 'codigo')
      const quantityColumn = findColumn('Existencias', 'quantity', 'stock')
      const minStockColumn = findColumn('Stock mínimo', 'minStock', 'minimumStock')
      const batchColumn = findColumn('Lote', 'batch')
      const expirationColumn = findColumn('Vencimiento', 'expiration', 'fecha de vencimiento')

      if (!quantityColumn || (!barcodeColumn && !codeColumn)) {
        throw new Error(
          'Faltan columnas obligatorias: Código de barras o Código interno y Existencias.',
        )
      }

      const updates: Array<{
        product: Product
        quantity: number
        minStock: number
        batch: string
        expiration: string
      }> = []
      const errors: string[] = []
      const seen = new Set<string>()

      for (let rowNumber = 2; rowNumber <= sheet.rowCount; rowNumber += 1) {
        const row = sheet.getRow(rowNumber)
        const barcode = barcodeColumn
          ? String(row.getCell(barcodeColumn).text ?? '').trim()
          : ''
        const code = codeColumn
          ? String(row.getCell(codeColumn).text ?? '').trim()
          : ''
        if (!barcode && !code) continue

        const identifier = barcode || code
        if (seen.has(identifier)) {
          errors.push(`Fila ${rowNumber}: identificador repetido (${identifier}).`)
          continue
        }
        seen.add(identifier)

        const product = products.find(
          (item) =>
            (barcode && item.barcode.trim() === barcode) ||
            (code && item.code.trim().toLowerCase() === code.toLowerCase()),
        )
        if (!product) {
          errors.push(`Fila ${rowNumber}: no existe el producto ${identifier}.`)
          continue
        }

        const quantityValue = row.getCell(quantityColumn).value
        const quantity = Number(quantityValue)
        const minStockValue = minStockColumn
          ? Number(row.getCell(minStockColumn).value ?? product.minStock)
          : product.minStock
        const batch = batchColumn
          ? String(row.getCell(batchColumn).text ?? '').trim()
          : product.batch

        let expiration = product.expiration
        if (expirationColumn) {
          const rawExpiration = row.getCell(expirationColumn).value
          if (rawExpiration instanceof Date) {
            expiration = rawExpiration.toISOString().slice(0, 10)
          } else {
            const rawText = String(rawExpiration ?? '').trim()
            if (rawText) {
              const iso = rawText.match(/^(\d{4})-(\d{2})-(\d{2})$/)
              const dmy = rawText.match(/^(\d{2})\/(\d{2})\/(\d{4})$/)
              expiration = iso
                ? rawText
                : dmy
                  ? `${dmy[3]}-${dmy[2]}-${dmy[1]}`
                  : rawText
            } else {
              expiration = ''
            }
          }
        }

        if (!Number.isInteger(quantity) || quantity < 0) {
          errors.push(`Fila ${rowNumber}: las existencias deben ser un entero no negativo.`)
          continue
        }
        if (!Number.isInteger(minStockValue) || minStockValue < 0) {
          errors.push(`Fila ${rowNumber}: el stock mínimo debe ser un entero no negativo.`)
          continue
        }

        updates.push({
          product,
          quantity,
          minStock: minStockValue,
          batch,
          expiration,
        })
      }

      if (updates.length === 0) {
        setFileMessage(
          errors.length
            ? `No se importaron cambios. ${errors.slice(0, 3).join(' ')}`
            : 'No se encontraron filas válidas para actualizar.',
        )
        setFileMessageType('error')
        return
      }

      const drugUpdates = new Map<number, (typeof updates)[number]>()
      const cosmeticUpdates = new Map<number, (typeof updates)[number]>()
      updates.forEach((update) => {
        if (update.product.module === 'Droguería') {
          drugUpdates.set(update.product.sourceId, update)
        } else {
          cosmeticUpdates.set(update.product.sourceId, update)
        }
      })

      if (drugUpdates.size) {
        setDrugProducts((current) =>
          current.map((product) => {
            const update = drugUpdates.get(product.id)
            return update
              ? {
                  ...product,
                  stock: update.quantity,
                  minimumStock: update.minStock,
                  batch: update.batch,
                  expiration: update.expiration,
                }
              : product
          }),
        )
      }

      if (cosmeticUpdates.size) {
        setCosmeticProducts((current) =>
          current.map((product) => {
            const update = cosmeticUpdates.get(product.id)
            return update
              ? {
                  ...product,
                  stock: update.quantity,
                  minimumStock: update.minStock,
                  batch: update.batch,
                  expiration: update.expiration,
                }
              : product
          }),
        )
      }

      const importedHistory: InventoryHistory[] = updates.map((update, index) => ({
        id: Date.now() + index,
        productId: update.product.id,
        productName: update.product.name,
        code: update.product.code,
        module: update.product.module,
        previousQuantity: update.product.quantity,
        newQuantity: update.quantity,
        difference: update.quantity - update.product.quantity,
        previousBatch: update.product.batch,
        newBatch: update.batch,
        previousExpiration: update.product.expiration,
        newExpiration: update.expiration,
        previousMinStock: update.product.minStock,
        newMinStock: update.minStock,
        reason: 'Corrección de lote',
        note: 'Actualización importada desde archivo Excel.',
        date: new Date().toISOString(),
        responsible: `${String(userRole)} · Importación Excel`,
      }))
      setHistory((current) => [...importedHistory, ...current])

      const errorSummary = errors.length
        ? ` Se omitieron ${errors.length} filas con errores. ${errors.slice(0, 2).join(' ')}`
        : ''
      setFileMessage(
        `Se actualizaron ${updates.length} producto(s) desde Excel.${errorSummary}`,
      )
      setFileMessageType(errors.length ? 'error' : 'success')
    } catch (error) {
      console.error('Error al importar Excel:', error)
      setFileMessage(
        error instanceof Error
          ? error.message
          : 'No fue posible leer el archivo Excel.',
      )
      setFileMessageType('error')
    }
  }

  /*  13. EXPORTAR PDF */

  const exportPdf = () => {
    try {
      const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
      doc.setFontSize(17)
      doc.text('VALERY POS', 14, 15)
      doc.setFontSize(12)
      doc.text('Reporte de inventario', 14, 22)
      doc.setFontSize(9)
      doc.text(
        `Generado: ${new Date().toLocaleString('es-CO')} · Referencias: ${filteredProducts.length}`,
        14,
        28,
      )

      autoTable(doc, {
        startY: 34,
        head: [[
          'Código',
          'Código barras',
          'Producto',
          'Módulo',
          'Marca / Lab.',
          'Lote',
          'Vencimiento',
          'Existencias',
          'Mínimo',
          'Precio venta',
          'Estado',
        ]],
        body: filteredProducts.map((product) => [
          product.code,
          product.barcode || '—',
          product.name,
          product.module,
          product.brand || '—',
          product.batch || '—',
          formatDate(product.expiration),
          String(product.quantity),
          String(product.minStock),
          formatCurrency(product.salePrice),
          getProductStatus(product),
        ]),
        styles: { fontSize: 7, cellPadding: 2.2 },
        headStyles: { fillColor: [57, 120, 213] },
        alternateRowStyles: { fillColor: [245, 248, 252] },
        margin: { left: 10, right: 10 },
      })

      const pageCount = doc.getNumberOfPages()
      for (let page = 1; page <= pageCount; page += 1) {
        doc.setPage(page)
        doc.setFontSize(8)
        doc.text(
          `Página ${page} de ${pageCount}`,
          doc.internal.pageSize.getWidth() - 30,
          doc.internal.pageSize.getHeight() - 7,
        )
      }

      doc.save(`VALERY_POS_Inventario_${new Date().toISOString().slice(0, 10)}.pdf`)
      setFileMessage('El reporte PDF se generó correctamente.')
      setFileMessageType('success')
    } catch (error) {
      console.error('Error al exportar inventario a PDF:', error)
      setFileMessage('No fue posible generar el reporte PDF.')
      setFileMessageType('error')
    }
  }

  /*  14. PRODUCTO ENCONTRADO POR CÓDIGO */

  const selectedBarcodeProduct = products.find(
    (product) => product.id === barcodeProductId,
  )

  /*  15. INTERFAZ */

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

        <div className="inventory-heading-actions">
          <button
            type="button"
            className="inventory-history-button"
            onClick={() => setShowHistory((current) => !current)}
          >
            <History size={18} />
            {showHistory ? 'Ocultar historial' : 'Historial de ajustes'}
          </button>
        </div>
      </div>

      <div className="inventory-export-toolbar">
        <div className="inventory-export-actions">
          <button type="button" className="inventory-secondary-button" onClick={exportExcel}>
            <FileSpreadsheet size={17} />
            Exportar Excel
          </button>
          <button type="button" className="inventory-secondary-button" onClick={exportPdf}>
            <FileDown size={17} />
            Exportar PDF
          </button>
          {canManageInventory && (
            <>
              <button
                type="button"
                className="inventory-secondary-button"
                onClick={() => importRef.current?.click()}
              >
                <Upload size={17} />
                Importar Excel
              </button>
              <button
                type="button"
                className="inventory-secondary-button"
                onClick={() => void downloadImportTemplate()}
              >
                <FileSpreadsheet size={17} />
                Descargar plantilla
              </button>
              <input
                ref={importRef}
                type="file"
                accept=".xlsx,.xls"
                hidden
                onChange={handleImportExcel}
              />
            </>
          )}
        </div>
        {fileMessage && (
          <div className={`inventory-file-message ${fileMessageType}`}>
            {fileMessage}
            <button
              type="button"
              aria-label="Cerrar mensaje"
              onClick={() => {
                setFileMessage('')
                setFileMessageType('')
              }}
            >
              <X size={15} />
            </button>
          </div>
        )}
      </div>

      {/*  16. TARJETAS DE INDICADORES */}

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

      {/*  17. CONSULTA POR CÓDIGO DE BARRAS */}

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
            {selectedBarcodeProduct ? <Check size={17} /> : <AlertTriangle size={17} />}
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

      {/*  18. BÚSQUEDA Y FILTROS */}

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

        <div className={`inventory-select ${openDropdown === 'module' ? 'is-open' : ''}`}>
          <Tag size={17} />
          <button
            type="button"
            className="inventory-dropdown-trigger"
            aria-expanded={openDropdown === 'module'}
            onClick={() => setOpenDropdown(openDropdown === 'module' ? null : 'module')}
          >
            <span>{moduleFilter === 'Todos' ? 'Todos los módulos' : moduleFilter}</span>
            <ChevronDown size={16} />
          </button>
          {openDropdown === 'module' && (
            <div className="inventory-dropdown-options">
              {['Todos', 'Droguería', 'Cosméticos'].map((option) => (
                <button
                  type="button"
                  className={`inventory-dropdown-option ${moduleFilter === option ? 'selected' : ''}`}
                  key={option}
                  onClick={() => {
                    setModuleFilter(option)
                    setOpenDropdown(null)
                  }}
                >
                  <span>{option === 'Todos' ? 'Todos los módulos' : option}</span>
                  {moduleFilter === option && <Check size={16} />}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className={`inventory-select ${openDropdown === 'status' ? 'is-open' : ''}`}>
          <SlidersHorizontal size={17} />
          <button
            type="button"
            className="inventory-dropdown-trigger"
            aria-expanded={openDropdown === 'status'}
            onClick={() => setOpenDropdown(openDropdown === 'status' ? null : 'status')}
          >
            <span>{statusFilter === 'Todos' ? 'Todos los estados' : statusFilter}</span>
            <ChevronDown size={16} />
          </button>
          {openDropdown === 'status' && (
            <div className="inventory-dropdown-options">
              {['Todos', 'Disponible', 'Stock bajo', 'Agotado', 'Próximo a vencer', 'Vencido'].map(
                (option) => (
                  <button
                    type="button"
                    className={`inventory-dropdown-option ${statusFilter === option ? 'selected' : ''}`}
                    key={option}
                    onClick={() => {
                      setStatusFilter(option)
                      setOpenDropdown(null)
                    }}
                  >
                    <span>{option === 'Todos' ? 'Todos los estados' : option}</span>
                    {statusFilter === option && <Check size={16} />}
                  </button>
                ),
              )}
            </div>
          )}
        </div>
      </section>

      {/*  19. TABLA DE EXISTENCIAS */}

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
                    ? Math.min((product.quantity / (product.minStock * 2)) * 100, 100)
                    : product.quantity > 0
                      ? 100
                      : 0

                return (
                  <tr key={`${product.module}-${product.sourceId}`}>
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
                          product.module === 'Droguería' ? 'module-drugstore' : 'module-cosmetics'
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
                          <strong>{product.quantity}</strong> / mín. {product.minStock}
                        </span>
                        <div className="inventory-stock-track">
                          <div
                            className={`inventory-stock-fill ${
                              status === 'Agotado'
                                ? 'stock-empty'
                                : status === 'Stock bajo'
                                  ? 'stock-low'
                                  : status === 'Próximo a vencer' || status === 'Vencido'
                                    ? 'stock-expiring'
                                    : ''
                            }`}
                            style={{ width: `${stockPercentage}%` }}
                          />
                        </div>
                      </div>
                    </td>
                    <td className="inventory-price">{formatCurrency(product.salePrice)}</td>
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
                        {products.length === 0
                          ? 'Primero registra productos en Droguería o Cosméticos para que aparezcan aquí.'
                          : 'Prueba con otro término de búsqueda o cambia los filtros.'}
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

      {/*  20. HISTORIAL */}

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
                Cuando se realice un ajuste, aparecerá aquí su información y justificación.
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
                        Diferencia: <strong>{item.difference > 0 ? '+' : ''}{item.difference}</strong>
                      </span>
                    </div>
                    <div className="inventory-history-reason">
                      <strong>{item.reason}</strong>
                      <p><FileText size={14} />{item.note}</p>
                    </div>
                    {(item.previousBatch !== item.newBatch ||
                      item.previousExpiration !== item.newExpiration ||
                      item.previousMinStock !== item.newMinStock) && (
                      <div className="inventory-history-extra">
                        {item.previousBatch !== item.newBatch && (
                          <span>Lote: {item.previousBatch || 'Sin lote'} → {item.newBatch || 'Sin lote'}</span>
                        )}
                        {item.previousExpiration !== item.newExpiration && (
                          <span>
                            Vencimiento: {formatDate(item.previousExpiration)} → {formatDate(item.newExpiration)}
                          </span>
                        )}
                        {item.previousMinStock !== item.newMinStock && (
                          <span>Stock mínimo: {item.previousMinStock} → {item.newMinStock}</span>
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

      {/*  21. EDITOR DE INVENTARIO */}

      {isEditorOpen && editingProduct && canManageInventory && (
        <div className="inventory-modal-overlay" onMouseDown={closeEditor}>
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
                <p>Ajusta las existencias y deja constancia del motivo del cambio.</p>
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
              <div className="inventory-editor-product-icon"><Package size={25} /></div>
              <div>
                <strong>{editingProduct.name}</strong>
                <span>{editingProduct.code} · {editingProduct.brand} · {editingProduct.module}</span>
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
                    step="1"
                    required
                    value={adjustment.quantity}
                    onChange={(event) =>
                      setAdjustment((current) => ({ ...current, quantity: Number(event.target.value) }))
                    }
                  />
                </label>
                <label>
                  Stock mínimo *
                  <input
                    type="number"
                    min="0"
                    step="1"
                    required
                    value={adjustment.minStock}
                    onChange={(event) =>
                      setAdjustment((current) => ({ ...current, minStock: Number(event.target.value) }))
                    }
                  />
                </label>
                <label>
                  Lote
                  <input
                    value={adjustment.batch}
                    onChange={(event) => setAdjustment((current) => ({ ...current, batch: event.target.value }))}
                    placeholder="Número de lote"
                  />
                </label>
                <label>
                  Fecha de vencimiento
                  <input
                    type="date"
                    value={adjustment.expiration}
                    onChange={(event) =>
                      setAdjustment((current) => ({ ...current, expiration: event.target.value }))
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
                <label htmlFor="inventory-adjustment-reason">Motivo de la corrección *</label>
                <div className={`inventory-select inventory-reason-select ${openDropdown === 'reason' ? 'is-open' : ''}`}>
                  <ClipboardList size={17} />
                  <button
                    type="button"
                    className="inventory-dropdown-trigger"
                    aria-expanded={openDropdown === 'reason'}
                    onClick={() => setOpenDropdown(openDropdown === 'reason' ? null : 'reason')}
                  >
                    <span>{adjustment.reason || 'Selecciona el motivo'}</span>
                    <ChevronDown size={16} />
                  </button>
                  {openDropdown === 'reason' && (
                    <div className="inventory-dropdown-options">
                      {adjustmentReasons.map((reason) => (
                        <button
                          type="button"
                          className={`inventory-dropdown-option ${adjustment.reason === reason ? 'selected' : ''}`}
                          key={reason}
                          onClick={() => {
                            setAdjustment((current) => ({ ...current, reason }))
                            setOpenDropdown(null)
                          }}
                        >
                          <span>{reason}</span>
                          {adjustment.reason === reason && <Check size={16} />}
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
                  onChange={(event) => setAdjustment((current) => ({ ...current, note: event.target.value }))}
                  placeholder="Describe qué se corrigió y por qué."
                />
                <small>{adjustment.note.length}/500 caracteres. Esta nota quedará registrada en el historial.</small>
              </label>

              <div className="inventory-editor-warning">
                <AlertTriangle size={17} />
                <span>
                  Al guardar, se actualizarán las existencias en el catálogo original y se registrará esta corrección en el historial.
                </span>
              </div>

              <div className="inventory-modal-actions">
                <button type="button" className="inventory-secondary-button" onClick={closeEditor}>
                  Cancelar
                </button>
                <button type="submit" className="inventory-primary-button">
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
