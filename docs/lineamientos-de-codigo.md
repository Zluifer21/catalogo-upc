# Lineamientos de código

Guía de calidad para el código de la API y del Front. Se apoya en Clean Code y en los principios SOLID, y cada punto indica cómo se aplica en este proyecto. Se verifica con lint, tipos y pruebas en cada commit (hook `pre-commit`, D-25) y con una revisión de código antes de unir cada historia (D-27).

La convención de idioma sigue vigente: en inglés solo el código (identificadores y comentarios del código fuente); todo lo demás, en español.

## Clean Code

| Lineamiento | Cómo se aplica aquí | Ejemplo |
|---|---|---|
| Nombres que revelan la intención | Verbos para funciones, sustantivos para tipos, sin abreviaturas | `normalizeRow`, `validateRow`, `deduplicateRows` |
| Funciones pequeñas con una sola tarea | Una función orquesta y cada paso vive en la suya | `evaluateRows` encadena normalizar, validar y deduplicar |
| Sin valores mágicos | Posiciones, límites y mensajes tienen nombre | `COLUMN`, `MAX_LENGTH`, `REASONS` |
| Los comentarios explican el porqué | No se repite lo que el código ya dice; se documenta la razón de una regla | El comentario de la pertenencia por prefijo en `validate-row.ts` |
| Retorno temprano en lugar de anidar | Se descarta primero el caso inválido | `validateRow` devuelve de inmediato si el número de columnas es incorrecto |
| Errores explícitos y accionables | Lo esperado es un dato tipado; lo inesperado, una excepción con mensaje claro en español | `ValidationResult`; `describeStartupError` indica cómo levantar la base |
| Datos inmutables por defecto | Parámetros `readonly` y transformaciones que devuelven valores nuevos | `deduplicateRows` no modifica su entrada |
| No repetirse, sin abstraer antes de tiempo | Se extrae una regla compartida cuando una segunda capa la necesita | El patrón del UPC pasará a un módulo común cuando HU-02 lo reutilice en sus DTO |
| Código muerto fuera | Lo que no se usa se elimina | Se quitaron el controlador y el servicio de ejemplo de NestJS |
| Formato automático | Prettier y ESLint deciden el estilo; no se discute en la revisión | `npm run lint:check` en el hook |
| Las pruebas forman parte del código | Una prueba por escenario del spec, con nombres que describen el comportamiento | `validate-row.spec.ts` |

## Principios SOLID

| Principio | Qué exige | Cómo se aplica aquí |
|---|---|---|
| **S**: responsabilidad única | Un módulo tiene una sola razón para cambiar | Normalizar, validar y deduplicar son funciones separadas; leer el CSV y persistir son responsabilidades de otros servicios |
| **O**: abierto a extensión, cerrado a modificación | Se agrega comportamiento sin reescribir lo que ya funciona | Los cambios de esquema son migraciones nuevas, nunca ediciones de las anteriores; las entidades y migraciones se registran en listas (`ENTITIES`, `MIGRATIONS`). Hoy las reglas de fila caben en una función; si crecen, se separan en reglas por columna |
| **L**: sustitución de Liskov | Un subtipo puede usarse donde se espera su tipo base | Se prefiere composición a herencia; si hay herencia, el subtipo no endurece las precondiciones ni cambia el contrato (por ejemplo, un guard no lanza donde se espera un booleano) |
| **I**: segregación de interfaces | Interfaces pequeñas, pensadas para quien las usa | DTO distintos para crear, editar y listar; `DatabaseEnv` expone solo lo que necesita la conexión |
| **D**: inversión de dependencias | Se depende de abstracciones, no de detalles | Los servicios reciben sus dependencias por inyección de NestJS; las reglas de importación no importan NestJS ni TypeORM; la conexión se construye desde `DatabaseEnv`, no desde `process.env` directamente |

## Dónde va cada validación

| Tipo | Dónde vive | Cómo responde |
|---|---|---|
| Entrada de la API (formularios y cuerpos de petición) | Borde HTTP: DTO con `class-validator` y `ValidationPipe` | Error 400 con el detalle de los campos |
| Reglas de importación de filas del CSV | Funciones puras en `import/rules` | Un resultado con estado y motivos, que se guarda en `import_rows`; no lanza excepciones |
| Integridad de los datos | Base de datos: `CHECK`, `UNIQUE` y claves foráneas | Rechazo del registro; la API lo traduce, por ejemplo a 409 |
| Autorización | Guards de NestJS | 401 o 403 |

Las reglas de importación son funciones puras porque no validan un formulario: reciben una fila posicional con un número variable de columnas, comparan campos entre sí (la subcategoría con la categoría, la modificación con el alta), acumulan todos los motivos y devuelven datos en lugar de una excepción. La base de datos es la última defensa: aunque una validación falle o se omita, las restricciones impiden guardar datos inválidos.

## Convenciones de NestJS

- Un módulo por capacidad (`catalog`, `users`, `import` y, más adelante, `auth`), con la lógica en servicios y los controladores limitados a lo que es HTTP.
- La configuración se lee desde la capa `config/` y desde los puntos de arranque; el resto del código recibe valores ya validados.
- Las excepciones HTTP (`NotFoundException`, `ConflictException`) se lanzan en la capa HTTP, no en las reglas de dominio.
- El esquema solo cambia mediante migraciones; `synchronize` permanece desactivado.
- Pruebas unitarias para la lógica pura; `Test.createTestingModule` para lo que depende de la inyección de NestJS; pruebas de integración contra PostgreSQL real, en una base temporal, para lo que solo la base puede garantizar (`npm run test:e2e`).
- Las dependencias de NestJS se eligen de la línea que corresponde a la versión instalada y se comprueba su formato de módulo (CommonJS o ESM) antes de adoptarlas (D-28).

## Revisión antes de integrar cada historia

Antes de unir una rama `change/HU-0X-...` a `main`:

1. Ejecutar `/code-review high` sobre la rama.
2. Resolver los hallazgos pertinentes: los defectos reales y los incumplimientos de estos lineamientos.
3. Anotar con su motivo los hallazgos que se descartan.
4. Repetir las puertas de calidad (`openspec validate --strict`, lint, tipos, pruebas) y registrar el resultado en la bitácora del plan.

## Límites

Estos lineamientos son una guía, no un fin. Si aplicar una regla complica el código sin beneficio claro, se decide de forma consciente y se registra en `ia/decisiones.md`.
