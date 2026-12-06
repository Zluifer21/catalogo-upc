# 04 · Exploración de HU-03 (autenticación)

- **Herramienta:** Claude Code, con el flujo `explore` de OpenSpec
- **Fase:** planificación, antes de redactar la propuesta de HU-03

## Contexto

Con HU-01 unida a `main`, el orquestador decidió no archivar su cambio de OpenSpec y dejarlo en `openspec/changes/` como evidencia del trabajo (D-30). Antes de proponer la siguiente historia, la IA exploró HU-03 contra el enunciado, el plan y las decisiones vigentes.

## Prompt

_(Transcrito sin cambios.)_

> no archivemos nada como es una prueba dejemoslo como evidencia del trabajo, sigamos con la siguiente historia

## Qué hizo la IA

- Leyó los criterios de aceptación y las notas técnicas de HU-03, y los contrastó con D-01 a D-06 y con las secciones de seguridad del plan.
- Comprobó en el registro de npm el formato de módulo (CommonJS o ESM) y la compatibilidad con NestJS 11 de las librerías candidatas, para no repetir el problema de D-28.
- Planteó al orquestador solo las cuatro decisiones que no podía resolver sola.

## Hallazgos

| Tema | Hallazgo | Resultado |
|---|---|---|
| Librerías | `@nestjs/jwt` 11, `@nestjs/throttler` 6, `helmet`, `cookie-parser`, `class-validator` y `class-transformer` son CommonJS y compatibles con NestJS 11. `jose` es solo ESM | Se usan las primeras; `jose` se descarta (D-35) |
| Criterios 3 y 5 | Hablan de productos y categorías, que aún no existen (HU-02) y del rol manager (HU-04) | HU-03 entrega y prueba el guard con rutas de prueba; los criterios se cierran en esas historias |
| Criterio 2 | Pide revelar si falla el usuario o la contraseña | Se mantiene el mensaje único (D-06) |
| Criterio 4 | Pide guardar el token en `localStorage` | Se mantiene la cookie HttpOnly (D-02) |
| Expiración | El enunciado pide un token que no expira | Se mantiene la expiración configurable (D-06) |
| Origen | El enunciado pide aceptar cualquier origen | Se mantiene el mismo origen con CORS restringido |

## Decisiones planteadas al orquestador

| Pregunta | Respuesta | Registro |
|---|---|---|
| ¿Qué alcance tiene HU-03, dado que su Definition of Done incluye login y logout en el Front? | API y esqueleto de Next.js con login y logout | D-31 |
| ¿Qué devuelve el login en el cuerpo? | La cookie y `{ accessToken, user }`; el Front ignora el token | D-32 |
| ¿Cómo se invalida la sesión al cerrar? | Sin estado: se borra la cookie y el usuario se revalida en cada petición | D-33 |
| ¿Qué endurecimiento entra? | Límite de intentos, `helmet` y defensa CSRF | D-34 |

## Evaluación

| Propuesta de la IA | Decisión | Detalle |
|---|---|---|
| Alcance con el esqueleto del Front | Aceptado | HU-03 cumple por sí sola su Definition of Done |
| Login con `{ accessToken, user }` | Aceptado | Cumple el criterio 1 y permite Bearer desde curl o Postman |
| Logout sin estado | Aceptado | Evita una tabla y una consulta extra; el límite queda documentado |
| Los tres endurecimientos | Aceptado | La sesión viaja en una cookie, así que la defensa CSRF y el límite de intentos son necesarios |
