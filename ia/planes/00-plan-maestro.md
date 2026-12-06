# Plan maestro – Catálogo de Productos UPC

Plan de trabajo del proyecto: decisiones, método y orden de entrega por historia de usuario.

## 1. Principios

1. Entregar la funcionalidad de HU-01 a HU-04 con una arquitectura limpia, mantenible y fácil de levantar.
2. Seguridad por defecto: sesión, contraseñas, validación y manejo de errores se diseñan con buenas prácticas. Cada decisión queda registrada (sección 3 y `ia/decisiones.md`).
3. Los datos dudosos del CSV se conservan en cuarentena con su motivo; no se corrigen a ciegas.
4. Cambios en commits pequeños y trazables. `ia/` registra qué propuso la IA y qué se decidió.
5. Cada decisión se puede explicar y modificar en vivo.

## 2. Stack y estructura

- API: NestJS + TypeScript + TypeORM (migraciones) + class-validator + helmet + @nestjs/throttler.
- Web: Next.js (App Router) + TypeScript.
- BD: PostgreSQL 16 (`docker-compose.yml` entregado, puerto solo en `127.0.0.1`).

```
catalogo-upc/
├─ api/            NestJS
├─ web/            Next.js
├─ ia/             README.md, prompts/, planes/
├─ docs/           lineamientos-de-codigo.md
├─ docker-compose.yml
├─ .env            (valores solo de desarrollo; se versiona porque la prueba lo exige)
└─ README.md
```

## 3. Decisiones de diseño y seguridad

| Tema | Enfoque adoptado | Motivo |
|---|---|---|
| Secreto del JWT | La API firma y valida con su propio secreto de `.env`. El header `X-Jwt-Secret` se acepta pero no se usa | Si el cliente elige el secreto, cualquiera puede emitir un token con rol admin |
| Almacén de la sesión | Cookie HttpOnly (sección 4) | El token no es accesible desde JavaScript, lo que limita el impacto de un XSS |
| Transporte del token | Cookie o `Authorization: Bearer`; nunca en el body | Separa credenciales de datos y evita fugas en logs |
| Login | `POST /auth/login` con credenciales en el body | Las URL quedan en logs, historial y proxies |
| Expiración | `JWT_EXPIRES_IN` configurable (8 h por defecto); la cookie usa el mismo `Max-Age` | Acota la vida de un token robado |
| Contraseñas | Hash con bcrypt o argon2; sin consulta de contraseñas, solo *reset* | Una filtración de la BD no expone contraseñas |
| Errores de login | Mensaje único "Credenciales inválidas" | Evita enumerar usuarios |
| Auditoría | La API fija autor y fechas con el usuario de la sesión y el reloj del servidor; el Front solo los muestra | El cliente no puede falsificar quién y cuándo |
| Errores de la API | Fuera de producción: mensaje y código. En producción: mensaje genérico y `requestId`. Nunca el stack | No exponer SQL, rutas ni estructura interna |
| Borrado | `DELETE /products/:id` | Una operación destructiva no debe ejecutarse con `GET` (prefetch, crawlers) |
| Duplicados de UPC | La restricción única en BD (respuesta 409) es la fuente de verdad; el Front consulta por UPC | Es atómico y escala, a diferencia de bajar todo el listado |
| `UpcCode` | `CHAR(12)` con `CHECK (upc_code ~ '^[0-9]{12}$')` | Un entero pierde los ceros a la izquierda y genera colisiones |
| Carga inicial | Comando CLI (`npm run seed`) | Evita un endpoint de escritura masiva sin autenticación |
| Configuración | `.env` versionado con valores solo de desarrollo; sin `.env.example`. Docker Compose lo lee por defecto. En un entorno real las variables se inyectan por entorno o gestor de secretos | La prueba exige incluir el `.env` para que el proyecto levante sin configurar nada; los valores no protegen nada real |
| Origen de las peticiones | El Front reenvía `/api/*` a la API (mismo origen); CORS restringido con `CORS_ORIGIN` | Las cookies exigen origen explícito y reduce la superficie |

## 4. Seguridad de sesión (cookies HttpOnly)

- **Login:** `POST /auth/login` valida credenciales y responde `Set-Cookie` con el JWT. Atributos: `HttpOnly`, `SameSite=Strict`, `Path=/`, `Secure` controlado por `COOKIE_SECURE` (true fuera de desarrollo local), sin `Domain`.
- **JWT:** HS256 con secreto del servidor; algoritmo fijado explícitamente al verificar; claims `sub`, `role`, `iat`, `exp`, `jti`.
- **Mismo origen:** Next.js reenvía `/api/*` a la API con `rewrites`. El navegador solo habla con un origen: no hay CORS abierto ni cookies cross-site.
- **CSRF:** `SameSite=Strict` + validación de `Origin`/`Sec-Fetch-Site` + header personalizado obligatorio (`X-Requested-With`) en métodos que modifican datos.
- **Sesión en el Front:** como el token no es legible, el Front consulta `GET /auth/me` ({email, rol}) y lo guarda solo en memoria (React context). No se escribe nada sensible en `localStorage`.
- **Logout:** `POST /auth/logout` borra la cookie (mismo `Path`, `Max-Age=0`).
- **Autorización:** `AuthGuard` (cookie o `Authorization: Bearer` para curl/Postman) + `RolesGuard`. El usuario se revalida contra la BD en cada request (permite desactivar usuarios).
- **Endurecimiento:** `helmet`, CSP en el Front, throttling en `/auth/login`, `ValidationPipe` con `whitelist` y `forbidNonWhitelisted`, sin `dangerouslySetInnerHTML`, sin logs de credenciales.

## 5. Modelo de datos

- `categories(code PK)`  (el `code` es el identificador y el nombre; no hay campo de nombre aparte)
- `subcategories(code PK, category_code FK → categories)`
- `products(id PK, source_id int, upc_code char(12) UNIQUE, upc_description, subcategory_code FK, date_added timestamptz, updated_date timestamptz, added_by text, modified_by text; sin FK a users, D-26)`
  La categoría se obtiene por la subcategoría; la API valida que `categoryCode` coincida.
  `source_id` no es único: el CSV repite Ids (2 y 50).
- `users(id uuid PK, email UNIQUE, password_hash, role enum('admin','manager'), is_active)`
- `import_runs(id, started_at, finished_at, summary jsonb)`
- `import_rows(id, run_id FK, line_number, raw jsonb, status enum('loaded','normalized','rejected','duplicate'), reasons text[], product_id NULL)`
  Guarda las 120 filas tal como llegan → "no perdemos ningún registro" sin romper la unicidad.

## 6. Carga inicial (CLI idempotente)

- Comando: `npm run seed` (documentado en README). Crea usuarios admin y manager (contraseñas hasheadas).
- Idempotencia: `upsert` por `upc_code`; categorías y subcategorías por `code`.
- Resumen: filas leídas, cargadas, normalizadas, rechazadas, duplicadas; categorías, subcategorías y productos creados.

Reglas propuestas (se confirman al implementar):

| Caso en el CSV | Acción |
|---|---|
| Espacios al inicio o final (UPC, textos) | Normaliza (trim) |
| Códigos en minúscula (`lac`, `lac-yog`) | Normaliza a mayúscula |
| UPC de 11 dígitos (Id 103) | Rechaza: no se completa con un cero, porque colisionaría con un producto distinto (D-21) |
| UPC con notación científica (`4.24E+11`) o con letras (`32871O122691`) | Rechaza (irrecuperable) |
| Fila idéntica repetida (Id 2) | Marca `duplicate`, no duplica |
| Mismo UPC con otro producto | La primera fila gana; la otra queda `duplicate` con motivo |
| Mismo `Id` con otro UPC y datos (Id 50) | Se cargan ambas; `source_id` no es único |
| Categoría o subcategoría vacía; subcategoría que no pertenece a la categoría | Rechaza |
| Fecha inválida (`2026-02-30`), formato distinto o `UpdatedDate < DateAdded` | Rechaza |
| Descripción vacía (Id 111) | Rechaza (cuarentena, decidido) |
| Coma sin comillas (Id 118): fila con columnas de más | Rechaza (cuarentena, decidido); no se reconstruye |

## 7. API (REST)

| Método | Ruta | Rol |
|---|---|---|
| POST | `/auth/login` · `/auth/logout` | público / sesión |
| GET | `/auth/me` | sesión |
| GET | `/products` (`?upcCode=` para búsqueda exacta) · `/products/:id` | admin, manager |
| POST | `/products` | admin |
| PUT | `/products/:id` | admin |
| DELETE | `/products/:id` | admin |
| GET | `/categories` · `/categories/:code/subcategories` | admin, manager |
| GET | `/health` (extra) | público |

Códigos: 400 validación, 401 sin sesión, 403 rol insuficiente, 404 no existe, 409 UPC duplicado. Fechas en ISO 8601 UTC.

## 8. Front (Next.js)

- Páginas: `/login`, `/products` (tabla con UPC, descripción, categoría, subcategoría, fecha de alta y de modificación), detalle, formulario crear/editar, confirmación de borrado.
- Rol manager: sin botones de crear, editar ni eliminar (y la API devuelve 403 igualmente).
- Selects Categoría → Subcategoría dependientes (HU-E3); validación de campos obligatorios en cliente y servidor; mensajes claros para 404 y 409.
- Cliente HTTP único con `credentials: 'include'` y manejo central de 401 (redirige a login).

## 9. Método de trabajo y orden de entrega

**Rol del orquestador (persona):** define las decisiones, aprueba cada propuesta antes de implementarla y revisa cada diff antes del merge. **Agente (Claude Code):** redacta propuestas, implementa y corre las verificaciones. Subagentes baratos solo para revisión de solo lectura.

**OpenSpec (spec-driven):** cada capacidad vive en `openspec/specs/` como *Requirements/Scenarios* (Given-When-Then). Cada historia es un cambio: `proposal.md` → `design.md` (incluye las decisiones de diseño y su motivo) → `tasks.md` → implementación → archivo.

**Git:** una rama por historia, `change/HU-0X-...`, con commits pequeños. Se une a `main` con `merge --no-ff`; el merge es el hito de la historia. `git log --first-parent` muestra una línea por historia.

**Commits:** Conventional Commits con el tipo en inglés (`feat`, `fix`, `docs`, `chore`, `test`) y la descripción y el cuerpo en español, con trailers `Change:`, `Spec:` y `Decision:` (IDs de `ia/decisiones.md`). Push al terminar cada rama.

**Idioma:** en inglés solo el código (identificadores y comentarios del código fuente), por convención. Todo lo demás en español, porque quien revisa habla español: mensajes de commit y de merge, nombres de rama, interfaz, mensajes de validación y de error de la API, README, `ia/`, artefactos de OpenSpec y los comentarios de archivos de configuración (`.env`, `docker-compose.yml`, `.gitignore`). Se mantienen en inglés los términos fijos de herramientas: el tipo del Conventional Commit y las claves de los trailers.

**Puertas antes de cada merge:** `/code-review high` con sus hallazgos pertinentes resueltos, `openspec validate --strict`, build, lint, tests y prueba manual de los escenarios. Se marcan en el `tasks.md` del cambio. El código sigue `docs/lineamientos-de-codigo.md`. Este plan y `ia/` se actualizan antes del merge.

**Evidencia en `ia/`:** `README.md` (modelo de trabajo y tabla Propuesta de la IA → Aceptado/Modificado/Descartado), `decisiones.md` (ADR con IDs), `prompts/` y `planes/`. Solo conversaciones reales, sin rutas locales ni datos personales. El enunciado (PDF y `.md`) no se publica; se cita por ID de historia.

| Orden | Rama | Contenido | Estado |
|---|---|---|---|
| 0 | `bootstrap` | compose (127.0.0.1), `.env`, `ia/`, `openspec init` | [x] |
| 1 | `change/HU-01-catalogo-y-carga` | modelo y migraciones, carga CLI idempotente con cuarentena, resumen, usuarios sembrados | [x] |
| 2 | `change/HU-03-autenticacion` | login, cookie HttpOnly, guard global, `/auth/me`, logout, límite de intentos, `helmet`, defensa CSRF; esqueleto de Next.js con login y logout | [ ] |
| 3 | `change/HU-02-crud-productos` | API de productos (listado paginado, detalle, alta, edición y baja), categorías y subcategorías, validaciones 400/404/409, `RolesGuard`, formato de errores con `requestId`; Front: listado, detalle, formulario y borrado | [ ] |
| 4 | `change/HU-04-rol-manager` | `RolesGuard` en la API y UI de solo lectura | [ ] |
| 5 | `change/HU-E1`, `HU-E2`, `HU-E3` | Jest, `/health`, selects dependientes (si alcanza el tiempo) | [ ] |
| 6 | `docs-final` | README, supuestos y decisiones, tabla de trazabilidad, tag `v1.0-entrega` | [ ] |

Los cambios de OpenSpec terminados no se archivan: se dejan en `openspec/changes/` como evidencia del trabajo (D-30).

Trazabilidad final: HU → spec → rama → tests, publicada en el README.

## 10. Decisiones de alcance

1. Prioridad: primero HU-01 a HU-04; los extras (HU-E1 a HU-E3) solo si el tiempo lo permite.
2. Endpoints: `POST /auth/login` y `DELETE /products/:id`; sin alias `GET` equivalentes.
3. El token nunca va en el body: solo cookie HttpOnly o `Authorization: Bearer`.
4. CSV: las filas con descripción vacía (Id 111) o con columnas de más (Id 118) van a cuarentena con su motivo.
5. Usuarios iniciales: `admin` y `manager`, con contraseñas hasheadas y credenciales de ejemplo solo para desarrollo, documentadas en el README.

Las diferencias respecto al enunciado se explican en la sección "Supuestos y decisiones" del README.

## 11. Bitácora de actualizaciones

- 2026-12-06 · Plan inicial: servidor firma el JWT, sesión por cookie HttpOnly, expiración configurable, mensaje de login genérico y cuarentena para filas dudosas del CSV.
- 2026-12-06 · Decisiones de alcance cerradas: sin alias GET, sin token en el body, filas 111 y 118 a cuarentena y credenciales de ejemplo solo para desarrollo.
- 2026-12-06 · Se versiona `.env` con valores solo de desarrollo porque el enunciado lo exige; sin `.env.example` ni script de generación (D-18).
- 2026-12-06 · Convención de idioma: en inglés solo el código; los mensajes de commit, las ramas y la documentación en español, porque el evaluador habla español y no se sabe si habla inglés.
- 2026-12-06 · Método de trabajo documentado: OpenSpec, una rama por historia con `merge --no-ff`, trailers en los commits, `ia/decisiones.md` y puertas de calidad. La checklist pasa de commits sueltos a ramas por historia.
- 2026-12-06 · OpenSpec inicializado para Claude Code con artefactos en español (`openspec/config.yaml` incluye el contexto del proyecto). Las reglas de trabajo con la IA quedan en `ia/README.md`. Rama `bootstrap` completa.
- 2026-12-06 · HU-01: propuesta en OpenSpec (catálogo y carga inicial) y exploración de sus decisiones. Cambio: el UPC de 11 dígitos se rechaza en lugar de completarse con un cero (D-21); resultado esperado de la carga 107 cargadas, 2 duplicadas y 11 rechazadas (D-19 a D-23).
- 2026-12-06 · HU-01 (implementación): la API usa NestJS 11 con Jest, no NestJS 12 con Vitest, porque el enunciado pide Jest (D-24). Se agrega un hook `pre-commit` versionado que ejecuta lint, tipos, pruebas y la validación de OpenSpec (D-25).
- 2026-12-06 · HU-01: los autores de auditoría (`added_by`, `modified_by`) se guardan como texto y no como clave foránea a `users`, porque los autores del CSV no son usuarios de la aplicación (D-26).
- 2026-12-06 · Se adoptan lineamientos de Clean Code y SOLID (`docs/lineamientos-de-codigo.md`) y una revisión con `/code-review high` antes de unir cada historia (D-27).
- 2026-12-06 · HU-01 (carga): lectura tolerante del CSV, importación en una sola transacción, usuarios iniciales con hash y comando `npm run seed`. Se cambian `@nestjs/config` y `@nestjs/typeorm` a las líneas CommonJS de NestJS 11 (D-28) y se agregan pruebas de integración con una base temporal (D-29).
- 2026-12-06 · HU-01 (documentación): README de la raíz con la puesta en marcha, las migraciones, la carga y las credenciales de ejemplo, verificado paso a paso sobre un clon limpio del repositorio y una base vacía. El README genérico de la API se reemplaza por un enlace.
- 2026-12-06 · HU-01 (revisión): `/code-review high` sobre la rama encontró 7 hallazgos (4 importantes y 3 menores) y se resolvieron todos, cada uno con su prueba. El código de categoría ya no puede contener guion (D-19); un carácter nulo manda la fila a cuarentena; una comilla suelta en un campo se conserva como texto; los números de línea se calculan sobre el texto; y la configuración de usuarios se valida antes de abrir la transacción.
- 2026-12-06 · HU-01 (cierre): puertas de calidad en verde (especificaciones, build, lint, tipos, 103 pruebas unitarias y 13 de integración) y recorrido de los 42 escenarios, publicado en `ia/verificaciones/HU-01.md`.
- 2026-12-06 · HU-01 unida a `main` con `merge --no-ff`. Su cambio de OpenSpec no se archiva (D-30). Exploración de HU-03: alcance con el esqueleto de Next.js, login con cookie y `{ accessToken, user }`, logout sin estado y endurecimiento incluido (D-31 a D-36).
- 2026-12-06 · HU-03 (implementación): servicios de tokens y credenciales (JWT HS256 con el algoritmo fijado; el mismo error para usuario inexistente, contraseña incorrecta y usuario desactivado), guard global con `@Public()` que revalida al usuario en la base, defensa CSRF, `helmet`, CORS restringido y límite de intentos. 38 pruebas de integración con mutaciones. CORS ante origen ajeno corregido (D-37).
- 2026-12-06 · HU-03 (web): aplicación Next.js con proxy de mismo origen, cliente HTTP único, sesión solo en memoria, login y logout, cabeceras de seguridad y hook ampliado a `web/`. 36 pruebas con mutaciones (D-38 a D-40). README con el uso de la autenticación y las diferencias con el enunciado.
- 2026-12-06 · HU-03 (revisión): `/code-review high` sobre la rama encontró 10 hallazgos (1 importante y 9 menores). Se resolvieron 8, cada uno con su prueba: correo del `seed` en minúsculas, hash ficticio calculado al cargar, `COOKIE_SECURE` y `CORS_ORIGIN` validados al arrancar, logout fallido sin aparentar cierre, servidor web sin el secreto y `seed` sin `JWT_SECRET`. Se descartaron 2 y se documentaron (D-41).
- 2026-12-06 · HU-03 unida a `main` con `merge --no-ff`. Exploración de HU-02: listado paginado en el servidor, `RolesGuard` ya en HU-02, `source_id` nulo para los productos nuevos y el correo como autor (D-42 a D-47).
- 2026-12-06 · HU-02 (API): migración que permite `source_id` nulo, formato común de error con `requestId` y `RolesGuard` global (D-43, D-44, D-47); categorías de solo lectura y productos con listado paginado, alta, edición y baja, con autor y fechas fijados por el servidor y 409 por la restricción única (D-42, D-45, D-46). 300 pruebas unitarias y 124 de integración; ocho mutaciones detectadas.
- 2026-12-06 · HU-02 (web): listado con búsqueda, filtros y paginación, formulario con listas dependientes y aviso de UPC duplicado, detalle y eliminación con diálogo de confirmación, con acciones según el rol (D-48 a D-51). 115 pruebas de componentes; ocho mutaciones detectadas. README con la API de productos y las diferencias con el enunciado.
- 2026-12-06 · HU-02 (revisión): `/code-review high` sobre la rama encontró 6 hallazgos (1 importante y 5 menores) y se resolvieron todos, cada uno con su prueba y una mutación que la comprueba: `DELETE` con id fuera de rango, errores 4xx de fuera de Nest, ocultar el detalle salvo `development` o `test`, UPC recortado en la API, subcategorías obsoletas en las listas y búsqueda de la URL acotada (D-52).
- 2026-12-06 · HU-02 unida a `main` con `merge --no-ff`. Exploración de HU-04: la historia ya está implementada por HU-02 (D-43), así que se reduce a verificarla de forma sistemática: matriz de permisos por tabla en la API, matriz de pantallas por rol en la web y comprobación de que el rol sale de la base y no del token (D-53).
- 2026-12-06 · HU-04 (pruebas): 80 pruebas de integración (9 rutas × cuatro identidades × cookie y `Bearer`, con la huella del catálogo antes y después) y 12 pruebas de pantallas por rol, comprobadas con diez mutaciones. Sin código funcional nuevo: la matriz no encontró huecos. README con la sección «Roles y permisos».
- 2026-12-06 · HU-04 (revisión y cierre): `/code-review high` sin fallos funcionales y con 5 observaciones menores, todas resueltas (nombres de las pruebas, orden de comprobaciones con CSRF documentado, degradación de rol, cookie y cabecera a la vez y escritura sin `X-Requested-With`). Puertas de calidad en verde (310 pruebas unitarias y 216 de integración en la API, 130 en la web) y recorrido de los 14 escenarios en `ia/verificaciones/HU-04.md`.
- 2026-12-06 · HU-04 unida a `main` con `merge --no-ff`. Exploración del extra HU-E2: el criterio de healthcheck en compose exige un servicio `api`, que se agrega como opcional en el perfil `app` (D-54, D-55).
- 2026-12-06 · HU-E2 (implementación): `GET /health` público con 200 o 503 y tope de 2 segundos, probado con 7 pruebas unitarias y 10 de integración (cinco mutaciones detectadas); `api/Dockerfile` en dos etapas y servicio `api` del compose verificado con contenedores: `healthy`, `unhealthy` con la base detenida y recuperación. README con la sección de salud.
- 2026-12-06 · HU-E2 (revisión y cierre): `/code-review high` sin fallos funcionales definitivos y con 5 observaciones menores, todas resueltas (cierre ordenado del contenedor, una sola consulta de salud pendiente, `HEAD` aceptado, límite de 2 segundos probado con rigor y nota de que `healthy` no comprueba migraciones). Puertas en verde (321 pruebas unitarias y 227 de integración en la API, 130 en la web) y recorrido de los 13 escenarios en `ia/verificaciones/HU-E2.md`. `PLAN.md` puesto al día.
- 2026-12-06 · Swagger (implementación): `@nestjs/swagger` 11 con `/docs` y `/docs-json` solo en desarrollo y pruebas, 11 operaciones descritas con decoradores, modelos atados a los tipos reales y 29 pruebas de integración del documento con 12 mutaciones detectadas (D-56 a D-58). README con la sección de la documentación.
- 2026-12-06 · Swagger (revisión y cierre): `/code-review high` encontró un fallo real (el navegador envía `Origin` desde `/docs` y la defensa CSRF lo rechazaba, así que «Try it out» del login daba 403) y 4 observaciones menores, todas resueltas con pruebas y mutaciones; el guard acepta el origen propio solo con la documentación publicada. Puertas en verde (331 unitarias y 261 de integración en la API, 130 en la web) y recorrido de los 16 escenarios en `ia/verificaciones/swagger.md`.
- 2026-12-06 · `docs-final`: README con trazabilidad por historia, extras HU-E1 y HU-E3 documentados como cubiertos, tabla de supuestos y desviaciones del enunciado y nota del uso de la IA. Prueba desde cero en un clon limpio con una base vacía, siguiendo el README tal cual (`ia/verificaciones/clon-limpio.md`): todo correcto.
