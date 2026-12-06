# Design

## Context

La API ya tiene un guard global que exige sesión salvo en las rutas `@Public()`, un filtro de errores con `requestId` y el `DataSource` de TypeORM. El compose define `db` con su healthcheck y `adminer` en el perfil `tools`. Motivación y alcance: ver `proposal.md`.

## Goals / Non-Goals

**Goals:**
- Una respuesta de salud fiable, barata y sin fugas de información.
- Que `docker compose` pueda levantar la API con un healthcheck real y marcarla `unhealthy` si la base cae.

**Non-Goals:**
- Un sistema de métricas o un panel de estado.
- Cambiar el modo de arranque documentado ni contenerizar la web.

## Decisions

**1. Salud con dos señales, sin librería.** `GET /health` comprueba que el proceso atiende (si responde, está vivo) y que `SELECT 1` termina a tiempo. No se agrega `@nestjs/terminus`: para una sola dependencia es más código y más superficie que una consulta y un `Promise.race`. Alternativa descartada: `@nestjs/terminus`, razonable cuando haya varias dependencias que comprobar.

**2. 200 y 503, cuerpo mínimo.** Sano: 200 `{ status: "ok", database: "up" }`. Con la base caída o lenta: 503 `{ status: "error", database: "down" }`. Un código distinto de 2xx es lo que entienden los healthchecks de Docker y de los balanceadores. El cuerpo no lleva versión, nombre de base, host ni mensaje de error, tampoco fuera de producción: la ruta no exige sesión y el detalle va al registro con el identificador de la petición.

**3. Tiempo máximo de 2 segundos.** La consulta compite contra un temporizador; si gana el temporizador, la base se declara caída. Sin esto, una base colgada dejaría la petición abierta y el healthcheck dependería del tiempo de espera de Docker. El temporizador se cancela al terminar para no dejar manejadores abiertos.

**4. Servicio `api` en el perfil `app`.** El compose gana un servicio opcional construido con `api/Dockerfile`: etapa de construcción con `npm ci` y `nest build`, y etapa final con solo las dependencias de producción y `dist`. Usa `env_file: .env` y sustituye `POSTGRES_HOST` por `db`. El healthcheck usa `wget` de la propia imagen contra `127.0.0.1`. Al estar en un perfil, `docker compose up -d` sigue levantando solo la base, igual que hoy. Alternativa descartada: servicio siempre activo, porque cambiaría el modo de arranque documentado.

**5. Las migraciones y la carga se ejecutan antes.** El contenedor no migra al arrancar: la salud de la API no debe depender de un paso que muta el esquema. El README ordena: levantar la base, migrar, cargar y luego el perfil `app`.

## Risks / Trade-offs

- **[Un endpoint público de salud puede usarse para sondear]** → responde sin detalles y la consulta es mínima y acotada en tiempo; no hay límite de peticiones adicional, igual que el resto de lecturas de la API.
- **[El contenedor y la API del equipo comparten el puerto 3000]** → el README advierte que no deben ejecutarse a la vez o que se cambie `API_PORT`.
- **[El `.env` del contenedor lleva `NODE_ENV=development`]** → el servicio fija `NODE_ENV=production`, de modo que los errores inesperados no muestran detalle (D-47).
