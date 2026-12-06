# Spec Delta

## Purpose

Define lo que puede hacer cada rol en la API y en las pantallas de productos, y la garantía de que los permisos se aplican en el servidor y no solo en la interfaz.

## ADDED Requirements

### Requirement: Consulta del manager
El sistema SHALL permitir al rol `manager` consultar el listado de productos, el detalle de un producto y las categorías y subcategorías, con los mismos endpoints y los mismos datos que el rol `admin`.

#### Scenario: Listado del manager
- **WHEN** un manager con sesión abre la pantalla de productos
- **THEN** ve el listado con descripción, UPC, categoría, subcategoría, fecha de alta y fecha de modificación

#### Scenario: Detalle del manager
- **WHEN** un manager abre el detalle de un producto existente
- **THEN** ve toda su información, incluidos los autores y las fechas

#### Scenario: Mismos datos que el administrador
- **WHEN** un manager y un administrador consultan el mismo listado, el mismo detalle y las mismas categorías
- **THEN** reciben exactamente la misma respuesta

### Requirement: Interfaz sin acciones de escritura para el manager
El sistema SHALL NOT mostrar al rol `manager` ningún enlace ni botón para crear, editar o eliminar un producto, y SHALL llevarlo al listado si abre a mano un formulario.

#### Scenario: Listado sin opciones de escritura
- **WHEN** un manager revisa las opciones del listado
- **THEN** no existen «Nuevo producto», «Editar» ni «Eliminar»

#### Scenario: Detalle sin opciones de escritura
- **WHEN** un manager revisa las opciones del detalle de un producto
- **THEN** no existen «Editar» ni «Eliminar», y sí el enlace para volver al listado

#### Scenario: Formularios cerrados al manager
- **WHEN** un manager abre `/products/new` o `/products/:id/edit`
- **THEN** se le lleva al listado y no se le muestra el formulario

#### Scenario: Sin sesión
- **WHEN** alguien sin sesión abre cualquier pantalla de productos
- **THEN** se le lleva al login

### Requirement: Escritura rechazada en la API para el manager
El sistema SHALL responder 403 a cualquier intento de un manager de crear, editar o eliminar un producto, sin importar si presenta el token en la cookie o en `Authorization: Bearer`, y SHALL dejar el catálogo sin cambios.

#### Scenario: Escritura con la cookie
- **WHEN** un manager envía `POST /products`, `PUT /products/:id` o `DELETE /products/:id` con su cookie y un cuerpo válido
- **THEN** la respuesta es 403 y el catálogo queda igual

#### Scenario: Escritura con el token en la cabecera
- **WHEN** un manager envía las mismas peticiones con `Authorization: Bearer`
- **THEN** la respuesta es 403 y el catálogo queda igual

#### Scenario: El administrador sí escribe
- **WHEN** un administrador envía las mismas peticiones con cualquiera de las dos formas de token
- **THEN** se completan con 201, 200 y 204

### Requirement: Sin sesión, nada
El sistema SHALL responder 401 a toda ruta de productos y categorías sin sesión o con un token inválido, antes de evaluar el rol.

#### Scenario: Todas las rutas sin token
- **WHEN** se llama a cada ruta de productos y categorías sin token
- **THEN** la respuesta es 401

### Requirement: El rol lo decide la base de datos
El sistema SHALL usar el rol guardado en la base de datos y SHALL NOT confiar en el rol que declara el token.

#### Scenario: Token falsificado con rol de administrador
- **WHEN** un token válidamente firmado declara `role: admin` pero pertenece a un usuario manager, y se usa para escribir
- **THEN** la respuesta es 403

#### Scenario: Manager desactivado con un token vigente
- **WHEN** se desactiva a un manager que conserva un token vigente y consulta el listado
- **THEN** la respuesta es 401

### Requirement: Rutas inexistentes iguales para todos
El sistema SHALL responder 404 a `PATCH /products/:id` y a `GET /products/:id/delete` para cualquier rol, de modo que ningún rol disponga de una vía de escritura distinta de las documentadas.

#### Scenario: Vías de escritura no ofrecidas
- **WHEN** un administrador o un manager llama a `PATCH /products/:id` o a `GET /products/:id/delete`
- **THEN** la respuesta es 404 y el catálogo queda igual
