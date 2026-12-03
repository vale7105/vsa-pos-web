
import { useMemo, useRef, useState } from 'react'
import type { ChangeEvent, FormEvent, KeyboardEvent } from 'react'
import ExcelJS from 'exceljs'
import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import {
  Search,
  Plus,
  Pencil,
  Trash2,
  X,
  ScanBarcode,
  Package,
  AlertTriangle,
  CalendarDays,
  Sparkles,
  RefreshCw,
  Filter,
  Tag,
  Boxes,
  ImagePlus,
  FileSpreadsheet,
  FileDown,
  Upload,
  Download,
} from 'lucide-react'
import './Cosmeticos.css'

type Product = {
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

type ProductForm = Omit<Product, 'id'>

const CATEGORIES = [
  'Maquillaje',
  'Cuidado capilar',
  'Tintes',
  'Cuidado facial',
  'Accesorios para cabello',
  'Uñas y manicure',
  'Pedicure y cuidado de pies',
  'Herramientas y accesorios de belleza',
]

const INITIAL_BRANDS = [
  'Nailen', 'Vogue', 'Bardot', 'Samy', 'Piel Armiño',
  'Nasura', 'Belia', 'Miracle', 'Akarelia', 'Headybeauty',
  'Paulis', 'Kakaziyan', 'Nude', 'Ponds', 'Kiss Beauty',
  "L'Mar", 'Happy Secrets', 'Lissia', 'Recamier',
  'Leche Pal Pelo', 'Lehit', 'Kuul', 'Mye', 'Fresh',
  'Duvyclass', 'Prokpil', 'Natur Vital', 'Dromatic',
  'Color-1', 'Wildlife', 'Rolda', 'Karité', 'Maxibelth',
  'Dúo Profesional', 'Coloriss', 'Igora', 'Marylim',
  'Mayo Mi', 'Naissant Vitaher', 'Exotic', 'Fashion',
  'Bresia', 'Dannys', 'Makao', 'Megagrowt', 'Skala',
  'Alma de Romero', 'Milagros', 'Palette', 'Kbell',
  'Tío Nacho', 'Dove', 'Esika', 'Yanbal', 'Fawy',
  'Rocío de Oro', 'M&E', 'Lovuche', 'Sonia Vega',
  'Nikols', 'Vanity', 'Bioaqua', 'Bachué', 'Gel Ego',
  'María Salomé', 'Herbacol', 'Nativa', 'Herbal Beauty',
  'Mundial', 'Merheje', 'Solystick', 'Nefer',
  'Masglo',
]

const EMPTY_FORM: ProductForm = {
  name: '',
  type: '',
  brand: '',
  barcode: '',
  category: CATEGORIES[0],
  presentation: '',
  variant: '',
  batch: '',
  purchasePrice: 0,
  salePrice: 0,
  stock: 0,
  minimumStock: 5,
  expiration: '',
  image: '',
}

const INITIAL_PRODUCTS: Product[] = [
  {
    id: 1,
    name: 'Polvo compacto',
    type: 'Polvo facial',
    brand: 'Vogue',
    barcode: '7702113010012',
    category: 'Maquillaje',
    presentation: 'Unidad',
    variant: 'Tono natural',
    batch: 'VOG-001',
    purchasePrice: 12000,
    salePrice: 18000,
    stock: 14,
    minimumStock: 5,
    expiration: '',
    image: '',
  },
  {
    id: 2,
    name: 'Shampoo hidratante',
    type: 'Shampoo',
    brand: "L'Mar",
    barcode: '7702113010013',
    category: 'Cuidado capilar',
    presentation: 'Frasco 400 ml',
    variant: 'Hidratación',
    batch: 'LM-024',
    purchasePrice: 15000,
    salePrice: 22000,
    stock: 3,
    minimumStock: 5,
    expiration: '2027-08-15',
    image: '',
  },
  {
    id: 3,
    name: 'Esmalte tradicional',
    type: 'Esmalte',
    brand: 'Masglo',
    barcode: '7702113010014',
    category: 'Uñas y manicure',
    presentation: 'Frasco 13.5 ml',
    variant: 'Rojo',
    batch: 'MG-008',
    purchasePrice: 6500,
    salePrice: 10000,
    stock: 0,
    minimumStock: 4,
    expiration: '',
    image: '',
  },
]

const normalizeHeader = (value: unknown) =>
  String(value ?? '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '')

const downloadBlob = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
}

const formatDate = (value: string) => {
  if (!value) return 'No aplica'
  const date = new Date(`${value}T00:00:00`)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString('es-CO')
}

const formatCOP = (value: number) =>
  new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(value || 0)

const getStockStatus = (product: Product) => {
  if (product.stock <= 0) {
    return { label: 'Agotado', className: 'cosmetics-status-out' }
  }
  if (product.stock <= product.minimumStock) {
    return { label: 'Stock bajo', className: 'cosmetics-status-low' }
  }
  return { label: 'Disponible', className: 'cosmetics-status-ok' }
}

const getExpirationStatus = (expiration: string) => {
  if (!expiration) {
    return { label: 'No aplica', className: 'cosmetics-expiration-none' }
  }

  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const date = new Date(`${expiration}T00:00:00`)
  if (Number.isNaN(date.getTime())) {
    return { label: 'Fecha inválida', className: 'cosmetics-expiration-expired' }
  }

  const days = Math.ceil((date.getTime() - today.getTime()) / 86400000)

  if (days < 0) {
    return { label: 'Vencido', className: 'cosmetics-expiration-expired' }
  }
  if (days <= 60) {
    return { label: 'Por vencer', className: 'cosmetics-expiration-warning' }
  }
  return { label: 'Vigente', className: 'cosmetics-expiration-valid' }
}

export default function Cosmeticos() {
  const [products, setProducts] = useState<Product[]>(INITIAL_PRODUCTS)
  const [brands, setBrands] = useState<string[]>(INITIAL_BRANDS)
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('Todas')
  const [statusFilter, setStatusFilter] = useState('Todos')
  const [barcode, setBarcode] = useState('')
  const [barcodeMessage, setBarcodeMessage] = useState('')
  const [barcodeProduct, setBarcodeProduct] = useState<Product | null>(null)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [form, setForm] = useState<ProductForm>(EMPTY_FORM)
  const [formError, setFormError] = useState('')
  const [formMessage, setFormMessage] = useState('')
  const [newBrand, setNewBrand] = useState('')
  const [showBrandInput, setShowBrandInput] = useState(false)
  const [isLookingUpBarcode, setIsLookingUpBarcode] = useState(false)
  const importRef = useRef<HTMLInputElement>(null)
  const [fileMessage, setFileMessage] = useState('')
  const [fileMessageType, setFileMessageType] = useState<'success' | 'error' | ''>('')

  const filteredProducts = useMemo(() => {
    const term = search.trim().toLowerCase()

    return products.filter((product) => {
      const matchesSearch =
        !term ||
        product.name.toLowerCase().includes(term) ||
        product.brand.toLowerCase().includes(term) ||
        product.type.toLowerCase().includes(term) ||
        product.barcode.toLowerCase().includes(term) ||
        product.category.toLowerCase().includes(term) ||
        product.variant.toLowerCase().includes(term)

      const matchesCategory =
        categoryFilter === 'Todas' || product.category === categoryFilter

      const stock = getStockStatus(product)
      const expiration = getExpirationStatus(product.expiration)

      const matchesStatus =
        statusFilter === 'Todos' ||
        (statusFilter === 'Disponible' && stock.label === 'Disponible') ||
        (statusFilter === 'Stock bajo' && stock.label === 'Stock bajo') ||
        (statusFilter === 'Agotado' && stock.label === 'Agotado') ||
        (statusFilter === 'Por vencer' && expiration.label === 'Por vencer') ||
        (statusFilter === 'Vencido' && expiration.label === 'Vencido')

      return matchesSearch && matchesCategory && matchesStatus
    })
  }, [products, search, categoryFilter, statusFilter])

  const totalUnits = products.reduce((sum, product) => sum + product.stock, 0)
  const lowStockCount = products.filter(
    (product) => product.stock > 0 && product.stock <= product.minimumStock,
  ).length
  const outOfStockCount = products.filter((product) => product.stock <= 0).length
  const expiringCount = products.filter((product) => {
    const status = getExpirationStatus(product.expiration)
    return status.label === 'Por vencer' || status.label === 'Vencido'
  }).length

  const openNewProduct = () => {
    setEditingId(null)
    setForm({ ...EMPTY_FORM })
    setFormError('')
    setFormMessage('')
    setNewBrand('')
    setShowBrandInput(false)
    setIsModalOpen(true)
  }

  const openEditProduct = (product: Product) => {
    const { id, ...productForm } = product
    setEditingId(id)
    setForm({ ...productForm })
    setFormError('')
    setFormMessage('')
    setNewBrand('')
    setShowBrandInput(false)
    setIsModalOpen(true)
  }

  const closeModal = () => {
    setIsModalOpen(false)
    setEditingId(null)
    setForm({ ...EMPTY_FORM })
    setFormError('')
    setFormMessage('')
    setNewBrand('')
    setShowBrandInput(false)
    setIsLookingUpBarcode(false)
  }

  const updateForm = (field: keyof ProductForm, value: string | number) => {
    setForm((current) => ({ ...current, [field]: value }))
    setFormError('')
  }

  const handleAddBrand = () => {
    const brand = newBrand.trim()
    if (!brand) return

    const existing = brands.find(
      (item) => item.toLowerCase() === brand.toLowerCase(),
    )

    if (existing) {
      updateForm('brand', existing)
    } else {
      setBrands((current) => [...current, brand].sort((a, b) => a.localeCompare(b)))
      updateForm('brand', brand)
    }

    setNewBrand('')
    setShowBrandInput(false)
  }

  // La fotografía se conserva como Data URL en el estado del navegador.
  const handleImageChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    if (!file.type.startsWith('image/')) {
      setFormError('Selecciona un archivo de imagen válido.')
      event.target.value = ''
      return
    }

    if (file.size > 5 * 1024 * 1024) {
      setFormError('La imagen no puede superar los 5 MB.')
      event.target.value = ''
      return
    }

    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        updateForm('image', reader.result)
      }
    }
    reader.onerror = () => setFormError('No fue posible cargar la imagen.')
    reader.readAsDataURL(file)
    event.target.value = ''
  }

  // Primero busca en el catálogo local. Si no existe, consulta un endpoint
  // externo opcional configurado por el equipo de backend.
  const lookupProductBarcode = async (rawCode: string) => {
    const code = rawCode.trim()
    if (!code) return

    const existing = products.find(
      (product) => product.barcode.trim() === code,
    )

    if (existing) {
      const { id, ...existingForm } = existing
      setEditingId(id)
      setForm(existingForm)
      setFormMessage(
        'Este código ya está registrado. Se cargaron los datos del producto para actualizarlo; no se creará un duplicado.',
      )
      setFormError('')
      return
    }

    setEditingId(null)
    setForm((current) => ({ ...EMPTY_FORM, ...current, barcode: code }))
    setFormMessage('Código no registrado en el catálogo. Buscando datos disponibles...')
    setFormError('')

    const endpoint = (import.meta as any).env?.VITE_BARCODE_LOOKUP_URL as string | undefined

    if (!endpoint) {
      setFormMessage(
        'Código nuevo. No hay un servicio externo de consulta configurado; completa los datos del producto. El precio, lote, vencimiento y existencias siempre deben confirmarse manualmente.',
      )
      return
    }

    try {
      setIsLookingUpBarcode(true)
      const separator = endpoint.includes('?') ? '&' : '?'
      const response = await fetch(
        `${endpoint}${separator}barcode=${encodeURIComponent(code)}`,
      )

      if (!response.ok) {
        throw new Error('No fue posible consultar el código.')
      }

      const result = await response.json()
      const data = result?.product ?? result

      const validCategory = CATEGORIES.includes(data.category)
        ? data.category
        : undefined

      const availableBrand =
        typeof data.brand === 'string'
          ? data.brand
          : typeof data.marca === 'string'
            ? data.marca
            : ''

      setForm((current) => ({
        ...current,
        name: data.name ?? data.nombre ?? current.name,
        type: data.type ?? data.tipo ?? current.type,
        brand: availableBrand || current.brand,
        category: validCategory ?? current.category,
        presentation:
          data.presentation ?? data.presentacion ?? current.presentation,
        variant: data.variant ?? data.variante ?? current.variant,
        image: data.image ?? data.image_url ?? current.image,
        barcode: code,
      }))

      if (availableBrand && !brands.some(
        (brand) => brand.toLowerCase() === availableBrand.toLowerCase(),
      )) {
        setBrands((current) =>
          [...current, availableBrand].sort((a, b) => a.localeCompare(b)),
        )
      }

      setFormMessage(
        'Se completaron los datos que devolvió el servicio. Revisa la información y completa los campos pendientes.',
      )
    } catch {
      setFormMessage(
        'No se pudieron recuperar datos externos para este código. Puedes completar la información manualmente.',
      )
    } finally {
      setIsLookingUpBarcode(false)
    }
  }

  const handleFormBarcodeKeyDown = (
    event: KeyboardEvent<HTMLInputElement>,
  ) => {
    if (event.key === 'Enter') {
      event.preventDefault()
      void lookupProductBarcode(form.barcode)
    }
  }

  const handleSaveProduct = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setFormError('')

    if (!form.name.trim()) {
      setFormError('Escribe el nombre del producto.')
      return
    }
    if (!form.category) {
      setFormError('Selecciona una categoría.')
      return
    }
    if (!form.brand.trim()) {
      setFormError('Selecciona o registra la marca.')
      return
    }
    if (!form.barcode.trim()) {
      setFormError('Ingresa el código de barras.')
      return
    }
    if (
      !Number.isInteger(form.stock) ||
      !Number.isInteger(form.minimumStock) ||
      form.purchasePrice < 0 ||
      form.salePrice < 0 ||
      form.stock < 0 ||
      form.minimumStock < 0
    ) {
      setFormError('Los precios y las cantidades deben ser valores válidos y no negativos.')
      return
    }

    const normalizedBarcode = form.barcode.trim()
    const duplicate = products.find(
      (product) =>
        product.barcode.trim() === normalizedBarcode &&
        product.id !== editingId,
    )

    if (duplicate) {
      setFormError(
        `Ese código ya está registrado para "${duplicate.name}" (${duplicate.brand}). Abre ese producto para actualizarlo y evitar duplicados.`,
      )
      return
    }

    const cleanProduct: ProductForm = {
      ...form,
      name: form.name.trim(),
      type: form.type.trim(),
      brand: form.brand.trim(),
      barcode: normalizedBarcode,
      presentation: form.presentation.trim(),
      variant: form.variant.trim(),
      batch: form.batch.trim(),
    }

    if (editingId !== null) {
      setProducts((current) =>
        current.map((product) =>
          product.id === editingId ? { ...cleanProduct, id: editingId } : product,
        ),
      )
    } else {
      const newProduct: Product = {
        ...cleanProduct,
        id: Math.max(0, ...products.map((product) => product.id)) + 1,
      }
      setProducts((current) => [...current, newProduct])
    }

    closeModal()
  }

  const handleDeleteProduct = (product: Product) => {
    const confirmed = window.confirm(
      `¿Deseas eliminar "${product.name}" de ${product.brand}?`,
    )
    if (!confirmed) return

    setProducts((current) => current.filter((item) => item.id !== product.id))

    if (barcodeProduct?.id === product.id) {
      setBarcodeProduct(null)
      setBarcodeMessage('')
    }
  }

  const searchBarcode = () => {
    const code = barcode.trim()

    if (!code) {
      setBarcodeMessage('Escribe o escanea un código de barras.')
      setBarcodeProduct(null)
      return
    }

    const found = products.find((product) => product.barcode.trim() === code)

    if (found) {
      setBarcodeProduct(found)
      setBarcodeMessage('Producto encontrado en el catálogo local.')
      setSearch('')
    } else {
      setBarcodeProduct(null)
      setBarcodeMessage(
        'Este código no está registrado en el catálogo local. Puedes iniciar el registro.',
      )
    }
  }

  const handleBarcodeKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault()
      searchBarcode()
    }
  }

  const registerScannedProduct = () => {
    setEditingId(null)
    setForm({ ...EMPTY_FORM, barcode: barcode.trim() })
    setFormError('')
    setFormMessage('')
    setIsModalOpen(true)
    void lookupProductBarcode(barcode.trim())
  }

  const refreshBarcodeResult = () => {
    if (!barcode.trim()) return
    const found = products.find(
      (product) => product.barcode.trim() === barcode.trim(),
    )
    setBarcodeProduct(found ?? null)
    setBarcodeMessage(
      found
        ? 'Consulta actualizada: producto encontrado en el catálogo local.'
        : 'El código no está registrado en el catálogo local.',
    )
  }

  /*  1. EXPORTAR CATÁLOGO A EXCEL */
  const exportExcel = async () => {
    try {
      const workbook = new ExcelJS.Workbook()
      workbook.creator = 'VALERY POS'
      workbook.created = new Date()
      const sheet = workbook.addWorksheet('Cosméticos')
      sheet.columns = [
        { header: 'Código de barras', key: 'barcode', width: 20 },
        { header: 'Producto', key: 'name', width: 30 },
        { header: 'Tipo', key: 'type', width: 22 },
        { header: 'Categoría', key: 'category', width: 30 },
        { header: 'Marca', key: 'brand', width: 22 },
        { header: 'Presentación', key: 'presentation', width: 22 },
        { header: 'Tono / variante', key: 'variant', width: 22 },
        { header: 'Lote', key: 'batch', width: 18 },
        { header: 'Precio compra', key: 'purchasePrice', width: 18 },
        { header: 'Precio venta', key: 'salePrice', width: 18 },
        { header: 'Existencias', key: 'stock', width: 14 },
        { header: 'Stock mínimo', key: 'minimumStock', width: 14 },
        { header: 'Vencimiento', key: 'expiration', width: 16 },
        { header: 'Estado inventario', key: 'stockStatus', width: 20 },
        { header: 'Estado vencimiento', key: 'expirationStatus', width: 22 },
      ]
      filteredProducts.forEach((product) => sheet.addRow({
        barcode: product.barcode, name: product.name, type: product.type,
        category: product.category, brand: product.brand,
        presentation: product.presentation, variant: product.variant,
        batch: product.batch, purchasePrice: product.purchasePrice,
        salePrice: product.salePrice, stock: product.stock,
        minimumStock: product.minimumStock, expiration: product.expiration || '',
        stockStatus: getStockStatus(product).label,
        expirationStatus: getExpirationStatus(product.expiration).label,
      }))
      sheet.getRow(1).height = 28
      sheet.getRow(1).eachCell((cell) => {
        cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10 }
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF7956C9' } }
        cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true }
      })
      sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: Math.max(sheet.rowCount, 1), column: 15 } }
      sheet.views = [{ state: 'frozen', ySplit: 1 }]
      sheet.getColumn('purchasePrice').numFmt = '"$"#,##0'
      sheet.getColumn('salePrice').numFmt = '"$"#,##0'
      const buffer = await workbook.xlsx.writeBuffer()
      downloadBlob(new Blob([buffer as BlobPart], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), `VALERY_POS_Cosmeticos_${new Date().toISOString().slice(0, 10)}.xlsx`)
      setFileMessage('El catálogo de Cosméticos se exportó correctamente a Excel.')
      setFileMessageType('success')
    } catch (error) {
      console.error('Error al exportar Cosméticos a Excel:', error)
      setFileMessage('No fue posible generar el archivo Excel.')
      setFileMessageType('error')
    }
  }

  /*  2. EXPORTAR CATÁLOGO A PDF */
  const exportPdf = () => {
    try {
      const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
      doc.setFontSize(17)
      doc.text('VALERY POS', 12, 14)
      doc.setFontSize(12)
      doc.text('Catálogo de productos · Colmena Valery', 12, 21)
      doc.setFontSize(8)
      doc.text(`Generado: ${new Date().toLocaleString('es-CO')} · Productos: ${filteredProducts.length}`, 12, 27)
      autoTable(doc, {
        startY: 32,
        head: [['Código', 'Producto', 'Categoría / tipo', 'Marca', 'Presentación / variante', 'Lote', 'Compra', 'Venta', 'Stock', 'Mínimo', 'Vencimiento', 'Estado']],
        body: filteredProducts.map((product) => [
          product.barcode, product.name, `${product.category}\n${product.type || '—'}`,
          product.brand, `${product.presentation || '—'}\n${product.variant || '—'}`,
          product.batch || '—', formatCOP(product.purchasePrice), formatCOP(product.salePrice),
          String(product.stock), String(product.minimumStock), formatDate(product.expiration),
          `${getStockStatus(product).label} · ${getExpirationStatus(product.expiration).label}`,
        ]),
        styles: { fontSize: 6.5, cellPadding: 2, overflow: 'linebreak' },
        headStyles: { fillColor: [121, 86, 201] },
        alternateRowStyles: { fillColor: [247, 245, 252] },
        margin: { left: 9, right: 9 },
      })
      const pages = doc.getNumberOfPages()
      for (let page = 1; page <= pages; page += 1) {
        doc.setPage(page)
        doc.setFontSize(8)
        doc.text(`Página ${page} de ${pages}`, doc.internal.pageSize.getWidth() - 30, doc.internal.pageSize.getHeight() - 6)
      }
      doc.save(`VALERY_POS_Cosmeticos_${new Date().toISOString().slice(0, 10)}.pdf`)
      setFileMessage('El reporte PDF de Cosméticos se generó correctamente.')
      setFileMessageType('success')
    } catch (error) {
      console.error('Error al exportar Cosméticos a PDF:', error)
      setFileMessage('No fue posible generar el reporte PDF.')
      setFileMessageType('error')
    }
  }

  /*  3. DESCARGAR PLANTILLA DE IMPORTACIÓN */
  const downloadImportTemplate = async () => {
    try {
      const workbook = new ExcelJS.Workbook()
      const sheet = workbook.addWorksheet('Productos Cosméticos')
      sheet.columns = [
        { header: 'Código de barras', key: 'barcode', width: 20 },
        { header: 'Producto', key: 'name', width: 28 },
        { header: 'Tipo', key: 'type', width: 20 },
        { header: 'Categoría', key: 'category', width: 30 },
        { header: 'Marca', key: 'brand', width: 20 },
        { header: 'Presentación', key: 'presentation', width: 22 },
        { header: 'Tono / variante', key: 'variant', width: 20 },
        { header: 'Lote', key: 'batch', width: 18 },
        { header: 'Precio compra', key: 'purchasePrice', width: 18 },
        { header: 'Precio venta', key: 'salePrice', width: 18 },
        { header: 'Existencias', key: 'stock', width: 14 },
        { header: 'Stock mínimo', key: 'minimumStock', width: 14 },
        { header: 'Vencimiento', key: 'expiration', width: 16 },
      ]
      sheet.addRow({ barcode: '7700000000000', name: 'Producto de ejemplo', type: 'Shampoo', category: 'Cuidado capilar', brand: "L'Mar", presentation: 'Frasco 400 ml', variant: 'Hidratación', batch: 'LOTE-EJEMPLO', purchasePrice: 10000, salePrice: 15000, stock: 10, minimumStock: 3, expiration: '' })
      sheet.getRow(1).eachCell((cell) => {
        cell.font = { bold: true, color: { argb: 'FFFFFFFF' } }
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF7956C9' } }
      })
      sheet.getRow(2).eachCell((cell) => { cell.font = { color: { argb: 'FF777777' }, italic: true } })
      sheet.views = [{ state: 'frozen', ySplit: 1 }]
      const buffer = await workbook.xlsx.writeBuffer()
      downloadBlob(new Blob([buffer as BlobPart], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), 'Plantilla_importacion_Cosmeticos_VALERY_POS.xlsx')
    } catch (error) {
      console.error('Error al crear plantilla:', error)
      setFileMessage('No fue posible generar la plantilla.')
      setFileMessageType('error')
    }
  }

  /*  4. IMPORTAR PRODUCTOS DESDE EXCEL */
  const handleImportExcel = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    try {
      const workbook = new ExcelJS.Workbook()
      await workbook.xlsx.load(await file.arrayBuffer())
      const sheet = workbook.worksheets[0]
      if (!sheet || sheet.rowCount < 2) throw new Error('El archivo no contiene productos para importar.')
      const headers = new Map<string, number>()
      sheet.getRow(1).eachCell((cell, column) => headers.set(normalizeHeader(cell.value), column))
      const col = (...names: string[]) => names.map((name) => headers.get(normalizeHeader(name))).find(Boolean)
      const columns = {
        barcode: col('Código de barras', 'barcode'), name: col('Producto', 'name'),
        type: col('Tipo', 'type'), category: col('Categoría', 'category'),
        brand: col('Marca', 'brand'), presentation: col('Presentación', 'presentation'),
        variant: col('Tono / variante', 'Variante', 'variant'), batch: col('Lote', 'batch'),
        purchasePrice: col('Precio compra', 'purchasePrice'), salePrice: col('Precio venta', 'salePrice'),
        stock: col('Existencias', 'stock'), minimumStock: col('Stock mínimo', 'minimumStock'),
        expiration: col('Vencimiento', 'expiration'),
      }
      const required = ['barcode', 'name', 'category', 'brand', 'purchasePrice', 'salePrice', 'stock'] as const
      const missing = required.filter((key) => !columns[key])
      if (missing.length) throw new Error('Faltan columnas obligatorias: Código de barras, Producto, Categoría, Marca, Precio compra, Precio venta y Existencias.')
      const imported: Product[] = []
      const errors: string[] = []
      const seen = new Set<string>()
      const readText = (row: ExcelJS.Row, index?: number) => index ? String(row.getCell(index).text ?? '').trim() : ''
      const readNumber = (row: ExcelJS.Row, index?: number) => index ? Number(row.getCell(index).value ?? 0) : 0
      for (let rowNumber = 2; rowNumber <= sheet.rowCount; rowNumber += 1) {
        const row = sheet.getRow(rowNumber)
        const barcodeValue = readText(row, columns.barcode)
        const name = readText(row, columns.name)
        if (!barcodeValue && !name) continue
        const barcodeCode = barcodeValue.trim()
        const category = readText(row, columns.category)
        const brand = readText(row, columns.brand)
        const purchasePrice = readNumber(row, columns.purchasePrice)
        const salePrice = readNumber(row, columns.salePrice)
        const stock = readNumber(row, columns.stock)
        const minimumStock = columns.minimumStock ? readNumber(row, columns.minimumStock) : 5
        if (!barcodeCode || !name || !category || !brand) { errors.push(`Fila ${rowNumber}: faltan código, producto, categoría o marca.`); continue }
        if (products.some((product) => product.barcode.trim() === barcodeCode) || seen.has(barcodeCode)) { errors.push(`Fila ${rowNumber}: el código ${barcodeCode} ya existe; se omitió para evitar duplicados.`); continue }
        if (!CATEGORIES.includes(category)) { errors.push(`Fila ${rowNumber}: la categoría "${category}" no pertenece al catálogo de Cosméticos.`); continue }
        if (![purchasePrice, salePrice, stock, minimumStock].every(Number.isFinite) || purchasePrice < 0 || salePrice < 0 || !Number.isInteger(stock) || stock < 0 || !Number.isInteger(minimumStock) || minimumStock < 0) { errors.push(`Fila ${rowNumber}: revisa precios y cantidades; las existencias deben ser enteros no negativos.`); continue }
        if (salePrice < purchasePrice) { errors.push(`Fila ${rowNumber}: el precio de venta no puede ser menor al precio de compra.`); continue }
        let expiration = ''
        if (columns.expiration) {
          const raw = row.getCell(columns.expiration).value
          if (raw instanceof Date) expiration = raw.toISOString().slice(0, 10)
          else {
            const value = String(raw ?? '').trim()
            const iso = value.match(/^(\d{4})-(\d{2})-(\d{2})$/)
            const dmy = value.match(/^(\d{2})\/(\d{2})\/(\d{4})$/)
            expiration = iso ? value : dmy ? `${dmy[3]}-${dmy[2]}-${dmy[1]}` : value
            if (expiration && Number.isNaN(new Date(`${expiration}T00:00:00`).getTime())) { errors.push(`Fila ${rowNumber}: la fecha de vencimiento no es válida.`); continue }
          }
        }
        seen.add(barcodeCode)
        imported.push({
          id: 0, name, type: readText(row, columns.type), brand, barcode: barcodeCode,
          category, presentation: readText(row, columns.presentation), variant: readText(row, columns.variant),
          batch: readText(row, columns.batch), purchasePrice, salePrice, stock, minimumStock, expiration, image: '',
        })
      }
      if (!imported.length) {
        setFileMessage(errors.length ? `No se importaron productos. ${errors.slice(0, 4).join(' ')}` : 'No se encontraron filas válidas.')
        setFileMessageType('error')
        return
      }
      const startId = Math.max(0, ...products.map((product) => product.id))
      const productsToAdd = imported.map((product, index) => ({ ...product, id: startId + index + 1 }))
      setProducts((current) => [...current, ...productsToAdd])
      const newBrands = [...new Set(productsToAdd.map((product) => product.brand))]
      setBrands((current) => [...current, ...newBrands.filter((brand) => !current.some((item) => item.toLowerCase() === brand.toLowerCase()))].sort((a, b) => a.localeCompare(b)))
      setFileMessage(`Se importaron ${productsToAdd.length} producto(s).${errors.length ? ` Se omitieron ${errors.length} fila(s): ${errors.slice(0, 3).join(' ')}` : ''}`)
      setFileMessageType(errors.length ? 'error' : 'success')
    } catch (error) {
      console.error('Error al importar productos cosméticos:', error)
      setFileMessage(error instanceof Error ? error.message : 'No fue posible leer el archivo Excel.')
      setFileMessageType('error')
    }
  }

  return (
    <main className="cosmetics-page">
      <header className="cosmetics-header">
        <div className="cosmetics-heading">
          <div className="cosmetics-heading-icon">
            <Sparkles size={25} />
          </div>
          <div>
            <span className="cosmetics-eyebrow">COLMENA VALERY</span>
            <h1>Cosméticos</h1>
            <p>Administra productos de belleza, marcas, presentaciones y existencias.</p>
          </div>
        </div>

        <button className="cosmetics-primary-button" onClick={openNewProduct}>
          <Plus size={18} />
          Registrar producto
        </button>
      </header>

      <section className="cosmetics-export-toolbar">
        <div className="cosmetics-export-actions">
          <button type="button" className="cosmetics-export-button" onClick={() => void exportExcel()}>
            <FileSpreadsheet size={17} /> Exportar Excel
          </button>
          <button type="button" className="cosmetics-export-button" onClick={exportPdf}>
            <FileDown size={17} /> Exportar PDF
          </button>
          <button type="button" className="cosmetics-export-button" onClick={() => importRef.current?.click()}>
            <Upload size={17} /> Importar Excel
          </button>
          <button type="button" className="cosmetics-export-button cosmetics-template-button" onClick={() => void downloadImportTemplate()}>
            <Download size={17} /> Descargar plantilla
          </button>
          <input ref={importRef} type="file" accept=".xlsx,.xls" hidden onChange={handleImportExcel} />
        </div>
        {fileMessage && (
          <div className={`cosmetics-file-message ${fileMessageType}`} role="status">
            <span>{fileMessage}</span>
            <button type="button" aria-label="Cerrar mensaje" onClick={() => { setFileMessage(''); setFileMessageType('') }}><X size={15} /></button>
          </div>
        )}
      </section>

      <section className="cosmetics-stats">
        <article className="cosmetics-stat-card cosmetics-stat-purple">
          <div className="cosmetics-stat-icon"><Package size={21} /></div>
          <div>
            <span>Productos registrados</span>
            <strong>{products.length}</strong>
            <small>Referencias en el catálogo</small>
          </div>
        </article>

        <article className="cosmetics-stat-card cosmetics-stat-blue">
          <div className="cosmetics-stat-icon"><Boxes size={21} /></div>
          <div>
            <span>Unidades en inventario</span>
            <strong>{totalUnits}</strong>
            <small>Existencias registradas</small>
          </div>
        </article>

        <article className="cosmetics-stat-card cosmetics-stat-orange">
          <div className="cosmetics-stat-icon"><AlertTriangle size={21} /></div>
          <div>
            <span>Stock bajo o agotado</span>
            <strong>{lowStockCount + outOfStockCount}</strong>
            <small>{lowStockCount} bajos · {outOfStockCount} agotados</small>
          </div>
        </article>

        <article className="cosmetics-stat-card cosmetics-stat-pink">
          <div className="cosmetics-stat-icon"><CalendarDays size={21} /></div>
          <div>
            <span>Revisión de vencimientos</span>
            <strong>{expiringCount}</strong>
            <small>Por vencer o vencidos</small>
          </div>
        </article>
      </section>

      <section className="cosmetics-barcode-card">
        <div className="cosmetics-barcode-title">
          <div className="cosmetics-barcode-icon"><ScanBarcode size={23} /></div>
          <div>
            <h2>Consulta por código de barras</h2>
            <p>Escanea con el lector o escribe el código para buscar el producto en el catálogo.</p>
          </div>
        </div>

        <div className="cosmetics-barcode-controls">
          <div className="cosmetics-barcode-input-wrap">
            <ScanBarcode size={19} />
            <input
              type="text"
              value={barcode}
              onChange={(event) => {
                setBarcode(event.target.value)
                setBarcodeMessage('')
                setBarcodeProduct(null)
              }}
              onKeyDown={handleBarcodeKeyDown}
              placeholder="Escanea o escribe el código de barras..."
              aria-label="Código de barras"
            />
            {barcode && (
              <button
                type="button"
                className="cosmetics-clear-barcode"
                onClick={() => {
                  setBarcode('')
                  setBarcodeMessage('')
                  setBarcodeProduct(null)
                }}
                aria-label="Limpiar código"
              >
                <X size={17} />
              </button>
            )}
          </div>
          <button className="cosmetics-search-button" onClick={searchBarcode}>
            <Search size={17} />
            Consultar
          </button>
        </div>

        {barcodeMessage && (
          <div className={`cosmetics-barcode-message ${barcodeProduct ? 'is-found' : 'is-info'}`}>
            <span>{barcodeMessage}</span>
            {barcodeProduct && (
              <button onClick={() => openEditProduct(barcodeProduct)}>
                <Pencil size={15} /> Actualizar producto
              </button>
            )}
            {!barcodeProduct && barcode.trim() && (
              <button onClick={registerScannedProduct}>
                <Plus size={15} /> Registrar producto
              </button>
            )}
          </div>
        )}

        {barcodeProduct && (
          <div className="cosmetics-found-product">
            {barcodeProduct.image ? (
              <img
                className="cosmetics-found-image"
                src={barcodeProduct.image}
                alt={barcodeProduct.name}
              />
            ) : (
              <div className="cosmetics-found-image-placeholder"><Sparkles size={22} /></div>
            )}
            <div className="cosmetics-found-main">
              <span className="cosmetics-found-label">PRODUCTO LOCALIZADO</span>
              <strong>{barcodeProduct.name}</strong>
              <small>{barcodeProduct.brand} · {barcodeProduct.category}</small>
            </div>
            <div className="cosmetics-found-detail">
              <span>Presentación / variante</span>
              <strong>{[barcodeProduct.presentation, barcodeProduct.variant].filter(Boolean).join(' · ') || 'Sin especificar'}</strong>
            </div>
            <div className="cosmetics-found-detail">
              <span>Existencias registradas</span>
              <strong>{barcodeProduct.stock} unidades</strong>
            </div>
            <button
              className="cosmetics-found-refresh"
              onClick={refreshBarcodeResult}
              title="Actualizar consulta"
            >
              <RefreshCw size={17} />
            </button>
          </div>
        )}
      </section>

      <section className="cosmetics-catalog-card">
        <div className="cosmetics-section-heading">
          <div>
            <h2>Catálogo de productos</h2>
            <p>Consulta, filtra y administra las referencias de Colmena Valery.</p>
          </div>
          <span className="cosmetics-results-count">
            {filteredProducts.length} de {products.length} productos
          </span>
        </div>

        <div className="cosmetics-filters">
          <div className="cosmetics-search-field">
            <Search size={18} />
            <input
              type="text"
              placeholder="Buscar por producto, marca, código o variante..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>

          <label className="cosmetics-select-field">
            <Filter size={16} />
            <select
              value={categoryFilter}
              onChange={(event) => setCategoryFilter(event.target.value)}
            >
              <option value="Todas">Todas las categorías</option>
              {CATEGORIES.map((category) => (
                <option key={category} value={category}>{category}</option>
              ))}
            </select>
          </label>

          <label className="cosmetics-select-field">
            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
            >
              <option value="Todos">Todos los estados</option>
              <option value="Disponible">Disponible</option>
              <option value="Stock bajo">Stock bajo</option>
              <option value="Agotado">Agotado</option>
              <option value="Por vencer">Por vencer</option>
              <option value="Vencido">Vencido</option>
            </select>
          </label>
        </div>

        <div className="cosmetics-table-container">
          <table className="cosmetics-table">
            <thead>
              <tr>
                <th>Foto</th>
                <th>Producto</th>
                <th>Categoría / tipo</th>
                <th>Marca</th>
                <th>Presentación / variante</th>
                <th>Código de barras</th>
                <th>Lote</th>
                <th>Precio compra</th>
                <th>Precio venta</th>
                <th>Existencias</th>
                <th>Fecha de vencimiento</th>
                <th>Estado de vencimiento</th>
                <th>Estado de inventario</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {filteredProducts.length > 0 ? (
                filteredProducts.map((product) => {
                  const stockStatus = getStockStatus(product)
                  const expirationStatus = getExpirationStatus(product.expiration)

                  return (
                    <tr key={product.id}>
                      <td>
                        {product.image ? (
                          <img
                            className="cosmetics-table-image"
                            src={product.image}
                            alt={product.name}
                          />
                        ) : (
                          <div className="cosmetics-table-image-placeholder">
                            <Sparkles size={16} />
                          </div>
                        )}
                      </td>
                      <td>
                        <div className="cosmetics-product-cell">
                          <div>
                            <strong>{product.name}</strong>
                            <small>Ref. #{product.id}</small>
                          </div>
                        </div>
                      </td>
                      <td>
                        <div className="cosmetics-category-cell">
                          <strong>{product.category}</strong>
                          <small>{product.type || 'Tipo no especificado'}</small>
                        </div>
                      </td>
                      <td><span className="cosmetics-brand-tag">{product.brand}</span></td>
                      <td>
                        <div className="cosmetics-category-cell">
                          <strong>{product.presentation || '—'}</strong>
                          <small>{product.variant || 'Sin variante'}</small>
                        </div>
                      </td>
                      <td className="cosmetics-code-cell">{product.barcode}</td>
                      <td>{product.batch || '—'}</td>
                      <td>{formatCOP(product.purchasePrice)}</td>
                      <td className="cosmetics-sale-price">{formatCOP(product.salePrice)}</td>
                      <td><strong className="cosmetics-stock-number">{product.stock}</strong></td>
                      <td>
                        {product.expiration
                          ? new Date(`${product.expiration}T00:00:00`).toLocaleDateString('es-CO')
                          : 'No aplica'}
                      </td>
                      <td>
                        <span className={`cosmetics-status-pill ${expirationStatus.className}`}>
                          {expirationStatus.label}
                        </span>
                      </td>
                      <td>
                        <span className={`cosmetics-status-pill ${stockStatus.className}`}>
                          {stockStatus.label}
                        </span>
                      </td>
                      <td>
                        <div className="cosmetics-actions">
                          <button
                            className="cosmetics-action-edit"
                            onClick={() => openEditProduct(product)}
                            title="Editar producto"
                            aria-label={`Editar ${product.name}`}
                          >
                            <Pencil size={16} />
                          </button>
                          <button
                            className="cosmetics-action-delete"
                            onClick={() => handleDeleteProduct(product)}
                            title="Eliminar producto"
                            aria-label={`Eliminar ${product.name}`}
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })
              ) : (
                <tr>
                  <td colSpan={14}>
                    <div className="cosmetics-empty-state">
                      <div><Package size={27} /></div>
                      <strong>No se encontraron productos</strong>
                      <p>Prueba con otro término o cambia los filtros seleccionados.</p>
                      <button
                        onClick={() => {
                          setSearch('')
                          setCategoryFilter('Todas')
                          setStatusFilter('Todos')
                        }}
                      >
                        Limpiar filtros
                      </button>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {isModalOpen && (
        <div
          className="cosmetics-modal-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeModal()
          }}
        >
          <section
            className="cosmetics-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="cosmetics-modal-title"
          >
            <header className="cosmetics-modal-header">
              <div className="cosmetics-modal-heading-icon"><Sparkles size={21} /></div>
              <div>
                <h2 id="cosmetics-modal-title">
                  {editingId !== null ? 'Editar producto' : 'Registrar producto'}
                </h2>
                <p>Completa la información del producto cosmético.</p>
              </div>
              <button className="cosmetics-modal-close" onClick={closeModal} aria-label="Cerrar">
                <X size={20} />
              </button>
            </header>

            <form onSubmit={handleSaveProduct}>
              <div className="cosmetics-modal-body">
                <div className="cosmetics-form-section-title">
                  <Tag size={17} />
                  Identificación del producto
                </div>

                <div className="cosmetics-form-grid">
                  <div className="cosmetics-form-group cosmetics-field-wide">
                    <span>Fotografía del producto</span>
                    <div className="cosmetics-image-upload">
                      {form.image ? (
                        <img src={form.image} alt="Vista previa del producto" />
                      ) : (
                        <div className="cosmetics-image-placeholder">
                          <ImagePlus size={29} />
                          <span>Sin fotografía</span>
                        </div>
                      )}
                      <div className="cosmetics-image-actions">
                        <label className="cosmetics-image-upload-button">
                          <ImagePlus size={16} />
                          {form.image ? 'Cambiar fotografía' : 'Seleccionar fotografía'}
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleImageChange}
                          />
                        </label>
                        {form.image && (
                          <button
                            type="button"
                            className="cosmetics-image-remove"
                            onClick={() => updateForm('image', '')}
                          >
                            <Trash2 size={15} /> Quitar imagen
                          </button>
                        )}
                        <small>Formatos de imagen compatibles. Tamaño máximo: 5 MB.</small>
                      </div>
                    </div>
                  </div>

                  <label className="cosmetics-form-group cosmetics-field-wide">
                    <span>Nombre del producto *</span>
                    <input
                      value={form.name}
                      onChange={(event) => updateForm('name', event.target.value)}
                      placeholder="Ej. Shampoo hidratante"
                      required
                    />
                  </label>

                  <label className="cosmetics-form-group">
                    <span>Categoría *</span>
                    <select
                      value={form.category}
                      onChange={(event) => updateForm('category', event.target.value)}
                      required
                    >
                      {CATEGORIES.map((category) => (
                        <option key={category} value={category}>{category}</option>
                      ))}
                    </select>
                  </label>

                  <label className="cosmetics-form-group">
                    <span>Tipo de producto</span>
                    <input
                      value={form.type}
                      onChange={(event) => updateForm('type', event.target.value)}
                      placeholder="Ej. Shampoo, polvo, esmalte..."
                    />
                  </label>

                  <label className="cosmetics-form-group">
                    <span>Marca *</span>
                    <select
                      value={form.brand}
                      onChange={(event) => updateForm('brand', event.target.value)}
                      required
                    >
                      <option value="">Seleccionar marca</option>
                      {brands.map((brand) => (
                        <option key={brand} value={brand}>{brand}</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="cosmetics-add-brand-toggle"
                      onClick={() => setShowBrandInput((value) => !value)}
                    >
                      <Plus size={14} /> Agregar una marca nueva
                    </button>
                  </label>

                  {showBrandInput && (
                    <div className="cosmetics-form-group cosmetics-new-brand">
                      <span>Nueva marca</span>
                      <div className="cosmetics-new-brand-row">
                        <input
                          value={newBrand}
                          onChange={(event) => setNewBrand(event.target.value)}
                          placeholder="Escribe el nombre de la marca"
                        />
                        <button type="button" onClick={handleAddBrand}>Agregar</button>
                      </div>
                    </div>
                  )}

                  <label className="cosmetics-form-group">
                    <span>Presentación</span>
                    <input
                      value={form.presentation}
                      onChange={(event) => updateForm('presentation', event.target.value)}
                      placeholder="Ej. Frasco 400 ml, unidad..."
                    />
                  </label>

                  <label className="cosmetics-form-group">
                    <span>Tono / variante</span>
                    <input
                      value={form.variant}
                      onChange={(event) => updateForm('variant', event.target.value)}
                      placeholder="Ej. Tono 02, rojo, hidratación..."
                    />
                  </label>

                  <label className="cosmetics-form-group">
                    <span>Código de barras *</span>
                    <input
                      value={form.barcode}
                      onChange={(event) => {
                        updateForm('barcode', event.target.value)
                        setFormMessage('')
                      }}
                      onBlur={() => {
                        if (form.barcode.trim()) {
                          void lookupProductBarcode(form.barcode)
                        }
                      }}
                      onKeyDown={handleFormBarcodeKeyDown}
                      placeholder="Escanea o escribe el código"
                      required
                    />
                    <small>
                      {isLookingUpBarcode
                        ? 'Consultando código...'
                        : 'Presiona Enter o sal del campo para buscar los datos disponibles.'}
                    </small>
                  </label>

                  <label className="cosmetics-form-group">
                    <span>Lote</span>
                    <input
                      value={form.batch}
                      onChange={(event) => updateForm('batch', event.target.value)}
                      placeholder="Número de lote"
                    />
                  </label>
                </div>

                {formMessage && (
                  <div className="cosmetics-form-message">
                    <span>{formMessage}</span>
                  </div>
                )}

                <div className="cosmetics-form-section-title cosmetics-form-section-spaced">
                  <Boxes size={17} />
                  Precios y existencias
                </div>

                <div className="cosmetics-form-grid">
                  <label className="cosmetics-form-group">
                    <span>Precio de compra (COP) *</span>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={form.purchasePrice}
                      onChange={(event) => updateForm('purchasePrice', Number(event.target.value))}
                      required
                    />
                  </label>

                  <label className="cosmetics-form-group">
                    <span>Precio de venta (COP) *</span>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={form.salePrice}
                      onChange={(event) => updateForm('salePrice', Number(event.target.value))}
                      required
                    />
                  </label>

                  <label className="cosmetics-form-group">
                    <span>Existencias actuales *</span>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={form.stock}
                      onChange={(event) => updateForm('stock', Number(event.target.value))}
                      required
                    />
                  </label>

                  <label className="cosmetics-form-group">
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

                  <label className="cosmetics-form-group cosmetics-field-wide">
                    <span>Fecha de vencimiento</span>
                    <input
                      type="date"
                      value={form.expiration}
                      onChange={(event) => updateForm('expiration', event.target.value)}
                    />
                    <small>Déjala vacía si el producto no maneja fecha de vencimiento.</small>
                  </label>
                </div>

                {formError && (
                  <div className="cosmetics-form-error">
                    <AlertTriangle size={17} />
                    {formError}
                  </div>
                )}
              </div>

              <footer className="cosmetics-modal-footer">
                <button type="button" className="cosmetics-cancel-button" onClick={closeModal}>
                  Cancelar
                </button>
                <button type="submit" className="cosmetics-primary-button">
                  {editingId !== null ? <Pencil size={17} /> : <Plus size={17} />}
                  {editingId !== null ? 'Guardar cambios' : 'Registrar producto'}
                </button>
              </footer>
            </form>
          </section>
        </div>
      )}
    </main>
  )
}
