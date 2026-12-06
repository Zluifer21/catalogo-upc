# Spec Delta

## Purpose

Define las pantallas de la aplicación web para gestionar productos: listado, detalle, formulario de alta y edición, y eliminación.

## ADDED Requirements

### Requirement: Listado de productos
El sistema SHALL mostrar en `/products` una tabla paginada con `UpcDescription`, `UpcCode`, categoría, subcategoría, fecha de alta y fecha de modificación, con búsqueda por texto y filtro por categoría y subcategoría, y SHALL llevar a esta pantalla a quien abra la raíz con sesión.

#### Scenario: Ver el catálogo
- **WHEN** un usuario con sesión abre la pantalla de productos
- **THEN** ve una tabla con la primera página de productos, el total y los controles de paginación

#### Scenario: Cambiar de página
- **WHEN** el usuario pasa a la página siguiente o anterior
- **THEN** la tabla muestra esa página y los controles de los extremos se deshabilitan

#### Scenario: Buscar
- **WHEN** el usuario escribe un texto y busca
- **THEN** la tabla muestra solo los productos que lo contienen, desde la primera página, y el total se actualiza

#### Scenario: Filtrar por categoría
- **WHEN** el usuario elige una categoría
- **THEN** la lista de subcategorías ofrece solo las de esa categoría y la tabla muestra solo sus productos

#### Scenario: Sin resultados
- **WHEN** la búsqueda o el filtro no encuentran productos
- **THEN** se muestra un mensaje que lo indica en lugar de una tabla vacía

#### Scenario: Fechas legibles
- **WHEN** se muestran las fechas
- **THEN** aparecen en UTC con la etiqueta «UTC»

#### Scenario: Error al cargar
- **WHEN** la API no responde o falla
- **THEN** se muestra el mensaje de error con una forma de reintentar

#### Scenario: Cargando
- **WHEN** la tabla espera la respuesta de la API
- **THEN** se indica que está cargando

### Requirement: Detalle de un producto
El sistema SHALL mostrar en `/products/:id` toda la información del producto, incluidos sus autores y fechas, y un mensaje claro cuando no exista.

#### Scenario: Producto existente
- **WHEN** el usuario abre el detalle de un producto
- **THEN** ve su descripción, UPC, categoría, subcategoría, fecha de alta, quién lo dio de alta, fecha de modificación y quién lo modificó

#### Scenario: Producto inexistente
- **WHEN** el `id` no existe
- **THEN** se muestra «El producto no existe» con un enlace para volver al listado

### Requirement: Formulario de producto
El sistema SHALL ofrecer en `/products/new` y `/products/:id/edit` un formulario con `UpcCode`, `UpcDescription`, categoría y subcategoría, que valide antes de enviar y marque cada campo obligatorio.

#### Scenario: Campos obligatorios
- **WHEN** el usuario intenta guardar sin UPC, categoría o subcategoría
- **THEN** no se envía nada y cada campo faltante indica que es obligatorio

#### Scenario: UPC mal formado
- **WHEN** el UPC no tiene exactamente 12 dígitos
- **THEN** no se envía y el campo indica que debe tener 12 dígitos

#### Scenario: Descripción obligatoria
- **WHEN** la descripción está vacía o supera los 200 caracteres
- **THEN** no se envía y el campo lo indica

#### Scenario: Listas dependientes
- **WHEN** el usuario elige una categoría
- **THEN** la lista de subcategorías ofrece solo las de esa categoría y se limpia la subcategoría elegida antes

#### Scenario: Valores existentes
- **WHEN** el usuario elige categoría y subcategoría
- **THEN** solo puede elegir valores que existen en el catálogo

#### Scenario: Aviso de UPC duplicado
- **WHEN** el usuario escribe un UPC que ya existe en otro producto
- **THEN** el campo avisa que el código ya existe, consultando a la API por ese UPC y sin bajar el listado completo

#### Scenario: Duplicado detectado por la API
- **WHEN** la API responde 409 al guardar
- **THEN** el formulario conserva lo escrito y avisa en el campo del UPC que el código ya existe

#### Scenario: Error de validación de la API
- **WHEN** la API responde 400
- **THEN** el formulario muestra el mensaje y conserva lo escrito

#### Scenario: Auditoría de solo lectura
- **WHEN** el usuario edita un producto
- **THEN** ve la fecha de alta, quién lo dio de alta, la fecha de modificación y quién lo modificó como datos de solo lectura, y el formulario no los envía

#### Scenario: Guardar sin enviar dos veces
- **WHEN** el usuario pulsa «Guardar»
- **THEN** el botón se deshabilita hasta que la API responde

### Requirement: Confirmación tras guardar
El sistema SHALL, al guardar un producto nuevo o editado, llevar al listado con una confirmación visible y el listado actualizado.

#### Scenario: Producto creado
- **WHEN** el alta se guarda
- **THEN** el usuario vuelve al listado, ve «Producto creado» y el producto nuevo aparece en la primera página

#### Scenario: Producto editado
- **WHEN** la edición se guarda
- **THEN** el usuario vuelve al listado y ve «Producto actualizado» con los datos nuevos

### Requirement: Eliminación con confirmación
El sistema SHALL pedir confirmación antes de eliminar un producto y, al confirmar, eliminarlo con `DELETE` y mostrar el listado actualizado.

#### Scenario: Confirmar
- **WHEN** el usuario pulsa «Eliminar» y confirma
- **THEN** el producto desaparece del listado y se muestra «Producto eliminado»

#### Scenario: Cancelar
- **WHEN** el usuario cancela la confirmación
- **THEN** no se envía nada y el producto sigue en el listado

#### Scenario: Producto ya eliminado
- **WHEN** la API responde 404 al eliminar
- **THEN** se informa que el producto ya no existe y el listado se actualiza

### Requirement: Acciones según el rol
El sistema SHALL mostrar los botones de crear, editar y eliminar solo a un usuario con rol `admin`, y SHALL llevar al listado a un manager que abra a mano el formulario.

#### Scenario: Administrador
- **WHEN** un administrador abre el listado
- **THEN** ve «Nuevo producto», «Editar» y «Eliminar»

#### Scenario: Manager
- **WHEN** un manager abre el listado
- **THEN** no ve esos botones y puede consultar y abrir el detalle

#### Scenario: Manager abre el formulario
- **WHEN** un manager abre `/products/new` o `/products/:id/edit`
- **THEN** se le lleva al listado

#### Scenario: La API manda
- **WHEN** la API responde 403 a una escritura
- **THEN** se muestra el mensaje de que no tiene permisos

### Requirement: Sesión en las pantallas de productos
El sistema SHALL llevar al login a quien abra cualquiera de estas pantallas sin sesión, mantener el botón de cierre de sesión en todas y enviar todas las peticiones por el cliente HTTP único.

#### Scenario: Sin sesión
- **WHEN** alguien abre una pantalla de productos sin sesión
- **THEN** se le lleva al login

#### Scenario: Cierre de sesión
- **WHEN** el usuario cierra la sesión desde cualquier pantalla de productos
- **THEN** vuelve al login

### Requirement: Accesibilidad básica
El sistema SHALL asociar cada campo con su etiqueta y su mensaje de error, anunciar los resultados de las acciones y permitir usar el diálogo de confirmación con el teclado.

#### Scenario: Errores de campo
- **WHEN** un campo es inválido
- **THEN** está marcado como inválido y enlazado a su mensaje

#### Scenario: Confirmación con teclado
- **WHEN** se abre el diálogo de eliminación
- **THEN** el foco entra al diálogo y se cierra con la tecla Escape
