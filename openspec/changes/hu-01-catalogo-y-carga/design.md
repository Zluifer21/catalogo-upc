# Design

## Context

No existe código todavía: este cambio crea la API desde cero. La base de datos ya está disponible con `docker-compose.yml` y las variables de conexión viven en el `.env` versionado (D-18). El CSV tiene 120 filas de datos, de las cuales 107 son cargables, 2 duplicadas y 11 inválidas (verificado sobre el archivo real). Motivación y alcance: ver `proposal.md`.

## Goals / Non-Goals

**Goals:**
- Un modelo relacional con integridad garantizada por la base de datos, no solo por la aplicación.
- Reglas de importación aisladas en funciones puras, fáciles de probar con Jest.
- Carga atómica, idempotente y trazable fila por fila.

**Non-Goals:**
- Endpoints HTTP, autenticación y guards (HU-03) y CRUD (HU-02). Aquí solo se crea el esqueleto de la API y el comando de carga.
- Nombres descriptivos de categorías y subcategorías: el CSV solo trae códigos.
- Un endpoint de carga (`POST /load`): la carga es un comando local (D-11).

## Decisions

**1. API independiente en `api/`, con npm.** El repositorio tendrá `api/` y, más adelante, `web/`. Sin workspaces: cada app gestiona sus dependencias, lo que simplifica los comandos del README. Alternativa descartada: monorepo con workspaces, por complejidad innecesaria para dos apps.

**2. TypeORM con migraciones escritas a mano, `synchronize` desactivado.** La API usa NestJS 11 en CommonJS, así que se emplean `@nestjs/config` 4 y `@nestjs/typeorm` 11; las versiones 12 son solo ESM y no cargan desde `require` en Node 20 (D-28). Las migraciones son SQL explícito y revisable, y es donde viven los `CHECK` y las claves foráneas. El esquema nunca cambia solo al arrancar. Alternativa descartada: Prisma, porque obliga a un paso de generación extra y su soporte de `CHECK` es limitado.

**3. Configuración desde el `.env` raíz.** La API lee `../.env` con `@nestjs/config` y arma la conexión con las variables `POSTGRES_*` (`POSTGRES_HOST` por defecto `localhost`). No hay `DATABASE_URL`, para no duplicar la contraseña.

**4. Modelo de datos.** Tablas en `snake_case` y plural:
- `categories(code PK)` y `subcategories(code PK, category_code FK)`. En el diagrama del enunciado el paréntesis `(nombre)` califica al `code`: el código es el identificador y a la vez el nombre, no un campo aparte.
- `products(id PK, source_id, upc_code CHAR(12) UNIQUE CHECK ~ '^[0-9]{12}$', upc_description, subcategory_code FK, date_added, updated_date, added_by, modified_by)` con fechas `timestamptz`. `source_id` no es único porque el CSV repite Ids (D-08).
- `users(id uuid PK, email UNIQUE, password_hash, role, is_active)`, con `role` limitado a `admin` y `manager`.
- `import_runs(id, started_at, finished_at, summary jsonb)` e `import_rows(id, run_id FK, line_number, raw jsonb, status, reasons text[], product_id)` con `status` en `loaded`, `normalized`, `rejected`, `duplicate` y `existing`.

`added_by` y `modified_by` son texto (`NOT NULL`), sin clave foránea a `users`: los autores del CSV no son usuarios de la aplicación y el enunciado los define como texto. Cuando el CRUD (HU-02) fije el autor desde la sesión, guardará el identificador del usuario como texto, y el historial sobrevive aunque el usuario se desactive o elimine (D-26). Alternativa descartada: clave foránea a `users`, porque obligaría a crear usuarios ficticios para cada autor del CSV.

Los productos no guardan la categoría: se obtiene por la subcategoría. Alternativa descartada: guardar `category_code` en el producto, porque duplica el dato y permite inconsistencias.

**5. Relación subcategoría → categoría por convención del código.** El CSV no trae una tabla de relación. Una subcategoría pertenece a la categoría cuyo código es el prefijo de su propio código (`LAC-LEC` → `LAC`). Una fila es válida solo si cumple esa convención. Se verificó sobre las 120 filas: la única violación es la de `BEB` con `LAC-LEC`. El código de una categoría no puede contener guion: así la parte anterior al primer guion identifica siempre a la categoría, y un mismo código de subcategoría no puede colgar de dos categorías (por ejemplo `A-B-1` bajo `A` y bajo `A-B`). Alternativa descartada: inferir la categoría por mayoría de filas, porque es más compleja y puede aprobar datos incorrectos.

**6. Reglas de importación como funciones puras.** Un módulo `import-rules` con `normalizeRow` (espacios y mayúsculas) y `validateRow` (columnas, descripción, UPC, códigos, pertenencia, fechas, autores) que no toca la base de datos. Devuelven estado y motivos. Un servicio aparte aplica la deduplicación y persiste. No son validaciones de formulario: reciben una fila posicional con un número variable de columnas, comparan campos entre sí, acumulan todos los motivos y devuelven datos que se guardan en `import_rows`, no una excepción que se traduzca en un error 400. Las validaciones de entrada de la API (HU-02) usarán DTO con `ValidationPipe`. Esto permite cubrir cada escenario del spec con una prueba unitaria sin levantar NestJS. La configuración de los usuarios iniciales se lee antes de abrir la transacción, para fallar sin tocar la base de datos.

**7. Lectura del CSV tolerante.** `csv-parse` con `relax_column_count` y `bom`, para que una fila con columnas de más llegue a la validación y quede en cuarentena en lugar de abortar toda la carga. Se conserva el número de línea del archivo (la cabecera es la línea 1), también cuando un campo entre comillas ocupa varias líneas. Una comilla dentro de un campo sin comillas (una pulgada, por ejemplo) se conserva como texto; unas comillas que nunca se cierran sí hacen fallar el archivo completo, porque el resto ya no se puede separar en filas. Los números de línea se calculan sobre el texto, con CRLF contado como un solo salto. Una fila con un carácter nulo se rechaza, porque PostgreSQL no puede guardarlo, y su contenido original se guarda con el carácter escrito como texto. Antes de procesar filas se comprueba que el encabezado coincida con las nueve columnas esperadas: un archivo equivocado falla con un mensaje claro en lugar de rechazar todas sus filas.

**8. Carga atómica en una transacción.** Todo, incluidos `import_runs` e `import_rows`, se ejecuta en una sola transacción; si algo falla, no queda nada. Las filas rechazadas no abortan: son un resultado esperado. Alternativa descartada: commit por fila, porque deja cargas parciales.

**9. Idempotencia sin sobrescribir.** Categorías, subcategorías, productos y usuarios se insertan con `ON CONFLICT DO NOTHING` por su clave natural (código, UPC, correo). Los productos existentes no se actualizan, así se respetan las ediciones hechas luego desde el CRUD (HU-02). En una segunda ejecución las filas ya cargadas quedan con estado `existing`. Alternativa descartada: actualizar con los valores del CSV, porque pisaría cambios legítimos.

**10. Contraseñas con `bcryptjs`.** Implementación en JavaScript puro, sin compilación nativa, para que el evaluador instale sin `node-gyp` (D-07). Costo 10. Las credenciales iniciales se leen de `SEED_ADMIN_*` y `SEED_MANAGER_*` en el `.env`, son valores de desarrollo y no van escritas en el código. Alternativa descartada: `argon2`, por su dependencia nativa.

**11. Comando de carga.** `npm run seed` arranca la aplicación NestJS sin servidor HTTP (contexto de aplicación), ejecuta la importación, imprime el resumen y termina con código 0, o distinto de 0 si falta el CSV o no hay base de datos. El CSV se lee de `IMPORT_CSV_PATH` (por defecto `data/productos.csv`); una ruta relativa se resuelve desde la raíz del repositorio, así el comando funciona igual sin importar desde qué carpeta se ejecute. Las pruebas de integración usan una base de datos temporal y se ejecutan con `npm run test:e2e` (D-29). Las migraciones se ejecutan aparte con `npm run migration:run`.

**12. El CSV se versiona en `data/productos.csv`.** La carga lo necesita para ejecutarse y el evaluador debe poder reproducirla sin pasos manuales.

## Risks / Trade-offs

- **[Las contraseñas de ejemplo son públicas]** → son valores solo para desarrollo, documentados en el README (D-07, D-18).
- **[La convención de prefijo puede no cumplirse en datos futuros]** → queda documentada y cubierta por pruebas; una fila que no la cumple va a cuarentena y no se carga mal.
- **[`import_rows` crece con cada ejecución]** → es un registro de auditoría pequeño (120 filas por ejecución) y conserva el historial de cargas.
- **[Un UPC mal formado no se corrige]** → el único UPC de 11 dígitos (Id 103) pertenece a un producto distinto del que tendría el UPC completado con un cero (Id 102), así que rellenarlo sería adivinar. Se rechaza y queda en cuarentena para que lo revise una persona.
- **[`source_id` repetido en el CSV]** → se acepta como dato de origen sin unicidad; no se usa como clave.
