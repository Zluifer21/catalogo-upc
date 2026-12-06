# Proposal

## Why

HU-E2 (extra) pide un endpoint `/health` que informe el estado de la API y de su conexión a la base de datos, para detectar fallas rápidamente, y que se use como healthcheck en `docker-compose`. Hoy la base ya tiene su healthcheck (`pg_isready`), pero la API corre fuera de Docker y no expone nada que un orquestador, un balanceador o una persona de soporte pueda consultar.

Un endpoint de salud es público por naturaleza (quien lo consulta no tiene sesión) y por eso es también una superficie de fuga: no debe revelar versiones, nombres de base de datos ni mensajes de error del motor.

## What Changes

- Crear `GET /health`, público y sin efectos: responde 200 con `{ status: "ok", database: "up" }` si la API atiende y la base responde a una consulta mínima, y 503 con `{ status: "error", database: "down" }` si no.
- Acotar la consulta a la base con un tiempo máximo, para que una base colgada produzca un 503 y no una petición que nunca termina.
- No revelar en la respuesta ningún detalle técnico, ni siquiera fuera de producción; el motivo del fallo queda en el registro del servidor.
- Agregar `api/Dockerfile` (construcción en dos etapas) y un servicio `api` en el perfil `app` de `docker-compose.yml`, con `depends_on` de la base sana y un healthcheck que consulta `/health`. El arranque de siempre (`npm run start:dev`) no cambia.
- Documentar en el README cómo levantar y comprobar la salud, con y sin Docker.

## Capabilities

### New Capabilities
- `salud-de-la-api`: endpoint de salud de la API y de la base de datos, y su uso como healthcheck del servicio `api` en Docker Compose.

### Modified Capabilities

Ninguna: `autenticacion` sigue siendo un cambio sin archivar (D-30). La ruta de salud se declara `@Public()` y no altera ninguna regla de sesión.

## Impact

- **Código nuevo:** módulo `health` en `api/`, `api/Dockerfile` y `api/.dockerignore`.
- **Infraestructura:** un servicio opcional `api` en el perfil `app` del compose; los servicios `db` y `adminer` no cambian.
- **Dependencias:** ninguna nueva (la consulta usa el `DataSource` de TypeORM).
- **Configuración:** sin variables nuevas; el contenedor reutiliza el `.env` y cambia solo `POSTGRES_HOST` a `db`.
- **Decisiones relacionadas:** D-10 (no exponer detalles internos) y D-18 (`.env` versionado).
- **Fuera de alcance:** un servicio `web` en el compose, métricas, comprobaciones de dependencias distintas de la base y las migraciones al arrancar el contenedor (se ejecutan antes, como documenta el README).
