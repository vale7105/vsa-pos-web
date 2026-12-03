import { useEffect, useMemo, useRef, useState } from 'react'
import type { ChangeEvent, FormEvent } from 'react'
import ExcelJS from 'exceljs'
import {
  Truck,
  Plus,
  Search,
  Users,
  Package,
  ClipboardList,
  CheckCircle2,
  Pencil,
  Power,
  X,
  MapPin,
  Phone,
  Mail,
  UserRound,
  Eye,
  ShoppingBag,
  FileSpreadsheet,
  FileText,
  Download,
  Upload,
  AlertCircle,
} from 'lucide-react'

import { exportTableToPdf } from '../../services/export/pdf/pdfService'
import './Proveedores.css'

/*  1. TIPOS DEL MÓDULO */

type SupplierStatus = 'Activo' | 'Inactivo'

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
  status: SupplierStatus
  createdAt: string
  updatedAt: string
}

interface SupplierForm {
  name: string
  identification: string
  phone: string
  email: string
  address: string
  contact: string
  products: string
}

interface ImportResult {
  imported: number
  duplicated: number
  rejected: number
  details: string[]
}

/*  2. CONFIGURACIÓN */

const STORAGE_KEY = 'valery-pos-suppliers'

const emptyForm: SupplierForm = {
  name: '',
  identification: '',
  phone: '',
  email: '',
  address: '',
  contact: '',
  products: '',
}

const EXCEL_HEADERS = [
  'Nombre o razón social',
  'Identificación / NIT',
  'Teléfono',
  'Correo electrónico',
  'Persona de contacto',
  'Dirección',
  'Productos suministrados',
]

/*  3. FUNCIONES AUXILIARES */

const getStoredSuppliers = (): Supplier[] => {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (!stored) return []

    const parsed = JSON.parse(stored)
    if (!Array.isArray(parsed)) return []

    return parsed.map((item) => ({
      ...item,
      products: Array.isArray(item.products) ? item.products : [],
      orders: Number(item.orders) || 0,
      received: Number(item.received) || 0,
      status: item.status === 'Inactivo' ? 'Inactivo' : 'Activo',
    }))
  } catch (error) {
    console.error('Error al cargar proveedores:', error)
    return []
  }
}

const normalizeText = (value: string): string =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()

const normalizeIdentification = (value: string): string =>
  value.replace(/[\s.-]/g, '').toLowerCase()

const formatDate = (date: string): string => {
  if (!date) return 'No registrada'

  const parsedDate = new Date(date)
  if (Number.isNaN(parsedDate.getTime())) return 'No registrada'

  return parsedDate.toLocaleDateString('es-CO', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
}

const getCurrentDate = (): string => new Date().toISOString()

const getCellText = (value: ExcelJS.CellValue): string => {
  if (value === null || value === undefined) return ''

  if (value instanceof Date) return value.toISOString()

  if (typeof value === 'object') {
    if ('text' in value && typeof value.text === 'string') {
      return value.text.trim()
    }

    if ('result' in value) {
      return String(value.result ?? '').trim()
    }

    if ('richText' in value && Array.isArray(value.richText)) {
      return value.richText.map((item) => item.text).join('').trim()
    }
  }

  return String(value).trim()
}

const normalizeHeader = (value: string): string =>
  normalizeText(value).replace(/[^a-z0-9]/g, '')

const downloadWorkbook = async (
  workbook: ExcelJS.Workbook,
  filename: string,
) => {
  const buffer = await workbook.xlsx.writeBuffer()
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })

  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')

  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()

  URL.revokeObjectURL(url)
}

/*  4. COMPONENTE PRINCIPAL */

export default function Proveedores() {
  const [suppliers, setSuppliers] = useState<Supplier[]>(getStoredSuppliers)

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('Todos')

  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [selectedSupplier, setSelectedSupplier] =
    useState<Supplier | null>(null)

  const [form, setForm] = useState<SupplierForm>(emptyForm)
  const [formError, setFormError] = useState('')

  const [exporting, setExporting] = useState(false)
  const [importing, setImporting] = useState(false)

  const [fileMessage, setFileMessage] = useState('')
  const [fileMessageType, setFileMessageType] = useState<
    'success' | 'error'
  >('success')

  const [importResult, setImportResult] = useState<ImportResult | null>(null)

  const fileInputRef = useRef<HTMLInputElement>(null)

  /*  5. GUARDADO AUTOMÁTICO */

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(suppliers))
    } catch (error) {
      console.error('No se pudieron guardar los proveedores:', error)
      setFileMessage(
        'No fue posible guardar los cambios en el almacenamiento local.',
      )
      setFileMessageType('error')
    }
  }, [suppliers])

  /*  6. BÚSQUEDA Y FILTROS */

  const filteredSuppliers = useMemo(() => {
    const normalizedSearch = normalizeText(search)

    return suppliers.filter((supplier) => {
      const searchableValues = [
        supplier.name,
        supplier.identification,
        supplier.contact,
        supplier.phone,
        supplier.email,
        supplier.address,
        ...supplier.products,
      ]

      const matchesSearch = searchableValues.some((value) =>
        normalizeText(String(value)).includes(normalizedSearch),
      )

      const matchesStatus =
        statusFilter === 'Todos' || supplier.status === statusFilter

      return matchesSearch && matchesStatus
    })
  }, [suppliers, search, statusFilter])

  /*  7. INDICADORES */

  const activeCount = suppliers.filter(
    (supplier) => supplier.status === 'Activo',
  ).length

  const inactiveCount = suppliers.filter(
    (supplier) => supplier.status === 'Inactivo',
  ).length

  const totalOrders = suppliers.reduce(
    (total, supplier) => total + supplier.orders,
    0,
  )

  const totalReceived = suppliers.reduce(
    (total, supplier) => total + supplier.received,
    0,
  )

  /*  8. FORMULARIO NUEVO */

  const openNewForm = () => {
    setEditingId(null)
    setForm(emptyForm)
    setFormError('')
    setShowForm(true)
  }

  /*  9. FORMULARIO DE EDICIÓN */

  const openEditForm = (supplier: Supplier) => {
    setEditingId(supplier.id)

    setForm({
      name: supplier.name,
      identification: supplier.identification,
      phone: supplier.phone,
      email: supplier.email,
      address: supplier.address,
      contact: supplier.contact,
      products: supplier.products.join(', '),
    })

    setFormError('')
    setShowForm(true)
  }

  /*  10. CERRAR FORMULARIO */

  const closeForm = () => {
    setShowForm(false)
    setEditingId(null)
    setForm(emptyForm)
    setFormError('')
  }

  /*  11. ACTUALIZAR CAMPOS */

  const updateFormField = (field: keyof SupplierForm, value: string) => {
    setForm((current) => ({ ...current, [field]: value }))
  }

  /*  12. REGISTRAR O ACTUALIZAR PROVEEDOR */

  const handleSave = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setFormError('')

    const name = form.name.trim()
    const identification = form.identification.trim()
    const phone = form.phone.trim()
    const email = form.email.trim()
    const address = form.address.trim()
    const contact = form.contact.trim()

    if (!name || !identification || !phone || !address || !contact) {
      setFormError(
        'Completa todos los campos obligatorios antes de continuar.',
      )
      return
    }

    const duplicatedIdentification = suppliers.some(
      (supplier) =>
        normalizeIdentification(supplier.identification) ===
          normalizeIdentification(identification) &&
        supplier.id !== editingId,
    )

    if (duplicatedIdentification) {
      setFormError(
        'Ya existe un proveedor registrado con esa identificación.',
      )
      return
    }

    const products = [
      ...new Set(
        form.products
          .split(',')
          .map((product) => product.trim())
          .filter(Boolean),
      ),
    ]

    const currentDate = getCurrentDate()

    if (editingId !== null) {
      const updatedSuppliers = suppliers.map((supplier) =>
        supplier.id === editingId
          ? {
              ...supplier,
              name,
              identification,
              phone,
              email,
              address,
              contact,
              products,
              updatedAt: currentDate,
            }
          : supplier,
      )

      setSuppliers(updatedSuppliers)

      const updatedSelected = updatedSuppliers.find(
        (supplier) => supplier.id === editingId,
      )

      if (updatedSelected) setSelectedSupplier(updatedSelected)
    } else {
      const newSupplier: Supplier = {
        id:
          suppliers.length > 0
            ? Math.max(...suppliers.map((supplier) => supplier.id)) + 1
            : 1,
        name,
        identification,
        phone,
        email,
        address,
        contact,
        products,
        orders: 0,
        received: 0,
        status: 'Activo',
        createdAt: currentDate,
        updatedAt: currentDate,
      }

      setSuppliers((current) => [...current, newSupplier])
    }

    closeForm()
    setFileMessage('')
  }

  /*  13. ACTIVAR O DESACTIVAR PROVEEDOR */

  const toggleStatus = (supplier: Supplier) => {
    const updatedSupplier: Supplier = {
      ...supplier,
      status: supplier.status === 'Activo' ? 'Inactivo' : 'Activo',
      updatedAt: getCurrentDate(),
    }

    setSuppliers((current) =>
      current.map((item) =>
        item.id === supplier.id ? updatedSupplier : item,
      ),
    )

    if (selectedSupplier?.id === supplier.id) {
      setSelectedSupplier(updatedSupplier)
    }
  }

  /*  14. PREPARAR DATOS PARA EXPORTAR */

  const getExportRows = () =>
    filteredSuppliers.map((supplier) => ({
      nombre: supplier.name,
      identificacion: supplier.identification,
      telefono: supplier.phone,
      correo: supplier.email || 'No registrado',
      contacto: supplier.contact,
      direccion: supplier.address,
      productos: supplier.products.join(', ') || 'No especificados',
      pedidos: supplier.orders,
      recepciones: supplier.received,
      estado: supplier.status,
      fechaRegistro: formatDate(supplier.createdAt),
    }))

  /*  15. EXPORTAR EXCEL REAL */

  const handleExportExcel = async () => {
    if (filteredSuppliers.length === 0) {
      setFileMessage('No hay proveedores para exportar.')
      setFileMessageType('error')
      return
    }

    try {
      setExporting(true)
      setFileMessage('')

      const workbook = new ExcelJS.Workbook()
      workbook.creator = 'VALERY POS'
      workbook.created = new Date()

      const worksheet = workbook.addWorksheet('Proveedores')

      worksheet.columns = [
        { header: 'Nombre o razón social', key: 'nombre', width: 30 },
        { header: 'Identificación / NIT', key: 'identificacion', width: 22 },
        { header: 'Teléfono', key: 'telefono', width: 18 },
        { header: 'Correo electrónico', key: 'correo', width: 30 },
        { header: 'Persona de contacto', key: 'contacto', width: 25 },
        { header: 'Dirección', key: 'direccion', width: 35 },
        { header: 'Productos suministrados', key: 'productos', width: 40 },
        { header: 'Pedidos registrados', key: 'pedidos', width: 18 },
        { header: 'Mercancías recibidas', key: 'recepciones', width: 20 },
        { header: 'Estado', key: 'estado', width: 15 },
        { header: 'Fecha de registro', key: 'fechaRegistro', width: 22 },
      ]

      worksheet.addRows(getExportRows())

      const header = worksheet.getRow(1)
      header.height = 28
      header.eachCell((cell) => {
        cell.font = { bold: true, color: { argb: 'FFFFFFFF' } }
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FF3978D5' },
        }
        cell.alignment = {
          vertical: 'middle',
          horizontal: 'center',
          wrapText: true,
        }
      })

      worksheet.eachRow((row, rowNumber) => {
        if (rowNumber > 1) {
          row.alignment = { vertical: 'middle', wrapText: true }
          row.height = 24
        }
      })

      worksheet.autoFilter = {
        from: 'A1',
        to: 'K1',
      }

      worksheet.views = [{ state: 'frozen', ySplit: 1 }]

      await downloadWorkbook(workbook, 'directorio-proveedores-valery.xlsx')

      setFileMessage(
        `Se exportaron ${filteredSuppliers.length} proveedores correctamente a Excel.`,
      )
      setFileMessageType('success')
    } catch (error) {
      console.error('Error al exportar Excel:', error)
      setFileMessage('No fue posible generar el archivo Excel.')
      setFileMessageType('error')
    } finally {
      setExporting(false)
    }
  }

  /*  16. DESCARGAR PLANTILLA */

  const handleDownloadTemplate = async () => {
    try {
      const workbook = new ExcelJS.Workbook()
      const worksheet = workbook.addWorksheet('Plantilla proveedores')

      worksheet.columns = [
        { header: EXCEL_HEADERS[0], key: 'name', width: 30 },
        { header: EXCEL_HEADERS[1], key: 'identification', width: 22 },
        { header: EXCEL_HEADERS[2], key: 'phone', width: 18 },
        { header: EXCEL_HEADERS[3], key: 'email', width: 30 },
        { header: EXCEL_HEADERS[4], key: 'contact', width: 25 },
        { header: EXCEL_HEADERS[5], key: 'address', width: 35 },
        { header: EXCEL_HEADERS[6], key: 'products', width: 40 },
      ]

      worksheet.addRow({
        name: 'Ejemplo Droguería Central',
        identification: '900123456',
        phone: '3001234567',
        email: 'contacto@ejemplo.com',
        contact: 'María Pérez',
        address: 'Calle 10 # 20-30',
        products: 'Medicamentos, cuidado personal',
      })

      const header = worksheet.getRow(1)
      header.height = 30
      header.eachCell((cell) => {
        cell.font = { bold: true, color: { argb: 'FFFFFFFF' } }
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FF3978D5' },
        }
        cell.alignment = { vertical: 'middle', wrapText: true }
      })

      worksheet.getRow(2).eachCell((cell) => {
        cell.font = { italic: true, color: { argb: 'FF777777' } }
      })

      workbook.addWorksheet('Instrucciones').addRows([
        ['INSTRUCCIONES PARA IMPORTAR PROVEEDORES'],
        ['1. Completa una fila por cada proveedor.'],
        ['2. Nombre, identificación, teléfono, contacto y dirección son obligatorios.'],
        ['3. La identificación debe ser única.'],
        ['4. Si la identificación ya existe, el registro se omitirá.'],
        ['5. Separa los productos o categorías con comas.'],
        ['6. Puedes dejar el correo electrónico vacío.'],
        ['7. No cambies los encabezados de la primera fila.'],
        ['8. Elimina la fila de ejemplo antes de importar tus datos reales.'],
      ])

      await downloadWorkbook(workbook, 'plantilla-proveedores-valery.xlsx')

      setFileMessage('Plantilla descargada correctamente.')
      setFileMessageType('success')
    } catch (error) {
      console.error('Error al generar plantilla:', error)
      setFileMessage('No fue posible generar la plantilla.')
      setFileMessageType('error')
    }
  }

  /*  17. IDENTIFICAR COLUMNAS DEL ARCHIVO */

  const getColumnIndexes = (worksheet: ExcelJS.Worksheet) => {
    const headerRow = worksheet.getRow(1)
    const indexes: Record<string, number> = {}

    headerRow.eachCell((cell, columnNumber) => {
      const header = normalizeHeader(getCellText(cell.value))

      if (
        ['nombreorazonsocial', 'nombre', 'proveedor', 'razonsocial'].includes(
          header,
        )
      ) indexes.name = columnNumber

      if (
        ['identificacionnit', 'identificacion', 'nit', 'documento'].includes(
          header,
        )
      ) indexes.identification = columnNumber

      if (['telefono', 'celular', 'telefonocontacto'].includes(header)) {
        indexes.phone = columnNumber
      }

      if (['correoelectronico', 'correo', 'email'].includes(header)) {
        indexes.email = columnNumber
      }

      if (
        ['personadecontacto', 'contacto', 'responsable'].includes(header)
      ) indexes.contact = columnNumber

      if (['direccion', 'ubicacion'].includes(header)) {
        indexes.address = columnNumber
      }

      if (
        [
          'productossuministrados',
          'productos',
          'categorias',
          'productoscategorias',
        ].includes(header)
      ) indexes.products = columnNumber
    })

    return indexes
  }

  /*  18. IMPORTAR PROVEEDORES DESDE EXCEL */

  const handleImportExcel = async (
    event: ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0]
    if (!file) return

    setImportResult(null)
    setFileMessage('')

    const extension = file.name.split('.').pop()?.toLowerCase()

    if (extension !== 'xlsx') {
      setFileMessage('Selecciona un archivo de Excel con extensión .xlsx.')
      setFileMessageType('error')
      event.target.value = ''
      return
    }

    try {
      setImporting(true)

      const workbook = new ExcelJS.Workbook()
      const buffer = await file.arrayBuffer()
      await workbook.xlsx.load(buffer)

      const worksheet = workbook.worksheets[0]

      if (!worksheet || worksheet.rowCount < 2) {
        throw new Error('El archivo no contiene filas para importar.')
      }

      const indexes = getColumnIndexes(worksheet)

      const requiredColumns = [
        'name',
        'identification',
        'phone',
        'contact',
        'address',
      ]

      const missingColumns = requiredColumns.filter(
        (column) => !indexes[column],
      )

      if (missingColumns.length > 0) {
        throw new Error(
          'Faltan columnas obligatorias. Descarga y utiliza la plantilla de VALERY POS.',
        )
      }

      const existingIds = new Set(
        suppliers.map((supplier) =>
          normalizeIdentification(supplier.identification),
        ),
      )

      const importedIds = new Set<string>()
      const productsToAdd: Supplier[] = []
      const details: string[] = []

      let duplicated = 0
      let rejected = 0

      worksheet.eachRow((row, rowNumber) => {
        if (rowNumber === 1) return

        const read = (key: string) =>
          indexes[key] ? getCellText(row.getCell(indexes[key]).value) : ''

        const name = read('name')
        const identification = read('identification')
        const phone = read('phone')
        const email = read('email')
        const contact = read('contact')
        const address = read('address')
        const productsText = read('products')

        const isEmptyRow = [
          name,
          identification,
          phone,
          email,
          contact,
          address,
          productsText,
        ].every((value) => !value.trim())

        if (isEmptyRow) return

        if (!name || !identification || !phone || !contact || !address) {
          rejected++
          details.push(`Fila ${rowNumber}: faltan campos obligatorios.`)
          return
        }

        const normalizedId = normalizeIdentification(identification)

        if (!normalizedId) {
          rejected++
          details.push(`Fila ${rowNumber}: identificación inválida.`)
          return
        }

        if (existingIds.has(normalizedId) || importedIds.has(normalizedId)) {
          duplicated++
          details.push(
            `Fila ${rowNumber}: identificación ${identification} duplicada; se omitió.`,
          )
          return
        }

        if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          rejected++
          details.push(`Fila ${rowNumber}: correo electrónico inválido.`)
          return
        }

        const products = [
          ...new Set(
            productsText
              .split(',')
              .map((product) => product.trim())
              .filter(Boolean),
          ),
        ]

        const now = getCurrentDate()
        const nextId =
          Math.max(
            0,
            ...suppliers.map((supplier) => supplier.id),
            ...productsToAdd.map((supplier) => supplier.id),
          ) + 1

        productsToAdd.push({
          id: nextId,
          name: name.trim(),
          identification: identification.trim(),
          phone: phone.trim(),
          email: email.trim(),
          address: address.trim(),
          contact: contact.trim(),
          products,
          orders: 0,
          received: 0,
          status: 'Activo',
          createdAt: now,
          updatedAt: now,
        })

        importedIds.add(normalizedId)
      })

      if (productsToAdd.length > 0) {
        setSuppliers((current) => [...current, ...productsToAdd])
      }

      const result: ImportResult = {
        imported: productsToAdd.length,
        duplicated,
        rejected,
        details,
      }

      setImportResult(result)

      setFileMessage(
        `Importación finalizada: ${result.imported} importados, ${result.duplicated} duplicados y ${result.rejected} rechazados.`,
      )

      setFileMessageType(
        result.imported > 0 || result.duplicated > 0
          ? 'success'
          : 'error',
      )
    } catch (error) {
      console.error('Error al importar proveedores:', error)
      setFileMessage(
        error instanceof Error
          ? error.message
          : 'No fue posible leer el archivo de Excel.',
      )
      setFileMessageType('error')
    } finally {
      setImporting(false)
      event.target.value = ''
    }
  }

  /*  19. EXPORTAR PDF */

  const handleExportPdf = () => {
    if (filteredSuppliers.length === 0) {
      setFileMessage('No hay proveedores para exportar.')
      setFileMessageType('error')
      return
    }

    try {
      const rows = getExportRows().map((supplier) => ({
        nombre: supplier.nombre,
        identificacion: supplier.identificacion,
        telefono: supplier.telefono,
        contacto: supplier.contacto,
        productos: supplier.productos,
        estado: supplier.estado,
      }))

      exportTableToPdf({
        title: 'Directorio de proveedores',
        subtitle: `VALERY POS | Fecha de generación: ${new Date().toLocaleDateString('es-CO')}`,
        filename: 'directorio-proveedores-valery',
        orientation: 'landscape',
        columns: [
          { header: 'Proveedor', dataKey: 'nombre' },
          { header: 'Identificación', dataKey: 'identificacion' },
          { header: 'Teléfono', dataKey: 'telefono' },
          { header: 'Contacto', dataKey: 'contacto' },
          { header: 'Productos', dataKey: 'productos' },
          { header: 'Estado', dataKey: 'estado' },
        ],
        rows,
      })

      setFileMessage(
        `Se generó el PDF con ${filteredSuppliers.length} proveedores.`,
      )
      setFileMessageType('success')
    } catch (error) {
      console.error('Error al exportar PDF:', error)
      setFileMessage('No fue posible generar el archivo PDF.')
      setFileMessageType('error')
    }
  }

  /*  20. LIMPIAR FILTROS */

  const clearFilters = () => {
    setSearch('')
    setStatusFilter('Todos')
  }

  /*  21. VISTA */

  return (
    <main className="suppliers-page">
      <header className="suppliers-heading">
        <div>
          <h1>Gestión de Proveedores</h1>
          <p>
            Administra tus proveedores, contactos, pedidos y mercancía recibida.
          </p>
        </div>

        <button
          type="button"
          className="supplier-primary-button"
          onClick={openNewForm}
        >
          <Plus size={18} />
          Nuevo proveedor
        </button>
      </header>

      {/* INDICADORES */}

      <section className="supplier-stats">
        <article className="supplier-stat-card stat-blue">
          <div className="supplier-stat-top">
            <span>Total proveedores</span>
            <span className="supplier-stat-icon"><Truck size={21} /></span>
          </div>
          <strong>{suppliers.length}</strong>
          <small>Proveedores registrados</small>
        </article>

        <article className="supplier-stat-card stat-green">
          <div className="supplier-stat-top">
            <span>Proveedores activos</span>
            <span className="supplier-stat-icon"><CheckCircle2 size={21} /></span>
          </div>
          <strong>{activeCount}</strong>
          <small>{inactiveCount} proveedores inactivos</small>
        </article>

        <article className="supplier-stat-card stat-purple">
          <div className="supplier-stat-top">
            <span>Pedidos registrados</span>
            <span className="supplier-stat-icon"><ClipboardList size={21} /></span>
          </div>
          <strong>{totalOrders}</strong>
          <small>
            {totalOrders > 0
              ? 'Pedidos registrados'
              : 'Pendiente de módulo de compras'}
          </small>
        </article>

        <article className="supplier-stat-card stat-pink">
          <div className="supplier-stat-top">
            <span>Recepciones</span>
            <span className="supplier-stat-icon"><Package size={21} /></span>
          </div>
          <strong>{totalReceived}</strong>
          <small>
            {totalReceived > 0
              ? 'Mercancías recibidas'
              : 'Pendiente de módulo de recepción'}
          </small>
        </article>
      </section>

      {/* BÚSQUEDA Y FILTROS */}

      <section className="supplier-toolbar">
        <div className="supplier-search">
          <Search size={19} />
          <input
            type="search"
            placeholder="Buscar por nombre, identificación, contacto o teléfono..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />

          {search && (
            <button
              type="button"
              aria-label="Limpiar búsqueda"
              onClick={() => setSearch('')}
            >
              <X size={17} />
            </button>
          )}
        </div>

        <select
          className="supplier-filter"
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value)}
          aria-label="Filtrar por estado"
        >
          <option value="Todos">Todos los estados</option>
          <option value="Activo">Activos</option>
          <option value="Inactivo">Inactivos</option>
        </select>
      </section>

      {/* HERRAMIENTAS DE ARCHIVOS */}

      <section className="supplier-export-toolbar">
        <div className="supplier-export-info">
          <div className="supplier-export-icon">
            <Download size={19} />
          </div>
          <div>
            <strong>Importar y exportar directorio</strong>
            <span>
              {filteredSuppliers.length} proveedores coinciden con los filtros.
            </span>
          </div>
        </div>

        <div className="supplier-export-actions">
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx"
            hidden
            onChange={handleImportExcel}
          />

          <button
            type="button"
            className="supplier-secondary-button supplier-import-button"
            onClick={() => fileInputRef.current?.click()}
            disabled={importing}
          >
            <Upload size={17} />
            {importing ? 'Importando...' : 'Importar Excel'}
          </button>

          <button
            type="button"
            className="supplier-secondary-button supplier-template-button"
            onClick={handleDownloadTemplate}
          >
            <Download size={17} />
            Plantilla
          </button>

          <button
            type="button"
            className="supplier-secondary-button supplier-excel-button"
            onClick={handleExportExcel}
            disabled={exporting || filteredSuppliers.length === 0}
          >
            <FileSpreadsheet size={17} />
            {exporting ? 'Generando...' : 'Exportar Excel'}
          </button>

          <button
            type="button"
            className="supplier-secondary-button supplier-pdf-button"
            onClick={handleExportPdf}
            disabled={filteredSuppliers.length === 0}
          >
            <FileText size={17} />
            Exportar PDF
          </button>
        </div>
      </section>

      {/* MENSAJE DE OPERACIÓN */}

      {fileMessage && (
        <div
          className={`supplier-file-message ${fileMessageType}`}
          role="status"
        >
          {fileMessageType === 'success'
            ? <CheckCircle2 size={17} />
            : <AlertCircle size={17} />}

          <span>{fileMessage}</span>

          <button
            type="button"
            onClick={() => setFileMessage('')}
            aria-label="Cerrar mensaje"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* RESULTADO DE IMPORTACIÓN */}

      {importResult && (
        <section className="supplier-import-result">
          <div className="supplier-import-result-heading">
            <strong>Resultado de la importación</strong>
            <button
              type="button"
              onClick={() => setImportResult(null)}
              aria-label="Cerrar resultado"
            >
              <X size={17} />
            </button>
          </div>

          <div className="supplier-import-result-stats">
            <div>
              <strong>{importResult.imported}</strong>
              <span>Importados</span>
            </div>
            <div>
              <strong>{importResult.duplicated}</strong>
              <span>Duplicados omitidos</span>
            </div>
            <div>
              <strong>{importResult.rejected}</strong>
              <span>Filas rechazadas</span>
            </div>
          </div>

          {importResult.details.length > 0 && (
            <details className="supplier-import-details">
              <summary>Ver detalles de filas omitidas o rechazadas</summary>
              <ul>
                {importResult.details.map((detail, index) => (
                  <li key={`${index}-${detail}`}>{detail}</li>
                ))}
              </ul>
            </details>
          )}
        </section>
      )}

      {/* DIRECTORIO */}

      <section className="supplier-table-panel">
        <div className="supplier-table-heading">
          <div>
            <h2>Directorio de proveedores</h2>
            <p>Consulta y administra la información de tus proveedores.</p>
          </div>
          <span className="supplier-result-count">
            {filteredSuppliers.length} resultados
          </span>
        </div>

        <div className="supplier-table-scroll">
          <table className="supplier-table">
            <thead>
              <tr>
                <th>PROVEEDOR</th>
                <th>IDENTIFICACIÓN</th>
                <th>CONTACTO</th>
                <th>TELÉFONO</th>
                <th>PRODUCTOS</th>
                <th>PEDIDOS</th>
                <th>ESTADO</th>
                <th>ACCIONES</th>
              </tr>
            </thead>

            <tbody>
              {filteredSuppliers.map((supplier) => (
                <tr key={supplier.id}>
                  <td>
                    <div className="supplier-name-cell">
                      <span className="supplier-avatar"><Truck size={19} /></span>
                      <div>
                        <strong>{supplier.name}</strong>
                        <small>{supplier.address}</small>
                      </div>
                    </div>
                  </td>

                  <td>{supplier.identification}</td>
                  <td>{supplier.contact}</td>
                  <td>{supplier.phone}</td>

                  <td>
                    <div className="supplier-product-tags">
                      {supplier.products.slice(0, 2).map((product) => (
                        <span key={product}>{product}</span>
                      ))}
                      {supplier.products.length > 2 && (
                        <span>+{supplier.products.length - 2}</span>
                      )}
                      {supplier.products.length === 0 && (
                        <span>Sin categorías</span>
                      )}
                    </div>
                  </td>

                  <td>
                    <strong className="supplier-order-number">
                      {supplier.orders}
                    </strong>
                  </td>

                  <td>
                    <span
                      className={`supplier-status ${
                        supplier.status === 'Activo'
                          ? 'is-active'
                          : 'is-inactive'
                      }`}
                    >
                      {supplier.status}
                    </span>
                  </td>

                  <td>
                    <div className="supplier-actions">
                      <button
                        type="button"
                        title="Ver detalles"
                        aria-label={`Ver detalles de ${supplier.name}`}
                        onClick={() => setSelectedSupplier(supplier)}
                      >
                        <Eye size={17} />
                      </button>

                      <button
                        type="button"
                        title="Editar proveedor"
                        aria-label={`Editar ${supplier.name}`}
                        onClick={() => openEditForm(supplier)}
                      >
                        <Pencil size={17} />
                      </button>

                      <button
                        type="button"
                        title={
                          supplier.status === 'Activo'
                            ? 'Desactivar proveedor'
                            : 'Activar proveedor'
                        }
                        aria-label={`Cambiar estado de ${supplier.name}`}
                        onClick={() => toggleStatus(supplier)}
                      >
                        <Power size={17} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}

              {filteredSuppliers.length === 0 && (
                <tr>
                  <td colSpan={8}>
                    <div className="supplier-empty">
                      <Users size={34} />
                      <strong>
                        {suppliers.length === 0
                          ? 'Todavía no tienes proveedores registrados'
                          : 'No se encontraron proveedores'}
                      </strong>
                      <span>
                        {suppliers.length === 0
                          ? 'Registra tu primer proveedor para comenzar a organizar tus compras.'
                          : 'Prueba con otro término o cambia el filtro.'}
                      </span>

                      {suppliers.length === 0 ? (
                        <button
                          type="button"
                          className="supplier-primary-button"
                          onClick={openNewForm}
                        >
                          <Plus size={17} />
                          Registrar primer proveedor
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="supplier-secondary-button"
                          onClick={clearFilters}
                        >
                          Limpiar filtros
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* FORMULARIO DE REGISTRO Y EDICIÓN */}

      {showForm && (
        <div
          className="supplier-modal-backdrop"
          onMouseDown={closeForm}
        >
          <section
            className="supplier-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="supplier-form-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="supplier-modal-header">
              <div>
                <h2 id="supplier-form-title">
                  {editingId !== null
                    ? 'Editar proveedor'
                    : 'Registrar proveedor'}
                </h2>
                <p>Completa los datos de identificación y contacto.</p>
              </div>

              <button
                type="button"
                className="supplier-close-button"
                onClick={closeForm}
                aria-label="Cerrar formulario"
              >
                <X size={21} />
              </button>
            </div>

            <form onSubmit={handleSave}>
              <div className="supplier-form-grid">
                <label className="supplier-form-field supplier-field-full">
                  Nombre o razón social *
                  <input
                    required
                    maxLength={150}
                    value={form.name}
                    onChange={(event) =>
                      updateFormField('name', event.target.value)
                    }
                    placeholder="Nombre del proveedor"
                  />
                </label>

                <label className="supplier-form-field">
                  Identificación / NIT *
                  <input
                    required
                    maxLength={30}
                    value={form.identification}
                    onChange={(event) =>
                      updateFormField('identification', event.target.value)
                    }
                    placeholder="Número de identificación"
                  />
                </label>

                <label className="supplier-form-field">
                  Teléfono *
                  <input
                    required
                    maxLength={30}
                    value={form.phone}
                    onChange={(event) =>
                      updateFormField('phone', event.target.value)
                    }
                    placeholder="Número de contacto"
                  />
                </label>

                <label className="supplier-form-field">
                  Correo electrónico
                  <input
                    type="email"
                    maxLength={120}
                    value={form.email}
                    onChange={(event) =>
                      updateFormField('email', event.target.value)
                    }
                    placeholder="correo@ejemplo.com"
                  />
                </label>

                <label className="supplier-form-field">
                  Persona de contacto *
                  <input
                    required
                    maxLength={100}
                    value={form.contact}
                    onChange={(event) =>
                      updateFormField('contact', event.target.value)
                    }
                    placeholder="Nombre del contacto"
                  />
                </label>

                <label className="supplier-form-field supplier-field-full">
                  Dirección *
                  <input
                    required
                    maxLength={180}
                    value={form.address}
                    onChange={(event) =>
                      updateFormField('address', event.target.value)
                    }
                    placeholder="Dirección del proveedor"
                  />
                </label>

                <label className="supplier-form-field supplier-field-full">
                  Productos o categorías que suministra
                  <input
                    value={form.products}
                    maxLength={300}
                    onChange={(event) =>
                      updateFormField('products', event.target.value)
                    }
                    placeholder="Ejemplo: medicamentos, cosméticos, cuidado capilar"
                  />
                  <small>Separa cada producto o categoría con una coma.</small>
                </label>
              </div>

              {formError && (
                <div className="supplier-form-error" role="alert">
                  {formError}
                </div>
              )}

              <div className="supplier-modal-actions">
                <button
                  type="button"
                  className="supplier-secondary-button"
                  onClick={closeForm}
                >
                  Cancelar
                </button>

                <button
                  type="submit"
                  className="supplier-primary-button"
                >
                  {editingId !== null
                    ? 'Guardar cambios'
                    : 'Registrar proveedor'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* DETALLE DEL PROVEEDOR */}

      {selectedSupplier && (
        <div
          className="supplier-modal-backdrop"
          onMouseDown={() => setSelectedSupplier(null)}
        >
          <section
            className="supplier-modal supplier-detail-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="supplier-detail-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="supplier-modal-header">
              <div>
                <h2 id="supplier-detail-title">Detalle del proveedor</h2>
                <p>Información general y actividad registrada.</p>
              </div>

              <button
                type="button"
                className="supplier-close-button"
                onClick={() => setSelectedSupplier(null)}
                aria-label="Cerrar detalles"
              >
                <X size={21} />
              </button>
            </div>

            <div className="supplier-detail-name">
              <span className="supplier-detail-avatar"><Truck size={25} /></span>
              <div>
                <h3>{selectedSupplier.name}</h3>
                <span
                  className={`supplier-status ${
                    selectedSupplier.status === 'Activo'
                      ? 'is-active'
                      : 'is-inactive'
                  }`}
                >
                  {selectedSupplier.status}
                </span>
              </div>
            </div>

            <div className="supplier-detail-grid">
              <div>
                <span><ClipboardList size={16} /> Identificación</span>
                <strong>{selectedSupplier.identification}</strong>
              </div>

              <div>
                <span><Phone size={16} /> Teléfono</span>
                <strong>{selectedSupplier.phone}</strong>
              </div>

              <div>
                <span><Mail size={16} /> Correo</span>
                <strong>{selectedSupplier.email || 'No registrado'}</strong>
              </div>

              <div>
                <span><UserRound size={16} /> Contacto</span>
                <strong>{selectedSupplier.contact}</strong>
              </div>

              <div className="supplier-detail-full">
                <span><MapPin size={16} /> Dirección</span>
                <strong>{selectedSupplier.address}</strong>
              </div>
            </div>

            <div className="supplier-detail-section">
              <h3><ShoppingBag size={18} /> Productos relacionados</h3>
              <div className="supplier-product-tags">
                {selectedSupplier.products.length > 0
                  ? selectedSupplier.products.map((product) => (
                      <span key={product}>{product}</span>
                    ))
                  : <small>Sin productos relacionados registrados.</small>}
              </div>
            </div>

            <div className="supplier-detail-metrics">
              <div>
                <span>Pedidos registrados</span>
                <strong>{selectedSupplier.orders}</strong>
              </div>
              <div>
                <span>Mercancías recibidas</span>
                <strong>{selectedSupplier.received}</strong>
              </div>
            </div>

            <div className="supplier-detail-section">
              <h3><ClipboardList size={18} /> Registro del proveedor</h3>
              <div className="supplier-detail-grid">
                <div>
                  <span>Fecha de creación</span>
                  <strong>{formatDate(selectedSupplier.createdAt)}</strong>
                </div>
                <div>
                  <span>Última actualización</span>
                  <strong>{formatDate(selectedSupplier.updatedAt)}</strong>
                </div>
              </div>
            </div>

            <p className="supplier-history-note">
              Los pedidos y las recepciones se actualizarán cuando estén
              conectados los módulos de compras y recepción de mercancía.
              Actualmente estos indicadores no representan movimientos
              comerciales registrados.
            </p>

            <div className="supplier-modal-actions">
              <button
                type="button"
                className="supplier-secondary-button"
                onClick={() => setSelectedSupplier(null)}
              >
                Cerrar
              </button>

              <button
                type="button"
                className="supplier-primary-button"
                onClick={() => {
                  const supplierToEdit = selectedSupplier
                  setSelectedSupplier(null)
                  openEditForm(supplierToEdit)
                }}
              >
                <Pencil size={16} />
                Editar proveedor
              </button>
            </div>
          </section>
        </div>
      )}
    </main>
  )
}