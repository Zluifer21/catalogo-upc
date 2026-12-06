# Registro de decisiones

Cada decisión indica quién la tomó. "Orquestador" es la persona que dirige la prueba; "IA" es el agente que propuso la alternativa.

| ID | Tema | Decisión | Motivo | Alternativa descartada | Decidió |
|---|---|---|---|---|---|
| D-01 | Secreto del JWT | La API firma y valida con su propio secreto de `.env`; el header `X-Jwt-Secret` se ignora | Si el cliente elige el secreto, cualquiera forja un token admin | Firmar con el secreto que envía el Front | Orquestador, sobre propuesta de la IA |
| D-02 | Almacén de la sesión | Cookie HttpOnly (`SameSite=Strict`, `Secure` según entorno); sin token en `localStorage` | Un XSS no puede leer la cookie; es la opción más segura disponible | `localStorage` | Orquestador |
| D-03 | Login | Solo `POST /auth/login`; sin `GET` con credenciales en la URL | Las URL quedan en logs, historial y proxies | Mantener el `GET` como alias | Orquestador |
| D-04 | Borrado | Solo `DELETE /products/:id`; sin `GET /products/:id/delete` | Un prefetch o un crawler puede borrar datos | Mantener el `GET` como alias | Orquestador |
| D-05 | Token en peticiones | Cookie o `Authorization: Bearer`; nunca en el body | Evita mezclar credenciales con datos y fugas en logs | Aceptar `body.token` como respaldo | Orquestador |
| D-06 | Expiración y mensajes | `JWT_EXPIRES_IN` configurable (8 h por defecto); 401 con "Credenciales inválidas" | Limita el daño de un token robado y evita enumerar usuarios | Token sin expiración y mensajes distintos | Orquestador, sobre propuesta de la IA |
| D-07 | Contraseñas | Hash en BD; las credenciales de ejemplo son solo para desarrollo | Una filtración de la BD no expone contraseñas | Contraseñas legibles para soporte | Orquestador |
| D-08 | UPC | `CHAR(12)` con `CHECK (upc_code ~ '^[0-9]{12}$')` | Un número pierde ceros a la izquierda y genera colisiones | Campo numérico | Orquestador, sobre propuesta de la IA |
| D-09 | Auditoría | La API fija autor y fechas con el usuario de la sesión y el reloj del servidor | El cliente podría falsificarlos | Aceptar los campos enviados por el Front | IA propone, Orquestador aprueba |
| D-10 | Errores | Detalle técnico solo fuera de producción; en producción mensaje genérico y `requestId` | No filtrar SQL ni rutas internas | Devolver siempre el detalle completo | IA propone, Orquestador aprueba |
| D-11 | Carga del CSV | Comando CLI idempotente; tabla `import_rows` conserva cada fila con su estado; se normalizan solo cambios seguros y el resto va a cuarentena con motivo | Se cumple "no perder registros" sin duplicar UPC ni adivinar datos | Endpoint `POST /load` sin token; rechazar todo lo sucio | Orquestador |
| D-12 | Filas 111 y 118 | Cuarentena: descripción vacía y columnas de más | No se adivinan datos | Cargar 111 vacía; reconstruir 118 | Orquestador |
| D-13 | Origen de las peticiones | El Front reenvía `/api/*` a la API (mismo origen); CORS restringido y configurable | Las cookies exigen origen explícito; reduce superficie | CORS abierto (`*`) | IA propone, Orquestador aprueba |
| D-14 | Duplicados de UPC | La restricción única en BD (respuesta 409) es la fuente de verdad; el Front consulta por UPC | El listado completo no escala y tiene condiciones de carrera | Bajar todo el listado en el Front | IA propone, Orquestador aprueba |
| D-15 | Método de trabajo | OpenSpec; una rama por historia con `merge --no-ff`; trailers `Change`, `Spec`, `Decision` | Trazabilidad entre historia, especificación, commits y decisiones | Un commit por historia; commits sueltos en `main` | Orquestador (OpenSpec, ramas y commits cortos); la IA añade `merge --no-ff`, trailers y registro, aprobados por el orquestador |
| D-16 | Prioridades | Primero HU-01 a HU-04; los extras solo si el tiempo lo permite | Tiempo acotado | Abordar los extras en paralelo | Orquestador |
| D-17 | Idioma | En inglés solo el código; commits, ramas, interfaz, mensajes de la API, documentación, artefactos de OpenSpec y comentarios de archivos de configuración en español | El evaluador habla español y no se sabe si habla inglés; el historial de commits también se lee | Commits y ramas en inglés (primera versión de esta decisión) | Orquestador |
| D-18 | Configuración | `.env` versionado, con valores solo de desarrollo y un encabezado que explica por qué; sin `.env.example`; Docker Compose lo toma por defecto | El enunciado exige incluir el `.env` para levantar el proyecto sin configurar nada; los valores son descartables y no protegen nada real | Orquestador |
