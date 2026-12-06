# Design

## Context

Con HU-01 y HU-03 unidas a `main`, la API tiene el catálogo cargado (5 categorías, 17 subcategorías y 107 productos), autenticación con guard global y cookie `HttpOnly`, defensa CSRF y la tabla `products` con la restricción `UNIQUE` y el `CHECK` del UPC. La web tiene el cliente HTTP único, la sesión en memoria y las páginas de login y de inicio. No existen endpoints de productos, ni formato de errores común, ni control por rol. Motivación y alcance: ver `proposal.md`.

## Goals / Non-Goals

**Goals:**
- Un CRUD cuya integridad la garantice la base de datos y no solo el código.
- Que el cliente no pueda falsificar quién modificó un producto ni cuándo (D-09).
- Errores útiles para soporte sin filtrar detalles internos en producción (D-47).
- Un Front sencillo y accesible sobre el cliente HTTP y la sesión que ya existen.

**Non-Goals:**
- CRUD de categorías y subcategorías: solo se consultan.
- Vista específica del manager más allá de ocultar las acciones (HU-04) y los extras (HU-E1 a HU-E3).
- Borrado lógico, historial de cambios y operaciones masivas.

## Decisions

**1. Módulos `products` y `categories` con TypeORM.** Controlador delgado, servicio con las reglas y DTO con `class-validator`; las entidades de HU-01 se reutilizan. Alternativa descartada: repositorios dentro del controlador, que mezclan transporte y reglas (lineamientos de código).

**2. Reglas del producto compartidas con la importación.** El patrón del UPC y los límites de longitud viven en un solo módulo `product-rules` que usan las reglas de importación y los DTO, para que el CSV y la API nunca discrepen. Alternativa descartada: duplicarlos, que es lo que la revisión de HU-01 ya señaló como riesgo.

**3. Listado paginado con filtros en una sola consulta (D-42).** `page` (por defecto 1), `pageSize` (por defecto 20, máximo 100), `q`, `categoryCode`, `subCategoryCode` y `upcCode`. Un `QueryBuilder` une `products` con `subcategories` para filtrar por categoría; el texto de `q` se busca con `ILIKE` escapando `%`, `_` y `\`. Orden fijo `updated_date DESC, id DESC`, que es total y evita repetir o saltar filas entre páginas. Respuesta `{ items, total, page, pageSize }`. Un `page` fuera de rango devuelve `items` vacío con el total real. Los parámetros se validan en un DTO de consulta (400 si no son enteros en rango). Alternativa descartada: devolver el arreglo completo, que no escala y obliga al Front a bajarlo para detectar duplicados.

**4. Respuesta del producto con `categoryCode` incluido.** La categoría se obtiene por la subcategoría (HU-01), así que cada producto se devuelve con `categoryCode` y `subCategoryCode`. Las fechas se serializan a ISO 8601 UTC sin milésimas, y al escribir se truncan a segundos para que lo guardado coincida con lo que se devuelve.

**5. Autor y fechas desde el servidor (D-09, D-45).** El alta fija `dateAdded = updatedDate = ahora` y `addedBy = modifiedBy = correo de la sesión`; la edición solo cambia `modifiedBy` y `updatedDate`. El `ValidationPipe` ya rechaza campos no declarados, así que un cuerpo con `dateAdded`, `addedBy`, `id` o `sourceId` da 400 sin código adicional. El usuario llega al servicio desde `@CurrentUser()`.

**6. `source_id` nulo (D-44).** Una migración nueva (`DROP NOT NULL`) con su reversión; la entidad lo declara nulable. Los productos del CSV conservan su valor. Alternativa descartada: copiar el `id`, que mezcla dos conceptos.

**7. UPC único por la base de datos, no por una consulta previa (D-46).** El servicio inserta o actualiza y traduce el error `23505` de la restricción del UPC a un 409. Es atómico: dos altas simultáneas no pueden crear dos filas, y una comprobación previa tendría una ventana de carrera. La consulta `?upcCode=` del listado solo sirve al Front para avisar pronto.

**8. Pertenencia de la subcategoría validada en el servicio.** Tras validar el formato, una sola consulta busca la subcategoría con su categoría; si no existe, o su categoría no es la indicada, responde 400 con un mensaje que nombra los códigos. Los códigos se recortan y pasan a mayúsculas, igual que en la importación.

**9. `RolesGuard` global y `@Roles()` (D-43).** Un guard global, ejecutado después del de sesión, lee el decorador `@Roles('admin')` de la ruta y compara con el rol que el guard de sesión ya tomó de la base. Una ruta sin `@Roles` solo exige sesión. Crear, editar y eliminar llevan `@Roles('admin')`. Como los guards corren antes de las tuberías de validación, un manager con un cuerpo inválido recibe 403 y no 400. Alternativa descartada: comprobar el rol dentro de cada método, que se olvida con facilidad.

**10. Rutas de lectura de categorías.** `GET /categories` y `GET /categories/:categoryCode/subcategories`, ordenadas por código, con el código de la ruta pasado a mayúsculas y un 404 si la categoría no existe. No hay rutas de escritura.

**11. Identificador de petición y filtro de excepciones (D-47).** Un middleware asigna a cada petición un `requestId` (el `X-Request-Id` recibido si cumple `[A-Za-z0-9._-]{1,64}`, o un UUID) y lo devuelve en la cabecera. Un filtro global da a toda excepción de Nest el formato `{ statusCode, message, error, requestId }`. Un error que no es una excepción de Nest se registra completo con su `requestId` y responde 500: fuera de producción incluye el mensaje técnico y el `detail` del motor de base de datos, sin traza de pila; con `NODE_ENV=production`, un mensaje genérico. `NODE_ENV` se lee en una función pura con prueba. `configureApp` los registra, y por eso las pruebas de integración ejercitan lo mismo que `main.ts`.

**12. Web: rutas y estructura.** `app/products/page.tsx` (listado), `app/products/new/page.tsx`, `app/products/[id]/page.tsx` (detalle) y `app/products/[id]/edit/page.tsx`. La raíz `/` redirige a `/products`. Un componente de cabecera compartido (correo, rol y «Cerrar sesión») y un guard de página que lleva al login sin sesión evitan repetir el código de la página de inicio. Los tipos de la API viven en `lib/products.ts` junto a funciones que usan solo el cliente HTTP único.

**13. Listado en el Front.** El estado de búsqueda, filtros y página vive en la URL (`?page=2&q=leche&categoryCode=LAC`), de modo que se puede recargar y compartir. Una petición en vuelo se cancela con `AbortController` cuando cambian los parámetros, para que una respuesta lenta no pise a una más reciente. Se muestran los estados de carga, error con «Reintentar» y vacío.

**14. Formulario.** Un solo componente para alta y edición. Validación del Front en una función pura (UPC de 12 dígitos, descripción de 1 a 200 caracteres, categoría y subcategoría elegidas) con pruebas. Las categorías se cargan una vez y las subcategorías al elegir la categoría, limpiando la selección anterior. El aviso de UPC duplicado consulta `GET /products?upcCode=` al salir del campo y de nuevo al enviar, e ignora el propio producto en la edición. El 409 y el 400 de la API se muestran en el campo o en el formulario conservando lo escrito. Los datos de auditoría se muestran como texto de solo lectura y no se envían.

**15. Eliminación.** Un `<dialog>` nativo con `showModal()`: atrapa el foco y se cierra con Escape sin dependencias. Al confirmar llama a `DELETE`, y recarga el listado y avisa. Un 404 se informa como «ya no existe» y también recarga.

**16. Confirmaciones.** Tras guardar, la web navega a `/products?notice=created|updated` y el listado muestra el aviso, anunciado con `role="status"`, y lo quita de la URL.

**17. Acciones según el rol.** Los botones de escritura se muestran solo a `admin` y las páginas de formulario llevan al listado a un manager. Es una comodidad: la barrera real es el `RolesGuard` (decisión 9).

**18. Pruebas.** API: unitarias de las reglas compartidas, del filtro de excepciones, de `RolesGuard`, del DTO de consulta y del servicio; integración con `supertest` y una base temporal sobre cada escenario de `productos-api`, con las mutaciones de siempre sobre el guard de roles, la restricción única y el filtro. Web: pruebas de componentes en jsdom con una API simulada, como en HU-03 (D-39), y pruebas unitarias de la validación del formulario y del manejo de los parámetros de la URL.

## Risks / Trade-offs

- **[Una búsqueda `ILIKE '%…%'` no usa índice]** → con unos cientos de productos es imperceptible; si el catálogo crece, se añadiría un índice de trigramas. Se documenta.
- **[Un producto puede quedar sin subcategoría válida si cambia el catálogo]** → la clave foránea `RESTRICT` de HU-01 impide borrar una subcategoría en uso.
- **[Dos administradores editan a la vez]** → gana la última escritura; no hay control de versiones. Se documenta como límite.
- **[Un cliente que envíe fechas o autores recibe 400]** → es una diferencia deliberada con el criterio 7 del enunciado y queda documentada (D-09, D-46).
- **[El 403 antes del 400 revela a un manager que la ruta existe]** → es una ruta documentada; el orden evita validar datos de quien no puede escribir.
- **[Los botones ocultos no son seguridad]** → la autorización real está en la API y tiene sus pruebas.
