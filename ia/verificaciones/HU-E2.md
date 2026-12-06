# Verificación de HU-E2: monitoreo de salud

Recorrido de cada escenario de la especificación `salud-de-la-api` (13) contra el comportamiento real, y de los dos criterios de aceptación de HU-E2. Para cada uno se indica la evidencia: una prueba automática o una comprobación manual con contenedores.

Las pruebas se ejecutan desde `api/` (`npm test` y `npm run test:e2e`). Las de integración usan PostgreSQL real en una base temporal; las comprobaciones de Docker se hicieron con la base de desarrollo y el perfil `app` del compose.

## Resultado

Los 13 escenarios se cumplen y los dos criterios de HU-E2 quedan cubiertos. Puertas de calidad al cierre: `openspec validate --strict`, `docker compose config`, lint, tipos y build de la API y de la web sin errores; 321 pruebas unitarias y 227 de integración en la API; 130 pruebas de componentes en la web.

Matiz: `healthy` significa que la base responde, no que el esquema esté migrado. Es deliberado (D-55): las migraciones se ejecutan antes de levantar el servicio, como ordena el README.

## Revisión (`/code-review high`)

Sin fallos funcionales definitivos y cinco observaciones menores, todas resueltas: el contenedor ahora termina enseguida (proceso `init` y `enableShutdownHooks`; la parada pasó a 0,3 segundos), una base colgada ya no apila consultas de salud en el pool (una sola consulta pendiente a la vez, con prueba y mutación), `HEAD` queda aceptado a propósito y documentado, el límite de tiempo se prueba ahora de forma estricta (1999 ms pendiente, 2000 ms caída), y se documenta que `healthy` no comprueba las migraciones. Además se puso al día `PLAN.md`, que se había quedado detrás de la copia del repositorio.

## Criterios de aceptación de HU-E2

| Criterio | Evidencia |
|---|---|
| `/health` reporta el estado de la API y de la conexión a la base de datos | Integración: 200 `{"status":"ok","database":"up"}` con la base en marcha y 503 `{"status":"error","database":"down"}` con la conexión cerrada |
| Se usa como healthcheck en docker-compose | Manual con contenedores: el servicio `api` del perfil `app` llega a `healthy`, pasa a `unhealthy` con la base detenida y se recupera al reiniciarla |

## Capacidad `salud-de-la-api`

| Escenario | Evidencia |
|---|---|
| Todo sano | Integración: 200 con el cuerpo exacto; manual: `curl http://localhost:3000/health` con la API en el contenedor |
| Sin sesión | Integración: igual respuesta sin credenciales, con un Bearer inválido y con una cookie inválida; mutación: ruta con sesión obligatoria falla 5 pruebas |
| Solo lectura | Integración: `POST`, `PUT`, `PATCH` y `DELETE` dan 404; `HEAD` da 200 sin cuerpo |
| Conexión perdida | Integración: 503 con `{"status":"error","database":"down"}` tras cerrar la conexión; mutación: responder 200 con la base caída falla 2 pruebas |
| Base lenta | Unitaria con reloj simulado: pendiente a 1999 ms y caída a 2000 ms; mutación: sin tope falla una prueba y con un tope de 1 segundo falla otra |
| Consultas acumuladas | Unitarias: dos comprobaciones sobre una base colgada ejecutan una sola consulta, las simultáneas comparten una, y se pregunta de nuevo cuando la anterior termina; mutaciones: una consulta nueva por cada comprobación y una consulta pendiente que nunca se libera fallan 2 pruebas cada una |
| Recuperación | Integración: 200 tras reconectar; unitaria: una consulta lenta que por fin responde deja la siguiente comprobación sana; manual: el servicio vuelve a `healthy` al reiniciar la base |
| Respuesta mínima | Integración: el cuerpo solo tiene `status` y `database`, sin ninguna pista del motor; mutación: incluir el motivo falla una prueba |
| El motivo queda en el registro | Integración: el aviso lleva el `requestId` del cliente y el motivo, y la respuesta no los contiene; manual: el registro del contenedor muestra el motivo con la base detenida |
| Servicio sano | Manual: `docker compose --profile app up -d --build --wait api` deja el servicio `healthy` y `/health` responde 200 |
| Parada limpia | Manual: `docker compose --profile app stop api` tarda 0,3 segundos |
| Base detenida | Manual: con `docker compose stop db` el servicio pasa a `unhealthy` y `/health` responde 503 |
| Arranque sin perfil | Manual: `docker compose up -d` solo levanta `db`; `docker compose config --services` lo confirma |
