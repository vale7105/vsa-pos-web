# VSA API: guía de conexión para frontend

Guía práctica para conectar la aplicación web o PWA con los 31 endpoints versionados de VSA. El frontend inicia sesión con Supabase Auth y envía el JWT de la sesión a la API; las operaciones de negocio no deben consultar directamente las tablas protegidas de Supabase.

## Conexión rápida

1. Define `VITE_API_BASE_URL` (o la variable equivalente del framework) con la URL base del backend, sin `/` al final. Local: `http://localhost:8080`. En staging, solicita al responsable la URL pública actual de Render; no la adivines.
2. Inicializa Supabase en el frontend con la URL y la clave publishable del proyecto. La clave publishable puede estar en el cliente; nunca incluyas `service_role`, `ANALYTICS_API_KEY` ni secretos del backend.
3. Usa Supabase Auth para iniciar sesión. Obtén el `access_token` de la sesión y envíalo como `Authorization: Bearer <access_token>` en cada llamada a `/api/v1/**`.
4. Envía y recibe JSON, excepto la carga de fotografías, que usa `multipart/form-data`.

```ts
const { data: { session }, error } = await supabase.auth.getSession();
if (error) throw error;
if (!session) throw new Error("La sesión expiró; inicia sesión de nuevo.");

const response = await fetch(`${import.meta.env.VITE_API_BASE_URL}/api/v1/categorias`, {
  headers: {
    Authorization: `Bearer ${session.access_token}`,
    Accept: "application/json",
  },
});

if (response.status === 401) {
  // Renovar/recuperar la sesión con Supabase Auth y volver a autenticar al usuario.
}
if (!response.ok) {
  const problem = await response.json().catch(() => null);
  throw new Error(problem?.detail ?? `Error de API (${response.status})`);
}
const categorias = await response.json();
```

No agregues manualmente `Content-Type` al enviar `FormData`; el navegador debe establecer el boundary. Renueva la sesión mediante el SDK de Supabase, no guardes el JWT en código ni lo registres en logs.

## Endpoints disponibles

Base común: `/api/v1`. Los roles y permisos efectivos dependen de RLS y de las funciones de la base de datos. Un endpoint visible en esta lista no implica permiso para cada usuario.

| Método | Ruta | Entrada principal | Uso |
|---|---|---|---|
| GET | `/categorias` | — | Catálogo de categorías activas |
| GET | `/productos?buscar=...&limite=100` | Query: `buscar`, `limite` | Buscar por EAN-13 o nombre |
| POST | `/productos` | JSON `ProductRequest` | Crear producto |
| PUT | `/productos/{id}` | UUID en ruta; JSON `ProductRequest` | Actualizar producto |
| DELETE | `/productos/{id}` | UUID en ruta | Baja lógica |
| POST | `/productos/{id}/fotografia` | Multipart: campo `fotografia` | Subir imagen JPEG, PNG o WebP (máximo 5 MB) |
| POST | `/productos/{id}/fotografia/url-firmada` | UUID en ruta | Obtener URL temporal privada |
| POST | `/ventas` | JSON `CreateSaleRequest` | Registrar venta |
| POST | `/ventas/sincronizar` | JSON `CreateSaleRequest` con `deviceId` | Sincronizar venta pendiente |
| GET | `/ventas/{id}/comprobante` | UUID en ruta | Consultar comprobante |
| POST | `/ventas/{id}/anulacion` | JSON `VoidSaleRequest` | Anular venta |
| GET | `/inventario/existencias` | — | Existencias por producto |
| GET | `/inventario/lotes?productoId={uuid}` | Query opcional `productoId` | Lotes y vencimientos |
| GET | `/inventario/alertas-vencimiento` | — | Alertas de vencimiento |
| GET | `/inventario/alertas-reabastecimiento` | — | Alertas de punto de reorden |
| GET | `/inventario/sugerencias-reabastecimiento` | — | Sugerencias para revisión humana |
| POST | `/inventario/recepciones` | JSON `GoodsReceiptRequest` | Registrar recepción |
| POST | `/inventario/ajustes` | JSON `InventoryAdjustmentRequest` | Registrar ajuste auditado |
| GET | `/proveedores?activos=true` | Query opcional `activos` | Listar proveedores |
| POST | `/proveedores` | JSON `SupplierRequest` | Crear proveedor |
| PUT | `/proveedores/{id}` | UUID en ruta; JSON `SupplierRequest` | Actualizar proveedor |
| GET | `/proveedores/{id}/productos` | UUID en ruta | Productos del proveedor |
| POST | `/proveedores/{id}/productos` | JSON `SupplierProductRequest` | Asociar producto |
| PUT | `/proveedores/{id}/productos/{productId}` | UUIDs en ruta; JSON `SupplierProductUpdateRequest` | Actualizar asociación |
| GET | `/reportes/ventas?desde=AAAA-MM-DD&hasta=AAAA-MM-DD` | Fechas; `formaPago` opcional | Resumen diario |
| GET | `/reportes/ventas/detalle?desde=...&hasta=...` | Fechas; `categoriaId`, `productoId`, `formaPago`, `limite` opcionales | Detalle de ventas |
| GET | `/reportes/clasificacion-abc?mes=AAAA-MM` | Mes | Consultar clasificación ABC |
| POST | `/reportes/clasificacion-abc?mes=AAAA-MM` | Mes | Calcular ABC si aún no existe |
| GET | `/reportes/movimientos-inventario?desde=...&hasta=...` | Fechas; `limite` opcional | Historial de movimientos |
| GET | `/reportes/perdidas?desde=...&hasta=...` | Fechas | Pérdidas y costos |
| POST | `/analitica/pronosticos` | JSON `ForecastRequest` | Generar pronóstico (solo administradora) |

Los nombres de propiedades de los DTO JSON son camelCase. Las respuestas de lectura suelen ser arreglos JSON; las operaciones transaccionales y RPC pueden devolver objetos o arreglos. Revisa el esquema real en Swagger antes de fijar tipos estrictos en el frontend.

### Ejemplos de solicitudes

```json
{
  "idempotencyKey": "b7ad0176-3f12-4ca5-aab5-24d11bd1d7f0",
  "paymentMethod": "cash",
  "items": [{ "productId": "8ad4c451-935d-4c62-9db4-e9465ff21a03", "quantity": 2 }]
}
```

Para `/ventas/sincronizar`, incluye también `deviceId` (máximo 120 caracteres) y, si está disponible, `clientCreatedAt` en formato ISO-8601. Conserva la misma `idempotencyKey` al reintentar la misma venta; crea una nueva para una venta distinta. La cola offline y el reintento los administra el frontend.

```json
{
  "productId": "8ad4c451-935d-4c62-9db4-e9465ff21a03",
  "horizonDays": 30
}
```

Para cargar una foto, envía `FormData` con el campo `fotografia`. La carga y la URL firmada requieren sesión autenticada.

## Errores y comportamiento

| HTTP | Qué hacer en el frontend |
|---|---|
| 400 | Mostrar los errores de validación devueltos en `errors`, cuando estén presentes; permitir corregir la entrada. |
| 401 | Renovar o recuperar la sesión Supabase; si no es posible, pedir al usuario iniciar sesión. |
| 403 | Mostrar que el usuario no tiene permiso; no repetir automáticamente. |
| 404 | Recurso inexistente o no visible para ese usuario. |
| 502 / 503 | Dependencia temporalmente no disponible; mostrar opción de reintento prudente. |

Los errores usan `application/problem+json` cuando los genera el backend; el detalle puede estar en `detail`, y los errores de validación incluyen `errors`. No asumas un formato idéntico para errores que provienen de intermediarios de hosting.

**Dependencia de base de datos:** antes de integrar los reportes de detalle y las sugerencias de reabastecimiento en staging, confirma que se aplicó `base-datos/migracion-reportes-reabastecimiento.sql` en Supabase. Esa migración está pendiente de autorización/aplicación; esos endpoints podrían fallar hasta entonces. No ejecutes el esquema inicial en la base existente.

## CORS, documentación y rutas de soporte

- Agrega el origen exacto del frontend a `CORS_ALLOWED_ORIGINS` en Render, por ejemplo `https://app.ejemplo.com`. En desarrollo se aceptan por defecto `http://localhost:5173` y `http://localhost:3000`. CORS no reemplaza autenticación.
- Swagger UI local: `http://localhost:8080/swagger-ui.html`; OpenAPI: `/v3/api-docs`.
- Salud del backend: `/actuator/health` (público). El resto de `/actuator` no se expone.
- Login, cambio de contraseña y recuperación de cuenta se implementan con Supabase Auth; el backend no ofrece endpoints de autenticación de usuario.
- La cámara/lector de códigos, impresión, almacenamiento offline y control de la cola de sincronización pertenecen al frontend. Un lector físico tipo teclado puede alimentar el campo de búsqueda de producto.

## Servicios y comunicación

| Servicio | Puerto | Responsabilidad |
|---|---:|---|
| API VSA | 8080 local; `PORT` en hosting | Autentica JWT, aplica permisos de base de datos y expone `/api/v1/**`. |
| Servicio de analítica | 8001 interno | Recibe la solicitud de pronóstico desde la API; no debe llamarse directamente desde el navegador. |
| Redis | 6379 local/interno | Caché temporal de existencias; no es una API del frontend. |
| Supabase | Administrado | Auth, PostgREST, Storage y base de datos; el frontend usa Auth y la API VSA para las operaciones de negocio. |

Las llamadas a la API son síncronas HTTPS en hosting; la API reenvía el JWT del usuario a Supabase para que se apliquen RLS y permisos. Para pronósticos, la API consulta el historial, llama al servicio analítico con una clave privada y guarda los resultados mediante una función de base de datos. No hay cola de mensajes ni reintentos automáticos de llamadas de negocio configurados.

<!-- mermaid-checked: every participant uses `participant Id as "Label"`, no \n in aliases/messages/notes, every alt/opt/loop closed by end, no `:` inside any alias -->
~~~mermaid
sequenceDiagram
    participant UI as "Frontend"
    participant Auth as "Supabase Auth"
    participant API as "API VSA"
    participant DB as "Supabase Data"
    participant Forecast as "Analytics Service"

    UI->>Auth: Sign in and obtain access token
    Auth-->>UI: JWT access token
    UI->>API: HTTPS request with Bearer JWT
    API->>DB: Forward user JWT and query data
    DB-->>API: Data or permission error
    opt Forecast request
        API->>Forecast: Send history and forecast horizon
        Forecast-->>API: Forecast result
        API->>DB: Save forecast using user JWT
        DB-->>API: Save result
    end
    API-->>UI: JSON response or HTTP problem
~~~

## DTOs y tecnologías

Los contratos de entrada son records Java inmutables: `ProductRequest`, `CreateSaleRequest`, `SaleLineRequest`, `VoidSaleRequest`, `GoodsReceiptRequest`, `ReceiptItemRequest`, `InventoryAdjustmentRequest`, `SupplierRequest`, `SupplierProductRequest`, `SupplierProductUpdateRequest` y `ForecastRequest`. `AbcClassificationResponse` es la respuesta tipada de cálculo ABC; varias lecturas devuelven JSON dinámico de Supabase. OpenAPI se publica en `/v3/api-docs`. El servicio usa Spring MVC y Jackson, llamadas REST síncronas a Supabase y analítica, validación de entradas, JWT Bearer, RLS en PostgreSQL, Actuator health y caché de existencias. No hay gateway separado, service discovery ni métricas Prometheus configuradas.
