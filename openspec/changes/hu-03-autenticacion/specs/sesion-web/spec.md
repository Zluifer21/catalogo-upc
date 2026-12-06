# Spec Delta

## Purpose

Define la aplicación web de Next.js en lo que respecta a la sesión: cómo habla con la API, cómo inicia y cierra sesión el usuario y dónde se guarda su estado.

## ADDED Requirements

### Requirement: Mismo origen con la API
El sistema SHALL servir la aplicación web y reenviar las peticiones `/api/*` a la API, de modo que el navegador hable con un único origen.

#### Scenario: Petición a la API desde el navegador
- **WHEN** la aplicación web llama a `/api/auth/me`
- **THEN** Next.js la reenvía a la API configurada en `API_URL` y devuelve su respuesta

#### Scenario: Cookie de sesión
- **WHEN** la API responde con la cookie de sesión a través del proxy
- **THEN** el navegador la guarda para el origen de la aplicación web

### Requirement: Pantalla de inicio de sesión
El sistema SHALL ofrecer una pantalla de login con correo y contraseña que inicie sesión mediante la API y lleve al usuario a la aplicación.

#### Scenario: Credenciales válidas
- **WHEN** el usuario ingresa credenciales correctas
- **THEN** se inicia la sesión y se muestra la aplicación con su correo y su rol

#### Scenario: Credenciales inválidas
- **WHEN** el usuario ingresa credenciales incorrectas
- **THEN** se muestra el mensaje "Credenciales inválidas" y el usuario permanece en el login

#### Scenario: Demasiados intentos
- **WHEN** la API responde 429
- **THEN** se muestra un mensaje que indica esperar antes de reintentar

#### Scenario: Campos vacíos
- **WHEN** el usuario envía el formulario sin correo o sin contraseña
- **THEN** se indica qué campo falta y no se llama a la API

### Requirement: Sesión solo en memoria
El sistema SHALL mantener la sesión en la cookie HttpOnly y el estado del usuario solo en memoria, y SHALL NOT guardar el token ni datos de la sesión en `localStorage` ni en `sessionStorage`.

#### Scenario: Recarga de la página
- **WHEN** el usuario recarga la página con una sesión activa
- **THEN** la aplicación consulta `/api/auth/me`, recupera su sesión y no vuelve al login

#### Scenario: Sin almacenamiento del navegador
- **WHEN** el usuario inicia sesión
- **THEN** `localStorage` y `sessionStorage` quedan sin el token ni el usuario

#### Scenario: Token de la respuesta
- **WHEN** la respuesta del login incluye `accessToken`
- **THEN** la aplicación lo ignora y no lo guarda

### Requirement: Páginas que exigen sesión
El sistema SHALL llevar al login a quien intente abrir la aplicación sin una sesión válida, y SHALL llevar a la aplicación a quien abra el login con una sesión activa.

#### Scenario: Sin sesión
- **WHEN** alguien abre la página principal sin sesión
- **THEN** se le lleva a la pantalla de login

#### Scenario: Sesión expirada
- **WHEN** la API responde 401 durante el uso de la aplicación
- **THEN** se descarta el estado del usuario y se le lleva al login

#### Scenario: Con sesión
- **WHEN** un usuario con sesión abre la pantalla de login
- **THEN** se le lleva a la aplicación

### Requirement: Cierre de sesión
El sistema SHALL ofrecer un botón de cierre de sesión que llame a la API, descarte el estado del usuario y lleve al login.

#### Scenario: Cerrar sesión
- **WHEN** el usuario pulsa "Cerrar sesión"
- **THEN** se llama a `POST /api/auth/logout`, se descarta su estado y se muestra el login

#### Scenario: Después del cierre
- **WHEN** el usuario intenta volver a la aplicación tras cerrar sesión
- **THEN** se le lleva al login

### Requirement: Peticiones que modifican datos
El sistema SHALL enviar la cabecera `X-Requested-With` en toda petición `POST`, `PUT`, `PATCH` o `DELETE` hacia la API, mediante un único cliente HTTP, y SHALL incluir las credenciales de la cookie.

#### Scenario: Cliente HTTP único
- **WHEN** la aplicación llama a la API
- **THEN** lo hace mediante un cliente que añade la cabecera y envía la cookie

### Requirement: Cabeceras de seguridad de la aplicación web
El sistema SHALL enviar una política de seguridad de contenido y cabeceras que impidan incrustar la aplicación en otro sitio, y SHALL NOT usar `dangerouslySetInnerHTML`.

#### Scenario: Cabeceras en las respuestas
- **WHEN** se solicita cualquier página de la aplicación web
- **THEN** la respuesta incluye `Content-Security-Policy`, `X-Frame-Options` y `X-Content-Type-Options`
