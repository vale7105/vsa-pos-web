
# VALERY POS

Sistema de punto de venta (POS) para la gestión integral de inventario, ventas y operaciones comerciales de Droguería y Colmena Valery.

## Descripción

VALERY POS es un sistema híbrido diseñado para centralizar y optimizar los procesos administrativos y comerciales del negocio. Contará con una plataforma web y una aplicación móvil conectadas a un mismo backend y base de datos.

El sistema busca facilitar el control de productos, existencias, proveedores, entradas de mercancía, ventas y reportes, mediante una interfaz moderna, intuitiva y adaptable a diferentes dispositivos.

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

### Backend y base de datos
- Supabase
- PostgreSQL
- Supabase Auth
- Row Level Security (RLS)
- Supabase Edge Functions

### Herramientas
- Git
- GitHub
- Visual Studio Code
- Node.js
- npm

## Módulos del sistema

- Autenticación y control de acceso.
- Panel principal y estadísticas.
- Gestión de inventario.
- Registro y edición de productos.
- Gestión de proveedores.
- Entradas de mercancía.
- Registro y administración de ventas.
- Facturación e impresión de comprobantes.
- Alertas de existencias y vencimientos.
- Gestión de cosméticos y productos de cuidado personal.
- Reportes y consultas.
- Configuración del sistema.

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

## Roles de usuario

- Administrador.
- Vendedora.

## Estado del proyecto

**En desarrollo.**

Actualmente se encuentra creada la estructura inicial del proyecto, configurado el entorno de desarrollo web y establecido el control de versiones con Git y GitHub.

---

Desarrollado para **Droguería y Colmena Valery**.
