# Uso de IA en esta prueba

## Herramientas

| Herramienta | Uso |
|---|---|
| Claude Code (CLI), modelo Claude Sonnet 5.5 | Lectura del enunciado, análisis de riesgos, redacción de planes y especificaciones, implementación y verificación |
| OpenSpec | Desarrollo guiado por especificaciones: un cambio por historia de usuario (propuesta, diseño, tareas, archivo) |

Esta documentación solo registra conversaciones y decisiones que ocurrieron de verdad.

## Modelo de trabajo

- **Orquestador (persona):** define las decisiones, aprueba cada propuesta antes de implementarla y revisa cada diff antes de unirlo a `main`.
- **Agente (Claude Code):** analiza, propone, redacta especificaciones, implementa y ejecuta las verificaciones.
- **Método:** una rama por historia (`change/HU-0X-...`) con commits pequeños, unida a `main` con `merge --no-ff`. Cada commit lleva trailers `Change:`, `Spec:` y `Decision:`. Detalle en `planes/00-plan-maestro.md`.

## Reglas de trabajo con la IA

- El agente no hace commit ni push sin autorización explícita del orquestador.
- Antes de cada commit se muestra el diff y se actualiza el plan (`planes/00-plan-maestro.md`).
- Cada decisión relevante se registra en `decisiones.md`, con su motivo y la alternativa descartada.
- Las propuestas se aprueban antes de implementarse; el orquestador revisa cada cambio antes de unirlo a `main`.
- Convención de idioma: en inglés solo el código; commits, ramas, documentación y textos para el usuario en español.
- El código sigue `../docs/lineamientos-de-codigo.md` (Clean Code y SOLID).
- Antes de unir cada historia a `main` se ejecuta `/code-review high` y se resuelven los hallazgos pertinentes (D-27).
- Nunca se incluyen secretos reales ni datos personales en el repositorio.

## Contenido de la carpeta

| Ruta | Contenido |
|---|---|
| `planes/` | Plan maestro y diseños generados |
| `prompts/` | Prompts usados, con resultado y evaluación (incluye las exploraciones de cada historia) |
| `decisiones.md` | Registro de decisiones (D-01…) con motivo y alternativa descartada |
| `../.githooks/` | Hook `pre-commit` con las validaciones antes de cada commit (ver su README) |
| `verificaciones/` | Recorrido de los escenarios de cada historia contra el comportamiento real |
| `../docs/` | Lineamientos de código: Clean Code, SOLID y convenciones de NestJS |

## Qué propuso la IA y qué se decidió

| Propuesta de la IA | Resultado | Motivo |
|---|---|---|
| Leer el PDF con un extractor propio | Modificado | Salió incompleto (frases cortadas). El orquestador generó una versión en Markdown y la IA trabajó con esa |
| La API firma el JWT con su propio secreto e ignora `X-Jwt-Secret` | Modificado | El orquestador pidió ir más lejos: sesión con cookie HttpOnly, lo más seguro posible (D-01, D-02) |
| Mantener `GET /auth/login` y `GET /products/:id/delete` como alias | Descartado | El orquestador prefirió solo `POST` y `DELETE` y documentar la decisión (D-03, D-04) |
| Aceptar `token` en el body como respaldo | Descartado | El token viaja solo en cookie o `Authorization: Bearer` (D-05) |
| Token con expiración configurable y mensaje de login genérico | Aceptado | Reduce el riesgo de un token robado y la enumeración de usuarios (D-06) |
| Mantener `.env` fuera de git y generar los secretos con un script | Descartado | Se implementó y se probó, pero el enunciado exige versionar el `.env`. Se versiona con valores solo de desarrollo y se documenta el motivo en el propio archivo (D-18) |
| Completar con un cero los UPC de 11 dígitos (diseño inicial de HU-01) | Descartado | La exploración mostró que el único caso es un producto distinto del que colisionaría; se rechaza el UPC (D-21) |
| Normalizar lo seguro del CSV y poner el resto en cuarentena | Aceptado | Cumple "no perder registros" sin romper la unicidad del UPC (D-11) |
| Filas 111 y 118 del CSV a cuarentena | Aceptado | No se adivinan datos |
| UPC como `CHAR(12)` en lugar de numérico | Aceptado | Evita perder ceros a la izquierda y colisiones (D-08) |

| Una subcategoría pertenece a la categoría cuyo código es su prefijo (`LAC-LEC` → `LAC`) | Aceptado | El CSV no trae la relación; se verificó en las 120 filas y solo una la viola. Se descartó inferirla por mayoría de filas, que es más compleja y puede aprobar datos incorrectos (D-19) |
| Los productos que ya existen no se sobrescriben al repetir la carga | Aceptado | Respeta las ediciones hechas luego desde el CRUD (D-20) |
| Guardar las contraseñas con `bcryptjs` | Aceptado | JavaScript puro: el evaluador instala sin compilar binarios nativos (D-23) |
| Versionar `data/productos.csv` | Aceptado | La carga lo necesita y el evaluador la reproduce sin pasos manuales (D-22) |
| Guardar `added_by` y `modified_by` como texto y no como clave foránea a `users` | Aceptado | Los autores del CSV no son usuarios de la aplicación; una clave foránea rechazaría todas las filas (D-26) |
| Instalar `@nestjs/config` 12 y `@nestjs/typeorm` 12 junto con NestJS 11 | Modificado | Son solo ESM y no cargan desde CommonJS en Node 20 ni en Jest. Se detectó con la primera prueba de integración y se pasó a las líneas 4 y 11 (D-28) |
| Rechazar las filas con valores que no caben en el modelo, para que no aborten la carga | Aceptado | Un valor largo habría hecho fallar toda la transacción en vez de ir a cuarentena |

| Cabeceras CORS solo para el origen configurado (HU-03) | Modificado | La primera versión con `origin` fijo respondía con el origen permitido también a otros sitios; se detectó con `curl` y se cambió por una función (D-37) |
| Verificar el Front con pruebas de componentes en jsdom (HU-03) | Aceptado | No había navegador integrado en la sesión; se validaron con mutaciones y el recorrido en navegador real queda como paso manual (D-39) |
| Revisión con `/code-review high` antes de unir HU-03 | Aceptado | Encontró 10 hallazgos (1 importante y 9 menores). Se resolvieron 8: el correo del `seed` se guarda en minúsculas como lo busca el login, el hash ficticio se calcula al cargar, `COOKIE_SECURE` y `CORS_ORIGIN` se validan al arrancar, el logout fallido ya no aparenta cerrar la sesión, el servidor web solo recibe `WEB_PORT` y `API_URL` y `seed` ya no exige `JWT_SECRET`. Se descartaron 2 y se documentaron como límites (D-41) |
| Revisión con `/code-review high` antes de unir HU-01 | Aceptado | Encontró 7 hallazgos (4 importantes y 3 menores) y se resolvieron todos: números de línea con CRLF, categoría ambigua, carácter nulo, comillas sueltas, configuración de usuarios fuera de la transacción, mensaje cuando faltan las migraciones y parámetros `readonly` |

Esta tabla se amplía al cerrar cada historia.
| Dejar el `RolesGuard` para HU-04 | Modificado | Se adelanta a HU-02: crear, editar y eliminar son solo de `admin` desde el primer día; HU-04 queda en la vista del manager y sus 403 (D-43) |
| Copiar el `id` en `source_id` para los productos nuevos | Descartado | Mezcla dos conceptos; la migración permite nulo (D-44) |
| Aceptar fechas y autores en el cuerpo del alta y la edición | Descartado | Se rechazan con 400 y los fija el servidor, con el correo de la sesión (D-45, D-46) |
| Listado como arreglo completo | Descartado | Se pagina en el servidor y el aviso de UPC duplicado consulta por `?upcCode=` (D-42) |
| Mostrar siempre el detalle técnico de un error inesperado | Modificado | Solo fuera de producción y sin traza; siempre con `requestId` (D-47) |
| Implementar HU-04 como funcionalidad nueva | Modificado | Ya estaba cubierta por HU-02; el orquestador eligió una historia de verificación: matrices de permisos por tabla, sin código funcional nuevo (D-53) |
| Cumplir el healthcheck de HU-E2 haciendo que la API corra siempre en Docker | Modificado | Cambiaría el arranque documentado; se agrega como servicio opcional en el perfil `app` (D-55) |
| Usar `@nestjs/terminus` para el endpoint de salud | Descartado | Con una sola dependencia, una consulta con tope de tiempo es menos código y menos superficie (D-54) |
| Usar el plugin de CLI de Swagger para deducir los esquemas | Descartado | Jest compila sin el plugin y el documento de las pruebas diferiría del real; se usan decoradores explícitos (D-57) |
| Publicar `/docs` en todos los entornos | Modificado | Solo con `NODE_ENV` `development` o `test`, para no regalar el mapa de la API sin sesión (D-56) |
