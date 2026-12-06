# Design

## Context

Actualmente `web/components/product-form.tsx` se renderiza como página completa en `/products/new` y `/products/[id]/edit`, y `web/components/product-list.tsx` enlaza a `/products/new` con un `<Link>`. Por otro lado, `web/components/delete-dialog.tsx` ya establece el patrón de modal del proyecto usando el elemento nativo `<dialog>` (`showModal()`, captura de `Escape` vía `onCancel`, backdrop `.dialogo`). Ver `proposal.md` para la motivación y `specs/product-form-ui/spec.md` para el contrato de comportamiento.

## Goals / Non-Goals

**Goals:**
- Reutilizar `ProductForm` dentro de un modal `<dialog>` nativo para el alta sin duplicar lógica de validación, carga de categorías/subcategorías ni aviso de UPC duplicado.
- Mantener la página `/products/[id]/edit` funcionando con el mismo `ProductForm` (heredando automáticamente el `<textarea>` y los límites `maxLength`).
- Respetar el patrón de accesibilidad y estilo existente en `DeleteDialog` y `globals.css`.

**Non-Goals:**
- Convertir la edición de productos (`/products/[id]/edit`) en modal.
- Bloquear por teclado teclas no numéricas en el campo UPC (se usa `maxLength={12}` y la validación existente de 12 dígitos al enviar).
- Modificar endpoints o DTOs de la API.

## Decisions

### 1. Modal nativo `<dialog>` en un componente dedicado `ProductCreateDialog`
- **Decisión**: Crear `web/components/product-create-dialog.tsx` siguiendo la estructura de `DeleteDialog` (`useRef<HTMLDialogElement>`, `showModal()` en `useEffect`, `onCancel` previniendo el cierre por defecto y delegando en `onClose` solo cuando no está guardando).
- **Alternativa considerada**: Implementar un overlay manual con `div` + manejo propio de focus trap y `Escape`. Se descarta porque `<dialog>` nativo ya se usa en el proyecto y evita complejidad innecesaria.
- **Estado limpio al reabrir**: `ProductList` monta `ProductCreateDialog` condicionalmente (`{creating && <ProductCreateDialog ... />}`), de modo que al cerrar se desmonta `ProductForm` y al reabrir inicia siempre con estado limpio.

### 2. Adaptación mínima de `ProductForm` mediante props opcionales
- **Decisión**: Añadir props opcionales a `ProductForm`:
  - `onSuccess?: () => void`: si existe, se invoca tras guardar en lugar de `router.push('/products?notice=...')`.
  - `onCancel?: () => void`: si existe, el botón «Cancelar» se renderiza como `<button type="button" className="secundario" onClick={onCancel} disabled={submitting}>` en lugar de `<Link href="/products">`.
  - `onSubmittingChange?: (submitting: boolean) => void`: permite al modal saber si hay un guardado en curso para ignorar `Escape` mientras envía.
  - `embedded?: boolean` (o estilos CSS dentro de `.dialogo .formulario`): evita doble borde/padding cuando el formulario vive dentro del `<dialog>`.
- **Alternativa considerada**: Separar en dos formularios (`CreateProductForm` y `EditProductForm`). Se descarta para no duplicar la lógica de categorías, subcategorías, detección de UPC duplicado y manejo de errores 409/400/403.

### 3. Límites HTML en `ProductForm` y constante compartida
- **Decisión**: Exportar `UPC_LENGTH = 12` desde `web/lib/product-validation.ts` (usándola también para definir `UPC_PATTERN` o mantener coherencia) y aplicar `maxLength={UPC_LENGTH}` al `<input id="upcCode">`. Cambiar `<input id="upcDescription">` por `<textarea id="upcDescription" rows={3} maxLength={MAX_DESCRIPTION_LENGTH}>` y estilizar `textarea` y `textarea[aria-invalid='true']` en `web/app/globals.css` con `resize: vertical`.
- **Alternativa considerada**: Recortar el valor manualmente en `onChange`. `maxLength` nativo cubre escritura y pegado en navegadores, y la validación `validateProduct` sigue siendo el respaldo ante valores programáticos (como `fireEvent.change` en tests).

### 4. Eliminación de `/products/new` y actualización de pruebas
- **Decisión**: Eliminar `web/app/products/new/page.tsx`. Actualizar `web/tests/product-form.spec.tsx` para probar el alta a través de `ProductsPage` / `ProductCreateDialog` (incluyendo apertura, cierre, recarga y aviso), y actualizar `web/tests/role-screens.spec.tsx` cambiando `'link Nuevo producto'` por `'button Nuevo producto'` y retirando el caso de la ruta eliminada.

## Risks / Trade-offs

- **Soporte de `<dialog>` en JSDOM (Jest)** → En `web/tests/product-delete.spec.tsx` ya se prueba `DeleteDialog`; verificar si JSDOM requiere mock de `HTMLDialogElement.prototype.showModal` / `close` (como ya hace `product-delete.spec.tsx`) y reutilizar el mismo enfoque en los tests del modal de creación.
- **Saltos de línea en `<textarea>`** → Un usuario podría presionar Enter en la descripción; el backend acepta texto de hasta 200 caracteres y `cleanProductInput` aplica `.trim()`, por lo que no rompe el contrato actual.
