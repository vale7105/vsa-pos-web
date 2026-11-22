---
schema: clarification/v1
generated_at: "2026-11-21T22:32:12Z"
scope:
  - backend
  - generic
clarity_score: 1.00
rounds: 1
gaps: []
blocking_gaps: []
---

# Scenario Clarification

## Backend

- **Target framework**: Java 21 Temurin, Spring Boot 4.1.3 y Maven Wrapper 3.9.9.
- **API contract preservation**: Conservar rutas y payloads actuales de `/api/v1`; agregar funcionalidades sin romper clientes existentes.
- **Data migration strategy**: Cambios aditivos sobre el proyecto Supabase VSA existente, con plan de rollback y sin recrear ni borrar datos.
- **Auth framework**: Supabase Auth JWT, Spring Security y PostgreSQL RLS. No exponer `service_role` en el backend ni en el cliente.
- **SLA targets**: 2 usuarios internos y aproximadamente 100 clientes recurrentes al día. No se especificaron objetivos de disponibilidad ni latencia; definirlos después de medir en staging y antes de producción.

## Generic

- **Success definition**: Dejar únicamente el backend conectado y funcionando con la base Supabase existente y Redis, con endpoints de sincronización offline idempotentes, analítica de demanda basada en Prophet y despliegue del backend en Render. Publicar primero en staging, validar y promover a producción con aprobación. El backend debe quedar listo para conectarse después a una PWA React 19 + TypeScript.
- **Out of scope**: No implementar ni modificar el frontend/PWA. Su construcción corresponde a otra persona.
- **Existing test posture**: Todas las pruebas existentes y nuevas deben pasar.
- **Additional constraints**: Reutilizar la base VSA y sus datos. Para ventas offline, la persistencia local del dispositivo corresponde al futuro cliente; el backend debe aceptar su sincronización idempotente. Si al sincronizar falta inventario, rechazar la venta completa, sin cambios parciales, y registrar el conflicto. Usar Render y Redis Cloud; staging primero y producción después de validar.

## Gaps & Defaults Applied

No se aplicaron defaults ni quedaron campos obligatorios sin resolver.

## Downstream Usage Notes

- El cliente PWA no forma parte del alcance de este trabajo; implementar solo el contrato backend necesario para que se conecte.
- La carga indicada (2 usuarios y cerca de 100 clientes recurrentes diarios) no define por sí sola un SLA de disponibilidad o latencia. Proponer y medir objetivos antes de producción.
- La predicción debe usar Prophet; validar calidad del pronóstico con datos reales antes de emplearla para decisiones de compra.
