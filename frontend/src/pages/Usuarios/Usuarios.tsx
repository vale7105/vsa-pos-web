
import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import {
  Users,
  UserPlus,
  Search,
  Pencil,
  Eye,
  Trash2,
  X,
  Phone,
  Mail,
  MapPin,
  IdCard,
  UserCheck,
  UserX,
  ShoppingBag,
  CalendarDays,
  Filter,
  ChevronDown,
  CircleUserRound,
  RefreshCw,
} from 'lucide-react'
import './Usuarios.css'

/*  1. TIPOS DE DATOS */

type CustomerStatus = 'Activo' | 'Inactivo'

type DocumentType = 'CC' | 'CE' | 'TI' | 'NIT' | 'Pasaporte'

type Customer = {
  id: string
  name: string
  documentType: DocumentType
  documentNumber: string
  phone: string
  email: string
  address: string
  notes: string
  status: CustomerStatus
  createdAt: string
  purchaseCount: number
  totalSpent: number
}

type CustomerForm = {
  name: string
  documentType: DocumentType
  documentNumber: string
  phone: string
  email: string
  address: string
  notes: string
}

type FilterType = 'Todos' | 'Activos' | 'Inactivos'

type ModalMode = 'create' | 'edit' | 'view'

/*  2. CONFIGURACIÓN */

const STORAGE_KEY = 'valery-pos-customers'

const EMPTY_FORM: CustomerForm = {
  name: '',
  documentType: 'CC',
  documentNumber: '',
  phone: '',
  email: '',
  address: '',
  notes: '',
}

const DOCUMENT_TYPES: DocumentType[] = [
  'CC',
  'CE',
  'TI',
  'NIT',
  'Pasaporte',
]

const currency = (value: number) =>
  new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(value)

const formatDate = (date: string) => {
  if (!date) return 'Sin fecha'

  const parsed = new Date(date)

  if (Number.isNaN(parsed.getTime())) return 'Sin fecha'

  return parsed.toLocaleDateString('es-CO', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

const createId = () => {
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.randomUUID === 'function'
  ) {
    return crypto.randomUUID()
  }

  return `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

/*  3. ALMACENAMIENTO LOCAL */

function readCustomers(): Customer[] {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)

    if (!saved) return []

    const parsed = JSON.parse(saved)

    if (!Array.isArray(parsed)) return []

    return parsed
  } catch (error) {
    console.error('No se pudieron leer los clientes:', error)
    return []
  }
}

/*  4. COMPONENTE PRINCIPAL */

function Usuarios() {
  const [customers, setCustomers] = useState<Customer[]>(readCustomers)

  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<FilterType>('Todos')

  const [modalOpen, setModalOpen] = useState(false)
  const [modalMode, setModalMode] = useState<ModalMode>('create')
  const [selectedCustomer, setSelectedCustomer] =
    useState<Customer | null>(null)

  const [form, setForm] = useState<CustomerForm>(EMPTY_FORM)
  const [formError, setFormError] = useState('')

  /*  5. GUARDAR CLIENTES */

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(customers),
      )
    } catch (error) {
      console.error('No se pudieron guardar los clientes:', error)
    }
  }, [customers])

  /*  6. INDICADORES */

  const activeCustomers = customers.filter(
    (customer) => customer.status === 'Activo',
  ).length

  const frequentCustomers = customers.filter(
    (customer) => customer.purchaseCount >= 3,
  ).length

  const newCustomers = customers.filter((customer) => {
    const created = new Date(customer.createdAt)
    const now = new Date()
    const days = Math.floor(
      (now.getTime() - created.getTime()) / 86400000,
    )

    return days >= 0 && days <= 30
  }).length

  /*  7. BÚSQUEDA Y FILTROS */

  const filteredCustomers = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase()

    return customers
      .filter((customer) => {
        const matchesSearch =
          !normalizedSearch ||
          customer.name.toLowerCase().includes(normalizedSearch) ||
          customer.documentNumber
            .toLowerCase()
            .includes(normalizedSearch) ||
          customer.phone.includes(normalizedSearch) ||
          customer.email.toLowerCase().includes(normalizedSearch)

        const matchesFilter =
          filter === 'Todos' ||
          (filter === 'Activos' && customer.status === 'Activo') ||
          (filter === 'Inactivos' &&
            customer.status === 'Inactivo')

        return matchesSearch && matchesFilter
      })
      .sort((a, b) => a.name.localeCompare(b.name))
  }, [customers, search, filter])

  /*  8. ABRIR MODAL */

  const openCreateModal = () => {
    setForm(EMPTY_FORM)
    setSelectedCustomer(null)
    setModalMode('create')
    setFormError('')
    setModalOpen(true)
  }

  const openEditModal = (customer: Customer) => {
    setSelectedCustomer(customer)

    setForm({
      name: customer.name,
      documentType: customer.documentType,
      documentNumber: customer.documentNumber,
      phone: customer.phone,
      email: customer.email,
      address: customer.address,
      notes: customer.notes,
    })

    setModalMode('edit')
    setFormError('')
    setModalOpen(true)
  }

  const openViewModal = (customer: Customer) => {
    setSelectedCustomer(customer)
    setModalMode('view')
    setModalOpen(true)
  }

  const closeModal = () => {
    setModalOpen(false)
    setSelectedCustomer(null)
    setForm(EMPTY_FORM)
    setFormError('')
  }

  /*  9. ACTUALIZAR FORMULARIO */

  const handleFormChange = (
    field: keyof CustomerForm,
    value: string,
  ) => {
    setForm((current) => ({
      ...current,
      [field]: value,
    }))

    setFormError('')
  }

  /*  10. VALIDAR FORMULARIO */

  const validateForm = () => {
    if (!form.name.trim()) {
      return 'Escribe el nombre completo del cliente.'
    }

    if (!form.documentNumber.trim()) {
      return 'Escribe el número de documento.'
    }

    const duplicatedDocument = customers.some(
      (customer) =>
        customer.documentNumber.replace(/\s/g, '').toLowerCase() ===
          form.documentNumber.replace(/\s/g, '').toLowerCase() &&
        customer.documentType === form.documentType &&
        customer.id !== selectedCustomer?.id,
    )

    if (duplicatedDocument) {
      return 'Ya existe un cliente registrado con ese documento.'
    }

    if (form.phone && !/^[0-9+\s()-]{7,20}$/.test(form.phone)) {
      return 'Verifica que el número de teléfono sea válido.'
    }

    if (
      form.email &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)
    ) {
      return 'Escribe un correo electrónico válido.'
    }

    return ''
  }

  /*  11. REGISTRAR Y EDITAR */

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const error = validateForm()

    if (error) {
      setFormError(error)
      return
    }

    if (modalMode === 'edit' && selectedCustomer) {
      setCustomers((current) =>
        current.map((customer) =>
          customer.id === selectedCustomer.id
            ? {
                ...customer,
                ...form,
                name: form.name.trim(),
                documentNumber: form.documentNumber.trim(),
              }
            : customer,
        ),
      )
    } else {
      const newCustomer: Customer = {
        id: createId(),
        ...form,
        name: form.name.trim(),
        documentNumber: form.documentNumber.trim(),
        status: 'Activo',
        createdAt: new Date().toISOString(),
        purchaseCount: 0,
        totalSpent: 0,
      }

      setCustomers((current) => [...current, newCustomer])
    }

    closeModal()
  }

  /*  12. CAMBIAR ESTADO */

  const toggleCustomerStatus = (customer: Customer) => {
    const nextStatus: CustomerStatus =
      customer.status === 'Activo' ? 'Inactivo' : 'Activo'

    const confirmed = window.confirm(
      `¿Deseas cambiar el estado de ${customer.name} a ${nextStatus.toLowerCase()}?`,
    )

    if (!confirmed) return

    setCustomers((current) =>
      current.map((item) =>
        item.id === customer.id
          ? { ...item, status: nextStatus }
          : item,
      ),
    )
  }

  /*  13. ELIMINAR CLIENTE */

  const deleteCustomer = (customer: Customer) => {
    const confirmed = window.confirm(
      `¿Estás segura de eliminar el registro de ${customer.name}? Esta acción no se puede deshacer.`,
    )

    if (!confirmed) return

    setCustomers((current) =>
      current.filter((item) => item.id !== customer.id),
    )
  }

  /*  14. LIMPIAR BÚSQUEDA */

  const clearFilters = () => {
    setSearch('')
    setFilter('Todos')
  }

  /*  15. INTERFAZ */

  return (
    <main className="customers-page">
      <header className="customers-header">
        <div className="customers-heading">
          <div className="customers-title-icon">
            <Users size={27} />
          </div>

          <div>
            <span className="customers-eyebrow">
              GESTIÓN DE CLIENTES
            </span>

            <h1>Usuarios</h1>

            <p>
              Administra los clientes de Droguería y Colmena Valery.
            </p>
          </div>
        </div>

        <button
          className="customers-primary-button"
          onClick={openCreateModal}
        >
          <UserPlus size={19} />
          Registrar cliente
        </button>
      </header>

      {/*  16. TARJETAS DE INDICADORES */}

      <section className="customers-stats">
        <article className="customer-stat-card stat-blue">
          <div className="customer-stat-icon">
            <Users size={23} />
          </div>

          <div>
            <span>Total de clientes</span>
            <strong>{customers.length}</strong>
            <small>Registros en el sistema</small>
          </div>
        </article>

        <article className="customer-stat-card stat-green">
          <div className="customer-stat-icon">
            <UserCheck size={23} />
          </div>

          <div>
            <span>Clientes activos</span>
            <strong>{activeCustomers}</strong>
            <small>Disponibles para ventas</small>
          </div>
        </article>

        <article className="customer-stat-card stat-purple">
          <div className="customer-stat-icon">
            <ShoppingBag size={23} />
          </div>

          <div>
            <span>Clientes frecuentes</span>
            <strong>{frequentCustomers}</strong>
            <small>Con 3 o más compras</small>
          </div>
        </article>

        <article className="customer-stat-card stat-pink">
          <div className="customer-stat-icon">
            <UserPlus size={23} />
          </div>

          <div>
            <span>Clientes nuevos</span>
            <strong>{newCustomers}</strong>
            <small>Registrados en los últimos 30 días</small>
          </div>
        </article>
      </section>

      {/*  17. PANEL DE CLIENTES */}

      <section className="customers-panel">
        <div className="customers-panel-heading">
          <div>
            <h2>Directorio de clientes</h2>
            <p>
              Consulta, registra y administra la información de tus clientes.
            </p>
          </div>

          <span className="customers-total-badge">
            {filteredCustomers.length}{' '}
            {filteredCustomers.length === 1 ? 'cliente' : 'clientes'}
          </span>
        </div>

        {/*  18. HERRAMIENTAS DE BÚSQUEDA */}

        <div className="customers-toolbar">
          <div className="customers-search">
            <Search size={19} />

            <input
              type="search"
              placeholder="Buscar por nombre, documento, teléfono o correo..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />

            {search && (
              <button
                type="button"
                className="customers-clear-search"
                onClick={() => setSearch('')}
                aria-label="Limpiar búsqueda"
              >
                <X size={17} />
              </button>
            )}
          </div>

          <div className="customers-filter">
            <Filter size={17} />

            <select
              value={filter}
              onChange={(event) =>
                setFilter(event.target.value as FilterType)
              }
            >
              <option value="Todos">Todos los estados</option>
              <option value="Activos">Activos</option>
              <option value="Inactivos">Inactivos</option>
            </select>

            <ChevronDown size={16} />
          </div>

          <button
            className="customers-refresh-button"
            onClick={clearFilters}
            title="Limpiar filtros"
          >
            <RefreshCw size={17} />
            Limpiar
          </button>
        </div>

        {/*  19. TABLA DE CLIENTES */}

        <div className="customers-table-container">
          <table className="customers-table">
            <thead>
              <tr>
                <th>Cliente</th>
                <th>Documento</th>
                <th>Contacto</th>
                <th>Registro</th>
                <th>Compras</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>

            <tbody>
              {filteredCustomers.map((customer) => (
                <tr key={customer.id}>
                  <td>
                    <div className="customer-name-cell">
                      <div className="customer-avatar">
                        {customer.name.charAt(0).toUpperCase()}
                      </div>

                      <div>
                        <strong>{customer.name}</strong>
                        <small>
                          {customer.email || 'Sin correo registrado'}
                        </small>
                      </div>
                    </div>
                  </td>

                  <td>
                    <div className="customer-document-cell">
                      <span>{customer.documentType}</span>
                      {customer.documentNumber}
                    </div>
                  </td>

                  <td>
                    <div className="customer-contact-cell">
                      <span>
                        <Phone size={14} />
                        {customer.phone || 'Sin teléfono'}
                      </span>
                      {customer.address && (
                        <small>
                          <MapPin size={13} />
                          {customer.address}
                        </small>
                      )}
                    </div>
                  </td>

                  <td>
                    <span className="customer-date">
                      {formatDate(customer.createdAt)}
                    </span>
                  </td>

                  <td>
                    <div className="customer-purchases">
                      <strong>{customer.purchaseCount}</strong>
                      <small>{currency(customer.totalSpent)}</small>
                    </div>
                  </td>

                  <td>
                    <span
                      className={`customer-status ${
                        customer.status === 'Activo'
                          ? 'status-active'
                          : 'status-inactive'
                      }`}
                    >
                      <span />
                      {customer.status}
                    </span>
                  </td>

                  <td>
                    <div className="customer-actions">
                      <button
                        onClick={() => openViewModal(customer)}
                        title="Ver cliente"
                        aria-label="Ver cliente"
                        className="action-view"
                      >
                        <Eye size={17} />
                      </button>

                      <button
                        onClick={() => openEditModal(customer)}
                        title="Editar cliente"
                        aria-label="Editar cliente"
                        className="action-edit"
                      >
                        <Pencil size={17} />
                      </button>

                      <button
                        onClick={() =>
                          toggleCustomerStatus(customer)
                        }
                        title={
                          customer.status === 'Activo'
                            ? 'Desactivar cliente'
                            : 'Activar cliente'
                        }
                        aria-label="Cambiar estado"
                        className="action-status"
                      >
                        {customer.status === 'Activo' ? (
                          <UserX size={17} />
                        ) : (
                          <UserCheck size={17} />
                        )}
                      </button>

                      <button
                        onClick={() => deleteCustomer(customer)}
                        title="Eliminar cliente"
                        aria-label="Eliminar cliente"
                        className="action-delete"
                      >
                        <Trash2 size={17} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/*  20. ESTADO VACÍO */}

          {filteredCustomers.length === 0 && (
            <div className="customers-empty">
              <div className="customers-empty-icon">
                {customers.length === 0 ? (
                  <CircleUserRound size={38} />
                ) : (
                  <Search size={38} />
                )}
              </div>

              <h3>
                {customers.length === 0
                  ? 'Todavía no hay clientes registrados'
                  : 'No encontramos clientes'}
              </h3>

              <p>
                {customers.length === 0
                  ? 'Registra el primer cliente para comenzar a construir tu directorio.'
                  : 'Intenta con otro nombre, documento o cambia los filtros.'}
              </p>

              {customers.length === 0 ? (
                <button
                  className="customers-primary-button"
                  onClick={openCreateModal}
                >
                  <UserPlus size={18} />
                  Registrar primer cliente
                </button>
              ) : (
                <button
                  className="customers-secondary-button"
                  onClick={clearFilters}
                >
                  Limpiar búsqueda
                </button>
              )}
            </div>
          )}
        </div>

        <div className="customers-panel-footer">
          <span>
            Mostrando {filteredCustomers.length} de {customers.length}{' '}
            clientes registrados.
          </span>

          <span>
            <CircleUserRound size={15} />
            Consumidor final no requiere registro.
          </span>
        </div>
      </section>

      {/*  21. MODAL DE REGISTRO Y EDICIÓN */}

      {modalOpen && modalMode !== 'view' && (
        <div
          className="customers-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeModal()
          }}
        >
          <section className="customers-modal">
            <div className="customers-modal-header">
              <div className="customers-modal-title-icon">
                {modalMode === 'create' ? (
                  <UserPlus size={23} />
                ) : (
                  <Pencil size={22} />
                )}
              </div>

              <div>
                <h2>
                  {modalMode === 'create'
                    ? 'Registrar cliente'
                    : 'Editar cliente'}
                </h2>

                <p>
                  Completa los datos de identificación y contacto.
                </p>
              </div>

              <button
                className="customers-modal-close"
                onClick={closeModal}
                aria-label="Cerrar"
              >
                <X size={21} />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="customers-form-body">
                <div className="customers-form-section-title">
                  <IdCard size={18} />
                  Información personal
                </div>

                <div className="customers-form-grid">
                  <label className="customers-form-field full-field">
                    <span>
                      Nombre completo <b>*</b>
                    </span>

                    <input
                      type="text"
                      value={form.name}
                      onChange={(event) =>
                        handleFormChange('name', event.target.value)
                      }
                      placeholder="Ej. María Fernanda Pérez"
                      maxLength={100}
                      autoFocus
                    />
                  </label>

                  <label className="customers-form-field">
                    <span>
                      Tipo de documento <b>*</b>
                    </span>

                    <select
                      value={form.documentType}
                      onChange={(event) =>
                        handleFormChange(
                          'documentType',
                          event.target.value,
                        )
                      }
                    >
                      {DOCUMENT_TYPES.map((type) => (
                        <option key={type} value={type}>
                          {type}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="customers-form-field">
                    <span>
                      Número de documento <b>*</b>
                    </span>

                    <input
                      type="text"
                      value={form.documentNumber}
                      onChange={(event) =>
                        handleFormChange(
                          'documentNumber',
                          event.target.value,
                        )
                      }
                      placeholder="Número de identificación"
                      maxLength={30}
                    />
                  </label>
                </div>

                <div className="customers-form-section-title">
                  <Phone size={18} />
                  Información de contacto
                </div>

                <div className="customers-form-grid">
                  <label className="customers-form-field">
                    <span>Teléfono</span>

                    <input
                      type="tel"
                      value={form.phone}
                      onChange={(event) =>
                        handleFormChange('phone', event.target.value)
                      }
                      placeholder="Ej. 300 123 4567"
                      maxLength={20}
                    />
                  </label>

                  <label className="customers-form-field">
                    <span>Correo electrónico</span>

                    <input
                      type="email"
                      value={form.email}
                      onChange={(event) =>
                        handleFormChange('email', event.target.value)
                      }
                      placeholder="cliente@correo.com"
                      maxLength={100}
                    />
                  </label>

                  <label className="customers-form-field full-field">
                    <span>Dirección</span>

                    <input
                      type="text"
                      value={form.address}
                      onChange={(event) =>
                        handleFormChange('address', event.target.value)
                      }
                      placeholder="Dirección de residencia"
                      maxLength={150}
                    />
                  </label>

                  <label className="customers-form-field full-field">
                    <span>Observaciones</span>

                    <textarea
                      value={form.notes}
                      onChange={(event) =>
                        handleFormChange('notes', event.target.value)
                      }
                      placeholder="Información adicional del cliente..."
                      rows={3}
                      maxLength={300}
                    />
                  </label>
                </div>

                {formError && (
                  <div className="customers-form-error">
                    {formError}
                  </div>
                )}

                <p className="customers-required-note">
                  <b>*</b> Campos obligatorios.
                </p>
              </div>

              <div className="customers-modal-footer">
                <button
                  type="button"
                  className="customers-secondary-button"
                  onClick={closeModal}
                >
                  Cancelar
                </button>

                <button
                  type="submit"
                  className="customers-primary-button"
                >
                  {modalMode === 'create'
                    ? 'Guardar cliente'
                    : 'Guardar cambios'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/*  22. MODAL DE CONSULTA */}

      {modalOpen &&
        modalMode === 'view' &&
        selectedCustomer && (
          <div
            className="customers-modal-backdrop"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) closeModal()
            }}
          >
            <section className="customers-modal customers-detail-modal">
              <div className="customers-modal-header">
                <div className="customers-modal-title-icon">
                  <CircleUserRound size={24} />
                </div>

                <div>
                  <h2>Información del cliente</h2>
                  <p>Detalle del registro seleccionado.</p>
                </div>

                <button
                  className="customers-modal-close"
                  onClick={closeModal}
                  aria-label="Cerrar"
                >
                  <X size={21} />
                </button>
              </div>

              <div className="customers-detail-body">
                <div className="customers-detail-profile">
                  <div className="customers-detail-avatar">
                    {selectedCustomer.name.charAt(0).toUpperCase()}
                  </div>

                  <div>
                    <h3>{selectedCustomer.name}</h3>

                    <span
                      className={`customer-status ${
                        selectedCustomer.status === 'Activo'
                          ? 'status-active'
                          : 'status-inactive'
                      }`}
                    >
                      <span />
                      {selectedCustomer.status}
                    </span>
                  </div>
                </div>

                <div className="customers-detail-grid">
                  <div>
                    <span>Documento</span>
                    <strong>
                      {selectedCustomer.documentType}{' '}
                      {selectedCustomer.documentNumber}
                    </strong>
                  </div>

                  <div>
                    <span>Teléfono</span>
                    <strong>
                      <Phone size={15} />
                      {selectedCustomer.phone || 'No registrado'}
                    </strong>
                  </div>

                  <div>
                    <span>Correo electrónico</span>
                    <strong>
                      <Mail size={15} />
                      {selectedCustomer.email || 'No registrado'}
                    </strong>
                  </div>

                  <div>
                    <span>Dirección</span>
                    <strong>
                      <MapPin size={15} />
                      {selectedCustomer.address || 'No registrada'}
                    </strong>
                  </div>

                  <div>
                    <span>Fecha de registro</span>
                    <strong>
                      <CalendarDays size={15} />
                      {formatDate(selectedCustomer.createdAt)}
                    </strong>
                  </div>
                </div>

                <div className="customers-purchase-summary">
                  <div>
                    <ShoppingBag size={20} />
                    <span>Compras registradas</span>
                    <strong>{selectedCustomer.purchaseCount}</strong>
                  </div>

                  <div>
                    <span>Total acumulado</span>
                    <strong>
                      {currency(selectedCustomer.totalSpent)}
                    </strong>
                  </div>
                </div>

                <div className="customers-history-notice">
                  El historial detallado de compras se habilitará cuando
                  conectemos este módulo con Ventas.
                </div>

                {selectedCustomer.notes && (
                  <div className="customers-notes">
                    <span>Observaciones</span>
                    <p>{selectedCustomer.notes}</p>
                  </div>
                )}
              </div>

              <div className="customers-modal-footer">
                <button
                  className="customers-secondary-button"
                  onClick={closeModal}
                >
                  Cerrar
                </button>

                <button
                  className="customers-primary-button"
                  onClick={() => openEditModal(selectedCustomer)}
                >
                  <Pencil size={17} />
                  Editar cliente
                </button>
              </div>
            </section>
          </div>
        )}
    </main>
  )
}

export default Usuarios
