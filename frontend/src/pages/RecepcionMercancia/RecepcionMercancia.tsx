
import { useMemo, useState } from 'react'
import {
  PackageCheck,
  Truck,
  ClipboardList,
  Search,
  Plus,
  Trash2,
  CalendarDays,
  FileText,
  CheckCircle2,
  Clock3,
  AlertTriangle,
  X,
  Eye,
  Package,
  Boxes,
  ChevronDown,
} from 'lucide-react'

import './RecepcionMercancia.css'

type ReceiptStatus = 'Pendiente' | 'Recibida' | 'Recibida parcialmente'

interface Supplier {
  id: number
  name: string
}

interface Product {
  id: number
  name: string
  category: string
  unit: string
}

interface ReceiptItem {
  id: number
  productId: number
  productName: string
  category: string
  unit: string
  quantityOrdered: number
  quantityReceived: number
  lot: string
  expirationDate: string
  notes: string
}

interface Receipt {
  id: number
  supplier: string
  document: string
  date: string
  status: ReceiptStatus
  items: ReceiptItem[]
  observations: string
}

const suppliers: Supplier[] = [
  { id: 1, name: 'Distribuidora La Rebaja' },
  { id: 2, name: 'Droguería Nacional' },
  { id: 3, name: 'Comercializadora del Valle' },
  { id: 4, name: 'Distribuciones Cosméticas' },
]

const products: Product[] = [
  { id: 1, name: 'Acetaminofén 500 mg', category: 'Medicamentos', unit: 'Caja' },
  { id: 2, name: 'Ibuprofeno 400 mg', category: 'Medicamentos', unit: 'Caja' },
  { id: 3, name: 'Alcohol antiséptico', category: 'Primeros auxilios', unit: 'Unidad' },
  { id: 4, name: 'Shampoo L’mar', category: 'Cuidado capilar', unit: 'Unidad' },
  { id: 5, name: 'Tratamiento capilar', category: 'Cuidado capilar', unit: 'Unidad' },
  { id: 6, name: 'Esmalte Vogue', category: 'Uñas', unit: 'Unidad' },
  { id: 7, name: 'Crema hidratante', category: 'Cuidado facial', unit: 'Unidad' },
  { id: 8, name: 'Algodón', category: 'Primeros auxilios', unit: 'Paquete' },
]

const initialReceipts: Receipt[] = [
  {
    id: 1001,
    supplier: 'Distribuidora La Rebaja',
    document: 'FAC-4582',
    date: '2026-11-28',
    status: 'Recibida',
    observations: 'Mercancía recibida correctamente.',
    items: [
      {
        id: 1,
        productId: 1,
        productName: 'Acetaminofén 500 mg',
        category: 'Medicamentos',
        unit: 'Caja',
        quantityOrdered: 20,
        quantityReceived: 20,
        lot: 'ACE-2026',
        expirationDate: '2027-12-31',
        notes: '',
      },
    ],
  },
  {
    id: 1002,
    supplier: 'Distribuciones Cosméticas',
    document: 'REM-1025',
    date: '2026-11-30',
    status: 'Recibida parcialmente',
    observations: 'Quedaron unidades pendientes.',
    items: [
      {
        id: 2,
        productId: 4,
        productName: 'Shampoo L’mar',
        category: 'Cuidado capilar',
        unit: 'Unidad',
        quantityOrdered: 15,
        quantityReceived: 10,
        lot: 'LM-025',
        expirationDate: '',
        notes: 'Faltaron 5 unidades.',
      },
    ],
  },
]

const today = () => new Date().toISOString().slice(0, 10)

const createEmptyItem = (): ReceiptItem => ({
  id: Date.now() + Math.random(),
  productId: 0,
  productName: '',
  category: '',
  unit: 'Unidad',
  quantityOrdered: 1,
  quantityReceived: 1,
  lot: '',
  expirationDate: '',
  notes: '',
})

function formatDate(date: string) {
  if (!date) return '—'

  return new Date(`${date}T00:00:00`).toLocaleDateString('es-CO', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

function getStatus(items: ReceiptItem[]): ReceiptStatus {
  const ordered = items.reduce((sum, item) => sum + item.quantityOrdered, 0)
  const received = items.reduce((sum, item) => sum + item.quantityReceived, 0)

  if (received === 0) return 'Pendiente'
  if (received < ordered) return 'Recibida parcialmente'
  return 'Recibida'
}

export default function RecepcionMercancia() {
  const [receipts, setReceipts] = useState<Receipt[]>(initialReceipts)
  const [showForm, setShowForm] = useState(false)
  const [showDetail, setShowDetail] = useState<Receipt | null>(null)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('Todos')

  const [supplierId, setSupplierId] = useState('')
  const [documentNumber, setDocumentNumber] = useState('')
  const [receiptDate, setReceiptDate] = useState(today())
  const [observations, setObservations] = useState('')
  const [items, setItems] = useState<ReceiptItem[]>([createEmptyItem()])
  const [formError, setFormError] = useState('')
  const [confirmReceipt, setConfirmReceipt] = useState(false)

  const filteredReceipts = useMemo(() => {
    return receipts.filter((receipt) => {
      const matchesSearch =
        receipt.supplier.toLowerCase().includes(search.toLowerCase()) ||
        receipt.document.toLowerCase().includes(search.toLowerCase()) ||
        String(receipt.id).includes(search)

      const matchesStatus =
        statusFilter === 'Todos' || receipt.status === statusFilter

      return matchesSearch && matchesStatus
    })
  }, [receipts, search, statusFilter])

  const totalReceipts = receipts.length
  const completedReceipts = receipts.filter((r) => r.status === 'Recibida').length
  const partialReceipts = receipts.filter(
    (r) => r.status === 'Recibida parcialmente',
  ).length
  const totalUnits = receipts.reduce(
    (sum, receipt) =>
      sum +
      receipt.items.reduce((itemSum, item) => itemSum + item.quantityReceived, 0),
    0,
  )

  const orderedUnits = items.reduce(
    (sum, item) => sum + (Number(item.quantityOrdered) || 0),
    0,
  )

  const receivedUnits = items.reduce(
    (sum, item) => sum + (Number(item.quantityReceived) || 0),
    0,
  )

  function resetForm() {
    setSupplierId('')
    setDocumentNumber('')
    setReceiptDate(today())
    setObservations('')
    setItems([createEmptyItem()])
    setFormError('')
    setConfirmReceipt(false)
    setShowForm(false)
  }

  function updateItem(id: number, field: keyof ReceiptItem, value: string | number) {
    setItems((current) =>
      current.map((item) => {
        if (item.id !== id) return item

        if (field === 'productId') {
          const product = products.find((p) => p.id === Number(value))

          return {
            ...item,
            productId: Number(value),
            productName: product?.name ?? '',
            category: product?.category ?? '',
            unit: product?.unit ?? 'Unidad',
          }
        }

        return { ...item, [field]: value }
      }),
    )
  }

  function addItem() {
    setItems((current) => [...current, createEmptyItem()])
  }

  function removeItem(id: number) {
    setItems((current) => {
      if (current.length === 1) return current
      return current.filter((item) => item.id !== id)
    })
  }

  function validateForm() {
    if (!supplierId) return 'Selecciona el proveedor de la mercancía.'
    if (!documentNumber.trim()) return 'Ingresa el número del documento.'
    if (!receiptDate) return 'Selecciona la fecha de recepción.'
    if (items.length === 0) return 'Agrega al menos un producto.'

    for (const item of items) {
      if (!item.productId) return 'Selecciona un producto en cada fila.'
      if (item.quantityOrdered < 1) return 'La cantidad pedida debe ser mayor a cero.'
      if (item.quantityReceived < 0) return 'La cantidad recibida no puede ser negativa.'
      if (item.quantityReceived > item.quantityOrdered) {
        return `La cantidad recibida de ${item.productName} supera la cantidad pedida.`
      }
      if (item.quantityReceived > 0 && !item.lot.trim()) {
        return `Ingresa el lote de ${item.productName}.`
      }
    }

    return ''
  }

  function saveReceipt() {
    const error = validateForm()

    if (error) {
      setFormError(error)
      setConfirmReceipt(false)
      return
    }

    setFormError('')
    setConfirmReceipt(true)
  }

  function confirmAndRegister() {
    const supplier = suppliers.find((s) => s.id === Number(supplierId))

    if (!supplier) return

    const newReceipt: Receipt = {
      id: Date.now(),
      supplier: supplier.name,
      document: documentNumber.trim(),
      date: receiptDate,
      status: getStatus(items),
      items: items.map((item) => ({ ...item })),
      observations: observations.trim(),
    }

    setReceipts((current) => [newReceipt, ...current])
    setConfirmReceipt(false)
    resetForm()
  }

  function openNewReceipt() {
    resetForm()
    setShowForm(true)
  }

  return (
    <main className="recepcion-page">
      <header className="recepcion-heading">
        <div className="recepcion-heading-info">
          <div className="recepcion-title-icon">
            <PackageCheck size={25} />
          </div>

          <div>
            <span className="recepcion-eyebrow">GESTIÓN DE ABASTECIMIENTO</span>
            <h1>Recepción de mercancía</h1>
            <p>Registra, verifica y controla los productos que llegan al negocio.</p>
          </div>
        </div>

        <button className="recepcion-primary-btn" onClick={openNewReceipt}>
          <Plus size={19} />
          Nueva recepción
        </button>
      </header>

      <section className="recepcion-stats">
        <article className="recepcion-stat-card stat-purple">
          <div className="recepcion-stat-icon"><ClipboardList size={22} /></div>
          <div>
            <span>Recepciones registradas</span>
            <strong>{totalReceipts}</strong>
            <small>Documentos registrados</small>
          </div>
        </article>

        <article className="recepcion-stat-card stat-blue">
          <div className="recepcion-stat-icon"><CheckCircle2 size={22} /></div>
          <div>
            <span>Recepciones completas</span>
            <strong>{completedReceipts}</strong>
            <small>Mercancía recibida</small>
          </div>
        </article>

        <article className="recepcion-stat-card stat-pink">
          <div className="recepcion-stat-icon"><AlertTriangle size={22} /></div>
          <div>
            <span>Recepciones parciales</span>
            <strong>{partialReceipts}</strong>
            <small>Con cantidades pendientes</small>
          </div>
        </article>

        <article className="recepcion-stat-card stat-green">
          <div className="recepcion-stat-icon"><Boxes size={22} /></div>
          <div>
            <span>Unidades recibidas</span>
            <strong>{totalUnits.toLocaleString('es-CO')}</strong>
            <small>En el historial registrado</small>
          </div>
        </article>
      </section>

      <section className="recepcion-workspace">
        <div className="recepcion-section-heading">
          <div>
            <h2>Historial de recepciones</h2>
            <p>Consulta los documentos y verifica el estado de cada entrega.</p>
          </div>
          <span className="recepcion-record-count">
            {filteredReceipts.length} registros
          </span>
        </div>

        <div className="recepcion-toolbar">
          <div className="recepcion-search">
            <Search size={19} />
            <input
              type="text"
              placeholder="Buscar proveedor, documento o número..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="recepcion-filter">
            <label htmlFor="receipt-status">Estado</label>
            <select
              id="receipt-status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="Todos">Todos los estados</option>
              <option value="Recibida">Recibida</option>
              <option value="Recibida parcialmente">Parcial</option>
              <option value="Pendiente">Pendiente</option>
            </select>
            <ChevronDown size={15} />
          </div>
        </div>

        <div className="recepcion-table-container">
          <table className="recepcion-table">
            <thead>
              <tr>
                <th>Recepción</th>
                <th>Proveedor</th>
                <th>Documento</th>
                <th>Fecha</th>
                <th>Productos</th>
                <th>Unidades</th>
                <th>Estado</th>
                <th>Detalle</th>
              </tr>
            </thead>

            <tbody>
              {filteredReceipts.map((receipt) => {
                const units = receipt.items.reduce(
                  (sum, item) => sum + item.quantityReceived,
                  0,
                )

                return (
                  <tr key={receipt.id}>
                    <td>
                      <span className="recepcion-id">#{receipt.id}</span>
                    </td>
                    <td>
                      <div className="recepcion-supplier-cell">
                        <span className="recepcion-supplier-icon"><Truck size={17} /></span>
                        <strong>{receipt.supplier}</strong>
                      </div>
                    </td>
                    <td>{receipt.document}</td>
                    <td>{formatDate(receipt.date)}</td>
                    <td>{receipt.items.length}</td>
                    <td><strong>{units}</strong></td>
                    <td>
                      <span className={`recepcion-status status-${receipt.status === 'Recibida' ? 'complete' : receipt.status === 'Pendiente' ? 'pending' : 'partial'}`}>
                        {receipt.status === 'Recibida' && <CheckCircle2 size={14} />}
                        {receipt.status === 'Pendiente' && <Clock3 size={14} />}
                        {receipt.status === 'Recibida parcialmente' && <AlertTriangle size={14} />}
                        {receipt.status}
                      </span>
                    </td>
                    <td>
                      <button
                        className="recepcion-icon-btn"
                        title="Ver detalle"
                        onClick={() => setShowDetail(receipt)}
                      >
                        <Eye size={18} />
                      </button>
                    </td>
                  </tr>
                )
              })}

              {filteredReceipts.length === 0 && (
                <tr>
                  <td colSpan={8}>
                    <div className="recepcion-empty">
                      <Package size={35} />
                      <strong>No se encontraron recepciones</strong>
                      <span>Prueba con otro término de búsqueda o cambia el filtro.</span>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {showForm && (
        <div className="recepcion-modal-overlay">
          <section className="recepcion-modal recepcion-form-modal">
            <div className="recepcion-modal-header">
              <div>
                <span className="recepcion-eyebrow">NUEVO REGISTRO</span>
                <h2>Registrar recepción</h2>
                <p>Completa los datos de la mercancía entregada por el proveedor.</p>
              </div>
              <button className="recepcion-close-btn" onClick={resetForm}>
                <X size={21} />
              </button>
            </div>

            <div className="recepcion-modal-body">
              <div className="recepcion-form-grid">
                <div className="recepcion-field">
                  <label>Proveedor <span>*</span></label>
                  <select value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
                    <option value="">Seleccionar proveedor</option>
                    {suppliers.map((supplier) => (
                      <option key={supplier.id} value={supplier.id}>{supplier.name}</option>
                    ))}
                  </select>
                </div>

                <div className="recepcion-field">
                  <label>Número de documento <span>*</span></label>
                  <div className="recepcion-input-icon">
                    <FileText size={17} />
                    <input
                      value={documentNumber}
                      onChange={(e) => setDocumentNumber(e.target.value)}
                      placeholder="Ej. FAC-1025"
                    />
                  </div>
                </div>

                <div className="recepcion-field">
                  <label>Fecha de recepción <span>*</span></label>
                  <div className="recepcion-input-icon">
                    <CalendarDays size={17} />
                    <input
                      type="date"
                      value={receiptDate}
                      onChange={(e) => setReceiptDate(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              <div className="recepcion-products-heading">
                <div>
                  <h3>Productos recibidos</h3>
                  <p>Agrega las referencias incluidas en el documento.</p>
                </div>
                <button className="recepcion-add-item-btn" onClick={addItem}>
                  <Plus size={16} /> Agregar producto
                </button>
              </div>

              <div className="recepcion-items-list">
                {items.map((item, index) => (
                  <article className="recepcion-item-card" key={item.id}>
                    <div className="recepcion-item-title">
                      <span className="recepcion-item-number">{String(index + 1).padStart(2, '0')}</span>
                      <strong>Producto {index + 1}</strong>
                      <button
                        className="recepcion-remove-item"
                        title="Eliminar producto"
                        onClick={() => removeItem(item.id)}
                        disabled={items.length === 1}
                      >
                        <Trash2 size={17} />
                      </button>
                    </div>

                    <div className="recepcion-item-grid">
                      <div className="recepcion-field item-product-field">
                        <label>Producto <span>*</span></label>
                        <select
                          value={item.productId || ''}
                          onChange={(e) => updateItem(item.id, 'productId', Number(e.target.value))}
                        >
                          <option value="">Seleccionar producto</option>
                          {products.map((product) => (
                            <option key={product.id} value={product.id}>
                              {product.name}
                            </option>
                          ))}
                        </select>
                        {item.category && <small>{item.category}</small>}
                      </div>

                      <div className="recepcion-field">
                        <label>Unidad</label>
                        <input value={item.unit} readOnly />
                      </div>

                      <div className="recepcion-field">
                        <label>Cantidad pedida <span>*</span></label>
                        <input
                          type="number"
                          min="1"
                          value={item.quantityOrdered}
                          onChange={(e) => updateItem(item.id, 'quantityOrdered', Number(e.target.value))}
                        />
                      </div>

                      <div className="recepcion-field">
                        <label>Cantidad recibida <span>*</span></label>
                        <input
                          type="number"
                          min="0"
                          value={item.quantityReceived}
                          onChange={(e) => updateItem(item.id, 'quantityReceived', Number(e.target.value))}
                        />
                      </div>

                      <div className="recepcion-field">
                        <label>Lote</label>
                        <input
                          value={item.lot}
                          onChange={(e) => updateItem(item.id, 'lot', e.target.value)}
                          placeholder="Código del lote"
                        />
                      </div>

                      <div className="recepcion-field">
                        <label>Fecha de vencimiento</label>
                        <input
                          type="date"
                          value={item.expirationDate}
                          onChange={(e) => updateItem(item.id, 'expirationDate', e.target.value)}
                        />
                      </div>

                      <div className="recepcion-field recepcion-item-notes">
                        <label>Observación del producto</label>
                        <input
                          value={item.notes}
                          onChange={(e) => updateItem(item.id, 'notes', e.target.value)}
                          placeholder="Faltantes, daños u otra novedad"
                        />
                      </div>
                    </div>

                    {item.quantityReceived < item.quantityOrdered && (
                      <div className="recepcion-item-warning">
                        <AlertTriangle size={15} />
                        Faltan {item.quantityOrdered - item.quantityReceived} unidades por recibir.
                      </div>
                    )}
                  </article>
                ))}
              </div>

              <div className="recepcion-quantities">
                <div>
                  <span>Unidades pedidas</span>
                  <strong>{orderedUnits}</strong>
                </div>
                <div>
                  <span>Unidades recibidas</span>
                  <strong>{receivedUnits}</strong>
                </div>
                <div>
                  <span>Unidades pendientes</span>
                  <strong className="recepcion-pending-number">
                    {Math.max(0, orderedUnits - receivedUnits)}
                  </strong>
                </div>
              </div>

              <div className="recepcion-field recepcion-observations">
                <label>Observaciones generales</label>
                <textarea
                  value={observations}
                  onChange={(e) => setObservations(e.target.value)}
                  placeholder="Escribe aquí novedades generales de la entrega..."
                  rows={3}
                />
              </div>

              {formError && (
                <div className="recepcion-form-error">
                  <AlertTriangle size={17} />
                  {formError}
                </div>
              )}
            </div>

            <div className="recepcion-modal-footer">
              <button className="recepcion-secondary-btn" onClick={resetForm}>
                Cancelar
              </button>
              <button className="recepcion-primary-btn" onClick={saveReceipt}>
                <PackageCheck size={18} />
                Revisar y confirmar
              </button>
            </div>
          </section>
        </div>
      )}

      {confirmReceipt && (
        <div className="recepcion-modal-overlay recepcion-confirm-overlay">
          <section className="recepcion-modal recepcion-confirm-modal">
            <div className="recepcion-confirm-icon"><PackageCheck size={30} /></div>
            <h2>¿Confirmar recepción?</h2>
            <p>
              Se registrará la mercancía recibida. Revisa que las cantidades,
              lotes y fechas sean correctos.
            </p>

            <div className="recepcion-confirm-summary">
              <div><span>Unidades pedidas</span><strong>{orderedUnits}</strong></div>
              <div><span>Unidades recibidas</span><strong>{receivedUnits}</strong></div>
              <div><span>Unidades pendientes</span><strong>{Math.max(0, orderedUnits - receivedUnits)}</strong></div>
            </div>

            <div className="recepcion-confirm-actions">
              <button className="recepcion-secondary-btn" onClick={() => setConfirmReceipt(false)}>
                Volver a revisar
              </button>
              <button className="recepcion-primary-btn" onClick={confirmAndRegister}>
                <CheckCircle2 size={18} /> Confirmar recepción
              </button>
            </div>
          </section>
        </div>
      )}

      {showDetail && (
        <div className="recepcion-modal-overlay">
          <section className="recepcion-modal recepcion-detail-modal">
            <div className="recepcion-modal-header">
              <div>
                <span className="recepcion-eyebrow">DETALLE DEL MOVIMIENTO</span>
                <h2>Recepción #{showDetail.id}</h2>
                <p>Información de la mercancía registrada.</p>
              </div>
              <button className="recepcion-close-btn" onClick={() => setShowDetail(null)}>
                <X size={21} />
              </button>
            </div>

            <div className="recepcion-detail-info">
              <div><span>Proveedor</span><strong>{showDetail.supplier}</strong></div>
              <div><span>Documento</span><strong>{showDetail.document}</strong></div>
              <div><span>Fecha</span><strong>{formatDate(showDetail.date)}</strong></div>
              <div><span>Estado</span><strong>{showDetail.status}</strong></div>
            </div>

            <div className="recepcion-detail-table-wrap">
              <table className="recepcion-table recepcion-detail-table">
                <thead>
                  <tr>
                    <th>Producto</th>
                    <th>Pedidas</th>
                    <th>Recibidas</th>
                    <th>Lote</th>
                    <th>Vencimiento</th>
                  </tr>
                </thead>
                <tbody>
                  {showDetail.items.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <strong>{item.productName}</strong>
                        <small className="recepcion-detail-category">{item.category}</small>
                      </td>
                      <td>{item.quantityOrdered}</td>
                      <td>{item.quantityReceived}</td>
                      <td>{item.lot || '—'}</td>
                      <td>{formatDate(item.expirationDate)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {showDetail.observations && (
              <div className="recepcion-detail-observation">
                <strong>Observaciones</strong>
                <p>{showDetail.observations}</p>
              </div>
            )}

            <div className="recepcion-modal-footer">
              <button className="recepcion-secondary-btn" onClick={() => setShowDetail(null)}>
                Cerrar
              </button>
            </div>
          </section>
        </div>
      )}
    </main>
  )
}
