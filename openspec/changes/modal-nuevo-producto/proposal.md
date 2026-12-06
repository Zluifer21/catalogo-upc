# Proposal

## Why

Actualmente crear un producto navega fuera del listado hacia una página dedicada (`/products/new`), lo que interrumpe el flujo de trabajo del administrador sobre la tabla. Además, el campo de descripción usa un `<input>` de una sola línea y ni el código UPC ni la descripción impiden desde el control HTML exceder su longitud máxima permitida (12 y 200 caracteres respectivamente), obligando al usuario a descubrir el error recién al enviar el formulario.

## What Changes

- Reemplazar los enlaces «Nuevo producto» y «Editar» (en `/products` y `/products/[id]`) por botones que abren un único componente modal nativo `<dialog>` (`ProductFormDialog`) reutilizado tanto para crear como para editar productos sin salir de la pantalla actual.
- Eliminar las rutas dedicadas `/products/new` (`web/app/products/new/page.tsx`) y `/products/[id]/edit` (`web/app/products/[id]/edit/page.tsx`) para mantener un único flujo modal de formulario.
- Cambiar el campo «Descripción» en `ProductForm` de `<input>` a `<textarea>` con límite `maxLength={200}`.
- Limitar el campo «Código UPC» en `ProductForm` con `maxLength={12}`, manteniendo la validación de formato al enviar.
- Al crear o editar con éxito desde el modal: cerrar el modal, mostrar el aviso («Producto creado» o «Producto actualizado») y recargar el listado o el detalle.
- Actualizar las pruebas unitarias y de pantallas por rol afectadas.

## Capabilities

### New Capabilities
- `product-form-ui`: Flujo modal de alta de productos desde el listado y controles de entrada con límites de longitud para código UPC (12) y descripción en `<textarea>` (200) en el formulario de producto.

### Modified Capabilities

## Impact

- **Frontend (`web/`)**:
  - `web/components/product-list.tsx`: botón «Nuevo producto» y gestión del estado del modal de creación, aviso y recarga.
  - Nuevo componente modal (p. ej. `web/components/product-create-dialog.tsx`) basado en `<dialog>` nativo, alineado con `web/components/delete-dialog.tsx`.
  - `web/components/product-form.tsx`: soporte de callbacks para uso embebido en modal (`onSuccess`, `onCancel`, `onSubmittingChange`), `<textarea maxLength={200}>` y `<input maxLength={12}>`.
  - `web/lib/product-validation.ts`: constante `UPC_LENGTH = 12` compartida con el formulario.
  - `web/app/globals.css`: estilos para `textarea` (incluyendo `aria-invalid='true'`) y ajuste de ancho del modal de formulario si hace falta.
  - Eliminación de `web/app/products/new/page.tsx`.
  - Actualización de `web/tests/product-form.spec.tsx` y `web/tests/role-screens.spec.tsx`.
- **API / Base de datos**: Sin cambios; se consumen los mismos endpoints y contratos existentes.
