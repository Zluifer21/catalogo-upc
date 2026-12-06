# Verificación desde cero en un clon limpio

Antes de publicar, se clonó el repositorio en un directorio vacío y se siguió el README tal como está escrito, con una base de datos nueva (volumen vacío).

| Paso del README | Resultado |
|---|---|
| `docker compose up -d --wait` | La base queda `healthy` y sin tablas |
| `cd api && npm ci` | Instala sin compilación nativa |
| `npm run migration:run` | Aplica todas las migraciones |
| `npm run seed` | 120 filas leídas; 107 productos, 5 categorías, 17 subcategorías y 2 usuarios; 2 duplicadas y 11 rechazadas, con su motivo |
| `npm run start:dev` y `cd web && npm ci && npm run dev` | `GET /health` responde 200; `/docs` responde 200; la web sirve `/` y `/login`; el login por el proxy de la web (`/api/auth/login`) responde 200 y el listado devuelve productos |
| `docker compose --profile app up -d --build --wait api` | El servicio queda `healthy`; `/health` responde 200, el login funciona y `/docs` responde 404 por ser producción |
| Pruebas y calidad | API: lint y tipos sin errores, 331 pruebas unitarias y 261 de integración, build correcto. Web: lint y tipos sin errores, 130 pruebas, build correcto. `openspec validate --all --strict`: 6 de 6 |

Además se buscó en todo lo versionado cualquier ruta local, nombre propio o referencia a archivos externos al repositorio, y no hay ninguna.

Limitación: no se dispuso de un navegador en el entorno de verificación, así que la interfaz dibujada se comprobó con pruebas de componentes y peticiones HTTP, no a mano. Un recorrido manual (login, listado, alta, edición, baja y cambio de rol) queda como comprobación final de quien evalúe.
