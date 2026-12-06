# Design

## Context

HU-01 dejó la API con NestJS 11, TypeORM, la tabla `users` (correo único, `password_hash`, `role`, `is_active`) y los usuarios iniciales `admin` y `manager` con la contraseña guardada como hash. No hay endpoints HTTP ni aplicación web todavía. Las variables `JWT_SECRET`, `JWT_EXPIRES_IN`, `COOKIE_SECURE`, `CORS_ORIGIN`, `API_URL`, `WEB_PORT` y `API_PORT` ya existen en el `.env` versionado (D-18). Motivación y alcance: ver `proposal.md`.

El enunciado propone un diseño de autenticación con riesgos conocidos. D-01 a D-06 fijaron una alternativa y las exploraciones de HU-03 cerraron su alcance (D-31 a D-36). Este diseño las concreta.

## Goals / Non-Goals

**Goals:**
- Una sesión que el JavaScript del navegador no pueda leer (cookie HttpOnly) y que resista CSRF y fuerza bruta.
- Autorización segura por defecto: una ruta nueva nace protegida.
- La aplicación web mínima necesaria para iniciar y cerrar sesión, sobre la que HU-02 construirá el catálogo.

**Non-Goals:**
- Endpoints de productos y categorías (HU-02) y `RolesGuard` con los 403 por rol (HU-04). Aquí solo se entrega el guard de sesión y se prueba con rutas de prueba.
- Revocación de tokens, restablecimiento de contraseñas y gestión de usuarios desde la interfaz.
- Pruebas de extremo a extremo del navegador (HU-E1 es un extra).

## Decisions

**1. `@nestjs/jwt` para firmar y verificar.** Se usa `JwtService` con HS256 y el algoritmo fijado explícitamente al verificar, así que un token `alg: none` o firmado con otro algoritmo se rechaza. Alternativas descartadas: `jose`, porque es solo ESM y la API es CommonJS (D-28, D-35); `passport-jwt`, porque agrega estrategias y un adaptador para un único guard.

**2. Claims y vida del token.** `sub` (id del usuario), `role`, `iat`, `exp` y `jti`. `exp` sale de `JWT_EXPIRES_IN` (8 h por defecto) y el `Max-Age` de la cookie es el mismo. El rol del token es informativo: el guard usa el rol de la base (decisión 4).

**3. Guard global con `@Public()`.** Se registra `AuthGuard` como `APP_GUARD`. Toda ruta exige sesión salvo las marcadas con `@Public()` (`POST /auth/login`, `POST /auth/logout` y, más adelante, `/health`). Alternativa descartada: `@UseGuards` en cada controlador, porque olvidar uno deja una ruta abierta (D-36).

**4. Usuario revalidado en cada petición.** El guard busca al usuario por el `sub` del token, exige `is_active` y toma el rol de la base. Cuesta una consulta por petición, a cambio de que desactivar a alguien o cambiarle el rol surta efecto de inmediato (D-33, D-36).

**5. Origen del token.** Primero la cabecera `Authorization: Bearer`; si no existe, la cookie `access_token`. Nunca el cuerpo (D-05). Se lee la cookie con `cookie-parser`.

**6. Login por `POST` con `{ username, password }`.** `username` es el correo, que se normaliza (sin espacios, en minúsculas). El `ValidationPipe` global usa `whitelist` y `forbidNonWhitelisted`. La respuesta es 200 con la cookie y `{ accessToken, user: { email, role } }` (D-32). El `GET /auth/login?username=...` del enunciado no existe (D-03).

**7. Error único y tiempo comparable.** Usuario inexistente, contraseña incorrecta y usuario desactivado devuelven el mismo 401 "Credenciales inválidas". Con un usuario inexistente se compara contra un hash ficticio para que el tiempo de respuesta no delate si el correo existe. Se aparta del criterio 2 del enunciado, que pide distinguirlos (D-06).

**8. Cookie.** Nombre `access_token`; `HttpOnly`, `SameSite=Strict`, `Path=/`, sin `Domain`, `Max-Age` igual a la vida del token y `Secure` según `COOKIE_SECURE`. El logout la borra con los mismos atributos de ruta y `Max-Age=0`.

**9. Logout sin estado.** `POST /auth/logout` es público (sirve incluso con la sesión expirada) y responde 204. No hay lista de revocación: un token emitido antes del cierre vale hasta que expire si alguien lo conservó, pero el usuario se revalida en cada petición. Alternativa descartada: tabla de `jti` revocados, que agrega una migración y una consulta por petición (D-33).

**10. Defensa CSRF en tres capas.** `SameSite=Strict` en la cookie; un guard global que exige `X-Requested-With` en `POST`, `PUT`, `PATCH` y `DELETE` (un formulario de otro sitio no puede añadir cabeceras personalizadas); y la comprobación de `Origin` contra `CORS_ORIGIN` cuando la cabecera existe. Un `GET` nunca modifica datos, así que no se comprueba (D-34).

**11. Límite de intentos.** `@nestjs/throttler` solo en `POST /auth/login`, por dirección, con `LOGIN_RATE_LIMIT` (5) y `LOGIN_RATE_WINDOW_SECONDS` (60). Detrás del proxy de Next.js todas las peticiones llegan desde la misma dirección: la API confía en `X-Forwarded-For` únicamente cuando la petición viene de la máquina local (`trust proxy` en `loopback`), de modo que el límite se aplica por cliente real.

**12. Arranque compartido.** La configuración de la aplicación (`helmet`, `cookie-parser`, `ValidationPipe`, CORS con credenciales para `CORS_ORIGIN`, `trust proxy`) vive en una función `configureApp(app)` que usan `main.ts` y las pruebas de integración, para probar lo mismo que se ejecuta.

**13. Configuración validada al arrancar.** Una función pura lee las variables de autenticación y falla con un mensaje claro si `JWT_SECRET` falta o tiene menos de 32 caracteres, o si `JWT_EXPIRES_IN` no tiene un formato válido. El valor del `.env` es solo de desarrollo y el README lo advierte.

**14. Aplicación web en `web/`.** Next.js (App Router, TypeScript) en su propio paquete con npm, igual que `api/`. Escucha en `WEB_PORT` y reenvía `/api/*` a `API_URL` con `rewrites`, de modo que el navegador usa un solo origen y la cookie `SameSite=Strict` funciona sin CORS abierto (D-31).

**15. Sesión del Front en memoria.** Un contexto de React guarda el usuario. Al cargar, consulta `/api/auth/me`; si responde 401, el usuario va al login. No se escribe nada en `localStorage` ni en `sessionStorage`, y el `accessToken` de la respuesta del login se ignora. Un cliente HTTP único añade `X-Requested-With`, envía la cookie y trata el 401 de forma central.

**16. Cabeceras del Front.** `next.config` envía `Content-Security-Policy` (`default-src 'self'`, `frame-ancestors 'none'`), `X-Frame-Options`, `X-Content-Type-Options` y `Referrer-Policy`. Next.js necesita scripts en línea sin nonces, así que `script-src` incluye `'unsafe-inline'`, y `'unsafe-eval'` solo en desarrollo.

**17. Pruebas.** Pruebas unitarias para el servicio de tokens, la verificación de credenciales, la lectura de la configuración y el guard CSRF. Pruebas de integración con `supertest` y una base temporal, sobre la aplicación configurada con `configureApp`, con rutas de prueba que representan una ruta protegida y una pública. Pruebas con Jest del cliente HTTP del Front.

## Risks / Trade-offs

- **[Un token ya emitido vale hasta expirar]** → mitigado por la revalidación en cada petición y la expiración de 8 h; se documenta como límite (D-33).
- **[El `accessToken` viaja en el cuerpo del login]** → el Front lo ignora y no lo guarda; existe para curl y Postman. Un XSS que ejecute el login podría leerlo, pero el mismo XSS ya podría hacer las peticiones con la cookie (D-32).
- **[El secreto del `.env` es público]** → solo vale para desarrollo, y la API se niega a arrancar con un secreto menor de 32 caracteres (D-18).
- **[`trust proxy` mal configurado permite falsear la dirección]** → solo se confía en `X-Forwarded-For` desde la máquina local.
- **[La CSP del Front permite scripts en línea]** → es una limitación de Next.js sin nonces; el resto de la política y `HttpOnly` limitan el impacto.
- **[Los criterios 3 y 5 no se pueden probar sobre productos todavía]** → se prueban con rutas de prueba y se cierran en HU-02 y HU-04.
- **[Una consulta a la base por petición]** → coste aceptable para este volumen.
