# 07 · Exploración de HU-E2 (monitoreo de salud)

- **Herramienta:** Claude Code, con el flujo `explore` de OpenSpec
- **Fase:** planificación, antes de redactar la propuesta de HU-E2

## Contexto

Con las cuatro historias obligatorias en `main`, el orquestador pidió continuar con el extra HU-E2. La IA contrastó sus criterios con el `docker-compose.yml` y la API actuales.

## Prompt

_(Transcrito sin cambios.)_

> si, continua con HU-E2

## Qué hizo la IA

- Leyó los dos criterios de HU-E2: un `/health` con el estado de la API y de la base de datos, y su uso como healthcheck en `docker-compose`.
- Comprobó que el compose solo define la base (con su healthcheck) y Adminer, y que la API corre fuera de Docker: el segundo criterio no se puede cumplir sin un servicio `api`.
- Planteó al orquestador una sola decisión: cómo incorporar ese servicio sin alterar el arranque documentado.

## Hallazgos

| Tema | Hallazgo | Resultado |
|---|---|---|
| Healthcheck en compose | No existe un servicio `api` donde usarlo | Servicio opcional en el perfil `app`, con `Dockerfile` en dos etapas; `up -d` sin perfil no cambia |
| Ruta pública | Un `/health` sin sesión es una superficie de fuga | Cuerpo mínimo (`status` y `database`), sin versiones ni mensajes del motor, también fuera de producción |
| Base colgada | Sin tiempo máximo, la petición quedaría abierta | Consulta con tope de 2 segundos y 503 |
| Dependencia | `@nestjs/terminus` es excesivo para una sola comprobación | Consulta `SELECT 1` y `Promise.race` |

## Qué se decidió

- Servicio `api` opcional con perfil (opción recomendada por la IA y aprobada por el orquestador).
