# Proposal

## Why

La API ya tiene autenticación, productos, categorías y salud, pero su contrato solo está en el README y en el código. Quien la evalúe tiene que leer ambos para saber qué enviar, qué recibe y qué errores esperar. Una documentación interactiva con Swagger (OpenAPI) deja ese contrato a la vista, permite probar los endpoints desde el navegador y, al generarse del propio código, no se desactualiza en silencio.

Es también un punto de seguridad: una descripción completa de la API publicada sin sesión es un mapa útil para un atacante, y el proyecto ya trata así los detalles de los errores (D-47).

## What Changes

- Agregar `@nestjs/swagger` (línea 11, la compatible con NestJS 11) y servir la documentación en `/docs` (interfaz) y `/docs-json` (OpenAPI), solo cuando `NODE_ENV` es `development` o `test`; con cualquier otro valor, o sin él, no se publica.
- Describir con decoradores explícitos todos los endpoints (autenticación, productos, categorías y salud): etiquetas, resúmenes en español, parámetros de ruta y de consulta, cuerpos con ejemplos, y las respuestas 2xx, 400, 401, 403, 404, 409 y 503 con el formato de error común.
- Documentar los dos modos de autenticación (cookie `access_token` y `Authorization: Bearer`), marcar qué endpoints son públicos y cuáles exigen sesión o el rol `admin`.
- Hacer que «Try it out» funcione desde la propia interfaz: la defensa CSRF exige `X-Requested-With`, así que la interfaz lo añade a las peticiones que modifican datos.
- Pruebas que validan el documento generado, comprueban que cada ruta de la aplicación está documentada y que la documentación no se publica fuera de desarrollo y pruebas.
- Documentar en el README cómo abrirla y usarla.

## Capabilities

### New Capabilities
- `documentacion-api`: documentación OpenAPI interactiva de la API, su contenido, su autenticación y las condiciones en que se publica.

### Modified Capabilities

Ninguna: describe los endpoints existentes sin cambiar su comportamiento.

## Impact

- **Código nuevo:** un módulo de documentación (`api/src/docs`), decoradores en los controladores y los DTO, y clases de respuesta solo descriptivas.
- **Dependencias:** `@nestjs/swagger` 11 y, solo para las pruebas, un validador de OpenAPI.
- **Configuración:** ninguna variable nueva; la publicación depende de `NODE_ENV`, igual que el detalle de errores.
- **Contenedor:** la imagen incluye la librería pero no publica `/docs`, porque corre con `NODE_ENV=production`.
- **Decisiones relacionadas:** D-28 (líneas de librerías para NestJS 11), D-47 (qué se muestra según `NODE_ENV`), D-05 y D-34 (formas de token y defensa CSRF).
- **Diferencias con el enunciado:** ninguna; la documentación refleja lo implementado, incluidas sus diferencias.
- **Fuera de alcance:** generar un cliente a partir del documento, versionado de la API y documentar la aplicación web.
