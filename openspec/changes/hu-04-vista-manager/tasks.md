# Tasks

## 1. Matriz de permisos de la API

- [x] 1.1 Escribir la prueba de integración dirigida por tabla: cada ruta de productos y categorías con cada identidad (sin sesión, manager, administrador) y cada forma de token (cookie y `Authorization: Bearer`), con el estado esperado y la huella del catálogo antes y después de cada rechazo; verificar que pasa contra la API actual
- [x] 1.2 Escribir las pruebas de que el rol sale de la base de datos (token firmado con `role: admin` de un manager, manager desactivado con un token vigente) y de que los dos managers y administradores reciben las mismas respuestas de consulta; verificar que pasan
- [x] 1.3 Verificar que la matriz detecta fallos reales rompiendo a propósito, uno por uno, el `RolesGuard`, el rol tomado del token, la protección de una sola de las tres rutas de escritura y la comprobación de sesión de una ruta de consulta, y restaurando el código después

## 2. Matriz de pantallas de la web

- [x] 2.1 Escribir la prueba de componentes dirigida por tabla: las cuatro pantallas de productos con cada rol (administrador, manager, sin sesión) y lo que se ve o a dónde se redirige; verificar que pasa
- [x] 2.2 Verificar que detecta fallos reales rompiendo a propósito el ocultamiento de «Eliminar» en el detalle, el de «Editar» en el listado y la redirección del formulario de edición, y restaurando el código después

## 3. Documentación

- [x] 3.1 Agregar al README la sección «Roles y permisos» con la matriz de rutas y de pantallas y el modo de comprobarla; verificar que los comandos documentados funcionan tal como están escritos
- [x] 3.2 Registrar las decisiones nuevas en `ia/decisiones.md`, actualizar `ia/README.md` y el plan; verificar que cada decisión tiene su ID y motivo

## 4. Cierre de la historia

- [x] 4.1 Ejecutar `/code-review high` sobre la rama, resolver los hallazgos pertinentes y anotar con su motivo los que se descartan
- [x] 4.2 Ejecutar `openspec validate --strict`, el build, el lint, los tipos, las pruebas unitarias y las de integración de la API y de la web, y verificar que todo pasa
- [x] 4.3 Recorrer los escenarios del spec contra el comportamiento real y registrar el resultado en `ia/verificaciones/HU-04.md`

## Workflow follow-up

- Unir la rama `change/HU-04-vista-manager` a `main` con `merge --no-ff` tras la revisión del orquestador.
- No archivar el cambio: se deja en `openspec/changes/` como evidencia del trabajo (D-30).
