# Tasks

## 1. Endpoint de salud

- [x] 1.1 Implementar el servicio de salud (consulta mínima con tiempo máximo de 2 segundos y registro del motivo con el `requestId`), el controlador `GET /health` público y su módulo, y registrarlo en la aplicación; verificar con pruebas Jest del servicio: base sana, consulta que falla y consulta que no termina, sin dejar temporizadores abiertos
- [x] 1.2 Escribir las pruebas de integración de los escenarios de `salud-de-la-api`: 200 sin sesión y con token inválido, cuerpo exacto, métodos distintos de `GET`, 503 con la conexión cerrada sin detalles en el cuerpo ni en desarrollo, y registro del motivo con el `requestId`; verificar que pasan
- [x] 1.3 Verificar que las pruebas detectan fallos reales rompiendo a propósito la ruta pública, el tiempo máximo, la ocultación del detalle y el código 503, y restaurando el código después

## 2. Servicio de la API en Docker Compose

- [x] 2.1 Crear `api/Dockerfile` en dos etapas y `api/.dockerignore`; verificar que `docker build` termina, que la imagen no incluye `node_modules` de desarrollo ni el `.env`, y que el contenedor arranca
- [x] 2.2 Agregar el servicio `api` al perfil `app` con `env_file`, `POSTGRES_HOST=db`, `NODE_ENV=production`, `depends_on` de la base sana y el healthcheck sobre `/health`; verificar que `docker compose config` valida, que `up -d` sin perfil solo levanta la base, que con el perfil el servicio llega a `healthy`, que `/health` responde 200 en el puerto publicado y que pasa a `unhealthy` al detener la base

## 3. Documentación

- [x] 3.1 Agregar al README la sección de salud: el endpoint, la respuesta, el uso en Docker con el perfil `app` y sus pasos previos; verificar que los comandos documentados funcionan tal como están escritos
- [x] 3.2 Registrar las decisiones nuevas en `ia/decisiones.md`, actualizar `ia/README.md` y el plan; verificar que cada decisión tiene su ID y motivo

## 4. Cierre de la historia

- [ ] 4.1 Ejecutar `/code-review high` sobre la rama, resolver los hallazgos pertinentes y anotar con su motivo los que se descartan
- [ ] 4.2 Ejecutar `openspec validate --strict`, el build, el lint, los tipos, las pruebas unitarias y las de integración de la API y de la web, y verificar que todo pasa
- [ ] 4.3 Recorrer los escenarios del spec contra el comportamiento real y registrar el resultado en `ia/verificaciones/HU-E2.md`

## Workflow follow-up

- Unir la rama `change/HU-E2-salud` a `main` con `merge --no-ff` tras la revisión del orquestador.
- No archivar el cambio: se deja en `openspec/changes/` como evidencia del trabajo (D-30).
