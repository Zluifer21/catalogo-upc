# Tasks

## 1. Formulario de producto y límites de entrada

- [x] 1.1 Exportar `UPC_LENGTH = 12` en `web/lib/product-validation.ts`, actualizar `web/components/product-form.tsx` para aplicar `maxLength={UPC_LENGTH}` al `<input id="upcCode">`, cambiar «Descripción» a `<textarea id="upcDescription" rows={3} maxLength={MAX_DESCRIPTION_LENGTH}>` y soportar las props opcionales `onSuccess`, `onCancel` y `onSubmittingChange`; añadir los estilos de `textarea` (incluyendo `aria-invalid='true'`) y del formulario embebido dentro de `.dialogo` en `web/app/globals.css`. Verificar que las pruebas de validación y edición en `web/tests/product-form.spec.tsx` pasan (`npm --prefix web test -- product-form`).

## 2. Modal de creación desde el listado y retirada de `/products/new`

- [x] 2.1 Crear `web/components/product-create-dialog.tsx` con `<dialog>` nativo (`showModal()`, cierre con `Escape` bloqueado mientras guarda) envolviendo `ProductForm`, integrar el botón «Nuevo producto» y el estado del modal (cierre, aviso «Producto creado» y recarga de tabla) en `web/components/product-list.tsx`, y eliminar `web/app/products/new/page.tsx`. Verificar con las pruebas actualizadas en `web/tests/product-form.spec.tsx` (apertura/cierre del modal, estado limpio al reabrir, creación con aviso y recarga, errores 409/400/403, `maxLength` 12 en UPC y `<textarea maxLength={200}>`) y `web/tests/role-screens.spec.tsx` (`button Nuevo producto` visible solo para `admin` y retirada de `/products/new`) ejecutando `npm --prefix web test`.

## 3. Verificación integral y revisión de calidad

- [x] 3.1 Ejecutar la batería completa de pruebas, lint y build de `web/` (`npm --prefix web test`, `npm --prefix web run lint`, `npm --prefix web run build`) verificando que todo pase sin errores.
- [x] 3.2 Ejecutar `/code-review high` sobre los cambios del frontend y resolver los hallazgos pertinentes antes del merge, verificando nuevamente que las pruebas y el build de `web/` sigan en verde.
