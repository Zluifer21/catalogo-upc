# Spec Delta

## Purpose

Define cómo la API identifica a los usuarios: el inicio y el cierre de sesión, el token JWT, la forma de presentarlo y las defensas que protegen la sesión.

## ADDED Requirements

### Requirement: Inicio de sesión
El sistema SHALL iniciar sesión con `POST /auth/login`, que recibe `username` (el correo del usuario) y `password` en el cuerpo, y responder con una cookie de sesión y el cuerpo `{ accessToken, user }`, donde `user` contiene el correo y el rol.

#### Scenario: Credenciales válidas
- **WHEN** un usuario activo envía su correo y su contraseña correctos
- **THEN** la respuesta es 200, incluye la cookie de sesión y el cuerpo con `accessToken` y `user`

#### Scenario: Contraseña incorrecta
- **WHEN** se envía un correo existente con una contraseña incorrecta
- **THEN** la respuesta es 401 con el mensaje "Credenciales inválidas" y sin cookie

#### Scenario: Usuario inexistente
- **WHEN** se envía un correo que no existe
- **THEN** la respuesta es 401 con el mismo mensaje y el mismo cuerpo que con una contraseña incorrecta

#### Scenario: Usuario desactivado
- **WHEN** un usuario con `is_active` en falso envía sus credenciales correctas
- **THEN** la respuesta es 401 con el mismo mensaje genérico

#### Scenario: Cuerpo incompleto
- **WHEN** falta el usuario o la contraseña, o no son texto
- **THEN** la respuesta es 400 y no se consulta la base de datos de usuarios

### Requirement: Token JWT firmado por el servidor
El sistema SHALL emitir un JWT HS256 firmado con el secreto del servidor, con los datos `sub`, `role`, `iat`, `exp` y `jti`, y SHALL fijar el algoritmo al verificarlo. El secreto no se recibe nunca del cliente.

#### Scenario: Contenido del token
- **WHEN** se inicia sesión con éxito
- **THEN** el token está firmado con HS256, incluye el rol y expira según `JWT_EXPIRES_IN`

#### Scenario: Cabecera X-Jwt-Secret
- **WHEN** una petición envía `X-Jwt-Secret` con un secreto propio y un token firmado con él
- **THEN** la cabecera se ignora y la petición se rechaza con 401

#### Scenario: Token manipulado o sin firma
- **WHEN** se presenta un token con la firma alterada, con algoritmo `none` o firmado con otro algoritmo
- **THEN** la petición se rechaza con 401

#### Scenario: Token expirado
- **WHEN** se presenta un token cuya expiración ya pasó
- **THEN** la petición se rechaza con 401

#### Scenario: Secreto débil
- **WHEN** `JWT_SECRET` falta o tiene menos de 32 caracteres
- **THEN** la API no arranca y el mensaje indica qué variable corregir

### Requirement: Cookie de sesión
El sistema SHALL entregar el token en una cookie con los atributos `HttpOnly`, `SameSite=Strict` y `Path=/`, sin `Domain`, con `Max-Age` igual a la vida del token y `Secure` controlado por `COOKIE_SECURE`.

#### Scenario: Atributos de la cookie
- **WHEN** el login es correcto
- **THEN** la cookie tiene `HttpOnly`, `SameSite=Strict`, `Path=/` y el `Max-Age` del token, y no tiene `Domain`

#### Scenario: Cookie segura fuera de desarrollo
- **WHEN** `COOKIE_SECURE` es verdadero
- **THEN** la cookie incluye el atributo `Secure`

### Requirement: Rutas protegidas por defecto
El sistema SHALL exigir una sesión válida en toda ruta de la API, salvo las marcadas como públicas, y SHALL aceptar el token desde la cookie o desde la cabecera `Authorization: Bearer`, nunca desde el cuerpo de la petición.

#### Scenario: Sin token
- **WHEN** se llama a una ruta protegida sin cookie ni cabecera `Authorization`
- **THEN** la respuesta es 401

#### Scenario: Token en la cabecera
- **WHEN** se llama a una ruta protegida con `Authorization: Bearer` y un token válido
- **THEN** la petición se acepta

#### Scenario: Token en el cuerpo
- **WHEN** una petición envía un campo `token` en el cuerpo y no tiene cookie ni cabecera
- **THEN** la respuesta es 401 y el campo del cuerpo no se usa

#### Scenario: Ruta nueva
- **WHEN** se agrega una ruta sin marcarla como pública
- **THEN** exige sesión sin configuración adicional

### Requirement: Usuario revalidado en cada petición
El sistema SHALL consultar al usuario en la base de datos en cada petición autenticada y SHALL usar el rol guardado en la base, no el del token.

#### Scenario: Usuario desactivado con un token vigente
- **WHEN** se desactiva a un usuario que conserva un token sin expirar
- **THEN** su siguiente petición se rechaza con 401

#### Scenario: Cambio de rol
- **WHEN** se cambia el rol de un usuario que conserva un token sin expirar
- **THEN** su siguiente petición usa el rol nuevo

#### Scenario: Usuario eliminado
- **WHEN** se elimina a un usuario que conserva un token sin expirar
- **THEN** su siguiente petición se rechaza con 401

### Requirement: Consulta de la sesión
El sistema SHALL responder en `GET /auth/me` el correo y el rol del usuario de la sesión.

#### Scenario: Sesión válida
- **WHEN** se consulta `/auth/me` con una sesión válida
- **THEN** la respuesta es 200 con el correo y el rol

#### Scenario: Sin sesión
- **WHEN** se consulta `/auth/me` sin sesión
- **THEN** la respuesta es 401

### Requirement: Cierre de sesión
El sistema SHALL cerrar la sesión con `POST /auth/logout`, que borra la cookie con los mismos atributos de ruta y vigencia cero, y SHALL poder ejecutarse sin sesión.

#### Scenario: Cierre con sesión
- **WHEN** un usuario con sesión llama a `POST /auth/logout`
- **THEN** la respuesta es 204 y la cookie queda borrada

#### Scenario: Cierre sin sesión
- **WHEN** se llama a `POST /auth/logout` sin sesión
- **THEN** la respuesta también es 204

#### Scenario: Token emitido antes del cierre
- **WHEN** se presenta por `Authorization: Bearer` un token emitido antes del cierre y aún sin expirar
- **THEN** sigue siendo válido, porque la sesión no guarda estado; el límite queda documentado

### Requirement: Defensa contra CSRF
El sistema SHALL rechazar con 403 las peticiones `POST`, `PUT`, `PATCH` y `DELETE` que no incluyan la cabecera `X-Requested-With` o cuya cabecera `Origin` no sea la del Front, y SHALL dejar sin esta comprobación las peticiones de consulta.

#### Scenario: Sin cabecera personalizada
- **WHEN** una petición `POST` no incluye `X-Requested-With`
- **THEN** la respuesta es 403

#### Scenario: Origen ajeno
- **WHEN** una petición que modifica datos trae un `Origin` distinto de `CORS_ORIGIN`
- **THEN** la respuesta es 403

#### Scenario: Petición legítima
- **WHEN** una petición trae `X-Requested-With` y el `Origin` del Front, o no trae `Origin`
- **THEN** la comprobación se supera

#### Scenario: Consultas
- **WHEN** se hace una petición `GET`
- **THEN** no se exige `X-Requested-With`

### Requirement: Límite de intentos de inicio de sesión
El sistema SHALL limitar los intentos de `POST /auth/login` por dirección de origen, con un máximo y una ventana configurables, y SHALL responder 429 al superarlos.

#### Scenario: Demasiados intentos
- **WHEN** una misma dirección supera el máximo de intentos dentro de la ventana
- **THEN** los intentos siguientes reciben 429 y un mensaje que indica esperar

#### Scenario: Otra dirección
- **WHEN** otra dirección intenta iniciar sesión mientras la primera está bloqueada
- **THEN** su intento se procesa con normalidad

### Requirement: Cabeceras de seguridad y CORS restringido
El sistema SHALL enviar las cabeceras de seguridad de `helmet`, SHALL ocultar `X-Powered-By` y SHALL permitir CORS con credenciales solo para el origen configurado en `CORS_ORIGIN`.

#### Scenario: Cabeceras en las respuestas
- **WHEN** se hace cualquier petición a la API
- **THEN** la respuesta incluye `X-Content-Type-Options: nosniff` y no incluye `X-Powered-By`

#### Scenario: Origen permitido
- **WHEN** una petición trae el `Origin` configurado en `CORS_ORIGIN`
- **THEN** la respuesta lo permite con credenciales

#### Scenario: Origen no permitido
- **WHEN** una petición trae otro `Origin`
- **THEN** la respuesta no incluye cabeceras CORS de permiso
