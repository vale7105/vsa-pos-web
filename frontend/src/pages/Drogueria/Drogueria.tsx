
import { useMemo, useRef, useState } from 'react'
import type { ChangeEvent, FormEvent, KeyboardEvent } from 'react'
import ExcelJS from 'exceljs'
import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import {
  Search, Plus, Pill, Package, AlertTriangle, PackageX, Barcode,
  Filter, Pencil, Trash2, X, Save, CalendarClock, Boxes,
  ChevronDown, ScanBarcode, Warehouse, RefreshCw, ImagePlus,
  Camera, LoaderCircle, CheckCircle2, FileSpreadsheet, FileDown, Upload,
} from 'lucide-react'
import { useSharedProducts } from '../../services/sharedProducts'
import './Drogueria.css'

type Product = {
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

type ProductForm = Omit<Product, 'id'>

type LookupStatus = 'idle' | 'loading' | 'found' | 'not-found' | 'error'

const categoryOptions = [
  'Medicamentos',
  'Vitaminas y suplementos',
  'Sistema digestivo',
  'Cuidado respiratorio',
  'Cuidado dermatológico',
  'Primeros auxilios',
  'Higiene y cuidado personal',
  'Productos infantiles',
  'Insumos y dispositivos médicos',
  'Sueros y rehidratación',
  'Salud femenina',
  'Otros productos farmacéuticos',
]

const laboratoryOptions = [
  'MK', 'Laprof', 'GlaxoSmithKline', 'Tecnoquímicas', 'Glofarma',
  'Ecar', 'América Generis', 'Abbott', 'Blaskov', 'Copharma',
  'Opala', 'Colmed', 'Preciciokaren', 'Ossa', 'Procat',
  'Electrolit', 'J&J', 'Expofarma', 'Naturquin', 'Baxter',
  'Genomma', 'Genfar', 'Laproff',
]

const initialProducts: Product[] = [
  {
    id: 1,
    name: 'Acetaminofén',
    laboratory: 'Genfar',
    barcode: '7701234567890',
    category: 'Medicamentos',
    presentation: 'Tabletas',
    concentration: '500 mg',
    batch: 'GEN-2026-01',
    purchasePrice: 1500,
    salePrice: 2500,
    stock: 45,
    minimumStock: 10,
    expiration: '2027-06-15',
    image: '',
  },
  {
    id: 2,
    name: 'Alcohol antiséptico',
    laboratory: 'MK',
    barcode: '7701234567891',
    category: 'Primeros auxilios',
    presentation: 'Frasco',
    concentration: '120 ml',
    batch: 'MK-2026-02',
    purchasePrice: 3500,
    salePrice: 5500,
    stock: 5,
    minimumStock: 10,
    expiration: '2027-03-20',
    image: '',
  },
  {
    id: 3,
    name: 'Vitamina C',
    laboratory: 'Tecnoquímicas',
    barcode: '7701234567892',
    category: 'Vitaminas y suplementos',
    presentation: 'Tabletas',
    concentration: '500 mg',
    batch: 'TQ-2026-03',
    purchasePrice: 4000,
    salePrice: 6500,
    stock: 0,
    minimumStock: 8,
    expiration: '2027-01-10',
    image: '',
  },
  {
    id: 4,
    name: 'Suero oral',
    laboratory: 'Electrolit',
    barcode: '7701234567893',
    category: 'Sueros y rehidratación',
    presentation: 'Frasco',
    concentration: '625 ml',
    batch: 'ELE-2026-04',
    purchasePrice: 2800,
    salePrice: 4500,
    stock: 24,
    minimumStock: 8,
    expiration: '2027-08-12',
    image: '',
  },
]

const emptyForm: ProductForm = {
  name: '',
  laboratory: '',
  barcode: '',
  category: 'Medicamentos',
  presentation: '',
  concentration: '',
  batch: '',
  purchasePrice: 0,
  salePrice: 0,
  stock: 0,
  minimumStock: 5,
  expiration: '',
  image: '',
}

const statusOptions = [
  'Todos los estados',
  'Disponible',
  'Stock bajo',
  'Agotado',
]

function formatCOP(value: number) {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(value)
}

function normalizeExcelHeader(value: unknown) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
}

function downloadFile(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
}

function formatDate(date: string) {
  if (!date) return 'Sin fecha'
  return new Date(`${date}T12:00:00`).toLocaleDateString('es-CO')
}

function getExpirationInfo(date: string) {
  if (!date) return { label: 'Sin fecha', className: 'no-date' }

  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const expirationDate = new Date(`${date}T00:00:00`)
  const difference = Math.ceil(
    (expirationDate.getTime() - today.getTime()) / 86400000,
  )

  if (Number.isNaN(difference)) {
    return { label: 'Fecha inválida', className: 'no-date' }
  }

  if (difference < 0) return { label: 'Vencido', className: 'expired' }
  if (difference <= 60) {
    return { label: 'Por vencer', className: 'near-expiry' }
  }

  return { label: 'Vigente', className: 'valid' }
}

function getStockInfo(product: Product) {
  if (product.stock === 0) {
    return { label: 'Agotado', className: 'empty' }
  }

  if (product.stock <= product.minimumStock) {
    return { label: 'Stock bajo', className: 'low' }
  }

  return { label: 'Disponible', className: 'available' }
}

function Drogueria() {
  const [products, setProducts] = useSharedProducts<Product>(
    'drogueria',
    initialProducts,
  )
  const [search, setSearch] = useState('')
  const [barcodeSearch, setBarcodeSearch] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('Todas')
  const [selectedStatus, setSelectedStatus] = useState('Todos los estados')

  const [showModal, setShowModal] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [form, setForm] = useState<ProductForm>(emptyForm)
  const [error, setError] = useState('')
  const [imageError, setImageError] = useState('')

  const [scannedProduct, setScannedProduct] = useState<Product | null>(null)
  const [scanMessage, setScanMessage] = useState('')
  const [scanType, setScanType] = useState<'found' | 'new' | ''>('')

  const [lookupStatus, setLookupStatus] = useState<LookupStatus>('idle')
  const [lookupMessage, setLookupMessage] = useState('')
  const importRef = useRef<HTMLInputElement>(null)
  const [fileMessage, setFileMessage] = useState('')
  const [fileMessageType, setFileMessageType] = useState<'success' | 'error' | ''>('')

  const categories = useMemo(
    () => ['Todas', ...categoryOptions],
    [],
  )

  const laboratories = useMemo(
    () => [
      ...new Set([
        ...laboratoryOptions,
        ...products.map((product) => product.laboratory).filter(Boolean),
      ]),
    ].sort(),
    [products],
  )

  const filteredProducts = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase()

    return products.filter((product) => {
      const matchesSearch = [
        product.name,
        product.laboratory,
        product.barcode,
        product.batch,
        product.presentation,
        product.concentration,
      ].some((value) => value.toLowerCase().includes(normalizedSearch))

      const matchesCategory =
        selectedCategory === 'Todas' ||
        product.category === selectedCategory

      const matchesStatus =
        selectedStatus === 'Todos los estados' ||
        getStockInfo(product).label === selectedStatus

      return matchesSearch && matchesCategory && matchesStatus
    })
  }, [products, search, selectedCategory, selectedStatus])

  const totalProducts = products.length
  const availableProducts = products.filter((product) => product.stock > 0).length
  const lowStock = products.filter(
    (product) => product.stock > 0 && product.stock <= product.minimumStock,
  ).length
  const outOfStock = products.filter((product) => product.stock === 0).length

  const expiringProducts = products.filter(
    (product) =>
      product.expiration &&
      getExpirationInfo(product.expiration).className === 'near-expiry',
  ).length

  function openCreateModal(barcode = '') {
    setEditingId(null)
    setForm({ ...emptyForm, barcode })
    setError('')
    setImageError('')
    setLookupStatus('idle')
    setLookupMessage('')
    setShowModal(true)
  }

  function openEditModal(product: Product) {
    setEditingId(product.id)
    setForm({
      name: product.name,
      laboratory: product.laboratory,
      barcode: product.barcode,
      category: product.category,
      presentation: product.presentation,
      concentration: product.concentration,
      batch: product.batch,
      purchasePrice: product.purchasePrice,
      salePrice: product.salePrice,
      stock: product.stock,
      minimumStock: product.minimumStock,
      expiration: product.expiration,
      image: product.image || '',
    })
    setError('')
    setImageError('')
    setLookupStatus('idle')
    setLookupMessage('')
    setShowModal(true)
  }

  function closeModal() {
    setShowModal(false)
    setEditingId(null)
    setForm(emptyForm)
    setError('')
    setImageError('')
    setLookupStatus('idle')
    setLookupMessage('')
  }

  function updateForm<K extends keyof ProductForm>(
    field: K,
    value: ProductForm[K],
  ) {
    setForm((previous) => ({ ...previous, [field]: value }))
  }

  function handleImageChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return

    if (!file.type.startsWith('image/')) {
      setImageError('Selecciona un archivo de imagen válido.')
      event.target.value = ''
      return
    }

    if (file.size > 5 * 1024 * 1024) {
      setImageError('La imagen no debe superar los 5 MB.')
      event.target.value = ''
      return
    }

    const reader = new FileReader()

    reader.onload = () => {
      if (typeof reader.result === 'string') {
        updateForm('image', reader.result)
        setImageError('')
      }
    }

    reader.onerror = () => {
      setImageError('No fue posible cargar la imagen. Inténtalo nuevamente.')
    }

    reader.readAsDataURL(file)
    event.target.value = ''
  }

  function clearImage() {
    updateForm('image', '')
    setImageError('')
  }

  function fillFormFromProduct(product: Product) {
    setEditingId(product.id)
    setForm({
      name: product.name,
      laboratory: product.laboratory,
      barcode: product.barcode,
      category: product.category,
      presentation: product.presentation,
      concentration: product.concentration,
      batch: product.batch,
      purchasePrice: product.purchasePrice,
      salePrice: product.salePrice,
      stock: product.stock,
      minimumStock: product.minimumStock,
      expiration: product.expiration,
      image: product.image || '',
    })
    setLookupStatus('found')
    setLookupMessage(
      'Este código ya está registrado. Se cargaron los datos del producto para que puedas revisarlos.',
    )
  }

  async function lookupBarcodeInForm(code: string) {
    const normalizedCode = code.trim()

    if (!normalizedCode) {
      setLookupStatus('idle')
      setLookupMessage('')
      return
    }

    const localProduct = products.find(
      (product) => product.barcode.trim() === normalizedCode,
    )

    if (localProduct) {
      fillFormFromProduct(localProduct)
      return
    }

    setLookupStatus('loading')
    setLookupMessage('Consultando información del código de barras...')

    /*
      Para consultar una fuente externa configura:
      VITE_BARCODE_LOOKUP_URL=https://tu-api.com/barcode

      La API debe recibir ?barcode=CODIGO y responder con:
      {
        "name": "Nombre",
        "laboratory": "Laboratorio",
        "category": "Medicamentos",
        "presentation": "Tabletas",
        "concentration": "500 mg",
        "image": "https://..."
      }

      Si no configuras esta variable, la búsqueda se realizará
      únicamente en los productos que ya están registrados localmente.
    */

    const lookupBaseUrl = (import.meta as any).env?.VITE_BARCODE_LOOKUP_URL as
      | string
      | undefined

    if (!lookupBaseUrl) {
      setLookupStatus('not-found')
      setLookupMessage(
        'El código no está registrado. Puedes completar los datos manualmente. Para consultar catálogos externos debes configurar el servicio de búsqueda de códigos de barras.',
      )
      return
    }

    try {
      const separator = lookupBaseUrl.includes('?') ? '&' : '?'
      const response = await fetch(
        `${lookupBaseUrl}${separator}barcode=${encodeURIComponent(normalizedCode)}`,
      )

      if (!response.ok) {
        throw new Error('No fue posible consultar el servicio.')
      }

      const result = await response.json()
      const data = result.product ?? result.data ?? result

      const productName = data.name ?? data.product_name ?? ''
      const laboratory = data.laboratory ?? data.brand ?? data.brands ?? ''
      const category = data.category ?? data.categories ?? ''
      const presentation = data.presentation ?? data.quantity ?? ''
      const concentration = data.concentration ?? ''
      const image = data.image ?? data.image_url ?? data.image_front_url ?? ''

      const hasData = Boolean(
        productName || laboratory || category || presentation || image,
      )

      if (!hasData) {
        setLookupStatus('not-found')
        setLookupMessage(
          'No encontramos información para este código. Completa los datos del producto manualmente.',
        )
        return
      }

      setForm((previous) => ({
        ...previous,
        name: previous.name || productName,
        laboratory: previous.laboratory || laboratory,
        category: categoryOptions.includes(category)
          ? category
          : previous.category,
        presentation: previous.presentation || presentation,
        concentration: previous.concentration || concentration,
        image: previous.image || image,
        barcode: normalizedCode,
      }))

      setLookupStatus('found')
      setLookupMessage(
        'Encontramos información del producto. Revisa los datos y completa los campos que falten.',
      )
    } catch {
      setLookupStatus('error')
      setLookupMessage(
        'No se pudo consultar la fuente externa. Puedes continuar completando el registro manualmente.',
      )
    }
  }

  function handleFormBarcodeKeyDown(
    event: KeyboardEvent<HTMLInputElement>,
  ) {
    if (event.key === 'Enter') {
      event.preventDefault()
      void lookupBarcodeInForm(form.barcode)
    }
  }

  function searchBarcode(code: string) {
    const normalizedCode = code.trim()

    if (!normalizedCode) {
      setScanMessage('Escanea o escribe un código de barras.')
      setScanType('')
      setScannedProduct(null)
      return
    }

    const foundProduct = products.find(
      (product) => product.barcode.trim() === normalizedCode,
    )

    setBarcodeSearch(normalizedCode)

    if (foundProduct) {
      setScannedProduct(foundProduct)
      setScanType('found')
      setScanMessage('Producto encontrado en el catálogo de Droguería.')
      setSearch('')
      setSelectedCategory('Todas')
      setSelectedStatus('Todos los estados')
    } else {
      setScannedProduct(null)
      setScanType('new')
      setScanMessage(
        'No existe una referencia con este código. Puedes registrar el producto.',
      )
    }
  }

  function handleBarcodeKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter') {
      event.preventDefault()
      searchBarcode(barcodeSearch)
    }
  }

  function registerScannedProduct() {
    openCreateModal(barcodeSearch.trim())
  }

  function clearScan() {
    setBarcodeSearch('')
    setScannedProduct(null)
    setScanMessage('')
    setScanType('')
  }

  function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!form.name.trim()) {
      setError('Escribe el nombre del producto.')
      return
    }

    if (!form.laboratory.trim()) {
      setError('Selecciona o escribe el laboratorio del producto.')
      return
    }

    if (!form.barcode.trim()) {
      setError('Ingresa el código de barras.')
      return
    }

    const duplicatedBarcode = products.some(
      (product) =>
        product.barcode.trim() === form.barcode.trim() &&
        product.id !== editingId,
    )

    if (duplicatedBarcode) {
      setError(
        'Este código ya está registrado. Busca el producto para actualizar sus datos.',
      )
      return
    }

    if (form.purchasePrice <= 0 || form.salePrice <= 0) {
      setError('Los precios deben ser mayores que cero.')
      return
    }

    if (
      form.stock < 0 ||
      form.minimumStock < 0 ||
      !Number.isInteger(form.stock) ||
      !Number.isInteger(form.minimumStock)
    ) {
      setError(
        'Las existencias y el stock mínimo deben ser números enteros válidos.',
      )
      return
    }

    if (form.salePrice < form.purchasePrice) {
      setError('El precio de venta no puede ser menor que el precio de compra.')
      return
    }

    const normalizedForm: ProductForm = {
      ...form,
      name: form.name.trim(),
      laboratory: form.laboratory.trim(),
      barcode: form.barcode.trim(),
      batch: form.batch.trim(),
    }

    if (editingId !== null) {
      setProducts((previous) =>
        previous.map((product) =>
          product.id === editingId
            ? { ...normalizedForm, id: editingId }
            : product,
        ),
      )
    } else {
      setProducts((previous) => [
        ...previous,
        { ...normalizedForm, id: Date.now() },
      ])
    }

    closeModal()
    clearScan()
  }

  function handleDelete(product: Product) {
    const confirmed = window.confirm(
      `¿Deseas eliminar "${product.name} - ${product.laboratory}"?`,
    )

    if (!confirmed) return

    setProducts((previous) =>
      previous.filter((item) => item.id !== product.id),
    )

    if (scannedProduct?.id === product.id) {
      clearScan()
    }
  }

  /*  1. EXPORTAR CATÁLOGO A EXCEL */
  async function exportExcel() {
    try {
      const workbook = new ExcelJS.Workbook()
      workbook.creator = 'VALERY POS'
      workbook.created = new Date()
      const sheet = workbook.addWorksheet('Droguería')
      sheet.columns = [
        { header: 'Código de barras', key: 'barcode', width: 22 },
        { header: 'Producto', key: 'name', width: 30 },
        { header: 'Laboratorio', key: 'laboratory', width: 24 },
        { header: 'Categoría', key: 'category', width: 28 },
        { header: 'Presentación', key: 'presentation', width: 20 },
        { header: 'Concentración', key: 'concentration', width: 18 },
        { header: 'Lote', key: 'batch', width: 20 },
        { header: 'Precio de compra', key: 'purchasePrice', width: 18 },
        { header: 'Precio de venta', key: 'salePrice', width: 18 },
        { header: 'Existencias', key: 'stock', width: 14 },
        { header: 'Stock mínimo', key: 'minimumStock', width: 14 },
        { header: 'Vencimiento', key: 'expiration', width: 16 },
        { header: 'Estado de stock', key: 'stockStatus', width: 18 },
        { header: 'Estado de vencimiento', key: 'expirationStatus', width: 22 },
      ]

      filteredProducts.forEach((product) => {
        sheet.addRow({
          ...product,
          stockStatus: getStockInfo(product).label,
          expirationStatus: getExpirationInfo(product.expiration).label,
        })
      })

      const header = sheet.getRow(1)
      header.height = 28
      header.eachCell((cell) => {
        cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 }
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF3978D5' } }
        cell.alignment = { vertical: 'middle', horizontal: 'center' }
      })
      sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: Math.max(sheet.rowCount, 1), column: 14 } }
      sheet.views = [{ state: 'frozen', ySplit: 1 }]
      sheet.getColumn('purchasePrice').numFmt = '"$"#,##0'
      sheet.getColumn('salePrice').numFmt = '"$"#,##0'

      const buffer = await workbook.xlsx.writeBuffer()
      downloadFile(
        new Blob([buffer as BlobPart], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
        `VALERY_POS_Drogueria_${new Date().toISOString().slice(0, 10)}.xlsx`,
      )
      setFileMessage('El catálogo de Droguería se exportó a Excel correctamente.')
      setFileMessageType('success')
    } catch (exportError) {
      console.error('Error al exportar Droguería a Excel:', exportError)
      setFileMessage('No fue posible generar el archivo Excel.')
      setFileMessageType('error')
    }
  }

  /*  2. EXPORTAR CATÁLOGO A PDF */
  function exportPdf() {
    try {
      const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
      doc.setFontSize(17)
      doc.text('VALERY POS', 14, 15)
      doc.setFontSize(12)
      doc.text('Catálogo de productos - Droguería', 14, 22)
      doc.setFontSize(9)
      doc.text(`Generado: ${new Date().toLocaleString('es-CO')} · Productos: ${filteredProducts.length}`, 14, 28)

      autoTable(doc, {
        startY: 34,
        head: [[ 'Código', 'Producto', 'Laboratorio', 'Categoría', 'Presentación', 'Concentración', 'Lote', 'Compra', 'Venta', 'Stock', 'Mínimo', 'Vencimiento', 'Estado' ]],
        body: filteredProducts.map((product) => [
          product.barcode,
          product.name,
          product.laboratory,
          product.category,
          product.presentation || '—',
          product.concentration || '—',
          product.batch || '—',
          formatCOP(product.purchasePrice),
          formatCOP(product.salePrice),
          String(product.stock),
          String(product.minimumStock),
          formatDate(product.expiration),
          getStockInfo(product).label,
        ]),
        styles: { fontSize: 7, cellPadding: 2 },
        headStyles: { fillColor: [57, 120, 213] },
        alternateRowStyles: { fillColor: [245, 248, 252] },
        margin: { left: 10, right: 10 },
      })

      const pageCount = doc.getNumberOfPages()
      for (let page = 1; page <= pageCount; page += 1) {
        doc.setPage(page)
        doc.setFontSize(8)
        doc.text(`Página ${page} de ${pageCount}`, doc.internal.pageSize.getWidth() - 30, doc.internal.pageSize.getHeight() - 7)
      }

      doc.save(`VALERY_POS_Drogueria_${new Date().toISOString().slice(0, 10)}.pdf`)
      setFileMessage('El reporte PDF de Droguería se generó correctamente.')
      setFileMessageType('success')
    } catch (exportError) {
      console.error('Error al exportar Droguería a PDF:', exportError)
      setFileMessage('No fue posible generar el reporte PDF.')
      setFileMessageType('error')
    }
  }

  /*  3. DESCARGAR PLANTILLA DE IMPORTACIÓN */
  async function downloadImportTemplate() {
    const workbook = new ExcelJS.Workbook()
    const sheet = workbook.addWorksheet('Productos Droguería')
    sheet.columns = [
      { header: 'Código de barras', key: 'barcode', width: 22 },
      { header: 'Producto', key: 'name', width: 30 },
      { header: 'Laboratorio', key: 'laboratory', width: 24 },
      { header: 'Categoría', key: 'category', width: 28 },
      { header: 'Presentación', key: 'presentation', width: 20 },
      { header: 'Concentración', key: 'concentration', width: 18 },
      { header: 'Lote', key: 'batch', width: 20 },
      { header: 'Precio de compra', key: 'purchasePrice', width: 18 },
      { header: 'Precio de venta', key: 'salePrice', width: 18 },
      { header: 'Existencias', key: 'stock', width: 14 },
      { header: 'Stock mínimo', key: 'minimumStock', width: 14 },
      { header: 'Vencimiento', key: 'expiration', width: 16 },
    ]
    sheet.addRow({
      barcode: '7700000000000', name: 'Ejemplo - eliminar esta fila', laboratory: 'Genfar',
      category: 'Medicamentos', presentation: 'Tabletas', concentration: '500 mg',
      batch: 'LOTE-EJEMPLO', purchasePrice: 1500, salePrice: 2500, stock: 20,
      minimumStock: 5, expiration: '2027-12-31',
    })
    sheet.getRow(1).eachCell((cell) => {
      cell.font = { bold: true, color: { argb: 'FFFFFFFF' } }
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF3978D5' } }
    })
    sheet.getRow(2).eachCell((cell) => { cell.font = { color: { argb: 'FF777777' }, italic: true } })
    const buffer = await workbook.xlsx.writeBuffer()
    downloadFile(
      new Blob([buffer as BlobPart], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
      'Plantilla_productos_Drogueria_VALERY_POS.xlsx',
    )
  }

  /*  4. IMPORTAR PRODUCTOS DESDE EXCEL */
  async function handleImportExcel(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    try {
      const workbook = new ExcelJS.Workbook()
      await workbook.xlsx.load(await file.arrayBuffer())
      const sheet = workbook.worksheets[0]
      if (!sheet || sheet.rowCount < 2) throw new Error('El archivo no contiene productos para importar.')

      const headers = new Map<string, number>()
      sheet.getRow(1).eachCell((cell, column) => headers.set(normalizeExcelHeader(cell.value), column))
      const column = (...names: string[]) => {
        for (const name of names) {
          const index = headers.get(normalizeExcelHeader(name))
          if (index) return index
        }
        return undefined
      }

      const columns = {
        barcode: column('Código de barras', 'barcode'),
        name: column('Producto', 'Nombre', 'name'),
        laboratory: column('Laboratorio', 'Marca', 'laboratory'),
        category: column('Categoría', 'category'),
        presentation: column('Presentación', 'presentation'),
        concentration: column('Concentración', 'concentration'),
        batch: column('Lote', 'batch'),
        purchasePrice: column('Precio de compra', 'purchasePrice'),
        salePrice: column('Precio de venta', 'salePrice'),
        stock: column('Existencias', 'Stock', 'stock'),
        minimumStock: column('Stock mínimo', 'minimumStock'),
        expiration: column('Vencimiento', 'Fecha de vencimiento', 'expiration'),
      }

      const required = ['barcode', 'name', 'laboratory', 'category', 'purchasePrice', 'salePrice', 'stock'] as const
      const missing = required.filter((key) => !columns[key])
      if (missing.length) {
        throw new Error('Faltan columnas obligatorias: Código de barras, Producto, Laboratorio, Categoría, Precio de compra, Precio de venta y Existencias.')
      }

      const imported: Product[] = []
      const errors: string[] = []
      const seen = new Set<string>()
      const readText = (row: { getCell: (column: number) => { text: string } }, index?: number) => index ? String(row.getCell(index).text ?? '').trim() : ''
      const readNumber = (row: { getCell: (column: number) => { value: unknown } }, index?: number) => index ? Number(row.getCell(index).value ?? 0) : 0

      for (let rowNumber = 2; rowNumber <= sheet.rowCount; rowNumber += 1) {
        const row = sheet.getRow(rowNumber)
        const barcode = readText(row, columns.barcode)
        const name = readText(row, columns.name)
        if (!barcode && !name) continue
        const laboratory = readText(row, columns.laboratory)
        const category = readText(row, columns.category)
        const purchasePrice = readNumber(row, columns.purchasePrice)
        const salePrice = readNumber(row, columns.salePrice)
        const stock = readNumber(row, columns.stock)
        const minimumStock = columns.minimumStock ? readNumber(row, columns.minimumStock) : 5
        const duplicate = products.some((product) => product.barcode.trim() === barcode) || seen.has(barcode)

        if (!barcode || !name || !laboratory || !category) {
          errors.push(`Fila ${rowNumber}: faltan código, producto, laboratorio o categoría.`)
          continue
        }
        if (duplicate) {
          errors.push(`Fila ${rowNumber}: el código ${barcode} ya existe; se omitió para evitar duplicados.`)
          continue
        }
        if (![purchasePrice, salePrice, stock, minimumStock].every(Number.isFinite) || purchasePrice <= 0 || salePrice <= 0 || stock < 0 || minimumStock < 0 || !Number.isInteger(stock) || !Number.isInteger(minimumStock)) {
          errors.push(`Fila ${rowNumber}: revisa precios y existencias; deben ser valores válidos y las cantidades enteros no negativos.`)
          continue
        }
        if (salePrice < purchasePrice) {
          errors.push(`Fila ${rowNumber}: el precio de venta no puede ser menor al precio de compra.`)
          continue
        }

        let expiration = readText(row, columns.expiration)
        if (columns.expiration) {
          const rawDate = row.getCell(columns.expiration).value
          if (rawDate instanceof Date) expiration = rawDate.toISOString().slice(0, 10)
          else if (/^\d{2}\/\d{2}\/\d{4}$/.test(expiration)) {
            const [day, month, year] = expiration.split('/')
            expiration = `${year}-${month}-${day}`
          }
        }

        seen.add(barcode)
        imported.push({
          id: Date.now() + rowNumber,
          barcode,
          name,
          laboratory,
          category,
          presentation: readText(row, columns.presentation),
          concentration: readText(row, columns.concentration),
          batch: readText(row, columns.batch),
          purchasePrice,
          salePrice,
          stock,
          minimumStock,
          expiration,
          image: '',
        })
      }

      if (imported.length) setProducts((current) => [...current, ...imported])
      const summary = `Se importaron ${imported.length} producto(s).`
      const errorSummary = errors.length ? ` Se omitieron ${errors.length} fila(s): ${errors.slice(0, 3).join(' ')}` : ''
      setFileMessage(`${summary}${errorSummary}`)
      setFileMessageType(errors.length ? 'error' : 'success')
    } catch (importError) {
      console.error('Error al importar productos de Droguería:', importError)
      setFileMessage(importError instanceof Error ? importError.message : 'No fue posible leer el archivo Excel.')
      setFileMessageType('error')
    }
  }

  return (
    <main className="pharmacy-page">
      <header className="pharmacy-header">
        <div className="pharmacy-title">
          <div className="pharmacy-title-icon">
            <Pill size={28} />
          </div>
          <div>
            <h1>Droguería</h1>
            <p>Administración y control de productos farmacéuticos</p>
          </div>
        </div>

        <button
          className="pharmacy-add-button"
          type="button"
          onClick={() => openCreateModal()}
        >
          <Plus size={19} />
          Registrar producto
        </button>
      </header>

      <section className="pharmacy-stats">
        <article className="pharmacy-stat-card">
          <div className="pharmacy-stat-icon purple"><Package size={23} /></div>
          <div><span>Total de productos</span><strong>{totalProducts}</strong></div>
        </article>

        <article className="pharmacy-stat-card">
          <div className="pharmacy-stat-icon green"><Pill size={23} /></div>
          <div><span>Productos disponibles</span><strong>{availableProducts}</strong></div>
        </article>

        <article className="pharmacy-stat-card">
          <div className="pharmacy-stat-icon orange"><AlertTriangle size={23} /></div>
          <div><span>Stock bajo</span><strong>{lowStock}</strong></div>
        </article>

        <article className="pharmacy-stat-card">
          <div className="pharmacy-stat-icon red"><PackageX size={23} /></div>
          <div><span>Agotados</span><strong>{outOfStock}</strong></div>
        </article>

        <article className="pharmacy-stat-card">
          <div className="pharmacy-stat-icon blue"><CalendarClock size={23} /></div>
          <div><span>Por vencer (60 días)</span><strong>{expiringProducts}</strong></div>
        </article>
      </section>

      <section className="pharmacy-scan-section">
        <div className="pharmacy-scan-heading">
          <div className="pharmacy-scan-icon"><ScanBarcode size={23} /></div>
          <div>
            <h2>Consultar producto por código de barras</h2>
            <p>Escanea el producto para consultar su información y existencias.</p>
          </div>
        </div>

        <div className="pharmacy-scan-controls">
          <div className="pharmacy-scan-input">
            <Barcode size={21} />
            <input
              type="text"
              value={barcodeSearch}
              placeholder="Escanea o escribe el código de barras..."
              onChange={(event) => setBarcodeSearch(event.target.value)}
              onKeyDown={handleBarcodeKeyDown}
              autoComplete="off"
            />
          </div>

          <button
            type="button"
            className="pharmacy-scan-button"
            onClick={() => searchBarcode(barcodeSearch)}
          >
            <Search size={18} /> Consultar
          </button>

          <button
            type="button"
            className="pharmacy-scan-clear"
            onClick={clearScan}
            title="Limpiar consulta"
          >
            <X size={18} />
          </button>
        </div>

        {scanMessage && (
          <div className={`pharmacy-scan-result ${scanType}`}>
            <div className="pharmacy-scan-result-message">
              {scanType === 'found' ? <Package size={20} /> : <AlertTriangle size={20} />}
              <span>{scanMessage}</span>
            </div>

            {scannedProduct && (
              <div className="pharmacy-found-product">
                <div className="pharmacy-found-image">
                  {scannedProduct.image ? (
                    <img src={scannedProduct.image} alt={scannedProduct.name} />
                  ) : (
                    <Pill size={28} />
                  )}
                </div>

                <div className="pharmacy-found-product-info">
                  <strong>{scannedProduct.name}</strong>
                  <span>
                    {scannedProduct.laboratory} · {scannedProduct.presentation}
                    {scannedProduct.concentration ? ` · ${scannedProduct.concentration}` : ''}
                  </span>
                  <small>
                    Código: {scannedProduct.barcode} · Lote: {scannedProduct.batch || 'No registrado'}
                  </small>
                </div>

                <div className="pharmacy-found-stock">
                  <span>Existencias registradas</span>
                  <strong>{scannedProduct.stock} unidades</strong>
                  <small>
                    {scannedProduct.stock === 0
                      ? 'Sin unidades disponibles'
                      : `Stock mínimo: ${scannedProduct.minimumStock}`}
                  </small>
                </div>

                <div className="pharmacy-found-expiration">
                  <span>Vencimiento</span>
                  <strong>{formatDate(scannedProduct.expiration)}</strong>
                  <small className={`pharmacy-expiration-status ${getExpirationInfo(scannedProduct.expiration).className}`}>
                    {getExpirationInfo(scannedProduct.expiration).label}
                  </small>
                </div>

                <button
                  type="button"
                  className="pharmacy-update-stock-button"
                  onClick={() => openEditModal(scannedProduct)}
                >
                  <RefreshCw size={16} /> Actualizar producto
                </button>
              </div>
            )}

            {scanType === 'new' && (
              <div className="pharmacy-new-product-action">
                <span>El código quedó listo para utilizarlo en el formulario.</span>
                <button type="button" onClick={registerScannedProduct}>
                  <Plus size={17} /> Registrar este producto
                </button>
              </div>
            )}
          </div>
        )}
      </section>

      <section className="pharmacy-catalog">
        <div className="pharmacy-catalog-heading">
          <div>
            <h2>Catálogo de productos</h2>
            <p>Consulta y administra los productos de la droguería</p>
          </div>
          <span className="pharmacy-product-count">{filteredProducts.length} productos</span>
        </div>

        <div className="pharmacy-toolbar">
          <div className="pharmacy-search">
            <Search size={19} />
            <input
              type="text"
              placeholder="Buscar por producto, laboratorio, código o lote..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            <Barcode size={19} />
          </div>

          <label className="pharmacy-select-wrapper">
            <Pill size={18} />
            <select
              value={selectedCategory}
              onChange={(event) => setSelectedCategory(event.target.value)}
              aria-label="Filtrar por categoría"
            >
              {categories.map((category) => <option key={category} value={category}>{category}</option>)}
            </select>
            <ChevronDown size={16} className="pharmacy-select-arrow" />
          </label>

          <label className="pharmacy-select-wrapper pharmacy-status-select">
            <Filter size={18} />
            <select
              value={selectedStatus}
              onChange={(event) => setSelectedStatus(event.target.value)}
              aria-label="Filtrar por estado"
            >
              {statusOptions.map((status) => <option key={status} value={status}>{status}</option>)}
            </select>
            <ChevronDown size={16} className="pharmacy-select-arrow" />
          </label>
        </div>

        <div className="pharmacy-export-toolbar">
          <div className="pharmacy-export-actions">
            <button type="button" className="pharmacy-export-button" onClick={() => void exportExcel()}>
              <FileSpreadsheet size={17} /> Exportar Excel
            </button>
            <button type="button" className="pharmacy-export-button" onClick={exportPdf}>
              <FileDown size={17} /> Exportar PDF
            </button>
            <button type="button" className="pharmacy-export-button" onClick={() => importRef.current?.click()}>
              <Upload size={17} /> Importar Excel
            </button>
            <button type="button" className="pharmacy-export-button pharmacy-template-button" onClick={() => void downloadImportTemplate()}>
              <FileSpreadsheet size={17} /> Descargar plantilla
            </button>
            <input ref={importRef} type="file" accept=".xlsx" hidden onChange={handleImportExcel} />
          </div>
          {fileMessage && (
            <div className={`pharmacy-file-message ${fileMessageType}`} role="status">
              <span>{fileMessage}</span>
              <button type="button" aria-label="Cerrar mensaje" onClick={() => { setFileMessage(''); setFileMessageType('') }}>
                <X size={15} />
              </button>
            </div>
          )}
        </div>

        <div className="pharmacy-table-container">
          <table className="pharmacy-table">
            <thead>
              <tr>
                <th>Foto</th>
                <th>Producto</th>
                <th>Laboratorio</th>
                <th>Código de barras</th>
                <th>Categoría</th>
                <th>Presentación</th>
                <th>Concentración</th>
                <th>Lote</th>
                <th>Precio compra</th>
                <th>Precio venta</th>
                <th>Existencias</th>
                <th>Fecha de vencimiento</th>
                <th>Estado de vencimiento</th>
                <th>Estado de stock</th>
                <th>Acciones</th>
              </tr>
            </thead>

            <tbody>
              {filteredProducts.map((product) => {
                const stockInfo = getStockInfo(product)
                const expirationInfo = getExpirationInfo(product.expiration)

                return (
                  <tr key={product.id}>
                    <td>
                      <div className="pharmacy-table-image">
                        {product.image ? (
                          <img src={product.image} alt={product.name} />
                        ) : (
                          <Pill size={19} />
                        )}
                      </div>
                    </td>
                    <td className="pharmacy-product-name">{product.name}</td>
                    <td><span className="pharmacy-laboratory">{product.laboratory}</span></td>
                    <td>{product.barcode}</td>
                    <td>{product.category}</td>
                    <td>{product.presentation || '—'}</td>
                    <td>{product.concentration || '—'}</td>
                    <td>{product.batch || '—'}</td>
                    <td>{formatCOP(product.purchasePrice)}</td>
                    <td>{formatCOP(product.salePrice)}</td>
                    <td><span className="pharmacy-stock-value">{product.stock} unidades</span></td>
                    <td><span className="pharmacy-expiration-date">{formatDate(product.expiration)}</span></td>
                    <td><span className={`pharmacy-expiration-status ${expirationInfo.className}`}>{expirationInfo.label}</span></td>
                    <td><span className={`pharmacy-product-status ${stockInfo.className}`}>{stockInfo.label}</span></td>
                    <td>
                      <div className="pharmacy-actions">
                        <button
                          type="button"
                          className="pharmacy-action-button edit"
                          title="Editar producto"
                          aria-label={`Editar ${product.name}`}
                          onClick={() => openEditModal(product)}
                        >
                          <Pencil size={16} />
                        </button>
                        <button
                          type="button"
                          className="pharmacy-action-button delete"
                          title="Eliminar producto"
                          aria-label={`Eliminar ${product.name}`}
                          onClick={() => handleDelete(product)}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}

              {filteredProducts.length === 0 && (
                <tr>
                  <td colSpan={15} className="pharmacy-empty">
                    <Boxes size={28} />
                    <strong>No se encontraron productos</strong>
                    <span>Prueba con otro nombre, laboratorio, código, lote, categoría o estado.</span>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {showModal && (
        <div
          className="pharmacy-modal-overlay"
          onClick={(event) => {
            if (event.target === event.currentTarget) closeModal()
          }}
        >
          <section
            className="pharmacy-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="pharmacy-modal-title"
          >
            <div className="pharmacy-modal-header">
              <div>
                <span className="pharmacy-modal-eyebrow">CATÁLOGO DE DROGUERÍA</span>
                <h2 id="pharmacy-modal-title">
                  {editingId !== null ? 'Actualizar producto' : 'Registrar producto'}
                </h2>
                <p>Completa o actualiza la información del producto farmacéutico.</p>
              </div>

              <button
                type="button"
                className="pharmacy-modal-close"
                onClick={closeModal}
                aria-label="Cerrar ventana"
              >
                <X size={21} />
              </button>
            </div>

            <form className="pharmacy-form" onSubmit={handleSave}>
              <div className="pharmacy-form-section">
                <h3>Fotografía del producto</h3>

                <div className="pharmacy-image-upload">
                  <div className="pharmacy-image-preview">
                    {form.image ? (
                      <img src={form.image} alt="Vista previa del producto" />
                    ) : (
                      <div className="pharmacy-image-placeholder">
                        <Camera size={34} />
                        <span>Sin fotografía</span>
                      </div>
                    )}
                  </div>

                  <div className="pharmacy-image-actions">
                    <label className="pharmacy-image-select-button">
                      <ImagePlus size={17} />
                      {form.image ? 'Cambiar fotografía' : 'Seleccionar fotografía'}
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleImageChange}
                        hidden
                      />
                    </label>

                    {form.image && (
                      <button
                        type="button"
                        className="pharmacy-image-remove-button"
                        onClick={clearImage}
                      >
                        <Trash2 size={16} /> Quitar fotografía
                      </button>
                    )}

                    <small>Formatos de imagen compatibles. Tamaño máximo: 5 MB.</small>
                    {imageError && <span className="pharmacy-image-error">{imageError}</span>}
                  </div>
                </div>
              </div>

              <div className="pharmacy-form-section">
                <h3>Identificación del producto</h3>

                <div className="pharmacy-form-grid">
                  <label className="pharmacy-field pharmacy-field-full">
                    <span>Nombre del producto *</span>
                    <input
                      type="text"
                      value={form.name}
                      placeholder="Ej. Acetaminofén"
                      onChange={(event) => updateForm('name', event.target.value)}
                      required
                    />
                  </label>

                  <label className="pharmacy-field">
                    <span>Laboratorio o marca *</span>
                    <input
                      type="text"
                      list="pharmacy-laboratories"
                      value={form.laboratory}
                      placeholder="Selecciona o escribe un laboratorio"
                      onChange={(event) => updateForm('laboratory', event.target.value)}
                      required
                    />
                    <datalist id="pharmacy-laboratories">
                      {laboratories.map((laboratory) => <option key={laboratory} value={laboratory} />)}
                    </datalist>
                  </label>

                  <label className="pharmacy-field">
                    <span>Categoría *</span>
                    <select
                      value={form.category}
                      onChange={(event) => updateForm('category', event.target.value)}
                      required
                    >
                      {categoryOptions.map((category) => <option key={category} value={category}>{category}</option>)}
                    </select>
                  </label>

                  <label className="pharmacy-field pharmacy-field-full">
                    <span>Código de barras *</span>
                    <div className="pharmacy-form-barcode">
                      <Barcode size={19} />
                      <input
                        type="text"
                        value={form.barcode}
                        placeholder="Escribe o escanea el código y presiona Enter"
                        onChange={(event) => {
                          updateForm('barcode', event.target.value)
                          setLookupStatus('idle')
                          setLookupMessage('')
                        }}
                        onBlur={() => {
                          if (form.barcode.trim()) {
                            void lookupBarcodeInForm(form.barcode)
                          }
                        }}
                        onKeyDown={handleFormBarcodeKeyDown}
                        required
                        autoComplete="off"
                      />
                      <button
                        type="button"
                        title="Buscar código"
                        onClick={() => void lookupBarcodeInForm(form.barcode)}
                        disabled={!form.barcode.trim() || lookupStatus === 'loading'}
                      >
                        {lookupStatus === 'loading'
                          ? <LoaderCircle size={18} className="pharmacy-spin" />
                          : <Search size={18} />}
                      </button>
                    </div>

                    {lookupMessage && (
                      <small className={`pharmacy-lookup-message ${lookupStatus}`}>
                        {lookupStatus === 'loading' && <LoaderCircle size={14} className="pharmacy-spin" />}
                        {lookupStatus === 'found' && <CheckCircle2 size={14} />}
                        {lookupStatus === 'not-found' && <AlertTriangle size={14} />}
                        {lookupStatus === 'error' && <AlertTriangle size={14} />}
                        {lookupMessage}
                      </small>
                    )}
                  </label>

                  <label className="pharmacy-field">
                    <span>Presentación</span>
                    <input
                      type="text"
                      value={form.presentation}
                      placeholder="Ej. Tabletas, jarabe, cápsulas"
                      onChange={(event) => updateForm('presentation', event.target.value)}
                    />
                  </label>

                  <label className="pharmacy-field">
                    <span>Concentración</span>
                    <input
                      type="text"
                      value={form.concentration}
                      placeholder="Ej. 500 mg, 100 mg/5 ml"
                      onChange={(event) => updateForm('concentration', event.target.value)}
                    />
                  </label>

                  <label className="pharmacy-field pharmacy-field-full">
                    <span>Número de lote</span>
                    <input
                      type="text"
                      value={form.batch}
                      placeholder="Ej. LOT-2026-001"
                      onChange={(event) => updateForm('batch', event.target.value)}
                    />
                  </label>
                </div>
              </div>

              <div className="pharmacy-form-section">
                <h3>Precios y existencias</h3>

                {editingId !== null && (
                  <div className="pharmacy-edit-stock-notice">
                    <Warehouse size={18} />
                    <span>
                      Estás actualizando una referencia existente. Verifica las existencias antes de guardar.
                    </span>
                  </div>
                )}

                <div className="pharmacy-form-grid">
                  <label className="pharmacy-field">
                    <span>Precio de compra *</span>
                    <input
                      type="number"
                      min="1"
                      step="1"
                      value={form.purchasePrice || ''}
                      placeholder="0"
                      onChange={(event) => updateForm('purchasePrice', Number(event.target.value))}
                      required
                    />
                  </label>

                  <label className="pharmacy-field">
                    <span>Precio de venta *</span>
                    <input
                      type="number"
                      min="1"
                      step="1"
                      value={form.salePrice || ''}
                      placeholder="0"
                      onChange={(event) => updateForm('salePrice', Number(event.target.value))}
                      required
                    />
                  </label>

                  <label className="pharmacy-field">
                    <span>Existencias actuales *</span>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={form.stock}
                      onChange={(event) => updateForm('stock', Number(event.target.value))}
                      required
                    />
                    <small>Registra la cantidad total que tienes físicamente.</small>
                  </label>

                  <label className="pharmacy-field">
                    <span>Stock mínimo *</span>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={form.minimumStock}
                      onChange={(event) => updateForm('minimumStock', Number(event.target.value))}
                      required
                    />
                  </label>

                  <label className="pharmacy-field pharmacy-field-full">
                    <span>Fecha de vencimiento</span>
                    <input
                      type="date"
                      value={form.expiration}
                      onChange={(event) => updateForm('expiration', event.target.value)}
                    />
                    <small>Déjala vacía si el producto no requiere control de vencimiento.</small>
                  </label>
                </div>
              </div>

              {error && (
                <div className="pharmacy-form-error">
                  <AlertTriangle size={17} /> {error}
                </div>
              )}

              <div className="pharmacy-modal-footer">
                <button type="button" className="pharmacy-cancel-button" onClick={closeModal}>
                  Cancelar
                </button>
                <button type="submit" className="pharmacy-save-button">
                  <Save size={17} />
                  {editingId !== null ? 'Guardar cambios' : 'Registrar producto'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </main>
  )
}

export default Drogueria
