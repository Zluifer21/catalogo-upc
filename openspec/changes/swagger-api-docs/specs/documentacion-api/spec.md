# Spec Delta

## Purpose

Define la documentación OpenAPI interactiva de la API: qué describe, cómo documenta la autenticación, cómo se prueba desde la interfaz y cuándo se publica.

## ADDED Requirements

### Requirement: Documentación interactiva
El sistema SHALL publicar la documentación de la API en `/docs` (interfaz) y su descripción OpenAPI 3 en `/docs-json`, mientras `NODE_ENV` sea `development` o `test`.

#### Scenario: Interfaz disponible
- **WHEN** se abre `/docs` en desarrollo
- **THEN** responde 200 con la interfaz de Swagger, sin pedir sesión

#### Scenario: Documento válido
- **WHEN** se descarga `/docs-json`
- **THEN** es un documento OpenAPI 3 válido, con título, descripción en español y las etiquetas Autenticación, Productos, Categorías y Salud

### Requirement: Publicación restringida
El sistema SHALL NOT publicar `/docs` ni `/docs-json` con cualquier otro valor de `NODE_ENV`, ni cuando no esté definido.

#### Scenario: Producción
- **WHEN** `NODE_ENV` es `production`
- **THEN** `/docs` y `/docs-json` responden 404

#### Scenario: Sin configurar o mal escrito
- **WHEN** `NODE_ENV` no está definido o es `prod`
- **THEN** `/docs` y `/docs-json` responden 404

### Requirement: Todos los endpoints documentados
El sistema SHALL describir en el documento cada ruta de autenticación, productos, categorías y salud, con su método, resumen, parámetros, cuerpo y respuestas.

#### Scenario: Ninguna ruta sin documentar
- **WHEN** se comparan las rutas registradas en la aplicación con el documento
- **THEN** cada ruta tiene su operación documentada, y el documento no describe rutas que no existen

#### Scenario: Respuestas y errores
- **WHEN** se consulta una operación del documento
- **THEN** declara su respuesta de éxito con el esquema del cuerpo y los errores que puede devolver (400, 401, 403, 404, 409 y 503 según corresponda) con el formato de error común

#### Scenario: Descripciones de error fieles
- **WHEN** se consulta la respuesta 401 del login y la 403 del login o del logout
- **THEN** el 401 habla de credenciales inválidas, no de sesión, y el 403 de la defensa CSRF, no del rol `admin`

#### Scenario: Cuerpos con ejemplo
- **WHEN** se consulta el cuerpo del login, del alta o de la edición
- **THEN** el esquema indica los campos obligatorios, sus límites y un ejemplo válido

#### Scenario: Los modelos coinciden con las respuestas reales
- **WHEN** se compara el esquema de un producto, una página, una categoría y la salud con una respuesta real
- **THEN** tienen exactamente las mismas propiedades

### Requirement: Autenticación documentada
El sistema SHALL declarar en el documento la cookie `access_token` y `Authorization: Bearer` como formas alternativas de autenticarse, marcar sin seguridad los endpoints públicos y exigirla en los demás, e indicar qué operaciones requieren el rol `admin`.

#### Scenario: Endpoints protegidos
- **WHEN** se consulta una operación de productos o categorías, o `GET /auth/me`
- **THEN** declara la cookie o el token Bearer como requisito de seguridad

#### Scenario: Endpoints públicos
- **WHEN** se consulta `POST /auth/login`, `POST /auth/logout` o `GET /health`
- **THEN** no declara ningún requisito de seguridad

#### Scenario: Operaciones de administrador
- **WHEN** se consulta el alta, la edición o la baja de productos
- **THEN** su descripción indica que requieren el rol `admin` y declara la respuesta 403

### Requirement: Probar desde la interfaz
El sistema SHALL permitir ejecutar desde la interfaz de Swagger el login y las operaciones que modifican datos, añadiendo la cabecera `X-Requested-With` que exige la defensa CSRF.

#### Scenario: Cabecera de defensa CSRF
- **WHEN** se ejecuta una operación `POST`, `PUT` o `DELETE` desde la interfaz
- **THEN** la petición lleva `X-Requested-With` y no recibe un 403 por esa causa

#### Scenario: Origen de la propia interfaz
- **WHEN** se ejecuta una operación que modifica datos desde la interfaz, y el navegador envía como `Origin` el de la propia API
- **THEN** la defensa CSRF lo acepta mientras la documentación está publicada, y lo rechaza con 403 con cualquier otro origen ajeno, con la documentación sin publicar o sin la cabecera

#### Scenario: Cabecera documentada
- **WHEN** se consulta una operación de escritura en el documento
- **THEN** declara la cabecera `X-Requested-With` como parámetro obligatorio

### Requirement: Sin secretos en el documento
El sistema SHALL NOT incluir en el documento secretos de configuración ni datos de usuarios reales; los ejemplos usan solo los valores de desarrollo ya públicos en el README.

#### Scenario: Documento sin secretos
- **WHEN** se inspecciona el documento completo
- **THEN** no contiene el valor de `JWT_SECRET`, de la contraseña de la base de datos ni hashes de contraseña
