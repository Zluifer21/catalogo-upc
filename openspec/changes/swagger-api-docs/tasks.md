# Tasks

## 1. Base de la documentación

- [ ] 1.1 Instalar `@nestjs/swagger` 11 y el validador de OpenAPI de desarrollo; crear `api/src/docs` con la configuración (título, descripción, etiquetas, esquemas de seguridad, interceptor de `X-Requested-With`) y montarla desde `configureApp` solo con `NODE_ENV` `development` o `test`; verificar con `npm run build`, con `curl` a `/docs` y `/docs-json` en desarrollo y con pruebas de integración de que con `production`, `prod` y sin `NODE_ENV` responden 404
- [ ] 1.2 Verificar que la interfaz carga con `helmet` activo: revisar las cabeceras de seguridad de `/docs` y que sus recursos responden 200; relajar la política de contenido solo para `/docs` si hiciera falta y probarlo

## 2. Describir la API

- [ ] 2.1 Crear las clases de respuesta descriptivas (producto, página, categoría, subcategoría, error, salud y sesión) y anotar los DTO de entrada con sus propiedades, límites y ejemplos; verificar con una prueba de que las propiedades de cada clase coinciden con las de una respuesta real
- [ ] 2.2 Anotar los controladores de autenticación, productos, categorías y salud: etiquetas, resúmenes en español, parámetros, respuestas, requisitos de seguridad, el rol exigido y la cabecera `X-Requested-With` en las escrituras; verificar abriendo `/docs-json` y revisando cada operación

## 3. Pruebas de la documentación

- [ ] 3.1 Escribir las pruebas de integración: documento válido según el validador, completitud frente a las rutas registradas, seguridad declarada en las operaciones protegidas y no en las públicas, rol `admin` y 403 en las escrituras, ejemplos y campos obligatorios, y ausencia de secretos
- [ ] 3.2 Verificar que las pruebas detectan fallos reales rompiendo a propósito la publicación según `NODE_ENV`, quitando la anotación de una ruta, quitando la seguridad de una operación protegida y cambiando una propiedad de un modelo, y restaurando el código después

## 4. Documentación del proyecto

- [ ] 4.1 Agregar al README la sección de la documentación de la API: cómo abrirla, cómo iniciar sesión y probar desde la interfaz, y por qué no se publica en producción; verificar que lo descrito funciona tal como está escrito
- [ ] 4.2 Registrar las decisiones nuevas en `ia/decisiones.md`, actualizar `ia/README.md`, el plan del repositorio y `PLAN.md`; verificar que cada decisión tiene su ID y motivo

## 5. Cierre de la historia

- [ ] 5.1 Ejecutar `/code-review high` sobre la rama, resolver los hallazgos pertinentes y anotar con su motivo los que se descartan
- [ ] 5.2 Ejecutar `openspec validate --strict`, el build, el lint, los tipos y las pruebas unitarias y de integración de la API y de la web, y verificar que todo pasa
- [ ] 5.3 Recorrer los escenarios del spec contra el comportamiento real y registrar el resultado en `ia/verificaciones/swagger.md`

## Workflow follow-up

- Unir la rama `change/docs-swagger` a `main` con `merge --no-ff` tras la revisión del orquestador.
- No archivar el cambio: se deja en `openspec/changes/` como evidencia del trabajo (D-30).
