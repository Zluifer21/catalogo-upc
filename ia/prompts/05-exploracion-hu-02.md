# 05 · Exploración de HU-02 (gestión de productos)

- **Herramienta:** Claude Code, con el flujo `explore` de OpenSpec
- **Fase:** planificación, antes de redactar la propuesta de HU-02

## Contexto

Con HU-03 unida a `main`, el orquestador pidió continuar con la siguiente historia. La IA exploró HU-02 contra el enunciado, el plan, las decisiones vigentes y los datos reales.

## Prompt

_(Transcrito sin cambios.)_

> si, continua

## Qué hizo la IA

- Leyó los diez criterios de aceptación de HU-02 y la tabla de endpoints del enunciado, y los contrastó con D-03 a D-10.
- Revisó el modelo de producto y los datos cargados: autores, `source_id` y longitudes.
- Comprobó que la API no tiene todavía un formato de error, un identificador por petición ni lectura de `NODE_ENV`.
- Planteó al orquestador solo las cuatro decisiones que no podía resolver sola.

## Hallazgos

| Tema | Hallazgo | Resultado |
|---|---|---|
| Criterio 5 | Pide que el Front baje el listado completo para detectar duplicados | Se consulta por `?upcCode=`; la restricción única de la base, con respuesta 409, es la fuente de verdad (plan, sección 3) |
| Criterio 7 | Pide que el formulario envíe fechas y autores | La API los fija con la sesión y el reloj del servidor (D-09); si llegan en el cuerpo se rechazan con 400 |
| Criterio 9 | Pide el token en el cuerpo | Se mantiene cookie o `Authorization: Bearer` (D-05) |
| Criterio 10 | Pide el detalle técnico completo en errores inesperados | Se devuelve fuera de producción; en producción, mensaje genérico y `requestId`; nunca la traza (D-10) |
| Endpoint de borrado | El enunciado usa `GET /products/:id/delete` | Se mantiene `DELETE /products/:id` (D-04) |
| `source_id` | Es `NOT NULL` y 106 valores distintos en 107 productos; un producto nuevo no viene de un CSV | Migración que lo permite nulo (D-44) |
| Autores | Los del CSV son nombres cortos (`jlopez`); 5 distintos | Se guarda el correo de la sesión (D-45) |
| Roles | HU-02 pide endpoints protegidos por rol; el plan lo dejaba para HU-04 | El `RolesGuard` entra en HU-02 (D-43) |
| Datos de la API | Las fechas de ejemplo del enunciado no llevan milésimas | Las fechas se truncan a segundos y se devuelven en ISO 8601 UTC |

## Decisiones planteadas al orquestador

| Pregunta | Respuesta | Registro |
|---|---|---|
| ¿Cómo devuelve `GET /products` el listado? | Paginado en el servidor, con filtros | D-42 |
| ¿Dónde entra el control por rol? | `RolesGuard` en HU-02 | D-43 |
| ¿Qué `source_id` tiene un producto creado en la aplicación? | Nulo, con una migración | D-44 |
| ¿Qué se guarda como autor? | El correo del usuario | D-45 |

## Evaluación

| Propuesta de la IA | Decisión | Detalle |
|---|---|---|
| Listado paginado con búsqueda y filtros | Aceptado | Escala y evita bajar el catálogo para validar duplicados |
| `RolesGuard` en HU-02 | Aceptado | Evita un hueco de seguridad en `main` hasta HU-04 |
| `source_id` nulo | Aceptado | No mezcla dos conceptos en una columna |
| Correo como autor | Aceptado | Inequívoco y legible |
