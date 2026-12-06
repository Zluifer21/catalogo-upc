# Proposal

## Why

HU-04 pide que el rol `manager` revise el catálogo sin riesgo de modificarlo: ve el listado y el detalle, no ve las opciones de crear, editar ni eliminar y, si intenta escribir directamente en la API, recibe 403. La Definition of Done exige que los permisos se apliquen en la API y no solo en el Front.

Casi todo ello ya existe desde HU-02, que adelantó el `RolesGuard` (D-43) y las pantallas con las acciones ocultas al manager. Lo que falta es demostrarlo de forma sistemática: hoy los 403 se prueban con la cookie del manager en tres rutas, y las pantallas se prueban una por una. Una regresión en cualquier otra combinación (un token enviado con `Authorization: Bearer`, un rol declarado en el token, una ruta de escritura nueva) pasaría sin aviso.

## What Changes

- Una prueba de integración dirigida por tabla que recorre cada ruta de productos y categorías con cada identidad (sin sesión, `manager`, `admin`) y cada forma de presentar el token (cookie y `Authorization: Bearer`), y comprueba el estado esperado y que, tras los rechazos, el catálogo no cambió.
- Pruebas de que el rol sale de la base de datos y no del token: un token firmado que declara el rol `admin` para un manager sigue recibiendo 403, y un manager desactivado recibe 401.
- Una prueba de componentes dirigida por tabla que recorre las cuatro pantallas de productos con cada rol y comprueba qué ve y a dónde se le lleva.
- Una sección «Roles y permisos» en el README con la matriz de rutas y pantallas, y el informe `ia/verificaciones/HU-04.md`.
- Corregir lo que las pruebas revelen; no se prevé código funcional nuevo.

## Capabilities

### New Capabilities
- `permisos-por-rol`: lo que cada rol puede hacer en la API y en las pantallas de productos, y las garantías de que se aplica en el servidor.

### Modified Capabilities

Ninguna: `productos-api` y `productos-web` siguen siendo cambios sin archivar (D-30). Esta capacidad describe lo que HU-02 ya implementó desde el punto de vista del rol y lo vuelve verificable.

## Impact

- **Código:** solo pruebas (`api/test`, `web/tests`) y documentación; el código funcional cambia únicamente si una prueba descubre un fallo.
- **Datos y dependencias:** ninguno.
- **Decisiones relacionadas:** D-36 (el rol se lee de la base) y D-43 (`RolesGuard` en HU-02).
- **Diferencias con el enunciado:** ninguna nueva; las de HU-02 y HU-03 siguen vigentes (el 403 del enunciado se cumple igual con cookie o `Bearer`).
- **Fuera de alcance:** el CRUD de usuarios y roles, permisos más finos que `admin` y `manager`, y los extras HU-E1 a HU-E3.
