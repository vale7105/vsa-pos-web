# VSA — Backend

Backend modular para el sistema POS web/móvil de la Droguería & Colmena Valery. La primera iteración implementa la API Spring Boot, integra Supabase/PostgreSQL mediante JWT de usuario, e incorpora un microservicio Python de pronóstico y Redis para caché de existencias.

## Tecnologías

- Java 21 Temurin y Spring Boot 4.1.3.
- Supabase Auth, PostgREST, Storage y PostgreSQL administrado.
- FastAPI/Python 3.12, Pandas y Prophet para proyección de demanda.
- Redis 7 local y Render Key Value compatible con Redis para caché temporal de existencias.
- OpenAPI/Swagger UI para el contrato HTTP.

## Preparación local

1. Copia `.env.example` a `.env`, completa `SUPABASE_PUBLISHABLE_KEY` y configura `ANALYTICS_API_KEY` con un valor aleatorio fuerte. Usa el mismo valor para API y analítica; no lo guardes en el repositorio. No guardes tokens administrativos ni la clave `service_role` en el backend ni en el repositorio.
2. Ejecuta `docker compose up --build`.
3. La API queda en `http://localhost:8080`; la documentación OpenAPI en `http://localhost:8080/swagger-ui.html`.
4. El microservicio analítico solo está expuesto dentro de la red de Docker y exige `X-Analytics-API-Key` para generar pronósticos.

El backend valida los JWT emitidos por Supabase Auth y reenvía el token del usuario a PostgREST y Storage. Así se aplican las políticas RLS ya desplegadas; el backend no conecta con una credencial `service_role`. Las contraseñas las gestiona Supabase Auth.

Docker Compose usa un Redis local sin TLS mediante `REDIS_URL`. En Render, el Blueprint conecta el backend con Render Key Value mediante su URL interna privada; no se necesita exponer Redis a Internet ni configurar credenciales de Redis. El plan gratuito de Key Value no persiste la caché tras reinicios, por lo que los datos duraderos deben permanecer en Supabase.

`render.yaml` prepara dos Web Services gratuitos y un servicio Key Value gratuito en Virginia para la rama `desarrollo`. La URL privada de Key Value solo funciona entre servicios del mismo workspace y región. El endpoint de pronósticos es público, pero exige `X-Analytics-API-Key`; configura exactamente la misma clave en los dos Web Services. Los servicios gratuitos pueden suspenderse por inactividad o reiniciarse, así que sirven para staging y pruebas, no como garantía de disponibilidad de producción. El despliegue automático por commits está desactivado; la sincronización automática del Blueprint es independiente. Cuando lo crees, desactívala en **Blueprint Settings > Auto Sync > No** y usa sincronización manual. Completa las variables Supabase `sync: false` desde el panel.

Para registrar la primera administradora, crea su cuenta en Supabase Auth y asigna el rol desde el SQL Editor:

```sql
UPDATE public.app_users
SET role = 'admin'
WHERE id = (SELECT id FROM auth.users WHERE email = 'correo-de-la-administradora');
```

Los usuarios nuevos comienzan como cajeros. La modificación de roles está restringida en la base de datos a administradores.

## API disponible

Todas las rutas `/api/v1/**` requieren `Authorization: Bearer <JWT de Supabase>`.

| Método | Ruta | Función |
|---|---|---|
| GET | `/api/v1/categorias` | Listar categorías activas para el catálogo |
| GET | `/api/v1/productos` | Buscar catálogo por código EAN-13 o nombre |
| POST/PUT | `/api/v1/productos` | Crear y actualizar catálogo (solo administradora, controlado por RLS) |
| DELETE | `/api/v1/productos/{id}` | Baja lógica del producto; conserva su trazabilidad |
| POST | `/api/v1/productos/{id}/fotografia` | Subir JPEG/PNG/WebP (5 MB máximo) |
| POST | `/api/v1/productos/{id}/fotografia/url-firmada` | Obtener URL temporal privada |
| POST | `/api/v1/ventas` | Venta transaccional e idempotente |
| POST | `/api/v1/ventas/sincronizar` | Sincronizar venta offline y responder aceptación/rechazo |
| GET | `/api/v1/ventas/{id}/comprobante` | Consultar comprobante interno |
| POST | `/api/v1/ventas/{id}/anulacion` | Anular una venta con motivo (solo administradora) |
| GET | `/api/v1/inventario/existencias` | Existencias por producto |
| GET | `/api/v1/inventario/lotes` | Existencias por lote |
| GET | `/api/v1/inventario/alertas-vencimiento` | Alertas FEFO/vencimiento |
| GET | `/api/v1/inventario/alertas-reabastecimiento` | Alertas por punto de reorden |
| GET | `/api/v1/inventario/sugerencias-reabastecimiento` | Borrador editable basado en pronóstico, plazo del proveedor y stock mínimo; no crea pedidos |
| POST | `/api/v1/inventario/recepciones` | Recibir mercancía por lote (solo administradora) |
| POST | `/api/v1/inventario/ajustes` | Registrar merma o ajuste auditado (solo administradora) |
| GET/POST/PUT | `/api/v1/proveedores` | Consultar y gestionar proveedores (RLS) |
| GET/POST | `/api/v1/proveedores/{id}/productos` | Consultar o asociar productos con un proveedor |
| PUT | `/api/v1/proveedores/{id}/productos/{productId}` | Actualizar SKU y proveedor preferido |
| GET | `/api/v1/reportes/ventas?desde=AAAA-MM-DD&hasta=AAAA-MM-DD` | Resumen diario y por medio de pago |
| GET | `/api/v1/reportes/ventas/detalle` | Detalle filtrable por fecha, categoría, producto y medio de pago |
| GET/POST | `/api/v1/reportes/clasificacion-abc?mes=AAAA-MM` | Consultar o calcular bajo demanda la clasificación ABC mensual |
| GET | `/api/v1/reportes/movimientos-inventario` | Historial de movimientos |
| GET | `/api/v1/reportes/perdidas` | Pérdidas y costo por lote |
| POST | `/api/v1/analitica/pronosticos` | Generar y guardar proyección (solo administradora) |

Swagger publica los esquemas de entrada y salida actuales en `/v3/api-docs`. Las vistas y RPC transaccionales quedan sujetos a RLS y a los controles de rol de PostgreSQL.

Para conectar la aplicación web o PWA, consulta la [guía de conexión del frontend](.github/modernize/assessment/engines/facts/api-service-contracts.md), que incluye autenticación, ejemplos, rutas, CORS y errores esperados.

## Pruebas

```powershell
$env:JAVA_HOME = "C:\Program Files\Eclipse Adoptium\jdk-21.0.13.10002-hotspot"
.\mvnw.cmd test
.\microservicio-analitica\.venv\Scripts\python.exe -m pytest -q
```

También se pueden ejecutar las pruebas Python en un entorno virtual con `python -m venv microservicio-analitica/.venv` y `pip install -r microservicio-analitica/requirements.txt`.

## Esquema de datos

`base-datos/esquema-inicial.sql` documenta el esquema relacional implementado en el proyecto VSA. Las migraciones posteriores configuran Storage para fotografías, habilitan el guardado protegido de proyecciones, guardan la huella de las solicitudes de sincronización offline y agregan las vistas de reportes y sugerencias. Para la base existente, aplica las migraciones aditivas pendientes en este orden: `migracion-reportes-reabastecimiento.sql` y, si aún no se aplicó, `migracion-idempotencia-sincronizacion.sql`; cada una tiene un archivo `.rollback.sql` correspondiente.

El proyecto Supabase existente ya tiene el esquema inicial aplicado. No vuelvas a ejecutar el esquema inicial sobre esa base: es un aprovisionamiento para instalaciones nuevas. Las migraciones posteriores son aditivas.

La migración de sincronización protege las nuevas solicitudes contra la reutilización de una clave idempotente con datos distintos. Los eventos rechazados anteriores a la migración no guardan el contenido original y, por compatibilidad, conservan el comportamiento previo al repetirse.

## Alcance pendiente

El backend de staging está desplegado en Render con Key Value privado. La importación inicial de catálogo y existencias con reporte por fila se deja intencionalmente para cuando la aplicación completa esté lista. También quedan pendientes las pruebas de integración contra una base aislada y la validación operativa con el hardware real; la compatibilidad PWA, almacenamiento offline local, impresión y escáner corresponde al frontend. Los objetivos de latencia, carga y usabilidad deben medirse en staging antes de producción. Las sugerencias de reabastecimiento son borradores para revisión humana; nunca generan pedidos ni compras automáticamente.
