# Spec Delta

## Purpose

Define el endpoint de salud de la API y de su conexión a la base de datos, y su uso como healthcheck del servicio de la API en Docker Compose.

## ADDED Requirements

### Requirement: Endpoint de salud
El sistema SHALL exponer `GET /health`, sin sesión y sin efectos, que responda 200 con `{ "status": "ok", "database": "up" }` cuando la API atiende y la base de datos responde a una consulta mínima.

#### Scenario: Todo sano
- **WHEN** se consulta `/health` con la API y la base de datos en funcionamiento
- **THEN** la respuesta es 200 con `{ "status": "ok", "database": "up" }`

#### Scenario: Sin sesión
- **WHEN** se consulta `/health` sin cookie ni token, o con un token inválido
- **THEN** la respuesta es la misma y no 401

#### Scenario: Solo lectura
- **WHEN** se llama a `/health` con un método distinto de `GET` o `HEAD`
- **THEN** la respuesta es 404, y `HEAD` responde con el mismo código y sin cuerpo

### Requirement: Base de datos caída
El sistema SHALL responder 503 con `{ "status": "error", "database": "down" }` cuando la base de datos no responde, y SHALL dar por caída la base que no responde en 2 segundos.

#### Scenario: Conexión perdida
- **WHEN** la conexión con la base de datos está cerrada
- **THEN** la respuesta es 503 con `{ "status": "error", "database": "down" }`

#### Scenario: Base lenta
- **WHEN** la consulta no termina antes de 2 segundos
- **THEN** la respuesta es 503 y la petición no queda abierta

#### Scenario: Consultas acumuladas
- **WHEN** la base de datos no contesta y llegan varias comprobaciones seguidas
- **THEN** todas esperan a la misma consulta pendiente y no se encola una nueva por cada una

#### Scenario: Recuperación
- **WHEN** la base de datos vuelve a responder
- **THEN** la siguiente consulta a `/health` responde 200

### Requirement: Sin detalles internos
El sistema SHALL NOT incluir en la respuesta de `/health` versiones, nombres o direcciones de la base de datos, mensajes de error del motor ni trazas, en ningún entorno, y SHALL registrar el motivo del fallo en el servidor con el identificador de la petición.

#### Scenario: Respuesta mínima
- **WHEN** `/health` responde, sano o caído
- **THEN** el cuerpo contiene únicamente `status` y `database`

#### Scenario: El motivo queda en el registro
- **WHEN** la base de datos no responde
- **THEN** el servidor registra el motivo junto con el `requestId` de la petición, y la respuesta no lo contiene

### Requirement: Healthcheck en Docker Compose
El sistema SHALL ofrecer en `docker-compose.yml` un servicio `api`, en el perfil `app`, que se construya con `api/Dockerfile`, espere a la base sana y use `/health` como healthcheck, sin alterar lo que levanta `docker compose up -d` sin perfil.

#### Scenario: Servicio sano
- **WHEN** se levanta el perfil `app` con la base migrada
- **THEN** el servicio `api` pasa a `healthy` y `/health` responde 200 en el puerto publicado; `healthy` significa que la base responde, no que el esquema esté migrado

#### Scenario: Parada limpia
- **WHEN** se detiene el servicio `api`
- **THEN** el contenedor termina enseguida, sin esperar el tiempo de gracia de Docker

#### Scenario: Base detenida
- **WHEN** se detiene la base de datos con el servicio `api` en marcha
- **THEN** el servicio `api` pasa a `unhealthy`

#### Scenario: Arranque sin perfil
- **WHEN** se ejecuta `docker compose up -d` sin perfil
- **THEN** solo se levanta la base de datos, como hasta ahora
