
import { useEffect, useState } from 'react'
import {
  Store,
  SlidersHorizontal,
  ReceiptText,
  Package,
  Bell,
  ShieldCheck,
  Palette,
  Save,
  RotateCcw,
  Check,
  Building2,
  Phone,
  MapPin,
  Mail,
  LockKeyhole,
  Clock,
  Moon,
  Sun,
  Info,
} from 'lucide-react'
import './Configuracion.css'

type SectionId =
  | 'negocio'
  | 'preferencias'
  | 'ventas'
  | 'inventario'
  | 'notificaciones'
  | 'seguridad'
  | 'apariencia'

type Settings = {
  businessName: string
  nit: string
  address: string
  phone: string
  email: string
  currency: string
  dateFormat: string
  language: string
  invoicePrefix: string
  invoiceMessage: string
  paymentCash: boolean
  paymentTransfer: boolean
  paymentQR: boolean
  minimumStock: number
  expirationDays: number
  notifyOutOfStock: boolean
  notifyLowStock: boolean
  notifyExpiring: boolean
  notifyExpired: boolean
  notifySales: boolean
  sessionMinutes: number
  confirmBeforeDelete: boolean
  theme: 'light' | 'dark'
}

const STORAGE_KEY = 'valery-pos-settings'

const DEFAULT_SETTINGS: Settings = {
  businessName: 'Droguería y Colmena Valery',
  nit: '',
  address: 'Barrio La Rivera 2, Cali, Valle del Cauca',
  phone: '',
  email: '',
  currency: 'COP',
  dateFormat: 'DD/MM/YYYY',
  language: 'Español',
  invoicePrefix: 'VAL',
  invoiceMessage: '¡Gracias por tu compra! Vuelve pronto.',
  paymentCash: true,
  paymentTransfer: true,
  paymentQR: true,
  minimumStock: 5,
  expirationDays: 30,
  notifyOutOfStock: true,
  notifyLowStock: true,
  notifyExpiring: true,
  notifyExpired: true,
  notifySales: false,
  sessionMinutes: 30,
  confirmBeforeDelete: true,
  theme: 'light',
}

const sections: {
  id: SectionId
  label: string
  description: string
  icon: typeof Store
}[] = [
  {
    id: 'negocio',
    label: 'Datos del negocio',
    description: 'Información de Droguería y Colmena Valery',
    icon: Store,
  },
  {
    id: 'preferencias',
    label: 'Preferencias',
    description: 'Opciones generales del sistema',
    icon: SlidersHorizontal,
  },
  {
    id: 'ventas',
    label: 'Ventas y facturación',
    description: 'Pagos y datos de los comprobantes',
    icon: ReceiptText,
  },
  {
    id: 'inventario',
    label: 'Inventario',
    description: 'Existencias y vencimientos',
    icon: Package,
  },
  {
    id: 'notificaciones',
    label: 'Notificaciones',
    description: 'Avisos y alertas del sistema',
    icon: Bell,
  },
  {
    id: 'seguridad',
    label: 'Seguridad',
    description: 'Sesión y acciones protegidas',
    icon: ShieldCheck,
  },
  {
    id: 'apariencia',
    label: 'Apariencia',
    description: 'Tema visual de VALERY POS',
    icon: Palette,
  },
]

function loadSettings(): Settings {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)

    if (!saved) return DEFAULT_SETTINGS

    const parsed = JSON.parse(saved) as Partial<Settings>

    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
    }
  } catch {
    return DEFAULT_SETTINGS
  }
}

function Configuracion() {
  const [settings, setSettings] = useState<Settings>(loadSettings)
  const [activeSection, setActiveSection] =
    useState<SectionId>('negocio')
  const [savedMessage, setSavedMessage] = useState(false)

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', settings.theme)
    localStorage.setItem('valery-pos-theme', settings.theme)

    window.dispatchEvent(
      new CustomEvent('valery-pos-theme-change', {
        detail: settings.theme,
      }),
    )
  }, [settings.theme])

  const updateSetting = <K extends keyof Settings>(
    key: K,
    value: Settings[K],
  ) => {
    setSettings((current) => ({
      ...current,
      [key]: value,
    }))
    setSavedMessage(false)
  }

  const handleSave = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
      setSavedMessage(true)
    } catch {
      setSavedMessage(false)
      window.alert(
        'No fue posible guardar la configuración en este navegador.',
      )
    }
  }

  const handleRestore = () => {
    const confirmed = window.confirm(
      '¿Deseas restaurar la configuración predeterminada? Se perderán los cambios guardados en este módulo.',
    )

    if (!confirmed) return

    setSettings(DEFAULT_SETTINGS)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_SETTINGS))
    setSavedMessage(true)
  }

  const activeSectionInfo = sections.find(
    (section) => section.id === activeSection,
  )

  const renderBusiness = () => (
    <>
      <div className="settings-section-intro">
        <span className="settings-section-icon settings-purple">
          <Building2 size={21} />
        </span>
        <div>
          <h3>Información del establecimiento</h3>
          <p>
            Estos datos identifican al negocio dentro del sistema y podrán
            utilizarse en los comprobantes.
          </p>
        </div>
      </div>

      <div className="settings-form-grid">
        <label className="settings-field settings-field-full">
          <span>Nombre del negocio</span>
          <div className="settings-input-wrap">
            <Store size={17} />
            <input
              value={settings.businessName}
              onChange={(event) =>
                updateSetting('businessName', event.target.value)
              }
              placeholder="Nombre del establecimiento"
            />
          </div>
        </label>

        <label className="settings-field">
          <span>NIT</span>
          <input
            value={settings.nit}
            onChange={(event) =>
              updateSetting('nit', event.target.value)
            }
            placeholder="Número de identificación tributaria"
          />
        </label>

        <label className="settings-field">
          <span>Teléfono de contacto</span>
          <div className="settings-input-wrap">
            <Phone size={16} />
            <input
              value={settings.phone}
              onChange={(event) =>
                updateSetting('phone', event.target.value)
              }
              placeholder="Número de teléfono"
              inputMode="tel"
            />
          </div>
        </label>

        <label className="settings-field settings-field-full">
          <span>Dirección</span>
          <div className="settings-input-wrap">
            <MapPin size={16} />
            <input
              value={settings.address}
              onChange={(event) =>
                updateSetting('address', event.target.value)
              }
              placeholder="Dirección del establecimiento"
            />
          </div>
        </label>

        <label className="settings-field settings-field-full">
          <span>Correo electrónico</span>
          <div className="settings-input-wrap">
            <Mail size={16} />
            <input
              type="email"
              value={settings.email}
              onChange={(event) =>
                updateSetting('email', event.target.value)
              }
              placeholder="correo@ejemplo.com"
            />
          </div>
        </label>
      </div>

      <div className="settings-info-note">
        <Info size={17} />
        <p>
          La información se almacena localmente por ahora. Cuando se conecte
          el backend, estos datos podrán compartirse entre los dispositivos
          autorizados.
        </p>
      </div>
    </>
  )

  const renderPreferences = () => (
    <>
      <div className="settings-section-intro">
        <span className="settings-section-icon settings-blue">
          <SlidersHorizontal size={21} />
        </span>
        <div>
          <h3>Preferencias generales</h3>
          <p>Define cómo se muestran los datos en VALERY POS.</p>
        </div>
      </div>

      <div className="settings-form-grid">
        <label className="settings-field">
          <span>Moneda del sistema</span>
          <select
            value={settings.currency}
            onChange={(event) =>
              updateSetting('currency', event.target.value)
            }
          >
            <option value="COP">Peso colombiano (COP)</option>
          </select>
          <small>Los valores monetarios se expresarán en pesos colombianos.</small>
        </label>

        <label className="settings-field">
          <span>Formato de fecha</span>
          <select
            value={settings.dateFormat}
            onChange={(event) =>
              updateSetting('dateFormat', event.target.value)
            }
          >
            <option value="DD/MM/YYYY">Día / Mes / Año</option>
            <option value="YYYY-MM-DD">Año / Mes / Día</option>
          </select>
        </label>

        <label className="settings-field">
          <span>Idioma</span>
          <select
            value={settings.language}
            onChange={(event) =>
              updateSetting('language', event.target.value)
            }
          >
            <option value="Español">Español</option>
          </select>
        </label>
      </div>

      <div className="settings-info-note">
        <Info size={17} />
        <p>
          Algunas preferencias pueden requerir integración adicional para
          aplicarse automáticamente en todos los módulos.
        </p>
      </div>
    </>
  )

  const renderSales = () => (
    <>
      <div className="settings-section-intro">
        <span className="settings-section-icon settings-pink">
          <ReceiptText size={21} />
        </span>
        <div>
          <h3>Ventas y facturación</h3>
          <p>Configura los métodos de pago y la información de los comprobantes.</p>
        </div>
      </div>

      <div className="settings-form-grid">
        <label className="settings-field">
          <span>Prefijo de comprobantes</span>
          <input
            value={settings.invoicePrefix}
            onChange={(event) =>
              updateSetting('invoicePrefix', event.target.value.toUpperCase())
            }
            maxLength={8}
            placeholder="VAL"
          />
          <small>Ejemplo: VAL-000001.</small>
        </label>

        <label className="settings-field settings-field-full">
          <span>Mensaje al final del comprobante</span>
          <textarea
            rows={3}
            value={settings.invoiceMessage}
            onChange={(event) =>
              updateSetting('invoiceMessage', event.target.value)
            }
            placeholder="Mensaje de agradecimiento"
          />
        </label>
      </div>

      <div className="settings-subsection">
        <h4>Métodos de pago habilitados</h4>
        <p>Selecciona los medios de pago que podrá utilizar la cajera.</p>

        <div className="settings-options-grid">
          <label className="settings-option-card">
            <input
              type="checkbox"
              checked={settings.paymentCash}
              onChange={(event) =>
                updateSetting('paymentCash', event.target.checked)
              }
            />
            <span className="settings-option-check"><Check size={14} /></span>
            <div>
              <strong>Efectivo</strong>
              <small>Pago en dinero físico</small>
            </div>
          </label>

          <label className="settings-option-card">
            <input
              type="checkbox"
              checked={settings.paymentTransfer}
              onChange={(event) =>
                updateSetting('paymentTransfer', event.target.checked)
              }
            />
            <span className="settings-option-check"><Check size={14} /></span>
            <div>
              <strong>Transferencia</strong>
              <small>Pago mediante transferencia bancaria</small>
            </div>
          </label>

          <label className="settings-option-card">
            <input
              type="checkbox"
              checked={settings.paymentQR}
              onChange={(event) =>
                updateSetting('paymentQR', event.target.checked)
              }
            />
            <span className="settings-option-check"><Check size={14} /></span>
            <div>
              <strong>Pago por QR</strong>
              <small>Pago mediante código QR</small>
            </div>
          </label>
        </div>
      </div>
    </>
  )

  const renderInventory = () => (
    <>
      <div className="settings-section-intro">
        <span className="settings-section-icon settings-green">
          <Package size={21} />
        </span>
        <div>
          <h3>Control de inventario</h3>
          <p>Establece valores de referencia para las alertas de existencias y vencimientos.</p>
        </div>
      </div>

      <div className="settings-form-grid">
        <label className="settings-field">
          <span>Existencia mínima predeterminada</span>
          <div className="settings-number-control">
            <input
              type="number"
              min="0"
              value={settings.minimumStock}
              onChange={(event) =>
                updateSetting(
                  'minimumStock',
                  Math.max(0, Number(event.target.value)),
                )
              }
            />
            <span>unidades</span>
          </div>
          <small>Referencia inicial para identificar productos con stock bajo.</small>
        </label>

        <label className="settings-field">
          <span>Anticipación de vencimientos</span>
          <div className="settings-number-control">
            <input
              type="number"
              min="1"
              max="365"
              value={settings.expirationDays}
              onChange={(event) =>
                updateSetting(
                  'expirationDays',
                  Math.min(365, Math.max(1, Number(event.target.value))),
                )
              }
            />
            <span>días</span>
          </div>
          <small>Mostrar alertas cuando un producto esté próximo a vencer.</small>
        </label>
      </div>

      <div className="settings-info-note">
        <Info size={17} />
        <p>
          Estos valores son parámetros generales. Cada producto puede tener
          su propio mínimo de existencias en su ficha de inventario.
        </p>
      </div>
    </>
  )

  const renderNotifications = () => (
    <>
      <div className="settings-section-intro">
        <span className="settings-section-icon settings-yellow">
          <Bell size={21} />
        </span>
        <div>
          <h3>Notificaciones del sistema</h3>
          <p>Elige qué situaciones deseas identificar mediante alertas.</p>
        </div>
      </div>

      <div className="settings-notification-list">
        <label className="settings-switch-row">
          <div className="settings-switch-description">
            <strong>Productos agotados</strong>
            <small>Avisar cuando las existencias lleguen a cero.</small>
          </div>
          <input
            type="checkbox"
            checked={settings.notifyOutOfStock}
            onChange={(event) =>
              updateSetting('notifyOutOfStock', event.target.checked)
            }
          />
          <span className="settings-switch" />
        </label>

        <label className="settings-switch-row">
          <div className="settings-switch-description">
            <strong>Stock bajo</strong>
            <small>Avisar cuando un producto alcance su existencia mínima.</small>
          </div>
          <input
            type="checkbox"
            checked={settings.notifyLowStock}
            onChange={(event) =>
              updateSetting('notifyLowStock', event.target.checked)
            }
          />
          <span className="settings-switch" />
        </label>

        <label className="settings-switch-row">
          <div className="settings-switch-description">
            <strong>Productos próximos a vencer</strong>
            <small>Notificar según los días de anticipación configurados.</small>
          </div>
          <input
            type="checkbox"
            checked={settings.notifyExpiring}
            onChange={(event) =>
              updateSetting('notifyExpiring', event.target.checked)
            }
          />
          <span className="settings-switch" />
        </label>

        <label className="settings-switch-row">
          <div className="settings-switch-description">
            <strong>Productos vencidos</strong>
            <small>Identificar productos que ya superaron su fecha de vencimiento.</small>
          </div>
          <input
            type="checkbox"
            checked={settings.notifyExpired}
            onChange={(event) =>
              updateSetting('notifyExpired', event.target.checked)
            }
          />
          <span className="settings-switch" />
        </label>

        <label className="settings-switch-row">
          <div className="settings-switch-description">
            <strong>Resumen de ventas</strong>
            <small>Habilitar avisos relacionados con la actividad de ventas.</small>
          </div>
          <input
            type="checkbox"
            checked={settings.notifySales}
            onChange={(event) =>
              updateSetting('notifySales', event.target.checked)
            }
          />
          <span className="settings-switch" />
        </label>
      </div>
    </>
  )

  const renderSecurity = () => (
    <>
      <div className="settings-section-intro">
        <span className="settings-section-icon settings-green">
          <ShieldCheck size={21} />
        </span>
        <div>
          <h3>Seguridad y sesión</h3>
          <p>Configura algunas medidas de protección para el uso del sistema.</p>
        </div>
      </div>

      <div className="settings-form-grid">
        <label className="settings-field">
          <span>Tiempo de inactividad de referencia</span>
          <div className="settings-input-wrap">
            <Clock size={16} />
            <select
              value={settings.sessionMinutes}
              onChange={(event) =>
                updateSetting('sessionMinutes', Number(event.target.value))
              }
            >
              <option value={15}>15 minutos</option>
              <option value={30}>30 minutos</option>
              <option value={60}>1 hora</option>
              <option value={120}>2 horas</option>
            </select>
          </div>
          <small>Preferencia guardada; requiere integración con la gestión de sesiones.</small>
        </label>
      </div>

      <div className="settings-subsection">
        <h4>Confirmaciones de seguridad</h4>

        <label className="settings-option-card settings-option-wide">
          <input
            type="checkbox"
            checked={settings.confirmBeforeDelete}
            onChange={(event) =>
              updateSetting('confirmBeforeDelete', event.target.checked)
            }
          />
          <span className="settings-option-check"><Check size={14} /></span>
          <div>
            <strong>Confirmar antes de eliminar</strong>
            <small>Solicitar confirmación antes de realizar eliminaciones.</small>
          </div>
        </label>
      </div>

      <div className="settings-info-note">
        <LockKeyhole size={17} />
        <p>
          La administración real de contraseñas, permisos y cierre automático
          de sesión debe realizarse desde el módulo de autenticación cuando se
          conecte el backend. Esta pantalla no almacena contraseñas.
        </p>
      </div>
    </>
  )

  const renderAppearance = () => (
    <>
      <div className="settings-section-intro">
        <span className="settings-section-icon settings-purple">
          <Palette size={21} />
        </span>
        <div>
          <h3>Apariencia del sistema</h3>
          <p>Selecciona el tema visual que prefieres utilizar en VALERY POS.</p>
        </div>
      </div>

      <div className="settings-theme-grid">
        <button
          type="button"
          className={`settings-theme-card ${settings.theme === 'light' ? 'selected' : ''}`}
          onClick={() => updateSetting('theme', 'light')}
        >
          <div className="settings-theme-preview theme-preview-light">
            <div className="preview-sidebar" />
            <div className="preview-content">
              <span />
              <div><i /><i /><i /></div>
            </div>
          </div>
          <div className="settings-theme-label">
            <span><Sun size={17} /> Modo claro</span>
            {settings.theme === 'light' && <Check size={17} />}
          </div>
        </button>

        <button
          type="button"
          className={`settings-theme-card ${settings.theme === 'dark' ? 'selected' : ''}`}
          onClick={() => updateSetting('theme', 'dark')}
        >
          <div className="settings-theme-preview theme-preview-dark">
            <div className="preview-sidebar" />
            <div className="preview-content">
              <span />
              <div><i /><i /><i /></div>
            </div>
          </div>
          <div className="settings-theme-label">
            <span><Moon size={17} /> Modo oscuro</span>
            {settings.theme === 'dark' && <Check size={17} />}
          </div>
        </button>
      </div>

      <div className="settings-info-note">
        <Info size={17} />
        <p>
          El tema seleccionado se aplica al sistema y se conserva en este
          navegador.
        </p>
      </div>
    </>
  )

  const renderActiveSection = () => {
    switch (activeSection) {
      case 'negocio':
        return renderBusiness()
      case 'preferencias':
        return renderPreferences()
      case 'ventas':
        return renderSales()
      case 'inventario':
        return renderInventory()
      case 'notificaciones':
        return renderNotifications()
      case 'seguridad':
        return renderSecurity()
      case 'apariencia':
        return renderAppearance()
      default:
        return renderBusiness()
    }
  }

  return (
    <main className="settings-page">
      <header className="settings-header">
        <div className="settings-heading">
          <div className="settings-heading-icon">
            <SlidersHorizontal size={25} />
          </div>
          <div>
            <span className="settings-eyebrow">ADMINISTRACIÓN DEL SISTEMA</span>
            <h1>Configuración</h1>
            <p>Personaliza las opciones generales de VALERY POS.</p>
          </div>
        </div>

        <div className="settings-header-status">
          <span className="settings-status-dot" />
          Configuración local
        </div>
      </header>

      <form className="settings-layout" onSubmit={handleSave}>
        <aside className="settings-sidebar">
          <div className="settings-sidebar-title">
            <span>AJUSTES</span>
            <small>{sections.length} secciones</small>
          </div>

          <nav className="settings-nav">
            {sections.map((section) => {
              const Icon = section.icon

              return (
                <button
                  type="button"
                  key={section.id}
                  className={`settings-nav-item ${activeSection === section.id ? 'active' : ''}`}
                  onClick={() => setActiveSection(section.id)}
                >
                  <span className="settings-nav-icon">
                    <Icon size={18} />
                  </span>
                  <span className="settings-nav-text">
                    <strong>{section.label}</strong>
                    <small>{section.description}</small>
                  </span>
                </button>
              )
            })}
          </nav>
        </aside>

        <section className="settings-main">
          <div className="settings-panel-header">
            <div>
              <span className="settings-panel-eyebrow">CONFIGURACIÓN</span>
              <h2>{activeSectionInfo?.label}</h2>
              <p>{activeSectionInfo?.description}</p>
            </div>
            <span className="settings-panel-header-icon">
              {activeSectionInfo && (
                <activeSectionInfo.icon size={23} />
              )}
            </span>
          </div>

          <div className="settings-panel-content">
            {renderActiveSection()}
          </div>

          <div className="settings-panel-footer">
            <div className="settings-save-feedback">
              {savedMessage && (
                <span>
                  <Check size={16} />
                  Cambios guardados correctamente
                </span>
              )}
            </div>

            <div className="settings-footer-actions">
              <button
                type="button"
                className="settings-reset-button"
                onClick={handleRestore}
              >
                <RotateCcw size={16} />
                Restaurar
              </button>

              <button type="submit" className="settings-save-button">
                <Save size={17} />
                Guardar cambios
              </button>
            </div>
          </div>
        </section>
      </form>

      <footer className="settings-footer">
        <span>VALERY POS</span>
        <span>Los cambios se guardan en este navegador hasta conectar el backend.</span>
      </footer>
    </main>
  )
}

export default Configuracion
