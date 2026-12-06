# Proposal

## Why

Hoy cualquiera que llegue a la API podría consultar o modificar el catálogo. HU-03 exige que solo los usuarios autenticados accedan al sistema, y de ella dependen HU-02 (CRUD de productos) y HU-04 (rol manager), que necesitan saber quién es el usuario y qué rol tiene.

El enunciado propone un diseño con riesgos conocidos: el login por `GET` con la contraseña en la URL, un secreto que elige el cliente, un token que no expira, un mensaje de error que revela si el usuario existe y el token guardado en `localStorage`. Las decisiones D-01 a D-06 ya fijaron una alternativa más segura; este cambio la implementa y documenta cada diferencia.

## What Changes

- Crear el inicio de sesión (`POST /auth/login`), el cierre (`POST /auth/logout`) y la consulta de la sesión (`GET /auth/me`).
- Emitir un JWT HS256 firmado con el secreto del servidor, con expiración configurable, y entregarlo en una cookie HttpOnly y en el cuerpo de la respuesta (D-32).
- Proteger por defecto toda ruta de la API con un guard global, salvo las marcadas como públicas; el usuario y su rol se revalidan contra la base en cada petición (D-36).
- Endurecer la sesión: límite de intentos en el login, cabeceras de seguridad con `helmet`, defensa CSRF y CORS restringido al origen del Front (D-34).
- Crear el esqueleto de la aplicación web con Next.js: proxy de mismo origen hacia la API, pantalla de login, sesión en memoria y botón de logout (D-31).
- Documentar en el README el uso de la autenticación y las diferencias con el enunciado.

## Capabilities

### New Capabilities
- `autenticacion`: inicio y cierre de sesión, token JWT, sesión por cookie o `Authorization: Bearer`, protección por defecto de las rutas y defensas de la sesión.
- `sesion-web`: aplicación Next.js con proxy de mismo origen, pantalla de login, sesión en memoria y logout.

### Modified Capabilities

Ninguna: `autenticacion` y `sesion-web` son nuevas, y HU-01 no se archivó, así que no hay especificaciones previas que modificar.

## Impact

- **Código nuevo:** módulo `auth` en `api/` (servicio de tokens, guard global, controlador, DTO, defensa CSRF) y la aplicación `web/` con Next.js.
- **Dependencias:** `@nestjs/jwt`, `@nestjs/throttler`, `helmet`, `cookie-parser`, `class-validator` y `class-transformer` en la API; Next.js y React en el Front.
- **Configuración:** nuevas variables en `.env` (límite de intentos) y uso de las existentes (`JWT_SECRET`, `JWT_EXPIRES_IN`, `COOKIE_SECURE`, `CORS_ORIGIN`, `API_URL`, `WEB_PORT`, `API_PORT`).
- **Datos:** sin cambios en el esquema; se usa la tabla `users` creada en HU-01.
- **Decisiones relacionadas:** D-01 a D-06 (seguridad de la sesión), D-09, D-10, D-31 a D-36.
- **Diferencias con el enunciado:** login por `POST` con cuerpo y no `GET` con la URL; el secreto lo fija el servidor y `X-Jwt-Secret` se ignora; el token expira; el error de login es genérico; la sesión del Front es la cookie y no `localStorage`; CORS restringido en lugar de aceptar cualquier origen.
- **Fuera de alcance:** los endpoints de productos y categorías (HU-02), el `RolesGuard` y los 403 por rol (HU-04) y el restablecimiento de contraseñas. Los criterios 3 y 5 de HU-03 se prueban aquí con rutas de prueba y se cierran en HU-02 y HU-04, cuando existan esos endpoints.
