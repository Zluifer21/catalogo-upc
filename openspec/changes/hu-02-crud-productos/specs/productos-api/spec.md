# Spec Delta

## Purpose

Define la API para gestionar productos y consultar categorías y subcategorías: sus contratos, validaciones, auditoría, control por rol y formato de errores.

## ADDED Requirements

### Requirement: Listado paginado de productos
El sistema SHALL listar los productos en `GET /products`, paginados en el servidor, y responder `{ items, total, page, pageSize }`, con cada producto con `id`, `sourceId`, `upcCode`, `upcDescription`, `categoryCode`, `subCategoryCode`, `dateAdded`, `addedBy`, `updatedDate` y `modifiedBy`. El orden SHALL ser el de la última modificación, del más reciente al más antiguo.

#### Scenario: Primera página
- **WHEN** un usuario autenticado consulta `GET /products` sin parámetros
- **THEN** la respuesta es 200 con la primera página de 20 productos, el total del catálogo, `page` 1 y `pageSize` 20

#### Scenario: Otra página y otro tamaño
- **WHEN** se consulta con `page=2` y `pageSize=50`
- **THEN** la respuesta trae los productos que siguen a los de la primera página de ese tamaño

#### Scenario: Tamaño máximo
- **WHEN** se consulta con `pageSize` mayor que 100, menor que 1 o no numérico, o con `page` menor que 1
- **THEN** la respuesta es 400 con un mensaje que indica el parámetro

#### Scenario: Página fuera de rango
- **WHEN** `page` supera la última página
- **THEN** la respuesta es 200 con `items` vacío y el `total` real

#### Scenario: Formato de las fechas
- **WHEN** se consulta un producto
- **THEN** `dateAdded` y `updatedDate` van en ISO 8601 UTC con la forma `2026-01-15T14:30:00Z`, sin milésimas

#### Scenario: Orden estable
- **WHEN** dos productos tienen la misma fecha de modificación
- **THEN** el de mayor `id` aparece primero y ningún producto se repite entre páginas

### Requirement: Búsqueda y filtros del listado
El sistema SHALL filtrar el listado por `q` (texto contenido en la descripción o en el UPC, sin distinguir mayúsculas), `categoryCode`, `subCategoryCode` y `upcCode` exacto, combinables entre sí, y SHALL reflejar los filtros en `total`.

#### Scenario: Búsqueda por texto
- **WHEN** se consulta con `q=leche`
- **THEN** solo aparecen productos cuya descripción contiene «leche» en cualquier combinación de mayúsculas, y `total` cuenta solo esos

#### Scenario: Comodines en el texto
- **WHEN** `q` contiene `%` o `_`
- **THEN** se buscan como caracteres literales y no como comodines

#### Scenario: Filtro por categoría y subcategoría
- **WHEN** se consulta con `categoryCode=LAC` y `subCategoryCode=LAC-LEC`
- **THEN** solo aparecen productos de esa subcategoría

#### Scenario: Consulta por UPC
- **WHEN** se consulta con `upcCode=010433218194`
- **THEN** la respuesta trae el producto con ese UPC exacto o ninguno, con `total` 0 o 1

#### Scenario: Filtros combinados
- **WHEN** se combinan `q` y `categoryCode`
- **THEN** solo aparecen los productos que cumplen ambos

### Requirement: Detalle de un producto
El sistema SHALL devolver en `GET /products/:id` toda la información del producto, y SHALL responder 404 con un mensaje claro cuando no exista.

#### Scenario: Producto existente
- **WHEN** se consulta el detalle de un producto existente
- **THEN** la respuesta es 200 con todos sus campos

#### Scenario: Producto inexistente
- **WHEN** se consulta un `id` que no existe
- **THEN** la respuesta es 404 con el mensaje «El producto 999 no existe»

#### Scenario: Identificador no numérico
- **WHEN** el `id` no es un entero positivo
- **THEN** la respuesta es 400

### Requirement: Alta de productos
El sistema SHALL crear un producto con `POST /products` a partir de `upcCode`, `upcDescription`, `categoryCode` y `subCategoryCode`, y responder 201 con el producto creado.

#### Scenario: Alta válida
- **WHEN** un administrador envía los cuatro campos válidos
- **THEN** la respuesta es 201 con el producto, que aparece en el listado y en su detalle

#### Scenario: Autor y fechas fijados por el servidor
- **WHEN** se crea un producto
- **THEN** `addedBy` y `modifiedBy` son el correo del usuario de la sesión, y `dateAdded` y `updatedDate` son la hora del servidor y son iguales

#### Scenario: Campos de auditoría en el cuerpo
- **WHEN** el cuerpo incluye `dateAdded`, `addedBy`, `updatedDate`, `modifiedBy`, `id` o `sourceId`
- **THEN** la respuesta es 400 y no se crea nada

#### Scenario: Producto sin Id de origen
- **WHEN** se crea un producto desde la API
- **THEN** su `sourceId` es nulo

#### Scenario: Código normalizado
- **WHEN** `categoryCode` o `subCategoryCode` llegan con espacios o en minúsculas
- **THEN** se recortan y se pasan a mayúsculas antes de validarse

### Requirement: Validación de los datos del producto
El sistema SHALL rechazar con 400 y un mensaje por campo cualquier producto sin `upcCode`, `categoryCode` o `subCategoryCode`, con un UPC que no tenga exactamente 12 dígitos, con descripción vacía o de más de 200 caracteres, con códigos de más de 20 y 30 caracteres, o con campos de tipo incorrecto, y SHALL NOT corregir ningún valor.

#### Scenario: Campos obligatorios
- **WHEN** falta `upcCode`, `categoryCode` o `subCategoryCode`
- **THEN** la respuesta es 400 y el mensaje indica qué campo es obligatorio

#### Scenario: UPC mal formado
- **WHEN** el `upcCode` es `4.24E+11`, `32871O122691`, `10433218194` o un número en lugar de texto
- **THEN** la respuesta es 400 y el UPC no se corrige

#### Scenario: UPC con espacios en los bordes
- **WHEN** el `upcCode` llega con espacios o saltos de línea al inicio o al final
- **THEN** se recortan antes de validarse y los dígitos no se modifican

#### Scenario: UPC con cero inicial
- **WHEN** se crea un producto con el UPC `010433218194`
- **THEN** se guarda y se devuelve con el cero inicial

#### Scenario: Descripción inválida
- **WHEN** la descripción está vacía, solo tiene espacios o supera los 200 caracteres
- **THEN** la respuesta es 400

#### Scenario: Subcategoría de otra categoría
- **WHEN** `categoryCode` es `BEB` y `subCategoryCode` es `LAC-LEC`
- **THEN** la respuesta es 400 con un mensaje que indica que la subcategoría no pertenece a la categoría

#### Scenario: Categoría o subcategoría inexistente
- **WHEN** el código de categoría o de subcategoría no existe en el catálogo
- **THEN** la respuesta es 400 con un mensaje que nombra el código

### Requirement: UPC único
El sistema SHALL responder 409 con un mensaje que indica que el código ya existe cuando se intenta crear o editar un producto con un `upcCode` de otro producto, apoyándose en la restricción única de la base de datos.

#### Scenario: Alta con UPC repetido
- **WHEN** se crea un producto con un UPC que ya existe
- **THEN** la respuesta es 409 y el catálogo no cambia

#### Scenario: Edición con el UPC de otro producto
- **WHEN** se edita un producto con el UPC de otro
- **THEN** la respuesta es 409 y el producto conserva sus valores

#### Scenario: Altas simultáneas
- **WHEN** dos altas con el mismo UPC llegan al mismo tiempo
- **THEN** una responde 201 y la otra 409, y existe un solo producto con ese UPC

#### Scenario: Edición sin cambiar el UPC
- **WHEN** se edita un producto conservando su propio UPC
- **THEN** no se considera repetido

### Requirement: Edición de productos
El sistema SHALL actualizar un producto con `PUT /products/:id` a partir de los mismos cuatro campos del alta, conservando `dateAdded`, `addedBy` y `sourceId`, y fijando `modifiedBy` y `updatedDate` con la sesión y el reloj del servidor.

#### Scenario: Edición válida
- **WHEN** un administrador edita un producto con datos válidos
- **THEN** la respuesta es 200 con el producto actualizado, `modifiedBy` es su correo y `updatedDate` es posterior o igual a `dateAdded`

#### Scenario: Datos de alta intactos
- **WHEN** se edita un producto
- **THEN** `dateAdded`, `addedBy`, `sourceId` e `id` no cambian

#### Scenario: Producto inexistente
- **WHEN** se edita un `id` que no existe
- **THEN** la respuesta es 404

#### Scenario: Edición inválida
- **WHEN** la edición incumple una validación
- **THEN** la respuesta es 400 y el producto conserva sus valores

#### Scenario: Método PATCH
- **WHEN** se llama a `PATCH /products/:id`
- **THEN** la respuesta es 404, porque la edición es solo `PUT`

### Requirement: Baja de productos
El sistema SHALL eliminar un producto con `DELETE /products/:id` y responder 204, y SHALL NOT eliminar nada con un `GET`.

#### Scenario: Baja válida
- **WHEN** un administrador elimina un producto existente
- **THEN** la respuesta es 204 y el producto ya no aparece en el listado ni en su detalle

#### Scenario: Producto inexistente
- **WHEN** se elimina un `id` que no existe, incluso uno fuera del rango de enteros
- **THEN** la respuesta es 404

#### Scenario: GET no elimina
- **WHEN** se llama a `GET /products/:id/delete`
- **THEN** la respuesta es 404 y el producto sigue existiendo

### Requirement: Control por rol
El sistema SHALL permitir crear, editar y eliminar productos solo al rol `admin`, y consultar productos y categorías a `admin` y `manager`, usando el rol guardado en la base de datos.

#### Scenario: Manager consulta
- **WHEN** un manager consulta el listado, un detalle o las categorías
- **THEN** la respuesta es 200

#### Scenario: Manager intenta escribir
- **WHEN** un manager intenta crear, editar o eliminar un producto
- **THEN** la respuesta es 403 y el catálogo no cambia

#### Scenario: Sin sesión
- **WHEN** se llama a cualquier endpoint de productos o categorías sin sesión o con un token inválido
- **THEN** la respuesta es 401

#### Scenario: Cambio de rol con un token vigente
- **WHEN** se baja de `admin` a `manager` a un usuario que conserva un token vigente
- **THEN** su siguiente escritura responde 403

#### Scenario: Orden de las comprobaciones
- **WHEN** un manager envía un cuerpo inválido a una ruta de escritura
- **THEN** la respuesta es 403 y no 400

### Requirement: Consulta de categorías y subcategorías
El sistema SHALL listar las categorías en `GET /categories` y las subcategorías de una categoría en `GET /categories/:categoryCode/subcategories`, ambos de solo lectura y ordenados por código.

#### Scenario: Listar categorías
- **WHEN** se consulta `GET /categories`
- **THEN** la respuesta es 200 con las categorías, cada una con su `code`

#### Scenario: Subcategorías de una categoría
- **WHEN** se consulta `GET /categories/LAC/subcategories`
- **THEN** la respuesta es 200 con solo las subcategorías de `LAC`, cada una con su `code` y su `categoryCode`

#### Scenario: Categoría inexistente
- **WHEN** se consulta las subcategorías de una categoría que no existe
- **THEN** la respuesta es 404

#### Scenario: Código en minúsculas
- **WHEN** el código de la ruta va en minúsculas
- **THEN** se busca en mayúsculas

#### Scenario: Solo lectura
- **WHEN** se intenta crear, editar o eliminar una categoría o subcategoría
- **THEN** la respuesta es 404, porque esas rutas no existen

### Requirement: Formato de los errores
El sistema SHALL responder todo error con `statusCode`, `message` y `requestId`, SHALL incluir el mismo identificador en la cabecera `X-Request-Id` de toda respuesta, y SHALL mostrar el detalle técnico de un error inesperado solo cuando `NODE_ENV` es `development` o `test`, y ocultarlo con cualquier otro valor o si no está definido. Un error 4xx originado fuera de Nest, como un cuerpo demasiado grande, SHALL conservar su código.

#### Scenario: Error de validación
- **WHEN** una petición no supera la validación
- **THEN** la respuesta lleva `statusCode` 400, el mensaje y el `requestId` igual a la cabecera `X-Request-Id`

#### Scenario: Error inesperado en desarrollo o pruebas
- **WHEN** ocurre un error inesperado y `NODE_ENV` es `development` o `test`
- **THEN** la respuesta es 500 con el mensaje técnico del error y, si existe, el detalle del motor de base de datos, sin traza de pila

#### Scenario: Error inesperado en producción o sin configurar
- **WHEN** ocurre un error inesperado y `NODE_ENV` es `production`, otro valor o no está definido
- **THEN** la respuesta es 500 con un mensaje genérico y el `requestId`, sin detalle técnico

#### Scenario: Cuerpo demasiado grande
- **WHEN** el cuerpo de la petición supera el límite de tamaño
- **THEN** la respuesta es 413 con el `requestId`, y no 500

#### Scenario: El detalle queda en el registro
- **WHEN** ocurre un error inesperado
- **THEN** el servidor registra el error completo junto con el `requestId`

#### Scenario: Identificador del cliente
- **WHEN** la petición trae un `X-Request-Id` válido
- **THEN** se reutiliza; si trae uno con más de 64 caracteres o con caracteres no permitidos, se genera uno nuevo

### Requirement: Campos de las respuestas
El sistema SHALL NOT exponer en ninguna respuesta de productos o categorías datos de usuarios distintos del correo del autor, ni hashes, ni detalles internos del modelo.

#### Scenario: Producto sin datos internos
- **WHEN** se consulta un producto
- **THEN** la respuesta solo contiene los campos del contrato
