# Tasks

## 1. Modelo y reglas compartidas

- [ ] 1.1 Crear la migración que permite `source_id` nulo (con su reversión) y reflejarlo en la entidad; verificar con `psql \d products` que la columna admite nulos, que `migration:revert` la restaura y que los 107 productos conservan su valor
- [ ] 1.2 Extraer el patrón del UPC y los límites de longitud a un módulo `product-rules` y hacer que las reglas de importación lo usen; verificar que las pruebas de importación (unitarias y de integración) siguen pasando sin cambios y que la carga del CSV da el mismo resultado: 107 cargadas, 2 duplicadas y 11 rechazadas

## 2. Errores y control por rol

- [ ] 2.1 Implementar el middleware del identificador de petición, la lectura de `NODE_ENV` y el filtro global de excepciones con el formato `{ statusCode, message, error, requestId }`, y registrarlos en `configureApp`; verificar con pruebas Jest de los escenarios del spec (error de validación, inesperado fuera y dentro de producción, identificador del cliente válido e inválido) y con `curl` contra la API
- [ ] 2.2 Implementar `@Roles()` y el `RolesGuard` global, ejecutado después del guard de sesión; verificar con pruebas Jest de los casos: sin `@Roles` solo exige sesión, rol permitido, rol no permitido (403) y ruta pública

## 3. API de categorías y productos

- [ ] 3.1 Implementar `GET /categories` y `GET /categories/:categoryCode/subcategories`; verificar con `curl` que devuelven 5 categorías y las subcategorías de `LAC`, y que una categoría inexistente da 404
- [ ] 3.2 Implementar los DTO de producto y de consulta con sus validaciones y la normalización de códigos; verificar con pruebas Jest de cada escenario de validación del spec: UPC `4.24E+11`, con letra, de 11 dígitos y numérico, descripción vacía o larga, códigos vacíos y campos de auditoría en el cuerpo
- [ ] 3.3 Implementar el servicio de productos: listado paginado con filtros y orden estable, detalle, alta, edición y baja, con la pertenencia de la subcategoría, el 409 por la restricción única y el autor y las fechas fijados por el servidor; verificar con pruebas Jest del servicio sobre un repositorio simulado
- [ ] 3.4 Implementar el controlador con las rutas, los códigos de estado y `@Roles('admin')` en la escritura; verificar con `curl` el alta, la edición y la baja de un producto como administrador, y el 403 de un manager

## 4. Pruebas de integración de la API

- [ ] 4.1 Escribir las pruebas de integración con una base temporal para los escenarios de `productos-api`: listado y paginación, filtros y comodines, detalle, alta con autor y fechas, validaciones, 409 en alta, edición y altas simultáneas, edición, baja, roles (incluido el orden 403 antes de 400 y el cambio de rol con un token vigente), categorías y formato de errores
- [ ] 4.2 Verificar que las pruebas detectan fallos reales rompiendo a propósito el `RolesGuard`, la traducción del 409, la pertenencia de la subcategoría, el escape del comodín y el filtro de errores, y restaurando el código después

## 5. Pantallas de la aplicación web

- [ ] 5.1 Crear los tipos y las funciones de acceso a la API de productos y categorías, el componente de cabecera compartido, el guard de página y la redirección de `/` a `/products`; verificar con el build y con pruebas Jest de las funciones que arman la consulta y leen los parámetros de la URL
- [ ] 5.2 Implementar el listado con paginación, búsqueda, filtros por categoría y subcategoría, estados de carga, error y vacío, y fechas en UTC; verificar con pruebas de componentes de los escenarios del spec
- [ ] 5.3 Implementar el formulario de alta y edición con la validación del Front, las listas dependientes, el aviso de UPC duplicado, el manejo del 409 y del 400, y la auditoría de solo lectura; verificar con pruebas de la validación y de componentes
- [ ] 5.4 Implementar el detalle, la eliminación con diálogo de confirmación, los avisos tras guardar y el ocultamiento de acciones al manager; verificar con pruebas de componentes, incluida la cancelación, el 404 al eliminar, la tecla Escape y la redirección del manager
- [ ] 5.5 Verificar que las pruebas de la web detectan fallos reales rompiendo a propósito la cancelación de peticiones, la limpieza de la subcategoría y la confirmación de borrado, y restaurando el código después

## 6. Documentación

- [ ] 6.1 Documentar en el README la API de productos (con ejemplos de `curl`), el uso de las pantallas y las diferencias con el enunciado; verificar que los comandos documentados funcionan tal como están escritos
- [ ] 6.2 Registrar los hallazgos de la implementación en `ia/decisiones.md`, actualizar `ia/README.md` y el plan; verificar que cada decisión tiene su ID y motivo

## 7. Cierre de la historia

- [ ] 7.1 Ejecutar `/code-review high` sobre la rama, resolver los hallazgos pertinentes y anotar con su motivo los que se descartan
- [ ] 7.2 Ejecutar `openspec validate --strict`, el build, el lint, los tipos, las pruebas unitarias y las de integración de la API y de la web, y verificar que todo pasa
- [ ] 7.3 Recorrer los escenarios de los dos specs contra el comportamiento real y registrar el resultado en `ia/verificaciones/HU-02.md`

## Workflow follow-up

- Unir la rama `change/HU-02-crud-productos` a `main` con `merge --no-ff` tras la revisión del orquestador.
- No archivar el cambio: se deja en `openspec/changes/` como evidencia del trabajo (D-30).
