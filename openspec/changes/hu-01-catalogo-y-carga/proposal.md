# Proposal

## Why

Hoy el catálogo vive en un archivo CSV (`productos.csv`). Sin un modelo relacional en PostgreSQL y una carga reproducible, no hay nada que consultar ni gestionar: las historias HU-02 (CRUD), HU-03 (autenticación) y HU-04 (rol manager) dependen de este cimiento. Es la primera historia porque todas las demás se apoyan en ella.

El CSV es la fuente oficial del negocio y no puede perderse ninguna fila, pero contiene filas con problemas (UPC duplicados o mal formados, códigos vacíos, fechas inválidas, columnas de más) que chocan con la regla de UPC único. La carga debe conciliar ambas cosas sin adivinar datos.

## What Changes

- Crear el esqueleto de la API (NestJS + TypeScript) con la conexión a PostgreSQL y migraciones reproducibles (TypeORM).
- Crear el modelo `Category → SubCategory → Product`, con `upc_code` único guardado como `CHAR(12)` y restricciones de integridad en la base de datos.
- Crear la tabla de usuarios con rol (`admin`, `manager`) y contraseñas con hash, para sembrar los dos usuarios iniciales.
- Crear un comando de carga inicial (`npm run seed` en la API) que lee `data/productos.csv`, es idempotente y devuelve un resumen.
- Conservar cada fila del CSV, con su estado y motivo, en una tabla de auditoría de importación (`import_rows`): las filas válidas pasan a `products` y las dudosas quedan en cuarentena con su motivo.
- Incluir `data/productos.csv` en el repositorio, porque la carga lo necesita para ejecutarse.
- Documentar el comando de carga en el README (secciones mínimas; el README completo llega al final).

## Capabilities

### New Capabilities
- `catalogo`: estructura del catálogo (categorías, subcategorías y productos), sus relaciones y reglas de integridad (UPC único de 12 dígitos, la subcategoría pertenece a una sola categoría).
- `carga-inicial`: carga del CSV a la base de datos de forma idempotente, con normalización de lo seguro, cuarentena de filas dudosas, resumen del resultado y creación de los usuarios iniciales.

### Modified Capabilities

Ninguna: no existen especificaciones previas.

## Impact

- **Código nuevo:** carpeta `api/` (NestJS), migraciones, entidades, módulo de importación y comando CLI.
- **Datos:** `data/productos.csv` pasa al repositorio; se crean las tablas `categories`, `subcategories`, `products`, `users`, `import_runs` e `import_rows`.
- **Dependencias:** NestJS, TypeORM, driver de PostgreSQL, librería de CSV y librería de hash de contraseñas.
- **Infraestructura:** usa el `docker-compose.yml` y el `.env` ya versionados; no los modifica.
- **Decisiones relacionadas:** D-07 (contraseñas con hash), D-08 (UPC como `CHAR(12)`), D-11 y D-12 (carga y cuarentena), D-18 (`.env`).
- **Fuera de alcance:** autenticación y endpoints (HU-03), CRUD (HU-02) y la interfaz web.
