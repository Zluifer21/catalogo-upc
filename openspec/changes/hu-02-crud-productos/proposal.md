# Proposal

## Why

El catálogo ya está cargado (HU-01) y protegido por la autenticación (HU-03), pero nadie puede consultarlo ni mantenerlo: no hay endpoints de productos ni pantallas. HU-02 permite al administrador consultar, registrar, editar y eliminar productos sin depender del equipo técnico, y es la base de HU-04 (la vista de solo consulta del rol manager).

El enunciado propone varios mecanismos con riesgos conocidos: el token en el cuerpo, el borrado con `GET`, el Front que baja el catálogo entero para detectar duplicados, fechas y autores que el cliente envía y la respuesta de error con todo el detalle técnico. Las decisiones D-04, D-05, D-09 y D-10 ya fijaron alternativas más seguras; este cambio las implementa y documenta cada diferencia.

## What Changes

- Crear los endpoints de productos: listado paginado con búsqueda y filtros, detalle, alta, edición y baja (D-42, D-46).
- Crear los endpoints de solo lectura de categorías y de las subcategorías de una categoría.
- Validar en la API (400), informar el producto inexistente (404) y el UPC repetido (409), y exigir que la subcategoría pertenezca a la categoría elegida.
- Fijar autor y fechas en el servidor con el usuario de la sesión (D-09, D-45) y devolver las fechas en ISO 8601 UTC.
- Agregar el control por rol: crear, editar y eliminar solo para `admin` (D-43).
- Dar a todo error un formato común con `requestId` y mostrar el detalle técnico de un error inesperado solo fuera de producción (D-47).
- Permitir `source_id` nulo con una migración, para los productos creados desde la aplicación (D-44).
- Crear en la web las pantallas de listado, detalle, formulario (alta y edición) y eliminación con confirmación, con listas dependientes de categoría y subcategoría y aviso de UPC duplicado.
- Documentar en el README la API de productos y las diferencias con el enunciado.

## Capabilities

### New Capabilities
- `productos-api`: endpoints de productos y de consulta de categorías, validaciones, auditoría, control por rol y formato de errores.
- `productos-web`: pantallas de gestión de productos en la aplicación web.

### Modified Capabilities

Ninguna: `catalogo`, `carga-inicial` y `autenticacion` siguen siendo cambios sin archivar (D-30), así que no hay especificaciones previas que modificar. Los cambios de comportamiento sobre ellas (el `source_id` nulo y el rol exigido por las rutas de escritura) se describen aquí y en el diseño.

## Impact

- **Código nuevo:** módulos `products` y `categories` en `api/`, un filtro global de excepciones con identificador de petición, el `RolesGuard` y las páginas de `web/app/products`.
- **Datos:** una migración que permite `source_id` nulo; sin otros cambios de esquema.
- **Dependencias:** ninguna nueva.
- **Configuración:** la API empieza a leer `NODE_ENV` (ya presente en el `.env`).
- **Decisiones relacionadas:** D-04, D-05, D-09, D-10, D-26, D-36 y D-42 a D-47.
- **Diferencias con el enunciado:** `DELETE /products/:id` en lugar de `GET /products/:id/delete`; el token no va en el cuerpo; el Front no baja el listado completo y consulta por `?upcCode=`; fechas y autores los fija el servidor y se rechazan si llegan en el cuerpo; `PUT` sin `PATCH`; el detalle técnico de un error inesperado no se muestra en producción.
- **Fuera de alcance:** el CRUD de categorías y subcategorías, la vista de solo consulta del manager (HU-04) y los extras (HU-E1 a HU-E3).
