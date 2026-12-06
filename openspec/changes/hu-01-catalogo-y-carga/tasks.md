# Tasks

## 1. Esqueleto de la API

- [x] 1.1 Crear la aplicación NestJS en `api/` con TypeScript y npm; verificar que `npm run build` y `npm test` terminan sin errores
- [x] 1.2 Agregar dependencias (`@nestjs/config`, `@nestjs/typeorm`, `typeorm`, `pg`, `csv-parse`, `bcryptjs`); verificar que `npm install` en limpio funciona sin compilación nativa
- [x] 1.3 Configurar la lectura de `../.env` y la conexión a PostgreSQL a partir de las variables `POSTGRES_*`, con `synchronize` desactivado; verificar que la aplicación se conecta con la base levantada por Docker y falla con mensaje claro si no está disponible

## 2. Modelo de datos y migraciones

- [x] 2.1 Crear las entidades de categorías, subcategorías, productos, usuarios, `import_runs` e `import_rows`; verificar que `npm run build` compila
- [x] 2.2 Escribir la migración con claves foráneas, `UNIQUE` y el `CHECK` del UPC (`^[0-9]{12}$`) y exponer `npm run migration:run`; verificar con `psql \dt` que las tablas existen sobre una base vacía y que una segunda ejecución no cambia nada
- [x] 2.3 Probar las restricciones directamente en la base de datos con consultas de ejemplo; verificar que se rechazan un UPC de 11 dígitos, un UPC repetido, una subcategoría sin categoría y un producto con subcategoría inexistente, y que se conserva `010433218194`

## 3. Reglas de importación

- [x] 3.1 Implementar `normalizeRow` (espacios y mayúsculas en códigos) con pruebas Jest de los dos escenarios de normalización del spec
- [x] 3.2 Implementar `validateRow` (columnas, `Id`, descripción, UPC, códigos, pertenencia por prefijo, autores, fechas reales ISO UTC, `UpdatedDate` ≥ `DateAdded` y longitudes del modelo) con pruebas Jest de cada escenario de rechazo del spec: UPC `4.24E+11`, UPC con letra, UPC de 11 dígitos, categoría vacía, subcategoría vacía, `BEB` con `LAC-LEC`, `2026-02-30`, `15/03/2026 10:00`, fecha de modificación anterior, descripción vacía, fila con columnas de más y valor que no cabe en el modelo (descripción de más de 200 caracteres)
- [x] 3.3 Implementar la deduplicación por UPC (primera fila gana, mismo `Id` con otro UPC se carga) con pruebas Jest de los dos escenarios de duplicados
- [x] 3.4 Ejecutar las reglas sobre `data/productos.csv` en una prueba y verificar el resultado esperado: 120 filas, 107 cargables, 2 duplicadas y 11 rechazadas

## 4. Carga y comando `seed`

- [x] 4.1 Implementar la lectura del CSV tolerante (BOM, número de línea, columnas variables y comprobación del encabezado); verificar que la fila con columnas de más llega a la validación sin abortar la carga
- [x] 4.2 Implementar el servicio de importación en una transacción: `import_runs`, `import_rows` y altas con `ON CONFLICT DO NOTHING` de categorías, subcategorías y productos; verificar sobre una base vacía que quedan 5 categorías, 17 subcategorías, 107 productos y 120 registros de importación
- [x] 4.3 Crear los usuarios `admin` y `manager` con `bcryptjs`, leyendo `SEED_*` del `.env` y agregando esas variables al `.env`; verificar con `psql` que existen con su rol y que la contraseña guardada es un hash
- [x] 4.4 Implementar el comando `npm run seed` con resumen, lista de filas rechazadas o duplicadas con su motivo y códigos de salida; verificar que sobre una base vacía imprime 120 leídas, 107 cargadas, 2 duplicadas y 11 rechazadas
- [x] 4.5 Verificar la idempotencia: una segunda ejecución no crea nada y marca las filas como ya existentes, y un producto editado a mano conserva sus valores
- [x] 4.6 Verificar los fallos: con `IMPORT_CSV_PATH` apuntando a un archivo inexistente el comando termina con error, mensaje claro y la base sin cambios

## 5. Datos y documentación

- [x] 5.1 Incluir `data/productos.csv` en el repositorio; verificar que el comando lo encuentra con la ruta por defecto
- [x] 5.2 Documentar en el README el arranque de la base, las migraciones y el comando de carga con sus credenciales de ejemplo; verificar que los comandos documentados funcionan tal como están escritos desde cero (`docker compose down -v`, `up`, migrar y cargar)
- [x] 5.3 Registrar en `ia/decisiones.md` las decisiones nuevas del diseño (pertenencia por prefijo, productos existentes no se sobrescriben, `bcryptjs` y CSV versionado) y actualizar `ia/README.md` y el plan; verificar que cada decisión tiene su ID y motivo

## 6. Cierre de la historia

- [x] 6.1 Ejecutar `/code-review high` sobre la rama, resolver los hallazgos pertinentes y anotar con su motivo los que se descartan
- [x] 6.2 Ejecutar `openspec validate --strict`, `npm run build` y `npm test` y verificar que todo pasa
- [x] 6.3 Recorrer los escenarios de los dos specs contra el comportamiento real y verificar que cada uno se cumple o queda anotada la diferencia

## Workflow follow-up

- Unir la rama `change/HU-01-catalogo-y-carga` a `main` con `merge --no-ff` tras la revisión del orquestador.
- Archivar el cambio con OpenSpec y verificar que los specs pasan a `openspec/specs/`.
