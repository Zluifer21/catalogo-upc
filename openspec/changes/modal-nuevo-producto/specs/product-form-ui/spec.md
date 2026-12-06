# Spec Delta

## Purpose

Define el comportamiento de la interfaz web para dar de alta productos mediante un modal desde el listado y los controles de entrada con límites de longitud para el código UPC y la descripción en el formulario de productos.

## ADDED Requirements

### Requirement: Modal de creación y edición de producto
El listado (`/products`) y el detalle (`/products/[id]`) SHALL abrir el mismo componente de diálogo modal nativo (`ProductFormDialog`) al pulsar «Nuevo producto» o «Editar» (controles visibles únicamente para `admin`), y las rutas dedicadas `/products/new` y `/products/[id]/edit` MUST dejar de existir.

#### Scenario: Administrador abre el modal de creación
- **WHEN** un usuario con rol `admin` pulsa el botón «Nuevo producto» en `/products`
- **THEN** se abre el diálogo modal con el formulario de alta de producto y el listado permanece de fondo

#### Scenario: Administrador abre el modal de edición desde el listado o el detalle
- **WHEN** un usuario con rol `admin` pulsa el botón «Editar» en `/products` o en `/products/[id]`
- **THEN** se abre el mismo diálogo modal cargado con los datos y auditoría del producto seleccionado

#### Scenario: Manager no ve los botones de creación ni edición
- **WHEN** un usuario con rol `manager` visualiza `/products` o `/products/[id]`
- **THEN** los botones «Nuevo producto» y «Editar» no se muestran en la pantalla

#### Scenario: Cancelar o cerrar con Escape limpia el formulario al reabrir
- **WHEN** el administrador ingresa datos en el modal, cancela mediante el botón «Cancelar» o la tecla `Escape`, y vuelve a abrir «Nuevo producto»
- **THEN** el modal se cierra al cancelar (salvo mientras una solicitud de guardado está en curso) y al reabrir muestra todos los campos vacíos y sin errores previos

### Requirement: Guardado exitoso desde el modal actualiza la pantalla actual
Al guardar un producto válido desde el modal (alta o edición), el sistema SHALL cerrar el modal, mostrar el aviso de confirmación («Producto creado» o «Producto actualizado») y recargar los datos del listado o del detalle.

#### Scenario: Alta exitosa recarga la tabla y muestra aviso
- **WHEN** el administrador completa un producto válido en el modal y pulsa «Guardar» y la API responde con éxito
- **THEN** el modal se cierra, se muestra el aviso «Producto creado» y el listado solicita nuevamente los productos a la API

#### Scenario: Edición exitosa recarga los datos y muestra aviso
- **WHEN** el administrador edita un producto desde el modal (en `/products` o `/products/[id]`) y la API responde con éxito
- **THEN** el modal se cierra, se muestra el aviso «Producto actualizado» y la pantalla recarga los datos desde la API

#### Scenario: Error de API mantiene el modal abierto y preserva los datos
- **WHEN** el administrador envía el formulario desde el modal y la API responde con error (como 409, 400 o 403)
- **THEN** el modal permanece abierto mostrando el error correspondiente y conservando los valores ingresados

### Requirement: Límite de longitud en el campo Código UPC
El campo «Código UPC» en el formulario de producto (tanto en creación modal como en edición) SHALL restringir la entrada a un máximo de 12 caracteres mediante el atributo `maxLength`, manteniendo la validación de exactamente 12 dígitos al enviar.

#### Scenario: El control de UPC limita a 12 caracteres
- **WHEN** se renderiza el formulario de producto en el modal de creación o en `/products/[id]/edit`
- **THEN** el campo «Código UPC» es un `<input>` con `maxLength` igual a 12

#### Scenario: Validación de formato de 12 dígitos se mantiene al enviar
- **WHEN** el usuario introduce un valor de hasta 12 caracteres que no consiste en 12 dígitos (por ejemplo `4.24E+11`) y pulsa «Guardar»
- **THEN** el formulario impide el envío y muestra el mensaje «El UPC debe tener exactamente 12 dígitos.»

### Requirement: Campo Descripción como textarea con límite de 200 caracteres
El campo «Descripción» en el formulario de producto (tanto en creación modal como en edición) SHALL renderizarse como un `<textarea>` con `maxLength` igual a 200 y mostrar el contador de caracteres sobre 200.

#### Scenario: El control de descripción es un textarea limitado a 200 caracteres
- **WHEN** se renderiza el formulario de producto en el modal de creación o en `/products/[id]/edit`
- **THEN** el campo «Descripción» es un elemento `<textarea>` con `maxLength` igual a 200 y muestra el contador `{longitud} / 200`
