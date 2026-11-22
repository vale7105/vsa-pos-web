---
schema: clarification-answers/v1
status: submitted
generated_at: "2026-11-21T22:31:55.865Z"
scope: [frontend, backend, generic]
questions_file: clarification-questions.json
---

# Rearchitecture Clarification Answers

## 🖥️ Frontend

- **F1** ¿Qué framework y versión quieres para crear el cliente del punto de venta?
  - answer: Este sera una PWA React 19 + TypeScript (pero no me toca a mi hacerlo, yo solo me encargo de dejar el baquen en produccion subido a Render)
  - source: user
- **F2** ¿Qué librería de componentes debe usar la interfaz de caja?
  - answer: A consideracion de quien hace el frontend
  - source: user
- **F3** No hay frontend existente en este repositorio. ¿Tienes capturas, Figma, fotos o flujos visuales de referencia para el POS? Si no, confirma que se diseñará desde cero usando los requisitos funcionales.
  - answer: No existe cliente frontend en el repositorio; pero la persona encargada de las pantallas nuevas las hara desde los flujos funcionales.
  - source: user
- **F4** ¿Qué sistema de diseño, colores, logo y tipografía debemos seguir para la nueva interfaz?
  - answer: A consderacion del encargado
  - source: user
- **F5** ¿Qué estándar de accesibilidad debe cumplir la interfaz?
  - answer: A consderacion del encargado
  - source: user
- **F6** ¿En qué navegadores y dispositivos se usará la caja?
  - answer: modern evergreen (Chrome, Firefox, Safari, Edge — latest 2 major versions) A consderacion del encargado
  - source: user
- **F7** ¿La interfaz debe funcionar en móviles/tabletas además de los computadores de caja?
  - answer: PWA
  - source: user
- **F8** ¿Qué idioma, formatos de fecha y moneda necesita el POS?
  - answer: es-CO, pesos colombianos (COP), zona America/Bogota; Español, COP y hora de Bogotá A consderacion del encargado
  - source: user
- **F9** ¿Prefieres una librería de estado global o mantener estado mínimo y usar una cola local persistente para operar offline?
  - answer: A consderacion del encargado
  - source: user
- **F10** ¿Tienes preferencia por la librería de rutas?
  - answer: A consderacion del encargado
  - source: user

## ⚙️ Backend

- **B1** Confirma el framework y versiones actuales como base del backend.
  - answer: Java 21 Temurin + Spring Boot 4.1.3 + Maven Wrapper 3.9.9
  - source: user
- **B2** ¿Debemos conservar los endpoints y formatos actuales de la API mientras añadimos las funciones faltantes?
  - answer: must preserve: conservar rutas y payloads actuales de /api/v1 y añadir o versionar cambios sin romper clientes existentes
  - source: user
- **B3** ¿Cómo debemos modificar la base Supabase VSA que ya existe?
  - answer: in-place: usar el proyecto Supabase VSA existente y cambios aditivos con plan de rollback; no recrear ni borrar datos
  - source: user
- **B4** ¿Mantenemos Supabase Auth con JWT, Spring Security y políticas RLS?
  - answer: Supabase Auth JWT + Spring Security + PostgreSQL RLS; nunca exponer service_role en el backend ni cliente
  - source: user
- **B5** ¿Qué disponibilidad, latencia y volumen de usuarios/ventas debemos tomar como objetivo? No existe aún una línea base de producción; si no hay métricas actuales, podemos proponer SLO provisionales tras pruebas de carga antes de promover a producción.
  - answer: los usuarios son 2 y ls clientes recurrentes unos 100 al dia
  - source: user

## 📋 General

- **G1** Confirma o ajusta qué condiciones deben cumplirse para considerar terminado el POS.
  - answer: Cliente POS nuevo y backend leen/escriben contra el proyecto Supabase existente; el cliente registra ventas offline en almacenamiento local y las sincroniza de forma idempotente al volver la conexión; el microservicio prepara datos y pronostica con Prophet; despliegue en Render + Redis Cloud primero a staging, con validación end-to-end y aprobación antes de producción. Si el stock no alcanza durante sincronización, rechazar la venta completa, sin cambios parciales, y registrar el conflicto.
  - source: user
- **G2** ¿Qué módulos o cambios explícitamente no debo tocar?
  - answer: no debes hacer nada de fronten, solo debes encargarte de que el baquen este conectado y funcionando con la BD, con la cache en redis y con la persistencia ofline, y desplegado en render solo esperando para conectarse al frontend
  - source: user
- **G3** ¿Qué política aplicamos a las pruebas existentes y nuevas?
  - answer: must pass
  - source: user
- **G5** ¿Hay requisitos adicionales de privacidad, cumplimiento, operación o hardware que debamos considerar?
  - answer: None beyond the decisions listed in this specification.
  - source: user
