# Tasks

## 1. Dependencias y configuración

- [x] 1.1 Instalar en la API `@nestjs/jwt`, `@nestjs/throttler`, `helmet`, `cookie-parser`, `class-validator`, `class-transformer` y `@types/cookie-parser`; verificar que todas son CommonJS, que `npm ci` en limpio funciona y que la auditoría de producción no reporta vulnerabilidades
- [ ] 1.2 Crear la lectura y validación de la configuración de autenticación (`JWT_SECRET` de al menos 32 caracteres, `JWT_EXPIRES_IN`, `COOKIE_SECURE`, `CORS_ORIGIN`, `LOGIN_RATE_LIMIT`, `LOGIN_RATE_WINDOW_SECONDS`) como función pura con pruebas Jest, y agregar las variables nuevas al `.env`; verificar que la API no arranca con un secreto débil

## 2. Tokens y credenciales

- [x] 2.1 Implementar el servicio de tokens (emitir y verificar HS256 con `sub`, `role`, `iat`, `exp` y `jti`, fijando el algoritmo) con pruebas Jest de los escenarios: token válido, firma alterada, algoritmo `none`, otro secreto, expirado
- [x] 2.2 Implementar la verificación de credenciales con `bcryptjs` (hash ficticio para el usuario inexistente, usuario desactivado como inválido) con pruebas Jest; verificar que el mensaje es el mismo en los tres casos

## 3. Endpoints, guard y endurecimiento

- [ ] 3.1 Implementar `POST /auth/login`, `POST /auth/logout` y `GET /auth/me` con su DTO validado y la cookie con sus atributos; verificar con `curl` el login, la cookie y el logout contra la base levantada
- [ ] 3.2 Implementar el guard global de sesión con `@Public()` y `@CurrentUser()`, que acepta `Authorization: Bearer` o la cookie, revalida al usuario en la base y toma el rol de la base; verificar con una ruta de prueba protegida y una pública
- [ ] 3.3 Implementar el guard CSRF (`X-Requested-With` y `Origin`) con pruebas Jest de sus escenarios
- [ ] 3.4 Implementar `configureApp` (`helmet`, `cookie-parser`, `ValidationPipe`, CORS con credenciales para `CORS_ORIGIN`, `trust proxy` en `loopback`) y el límite de intentos del login; usarla en `main.ts`; verificar con `curl -I` las cabeceras y el 429 tras superar el límite

## 4. Pruebas de integración de la API

- [ ] 4.1 Escribir las pruebas de integración con `supertest` y una base temporal que cubran los escenarios de la capacidad `autenticacion`: login válido e inválido (mismo mensaje), atributos de la cookie, token con `X-Jwt-Secret`, manipulado, `none` y expirado, Bearer y cookie, token en el cuerpo, usuario desactivado, cambio de rol y usuario eliminado con un token vigente, `/auth/me`, logout, CSRF, límite de intentos, `helmet` y CORS
- [ ] 4.2 Verificar que las pruebas detectan fallos reales rompiendo a propósito el algoritmo fijado, la revalidación del usuario y el guard global, y restaurando el código después

## 5. Esqueleto de la aplicación web

- [ ] 5.1 Crear `web/` con Next.js (TypeScript, App Router y npm), que escuche en `WEB_PORT` y reenvíe `/api/*` a `API_URL`; verificar que `npm run build` compila y que `/api/auth/me` llega a la API a través del proxy
- [ ] 5.2 Implementar el cliente HTTP único (cabecera `X-Requested-With`, cookie y manejo central del 401) con pruebas Jest, el contexto de sesión en memoria y las páginas de login y principal con el botón de cierre de sesión; verificar el flujo de login, recarga y logout con el navegador integrado y que `localStorage` y `sessionStorage` quedan vacíos
- [ ] 5.3 Configurar las cabeceras de seguridad de la aplicación web; verificar con `curl -I` la política de seguridad de contenido y las cabeceras
- [ ] 5.4 Extender el hook `pre-commit` y su README para ejecutar lint, tipos y pruebas de `web/`; verificar que un error en `web/` cancela el commit

## 6. Documentación

- [ ] 6.1 Documentar en el README el uso de la autenticación (ejemplos con `curl` con cookie y con Bearer), cómo levantar la aplicación web y las diferencias con el enunciado; verificar que los comandos documentados funcionan tal como están escritos
- [ ] 6.2 Registrar los hallazgos de la implementación en `ia/decisiones.md`, actualizar `ia/README.md` y el plan; verificar que cada decisión tiene su ID y motivo

## 7. Cierre de la historia

- [ ] 7.1 Ejecutar `/code-review high` sobre la rama, resolver los hallazgos pertinentes y anotar con su motivo los que se descartan
- [ ] 7.2 Ejecutar `openspec validate --strict`, el build, el lint, los tipos, las pruebas unitarias y las de integración de la API y de la aplicación web, y verificar que todo pasa
- [ ] 7.3 Recorrer los escenarios de los dos specs contra el comportamiento real y registrar el resultado en `ia/verificaciones/HU-03.md`

## Workflow follow-up

- Unir la rama `change/HU-03-autenticacion` a `main` con `merge --no-ff` tras la revisión del orquestador.
- No archivar el cambio: se deja en `openspec/changes/` como evidencia del trabajo (D-30).
