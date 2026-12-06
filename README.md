# Catálogo de productos UPC

Aplicación full-stack para administrar un catálogo de productos identificados por código UPC: API en NestJS, interfaz en Next.js y base de datos PostgreSQL. Incluye las cuatro historias obligatorias (catálogo y carga inicial, CRUD de productos, autenticación y vista del rol manager) y los extras de pruebas, salud y selects dependientes, además de la documentación interactiva de la API.

## Requisitos

- Node.js 20.19 o superior (se recomienda la versión 22 LTS) y npm.
- Docker con Docker Compose.
- Puertos libres: 5432 (PostgreSQL), 3000 (API), 3001 (aplicación web) y, si se usa, 8080 (Adminer).

## Puesta en marcha

Desde la raíz del repositorio:

```bash
# 1. Levantar PostgreSQL y esperar a que esté listo
docker compose up -d --wait

# 2. Instalar las dependencias de la API
cd api
npm ci

# 3. Crear las tablas
npm run migration:run

# 4. Cargar el catálogo inicial desde data/productos.csv
npm run seed
```

Después, para usar la aplicación, se levantan la API y la web en dos terminales (ver [Autenticación](#autenticación)).

No hace falta crear ni editar ningún archivo de configuración: el archivo `.env` está incluido en el repositorio con valores solo de desarrollo (D-18). Si algún puerto está ocupado, se cambia en ese archivo (`POSTGRES_PORT`, `ADMINER_PORT`).

Una vez en marcha: la aplicación está en `http://localhost:3001` y la documentación interactiva de la API en `http://localhost:3000/docs` (ver [Documentación de la API](#documentación-de-la-api-swagger)).

## Base de datos

| Dato | Valor |
|---|---|
| Servidor | `localhost:5432` (solo accesible desde la propia máquina) |
| Base de datos | `productos_upc` |
| Usuario | `catalogo` |
| Contraseña | `catalogo_dev_password` |

Estos valores viven en `.env` y son solo para desarrollo. Para explorar las tablas con una interfaz web se puede levantar Adminer: `docker compose --profile tools up -d adminer` y abrir `http://localhost:8080` (el servidor es `db`).

Para empezar de cero, borrando los datos: `docker compose down -v`.

## Migraciones

El esquema solo cambia mediante migraciones versionadas, nunca de forma automática al arrancar la API.

| Comando (desde `api/`) | Qué hace |
|---|---|
| `npm run migration:run` | Aplica las migraciones pendientes; si ya están aplicadas, no cambia nada |
| `npm run migration:show` | Muestra qué migraciones están aplicadas |
| `npm run migration:revert` | Deshace la última migración |

## Carga inicial

`npm run seed` (desde `api/`) lee `data/productos.csv`, lo valida y lo carga en una sola transacción: si algo falla, no queda nada a medias. Al terminar imprime un resumen. Con el archivo entregado, sobre una base vacía:

| Resultado | Filas |
|---|---|
| Leídas | 120 |
| Cargadas | 107 (2 de ellas normalizadas) |
| Duplicadas | 2 |
| Rechazadas | 11 |

Se crean 5 categorías, 17 subcategorías, 107 productos y 2 usuarios.

Cómo se trata cada fila:

- **Ninguna fila se pierde.** Cada fila del CSV queda registrada en la tabla `import_rows`, con su línea, su contenido original, su estado y el motivo (D-11).
- **Solo se corrige lo seguro:** se eliminan espacios y los códigos de categoría y subcategoría se pasan a mayúsculas. Un UPC mal formado no se completa ni se corrige: la fila se rechaza (D-21).
- **Los UPC repetidos** se marcan como duplicados y apuntan a la línea de la primera aparición.
- **La subcategoría debe pertenecer a su categoría:** el código de la subcategoría empieza por el de su categoría, por ejemplo `LAC-LEC` pertenece a `LAC` (D-19).
- **Se puede repetir sin riesgo.** Una segunda ejecución no crea nada, marca las filas como ya existentes y no modifica los productos que ya estén en la base (D-20).
- **Si falta el CSV, su encabezado no coincide o la base no está disponible,** el comando termina con código 1 y un mensaje claro, y no modifica la base.

La ruta del CSV se puede cambiar con `IMPORT_CSV_PATH` en `.env`; una ruta relativa se resuelve desde la raíz del repositorio.

### Usuarios iniciales

La carga crea dos usuarios con las credenciales de ejemplo definidas en `.env` (solo para desarrollo). Las contraseñas se guardan únicamente como hash, nunca en texto claro (D-07, D-23).

| Usuario | Contraseña | Rol |
|---|---|---|
| `admin@prueba.local` | `Admin123!` | `admin` |
| `manager@prueba.local` | `Manager123!` | `manager` |

## Autenticación

La API protege todas sus rutas: solo `POST /auth/login`, `POST /auth/logout` y `GET /health` son públicas. Una ruta nueva exige sesión sin configurar nada adicional.

### Levantar la aplicación

```bash
# Terminal 1: API en http://localhost:3000
cd api && npm run start:dev

# Terminal 2: aplicación web en http://localhost:3001 (la primera vez: npm ci)
cd web && npm ci && npm run dev
```

Se abre `http://localhost:3001`, se inicia sesión con una de las credenciales de la tabla de usuarios iniciales y el botón «Cerrar sesión» termina la sesión. El navegador solo habla con la web: Next.js reenvía `/api/*` a la API (`API_URL`), de modo que la cookie de sesión es del mismo origen.

### Uso desde la línea de comandos

Las peticiones que modifican datos (`POST`, `PUT`, `PATCH` y `DELETE`) deben llevar la cabecera `X-Requested-With`, como defensa contra CSRF.

```bash
# Iniciar sesión guardando la cookie
curl -i -c cookies.txt -H 'X-Requested-With: curl' -H 'Content-Type: application/json' \
  -d '{"username":"admin@prueba.local","password":"Admin123!"}' \
  http://localhost:3000/auth/login

# Consultar la sesión con la cookie
curl -b cookies.txt http://localhost:3000/auth/me

# O con el accessToken de la respuesta del login, en la cabecera Authorization
curl -H "Authorization: Bearer <accessToken>" http://localhost:3000/auth/me

# Cerrar la sesión
curl -b cookies.txt -X POST -H 'X-Requested-With: curl' http://localhost:3000/auth/logout
```

### Cómo funciona

| Tema | Comportamiento |
|---|---|
| Login | `POST /auth/login` con `{ username, password }` (el usuario es el correo). Responde con la cookie de sesión y `{ accessToken, user }` |
| Token | JWT firmado con HS256 con el secreto del servidor (`JWT_SECRET`, mínimo 32 caracteres); incluye `sub`, `role`, `iat`, `exp` y `jti` |
| Duración | `JWT_EXPIRES_IN` (8 horas por defecto); la cookie dura lo mismo |
| Cookie | `HttpOnly`, `SameSite=Strict`, `Path=/`, sin `Domain`; `Secure` con `COOKIE_SECURE=true` |
| Presentar el token | Cookie o `Authorization: Bearer`; nunca en el cuerpo de la petición |
| Rol y usuario | Se consultan en la base de datos en cada petición: desactivar a un usuario o cambiarle el rol aplica de inmediato |
| Sesión actual | `GET /auth/me` devuelve `{ email, role }` |
| Cierre | `POST /auth/logout` borra la cookie (responde 204, también sin sesión) |
| Intentos de login | Límite por dirección (`LOGIN_RATE_LIMIT` por cada `LOGIN_RATE_WINDOW_SECONDS` segundos); al superarlo responde 429 |
| Cabeceras y CORS | `helmet` en la API, y CORS con credenciales solo para `CORS_ORIGIN` |
| Front | La sesión vive solo en memoria y se recupera con `/auth/me` al recargar; no se guarda nada en `localStorage` ni `sessionStorage` |

### Diferencias con el enunciado

Se aplicaron estas decisiones de seguridad en lugar de lo que describe el enunciado; cada una está razonada en `ia/decisiones.md`.

| El enunciado pide | Qué se hizo | Por qué |
|---|---|---|
| Login con `GET /auth/login?username=&password=` | `POST /auth/login` con el cuerpo (D-03) | La URL queda en registros, historial y proxies |
| Que el Front envíe el secreto (`X-Jwt-Secret`) y la API lo use | La API usa su propio secreto y la cabecera se ignora (D-01) | Si el cliente elige el secreto, cualquiera puede emitir un token de administrador |
| Token que no expira | Expira (8 horas, configurable) (D-06) | Limita el daño de un token robado |
| Mensaje que indica si falla el usuario o la contraseña | Un único mensaje «Credenciales inválidas» (D-06) | Evita saber qué correos existen |
| Token en `localStorage` | Cookie `HttpOnly` (D-02) | Un XSS no puede leerla |
| Token en el cuerpo al crear, editar y eliminar | Cookie o `Authorization: Bearer` (D-05) | Separa credenciales y datos |
| Aceptar peticiones de cualquier origen | CORS solo para `CORS_ORIGIN` y mismo origen con el proxy | Las cookies exigen un origen explícito |

### Límites conocidos

- Un token emitido antes de cerrar sesión sigue siendo válido hasta que expire si alguien lo conservó (por ejemplo, copiado para `Authorization: Bearer`). El cierre borra la cookie, no revoca el token. Como el usuario se revalida en cada petición, desactivar al usuario sí lo bloquea de inmediato (D-33).
- Los criterios de HU-03 sobre productos y categorías (401 sin token) se prueban sobre los endpoints reales desde HU-02; el 403 del rol `manager` sobre las escrituras, también. La vista del `manager` se cierra en HU-04.
- La política de contenido de la web admite `'unsafe-inline'` en scripts, porque Next.js emite scripts en línea sin nonces.
- El límite de intentos de login es por dirección, sin límite adicional por cuenta, y la API solo confía en `X-Forwarded-For` cuando la petición llega desde la propia máquina. Está pensado para la web y la API en un mismo equipo; con contenedores o equipos separados habría que configurar el proxy de confianza y añadir un límite por cuenta.
- `CORS_ORIGIN` debe coincidir con la dirección que se abre en el navegador (`localhost` y `127.0.0.1` cuentan como orígenes distintos). La API lo normaliza al arrancar y no arranca si no es una dirección `http` o `https`; `COOKIE_SECURE` solo admite `true` o `false`.
- Los valores de `.env` (incluido `JWT_SECRET`) son públicos y solo sirven para desarrollo. El servidor web solo recibe `WEB_PORT` y `API_URL`; nunca el secreto ni las contraseñas.

## Productos

Con la sesión iniciada, la aplicación web abre en `/products`. Desde ahí se consulta el catálogo y, con el rol `admin`, se crean, editan y eliminan productos. El rol `manager` solo consulta: no ve los botones de escritura, y si abre a mano un formulario vuelve al listado. Lo que decide es la API: toda escritura de un `manager` recibe 403.

### Pantallas

| Ruta | Qué hace |
|---|---|
| `/products` | Tabla paginada (20 por página) con búsqueda por descripción o UPC, filtro de categoría y subcategoría, total y fechas en UTC. El estado queda en la dirección, de modo que recargar o compartir el enlace muestra lo mismo |
| `/products/:id` | Toda la información del producto, con autores y fechas |
| `/products/new` | Alta (solo `admin`) |
| `/products/:id/edit` | Edición (solo `admin`); la auditoría se muestra de solo lectura |
| Eliminar | Desde el listado o el detalle, con un diálogo de confirmación; Escape o «Cancelar» no envían nada |

El formulario valida antes de enviar (UPC de 12 dígitos, descripción de hasta 200 caracteres, categoría y subcategoría obligatorias), solo ofrece las subcategorías de la categoría elegida y avisa si el UPC ya existe en otro producto. Si la API rechaza el guardado (409 por UPC repetido, 400 o 403), conserva lo escrito y muestra el motivo.

### API

Todas las rutas exigen sesión (cookie o `Authorization: Bearer`). Leer es para `admin` y `manager`; escribir, solo para `admin`.

| Método y ruta | Qué hace | Respuestas |
|---|---|---|
| `GET /products` | Listado paginado | 200 `{ items, total, page, pageSize }` |
| `GET /products/:id` | Detalle | 200, 404 |
| `POST /products` | Alta | 201, 400, 403, 409 |
| `PUT /products/:id` | Edición | 200, 400, 403, 404, 409 |
| `DELETE /products/:id` | Baja | 204, 403, 404 |
| `GET /categories` | Categorías, ordenadas por código | 200 |
| `GET /categories/:categoryCode/subcategories` | Subcategorías de una categoría | 200, 404 |

Parámetros del listado, todos opcionales: `page` (por defecto 1), `pageSize` (por defecto 20, máximo 100), `q` (texto en la descripción o el UPC), `categoryCode`, `subCategoryCode` y `upcCode` (coincidencia exacta). El orden es la última modificación y, en un empate, el `id`, ambos descendentes.

El cuerpo de `POST` y `PUT` lleva solo `upcCode`, `upcDescription`, `categoryCode` y `subCategoryCode`. El autor y las fechas los fija el servidor: el correo del usuario de la sesión y la hora del servidor en UTC. Enviar `id`, `sourceId`, `dateAdded`, `addedBy`, `updatedDate` o `modifiedBy` da 400. Los códigos de categoría y subcategoría se normalizan (sin espacios, en mayúsculas); del UPC solo se quitan los espacios de los bordes y sus dígitos nunca se corrigen.

Todo error responde `{ statusCode, message, error, requestId }` y la cabecera `X-Request-Id`, para rastrear la petición en los registros. Un error inesperado incluye el detalle técnico solo con `NODE_ENV=development` o `NODE_ENV=test`; con cualquier otro valor, o sin él, muestra un mensaje genérico. La traza nunca se envía.

```bash
# Iniciar sesión como administrador (con la API en marcha, ver «Autenticación»)
curl -s -c cookies.txt -H 'X-Requested-With: curl' -H 'Content-Type: application/json' \
  -d '{"username":"admin@prueba.local","password":"Admin123!"}' \
  http://localhost:3000/auth/login > /dev/null

# Listar: primera página de 5, solo lácteos que contengan «leche»
curl -s -b cookies.txt 'http://localhost:3000/products?page=1&pageSize=5&q=leche&categoryCode=LAC'

# Categorías y subcategorías de una categoría
curl -s -b cookies.txt http://localhost:3000/categories
curl -s -b cookies.txt http://localhost:3000/categories/LAC/subcategories

# Crear un producto
curl -s -b cookies.txt -H 'X-Requested-With: curl' -H 'Content-Type: application/json' \
  -d '{"upcCode":"999999999990","upcDescription":"Producto de prueba","categoryCode":"LAC","subCategoryCode":"LAC-LEC"}' \
  http://localhost:3000/products

# Editar el producto creado (se envían los cuatro campos; el id viene en la respuesta del alta)
curl -s -b cookies.txt -X PUT -H 'X-Requested-With: curl' -H 'Content-Type: application/json' \
  -d '{"upcCode":"999999999990","upcDescription":"Descripción nueva","categoryCode":"LAC","subCategoryCode":"LAC-YOG"}' \
  http://localhost:3000/products/<id>

# Eliminar el producto creado
curl -s -b cookies.txt -X DELETE -H 'X-Requested-With: curl' -w '%{http_code}\n' http://localhost:3000/products/<id>
```

### Diferencias con el enunciado

| El enunciado pide | Qué se hizo | Por qué |
|---|---|---|
| Eliminar con `GET /products/:id/delete` | `DELETE /products/:id`; el `GET` no existe (D-04) | Un `GET` no debe tener efectos: un enlace o un rastreador podría borrar datos |
| Editar con `PUT` o `PATCH` | Solo `PUT` con los cuatro campos (D-46) | Un único contrato, sin modificaciones parciales ambiguas |
| Aceptar en el cuerpo fechas y autores | Se rechazan con 400; los fija el servidor (D-09, D-45) | El cliente no puede falsificar quién ni cuándo |
| Listado como arreglo | Listado paginado con total (D-42) | Escala con el catálogo y evita descargarlo entero para revisar un UPC |
| `Id` de origen en todo producto | `sourceId` es nulo en los productos creados en la aplicación (D-44) | Solo los cargados del CSV tienen Id de origen; la clave real es `id` |

### Límites conocidos

- Las pantallas se verificaron con pruebas de componentes (jsdom) y con la API real por `curl`; el recorrido en un navegador real queda como paso manual.
- La búsqueda es por coincidencia de texto (`ILIKE`), sin índice: suficiente para este volumen, no para millones de filas.
- El avance entre páginas actualiza la dirección sin añadir pasos al historial: el botón «Atrás» del navegador sale del listado en lugar de volver a la página anterior (D-48).
- Si dos administradores editan a la vez el mismo producto, gana la última escritura; no hay control de versiones.

## Roles y permisos

El sistema tiene dos roles. El permiso se aplica en la API; la interfaz solo evita ofrecer lo que la API rechazaría.

| Acción | `admin` | `manager` | Sin sesión |
|---|---|---|---|
| Listar y ver el detalle de productos | Sí | Sí | 401 |
| Listar categorías y subcategorías | Sí | Sí | 401 |
| Crear, editar y eliminar productos (con `X-Requested-With`) | Sí | 403 | 401 |

Los dos roles reciben exactamente las mismas respuestas de consulta. `PATCH /products/:id` y `GET /products/:id/delete` no existen: dan 404 a cualquiera, de modo que ningún rol tiene otra vía de escritura (D-04, D-46).

| Pantalla | `admin` | `manager` | Sin sesión |
|---|---|---|---|
| `/products` | Listado con «Nuevo producto», «Editar» y «Eliminar» | Listado y enlace «Ver»; sin botones de escritura | Login |
| `/products/:id` | Detalle con «Editar» y «Eliminar» | Detalle; solo «Volver al listado» | Login |
| `/products/new` y `/products/:id/edit` | Formulario | Se le lleva al listado | Login |

Qué garantiza el servidor, con independencia de la interfaz:

- **Orden de comprobaciones:** primero la cabecera `X-Requested-With` de las peticiones que modifican datos (403, también sin sesión), luego la sesión (401), luego el rol (403) y al final la validación (400). Un manager recibe 403 aunque el cuerpo sea inválido.
- **El rol sale de la base de datos**, no del token (D-36). Un token firmado que declare `role: admin` para un manager sigue recibiendo 403; ascender o degradar a un usuario se aplica a su token vigente; si una petición trae a la vez cookie y `Authorization`, vale la cabecera; desactivarlo da 401 de inmediato.
- **Cookie o `Authorization: Bearer`:** el 403 es el mismo con cualquiera de las dos formas de presentar el token.

```bash
# Iniciar sesión como manager, quedándose con el token de la respuesta
TOKEN=$(curl -s -c manager.txt -H 'X-Requested-With: curl' -H 'Content-Type: application/json' \
  -d '{"username":"manager@prueba.local","password":"Manager123!"}' \
  http://localhost:3000/auth/login | sed -n 's/.*"accessToken":"\([^"]*\)".*/\1/p')

# Consultar: 200
curl -s -o /dev/null -w '%{http_code}\n' -b manager.txt 'http://localhost:3000/products?pageSize=1'

# Escribir con la cookie: 403
curl -s -b manager.txt -H 'X-Requested-With: curl' -H 'Content-Type: application/json' -w '\n%{http_code}\n' \
  -d '{"upcCode":"999999999990","upcDescription":"Prueba","categoryCode":"LAC","subCategoryCode":"LAC-LEC"}' \
  http://localhost:3000/products

# Eliminar con el token en la cabecera: 403
curl -s -X DELETE -H "Authorization: Bearer $TOKEN" -H 'X-Requested-With: curl' -w '\n%{http_code}\n' \
  http://localhost:3000/products/1
```

La matriz completa está automatizada en `api/test/permissions.e2e-spec.ts` (cada ruta, cada identidad y cada forma de token, comprobando que el catálogo no cambia tras un rechazo) y en `web/tests/role-screens.spec.tsx` (cada pantalla con cada rol). Se ejecutan con `npm run test:e2e` en `api/` y `npm test` en `web/`.

## Salud de la API

`GET /health` informa si la API atiende y si la base de datos responde. No pide sesión, para que lo use un healthcheck, un balanceador o soporte.

| Situación | Código | Cuerpo |
|---|---|---|
| API y base de datos en funcionamiento | 200 | `{"status":"ok","database":"up"}` |
| La base no responde, o tarda más de 2 segundos | 503 | `{"status":"error","database":"down"}` |

También responde a `HEAD` (mismo código, sin cuerpo); cualquier otro método da 404. `healthy` significa que la base responde, no que el esquema esté migrado: por eso las migraciones se ejecutan antes de levantar el servicio.

El cuerpo nunca incluye versiones, nombres de base ni mensajes del motor, tampoco fuera de producción: la ruta es pública. El motivo del fallo queda en el registro del servidor, junto con el identificador de la petición (`X-Request-Id`).

```bash
# Con la API en marcha (npm run start:dev en api/)
curl -s -w ' [%{http_code}]\n' http://localhost:3000/health
```

### La API en Docker (opcional)

El servicio `api` de `docker-compose.yml` está en el perfil `app`, así que `docker compose up -d` sigue levantando solo la base. Usa `/health` como healthcheck: pasa a `healthy` cuando la base responde y a `unhealthy` si deja de hacerlo.

```bash
# Con la base levantada, migrada y cargada (ver «Puesta en marcha»):
# construir, levantar y esperar a que el servicio esté healthy
docker compose --profile app up -d --build --wait api

# Estado del servicio y de su healthcheck
docker compose --profile app ps

# Detenerlo
docker compose --profile app stop api
```

La API del contenedor y la que se ejecuta con `npm` en el equipo usan el mismo puerto (`API_PORT`); no se levantan a la vez, o se cambia el puerto en `.env`. El contenedor usa `NODE_ENV=production`, de modo que los errores inesperados no muestran detalle técnico, y se detiene en un par de segundos porque un proceso `init` reenvía la señal de parada a la API.

## Documentación de la API (Swagger)

La API se describe con OpenAPI y se puede explorar y probar desde el navegador, sin herramientas externas.

| Dirección (API en `localhost:3000`) | Qué es |
|---|---|
| `http://localhost:3000/docs` | Interfaz interactiva de Swagger |
| `http://localhost:3000/docs-json` | El documento OpenAPI 3 en JSON, para importarlo en Postman o generar clientes |

Cómo probarla:

1. Levantar la API (`cd api && npm run start:dev`) y abrir `http://localhost:3000/docs`.
2. Abrir `POST /auth/login`, pulsar **Try it out** y **Execute** con el ejemplo (`admin@prueba.local`). La sesión queda en la cookie `access_token` del navegador y las demás operaciones ya la usan; con `manager@prueba.local` se comprueba que las escrituras responden 403.
3. Como alternativa, copiar el `accessToken` de la respuesta y pegarlo en **Authorize**, en el esquema `bearer`.

La interfaz añade sola la cabecera `X-Requested-With` a las operaciones que modifican datos (la defensa CSRF de la API la exige) y, mientras la documentación está publicada, la API acepta el origen desde el que se sirve (`http://localhost:3000`), además del de la web, y cada operación indica si es pública, si necesita sesión o el rol `admin`, y qué errores puede devolver.

La documentación se publica solo con `NODE_ENV=development` o `NODE_ENV=test` (el valor del `.env` de desarrollo): con cualquier otro valor, o sin él, `/docs` y `/docs-json` responden 404. Es el mismo criterio que el detalle de los errores, y evita publicar sin sesión el mapa completo de la API. Por eso el contenedor del perfil `app`, que usa `NODE_ENV=production`, no la expone.

El documento se genera del propio código y las pruebas de integración lo validan: es OpenAPI válido, cada ruta registrada está documentada, la seguridad y el rol exigido de cada operación son los reales, los modelos coinciden con las respuestas reales y no contiene secretos.

## Pruebas y calidad

Desde `api/`:

| Comando | Qué hace |
|---|---|
| `npm test` | Pruebas unitarias (Jest) |
| `npm run test:e2e` | Pruebas de integración contra PostgreSQL, en una base temporal; requieren la base levantada |
| `npm run lint:check` | Revisa el estilo con ESLint y Prettier sin modificar archivos |
| `npm run typecheck` | Comprueba los tipos de TypeScript |
| `npm run build` | Compila la API |

Desde `web/` están `npm run lint:check`, `npm run typecheck`, `npm test` (pruebas del cliente HTTP, la sesión y las pantallas de productos con una API simulada) y `npm run build`.

Para ejecutar lint, tipos, pruebas y la validación de las especificaciones antes de cada commit, se activa el hook versionado una sola vez: `git config core.hooksPath .githooks` (ver `.githooks/README.md`).

## Historias de usuario y trazabilidad

Cada historia se trabajó en su propia rama, con una especificación de OpenSpec (`openspec/changes/<cambio>/`), commits pequeños con los trailers `Change`, `Spec` y `Decision`, y una unión a `main` con `merge --no-ff`: `git log --first-parent main` muestra una línea por historia. Cada una tiene su informe de verificación en `ia/verificaciones/`, que recorre sus escenarios uno por uno con la evidencia.

| Historia | Especificación | Rama | Pruebas principales | Verificación |
|---|---|---|---|---|
| HU-01 Catálogo y carga inicial | `catalogo`, `carga-inicial` | `change/HU-01-catalogo-y-carga` | `api/src/import/**`, `api/test/catalog.e2e-spec.ts`, `api/test/import.e2e-spec.ts` | `ia/verificaciones/HU-01.md` |
| HU-03 Autenticación | `autenticacion`, `sesion-web` | `change/HU-03-autenticacion` | `api/test/auth.e2e-spec.ts`, `api/src/auth/**`, `web/tests/session-flow.spec.tsx` | `ia/verificaciones/HU-03.md` |
| HU-02 CRUD de productos | `productos-api`, `productos-web` | `change/HU-02-crud-productos` | `api/test/products.e2e-spec.ts`, `api/src/products/**`, `web/tests/product-*.spec.tsx` | `ia/verificaciones/HU-02.md` |
| HU-04 Vista del rol manager | `permisos-por-rol` | `change/HU-04-vista-manager` | `api/test/permissions.e2e-spec.ts`, `web/tests/role-screens.spec.tsx` | `ia/verificaciones/HU-04.md` |
| HU-E2 Monitoreo de salud | `salud-de-la-api` | `change/HU-E2-salud` | `api/test/health.e2e-spec.ts`, `api/src/health/**` | `ia/verificaciones/HU-E2.md` |
| Documentación Swagger (adicional) | `documentacion-api` | `change/docs-swagger` | `api/test/docs.e2e-spec.ts`, `api/test/docs-contract.e2e-spec.ts` | `ia/verificaciones/swagger.md` |

### Extras

- **HU-E1 · Pruebas automatizadas con Jest.** Se ejecutan con un comando por aplicación (`npm test` y `npm run test:e2e` en `api/`, `npm test` en `web/`; ver [Pruebas y calidad](#pruebas-y-calidad)) y cubren lo que pide la historia: campos obligatorios (`api/src/products/dto/dto.spec.ts` y `products.e2e-spec.ts`), UPC único (409 en `products.e2e-spec.ts` y restricción en `catalog.e2e-spec.ts`), login (`auth.e2e-spec.ts`) y permisos por rol (`permissions.e2e-spec.ts`). Se escribieron junto con cada historia, y se comprobó con mutaciones (romper el código a propósito) que las pruebas detectan fallos reales.
- **HU-E2 · Salud.** Ver [Salud de la API](#salud-de-la-api).
- **HU-E3 · Selección dependiente Categoría → Subcategoría.** Llegó con el formulario de productos (HU-02): al cambiar la categoría se recargan las subcategorías (`GET /categories/:code/subcategories`) y se limpia la selección anterior. Lo prueba `web/tests/product-form.spec.tsx` («offers only the subcategories of the chosen category and clears the previous choice»); el filtro del listado se comporta igual.

## Supuestos y desviaciones del enunciado

El enunciado se siguió al pie de la letra salvo donde chocaba con la seguridad o con la integridad de los datos. Cada punto tiene su decisión razonada en `ia/decisiones.md`:

| Tema | Qué se hizo | Decisión |
|---|---|---|
| Secreto del JWT | La API firma y valida con su propio secreto de `.env`; el encabezado `X-Jwt-Secret` del enunciado se ignora | D-01 |
| Login y borrado por `GET` | No existen: el login es solo `POST /auth/login` y el borrado solo `DELETE /products/:id`, porque una operación con efectos no debe poder dispararse con un enlace | D-03, D-04 |
| Almacén de la sesión | Cookie `HttpOnly`, no `localStorage`; el token también se acepta como `Authorization: Bearer` para curl y Postman, y la respuesta del login lo incluye para ese uso | D-02, D-05, D-32 |
| Filas dudosas del CSV | No se pierden ni se adivinan: cada fila queda en `import_rows` con su estado, y las 11 inválidas (UPC mal formado, descripción vacía, columnas de más, fechas imposibles…) quedan rechazadas con su motivo; de 120 filas, 107 se cargan y 2 son duplicadas | D-11, D-12, D-19, D-21 |
| UPC | Texto de 12 dígitos con `CHECK` en la base de datos, único; nunca se corrige un UPC mal formado | D-08, D-21 |
| Autor y fechas | Los fija el servidor con el usuario de la sesión; se rechazan si el cliente los envía | D-09, D-45, D-46 |
| Errores | Detalle técnico solo con `NODE_ENV` `development` o `test`; en cualquier otro caso, un mensaje genérico y un `requestId` para rastrear | D-10, D-47 |
| Contraseñas de ejemplo | Las del enunciado, guardadas como hash y declaradas como solo para desarrollo | D-07 |
| `.env` en el repositorio | Se versiona con valores solo de desarrollo para que todo arranque sin configurar nada; en producción se reemplaza | D-18 |
| Cambios de OpenSpec | No se archivan: quedan en `openspec/changes/` como evidencia del trabajo de cada historia | D-30 |

## Uso de la IA

El trabajo se hizo con Claude Code dirigido por el autor: la IA propuso y ejecutó; el autor aprobó cada propuesta, cada commit y cada unión a `main`. La carpeta `ia/` guarda el rastro completo: `ia/README.md` (modelo de trabajo y tabla de propuestas de la IA aceptadas, modificadas o descartadas), `ia/decisiones.md` (decisiones con su motivo y alternativas), `ia/prompts/`, `ia/planes/` e `ia/verificaciones/`. Antes de unir cada historia se ejecutó una revisión de código (`/code-review high`) y se resolvieron sus hallazgos.

## Estructura

| Ruta | Contenido |
|---|---|
| `api/` | API en NestJS: autenticación, productos y categorías, salud, documentación OpenAPI, entidades, migraciones y la carga inicial (con su `Dockerfile`) |
| `web/` | Aplicación en Next.js: sesión y pantallas de productos |
| `data/` | CSV con el catálogo inicial |
| `docs/` | Lineamientos de código (Clean Code y SOLID) |
| `ia/` | Uso de la IA: decisiones, planes y prompts |
| `openspec/` | Especificaciones y cambios por historia de usuario |
| `.githooks/` | Hook que valida cada commit |
| `docker-compose.yml` | PostgreSQL, y de forma opcional Adminer y la API en un contenedor |
