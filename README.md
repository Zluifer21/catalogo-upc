# Catálogo de productos UPC

Aplicación full-stack para administrar un catálogo de productos identificados por código UPC: API en NestJS, interfaz en Next.js y base de datos PostgreSQL. Este documento cubre lo disponible hasta ahora (la base de datos, el modelo y la carga inicial) y se amplía con cada historia de usuario.

## Requisitos

- Node.js 20.19 o superior (se recomienda la versión 22 LTS) y npm.
- Docker con Docker Compose.
- Puertos libres: 5432 (PostgreSQL) y, si se usa, 8080 (Adminer).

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

No hace falta crear ni editar ningún archivo de configuración: el archivo `.env` está incluido en el repositorio con valores solo de desarrollo (D-18). Si algún puerto está ocupado, se cambia en ese archivo (`POSTGRES_PORT`, `ADMINER_PORT`).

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

## Pruebas y calidad

Desde `api/`:

| Comando | Qué hace |
|---|---|
| `npm test` | Pruebas unitarias (Jest) |
| `npm run test:e2e` | Pruebas de integración contra PostgreSQL, en una base temporal; requieren la base levantada |
| `npm run lint:check` | Revisa el estilo con ESLint y Prettier sin modificar archivos |
| `npm run typecheck` | Comprueba los tipos de TypeScript |
| `npm run build` | Compila la API |

Para ejecutar lint, tipos, pruebas y la validación de las especificaciones antes de cada commit, se activa el hook versionado una sola vez: `git config core.hooksPath .githooks` (ver `.githooks/README.md`).

## Estructura

| Ruta | Contenido |
|---|---|
| `api/` | API en NestJS: entidades, migraciones y la carga inicial |
| `data/` | CSV con el catálogo inicial |
| `docs/` | Lineamientos de código (Clean Code y SOLID) |
| `ia/` | Uso de la IA: decisiones, planes y prompts |
| `openspec/` | Especificaciones y cambios por historia de usuario |
| `.githooks/` | Hook que valida cada commit |
| `docker-compose.yml` | PostgreSQL (y Adminer, opcional) |
