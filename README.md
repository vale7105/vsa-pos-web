# VALERY POS

Sistema de punto de venta (POS) para la gestión integral de inventario, ventas y operaciones comerciales de **Droguería y Colmena Valery**.

## Descripción

VALERY POS es un sistema híbrido diseñado para centralizar y optimizar los procesos administrativos y comerciales del negocio. Contará con una plataforma web y una aplicación móvil conectadas a un mismo backend y base de datos.

El sistema facilita el control de productos, existencias, proveedores, entradas de mercancía, ventas, caja y reportes, mediante una interfaz moderna, intuitiva y adaptable a diferentes dispositivos.

## Objetivo general

Desarrollar un sistema POS que permita gestionar de manera eficiente los procesos de inventario y ventas de Droguería y Colmena Valery, mejorando el control de la información, la organización de las operaciones y la toma de decisiones.

## Tecnologías

### Plataforma web
- React
- TypeScript
- Vite
- React Router
- Recharts
- Lucide React

### Aplicación móvil
- React Native
- Expo
- React Navigation

### Backend y base de datos (planeado)
- Supabase
- PostgreSQL
- Supabase Auth
- Row Level Security (RLS)
- Supabase Edge Functions

### Herramientas
- Git y GitHub
- Visual Studio Code
- Node.js y npm

## Módulos del sistema

| Módulo | Descripción |
|---|---|
| Autenticación y control de acceso | Registro, inicio de sesión y roles de usuario. |
| Panel principal | Dashboard con estadísticas del negocio. |
| Droguería y Cosméticos | Catálogos de productos con precios, existencias, lotes y vencimientos. |
| Inventario | Control de existencias compartido entre los catálogos. |
| Ventas | Carrito, búsqueda por nombre o código de barras, descuento automático de existencias, historial y comprobantes. |
| Caja | Apertura con conteo de billetes y monedas, turnos, entrega y recepción entre cajeras, ingresos y retiros, cierre con diferencia y comprobante PDF. |
| Proveedores | Gestión de proveedores. |
| Recepción de mercancía | Registro de entradas de mercancía. |
| Alertas | Existencias bajas y productos próximos a vencer. |
| Reportes | Consultas y exportación de información. |
| Usuarios | Administración de cuentas y roles. |
| Configuración | Ajustes del sistema. |

### Detalles de Ventas y Caja

- **Métodos de pago:** efectivo (con cálculo de cambio), transferencia, QR, tarjeta débito y tarjeta crédito.
- **Validaciones de venta:** no permite vender productos vencidos, sin existencias o con precio modificado, ni registrar ventas sin una caja abierta y un turno activo del usuario.
- **Comprobantes:** comprobante interno de venta imprimible (no corresponde a factura electrónica DIAN).
- **Exportaciones:** historial de ventas en PDF y Excel (CSV), y reportes de caja en PDF y Excel.
- **Turnos de caja:** cada venta queda asociada a la caja y al turno de quien la registra, y la entrega de turno requiere que otra persona confirme la recepción.

## Arquitectura

El proyecto tendrá una arquitectura compartida:

- Frontend web desarrollado con React.
- Aplicación móvil desarrollada con React Native y Expo.
- Backend centralizado en Supabase.
- Base de datos PostgreSQL compartida.
- Autenticación y permisos mediante roles.

## Estructura del proyecto

```text
VSA/
├── backend/
├── database/
├── documentacion/
├── frontend/
├── mobile/
├── respaldos/
└── shared/
```

## Instalación y ejecución (frontend web)

Requisitos: [Node.js](https://nodejs.org/) y npm.

```bash
cd frontend
npm install
npm run dev
```

Para generar la versión de producción:

```bash
npm run build
```

## Roles de usuario

- Administrador.
- Cajera / Vendedora.

## Estado del proyecto

🚧 **En desarrollo.**

**Avances actuales**

- Estructura inicial del proyecto y control de versiones con Git y GitHub.
- Entorno de desarrollo web configurado.
- Interfaz web con los módulos principales.
- Módulos de **Ventas** y **Caja** funcionales, con turnos, entregas y exportaciones.
- Autenticación local con roles para pruebas.

**Pendiente**

- Integración con Supabase (autenticación, base de datos, RLS y Edge Functions). Por ahora los datos se guardan localmente en el navegador, como prototipo.
- Aplicación móvil.
- Reportes avanzados.

---

Desarrollado para Droguería y Colmena Valery.
