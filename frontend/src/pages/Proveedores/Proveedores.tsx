
import { useMemo, useState } from 'react'
import type { FormEvent } from 'react'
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
} from 'lucide-react'
import './Proveedores.css'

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
}

const initialSuppliers: Supplier[] = [
  {
    id: 1,
    name: 'Distribuidora Farmacéutica del Valle',
    identification: '900123456-1',
    phone: '602 555 1020',
    email: 'ventas@distribuidoravalle.com',
    address: 'Cali, Valle del Cauca',
    contact: 'Laura Martínez',
    products: ['Medicamentos', 'Analgésicos', 'Vitaminas'],
    orders: 12,
    received: 10,
    status: 'Activo',
  },
  {
    id: 2,
    name: 'Cosméticos y Belleza S.A.S.',
    identification: '901234567-2',
    phone: '300 456 7890',
    email: 'contacto@cosmeticosybelleza.com',
    address: 'Cali, Valle del Cauca',
    contact: 'Andrés Gómez',
    products: ['Maquillaje', 'Cuidado facial', 'Uñas'],
    orders: 8,
    received: 8,
    status: 'Activo',
  },
  {
    id: 3,
    name: 'Comercializadora La Salud',
    identification: '800987654-3',
    phone: '315 222 3344',
    email: 'pedidos@lasalud.com',
    address: 'Palmira, Valle del Cauca',
    contact: 'María Fernanda Ruiz',
    products: ['Medicamentos', 'Cuidado personal'],
    orders: 5,
    received: 4,
    status: 'Activo',
  },
  {
    id: 4,
    name: 'Belleza Total Distribuciones',
    identification: '901876543-4',
    phone: '310 555 6677',
    email: 'info@bellezatotal.com',
    address: 'Cali, Valle del Cauca',
    contact: 'Carlos Ramírez',
    products: ['Productos capilares', 'Cosméticos'],
    orders: 3,
    received: 2,
    status: 'Inactivo',
  },
]

const emptyForm = {
  name: '',
  identification: '',
  phone: '',
  email: '',
  address: '',
  contact: '',
  products: '',
}

export default function Proveedores() {
  const [suppliers, setSuppliers] = useState<Supplier[]>(initialSuppliers)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('Todos')
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [selectedSupplier, setSelectedSupplier] = useState<Supplier | null>(null)
  const [form, setForm] = useState(emptyForm)
  const [formError, setFormError] = useState('')

  const filteredSuppliers = useMemo(() => {
    const normalizedSearch = search.toLowerCase().trim()

    return suppliers.filter((supplier) => {
      const matchesSearch = [
        supplier.name,
        supplier.identification,
        supplier.contact,
        supplier.phone,
      ].some((value) => value.toLowerCase().includes(normalizedSearch))

      const matchesStatus =
        statusFilter === 'Todos' || supplier.status === statusFilter

      return matchesSearch && matchesStatus
    })
  }, [suppliers, search, statusFilter])

  const activeCount = suppliers.filter(
    (supplier) => supplier.status === 'Activo',
  ).length

  const totalOrders = suppliers.reduce(
    (total, supplier) => total + supplier.orders,
    0,
  )

  const totalReceived = suppliers.reduce(
    (total, supplier) => total + supplier.received,
    0,
  )

  const openNewForm = () => {
    setEditingId(null)
    setForm(emptyForm)
    setFormError('')
    setShowForm(true)
  }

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

  const closeForm = () => {
    setShowForm(false)
    setEditingId(null)
    setForm(emptyForm)
    setFormError('')
  }

 const handleSave = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const identification = form.identification.trim()

    if (
      suppliers.some(
        (supplier) =>
          supplier.identification.toLowerCase() === identification.toLowerCase() &&
          supplier.id !== editingId,
      )
    ) {
      setFormError('Ya existe un proveedor registrado con esa identificación.')
      return
    }

    const products = form.products
      .split(',')
      .map((product) => product.trim())
      .filter(Boolean)

    if (editingId !== null) {
      setSuppliers((current) =>
        current.map((supplier) =>
          supplier.id === editingId
            ? {
                ...supplier,
                ...form,
                products,
                identification,
              }
            : supplier,
        ),
      )
    } else {
      const newSupplier: Supplier = {
        id: Math.max(0, ...suppliers.map((supplier) => supplier.id)) + 1,
        ...form,
        identification,
        products,
        orders: 0,
        received: 0,
        status: 'Activo',
      }

      setSuppliers((current) => [...current, newSupplier])
    }

    closeForm()
  }

  const toggleStatus = (supplier: Supplier) => {
    const nextStatus: SupplierStatus =
      supplier.status === 'Activo' ? 'Inactivo' : 'Activo'

    setSuppliers((current) =>
      current.map((item) =>
        item.id === supplier.id ? { ...item, status: nextStatus } : item,
      ),
    )

    if (selectedSupplier?.id === supplier.id) {
      setSelectedSupplier({ ...supplier, status: nextStatus })
    }
  }

  return (
    <main className="suppliers-page">
      <header className="suppliers-heading">
        <div>
          <h1>Gestión de Proveedores</h1>
          <p>
            Administra tus proveedores, contactos, pedidos y mercancía recibida.
          </p>
        </div>

        <button className="supplier-primary-button" onClick={openNewForm}>
          <Plus size={18} />
          Nuevo proveedor
        </button>
      </header>

      <section className="supplier-stats">
        <article className="supplier-stat-card stat-blue">
          <div className="supplier-stat-top">
            <span>Total proveedores</span>
            <span className="supplier-stat-icon">
              <Truck size={21} />
            </span>
          </div>
          <strong>{suppliers.length}</strong>
          <small>Proveedores registrados</small>
        </article>

        <article className="supplier-stat-card stat-green">
          <div className="supplier-stat-top">
            <span>Proveedores activos</span>
            <span className="supplier-stat-icon">
              <CheckCircle2 size={21} />
            </span>
          </div>
          <strong>{activeCount}</strong>
          <small>Disponibles para compras</small>
        </article>

        <article className="supplier-stat-card stat-purple">
          <div className="supplier-stat-top">
            <span>Pedidos registrados</span>
            <span className="supplier-stat-icon">
              <ClipboardList size={21} />
            </span>
          </div>
          <strong>{totalOrders}</strong>
          <small>Pedidos históricos</small>
        </article>

        <article className="supplier-stat-card stat-pink">
          <div className="supplier-stat-top">
            <span>Recepciones</span>
            <span className="supplier-stat-icon">
              <Package size={21} />
            </span>
          </div>
          <strong>{totalReceived}</strong>
          <small>Recepciones registradas</small>
        </article>
      </section>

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
                      <span className="supplier-avatar">
                        <Truck size={19} />
                      </span>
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
                        supplier.status === 'Activo' ? 'is-active' : 'is-inactive'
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
                      <strong>No se encontraron proveedores</strong>
                      <span>Prueba con otro término o cambia el filtro.</span>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {showForm && (
        <div className="supplier-modal-backdrop" onMouseDown={closeForm}>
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
                  {editingId !== null ? 'Editar proveedor' : 'Registrar proveedor'}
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
                    value={form.name}
                    onChange={(event) =>
                      setForm({ ...form, name: event.target.value })
                    }
                    placeholder="Nombre del proveedor"
                  />
                </label>

                <label className="supplier-form-field">
                  Identificación / NIT *
                  <input
                    required
                    value={form.identification}
                    onChange={(event) =>
                      setForm({ ...form, identification: event.target.value })
                    }
                    placeholder="Número de identificación"
                  />
                </label>

                <label className="supplier-form-field">
                  Teléfono *
                  <input
                    required
                    value={form.phone}
                    onChange={(event) =>
                      setForm({ ...form, phone: event.target.value })
                    }
                    placeholder="Número de contacto"
                  />
                </label>

                <label className="supplier-form-field">
                  Correo electrónico
                  <input
                    type="email"
                    value={form.email}
                    onChange={(event) =>
                      setForm({ ...form, email: event.target.value })
                    }
                    placeholder="correo@ejemplo.com"
                  />
                </label>

                <label className="supplier-form-field">
                  Persona de contacto *
                  <input
                    required
                    value={form.contact}
                    onChange={(event) =>
                      setForm({ ...form, contact: event.target.value })
                    }
                    placeholder="Nombre del contacto"
                  />
                </label>

                <label className="supplier-form-field supplier-field-full">
                  Dirección *
                  <input
                    required
                    value={form.address}
                    onChange={(event) =>
                      setForm({ ...form, address: event.target.value })
                    }
                    placeholder="Dirección del proveedor"
                  />
                </label>

                <label className="supplier-form-field supplier-field-full">
                  Productos o categorías que suministra
                  <input
                    value={form.products}
                    onChange={(event) =>
                      setForm({ ...form, products: event.target.value })
                    }
                    placeholder="Ejemplo: medicamentos, cosméticos, cuidado capilar"
                  />
                  <small>Separa cada producto o categoría con una coma.</small>
                </label>
              </div>

              {formError && (
                <div className="supplier-form-error">{formError}</div>
              )}

              <div className="supplier-modal-actions">
                <button
                  type="button"
                  className="supplier-secondary-button"
                  onClick={closeForm}
                >
                  Cancelar
                </button>
                <button type="submit" className="supplier-primary-button">
                  {editingId !== null ? 'Guardar cambios' : 'Registrar proveedor'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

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
              <span className="supplier-detail-avatar">
                <Truck size={25} />
              </span>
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
                {selectedSupplier.products.length ? (
                  selectedSupplier.products.map((product) => (
                    <span key={product}>{product}</span>
                  ))
                ) : (
                  <small>Sin productos relacionados registrados.</small>
                )}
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

            <p className="supplier-history-note">
              El historial detallado de pedidos y recepciones se mostrará cuando
              esté conectado con los módulos de compras y recepción de mercancía.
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
                  openEditForm(selectedSupplier)
                  setSelectedSupplier(null)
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
