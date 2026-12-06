# Design

## Context

La API expone `auth`, `products`, `categories` y `health`, con guards globales (CSRF, sesión y rol), un filtro de errores con `requestId` y `configureApp` compartido por `main.ts` y las pruebas de integración. Motivación y alcance: ver `proposal.md`.

## Goals / Non-Goals

**Goals:**
- Un documento OpenAPI fiel a lo implementado y verificado por pruebas.
- Poder probar todos los endpoints desde la interfaz, con sesión, sin herramientas externas.
- No publicar el contrato fuera de desarrollo y pruebas.

**Non-Goals:**
- Generar clientes, versionar la API o documentar el Front.

## Decisions

**1. `@nestjs/swagger` 11.4.** La versión 12 exige NestJS 12 (mismo caso que D-28); la línea 11 declara `@nestjs/core ^11`. Alternativa descartada: escribir el OpenAPI a mano, que se desactualiza sin que nada lo detecte.

**2. Decoradores explícitos, sin el plugin de CLI.** El plugin deduce los esquemas al compilar con `nest build`, pero Jest compila de otra forma y las pruebas verían un documento distinto del real. Con `@ApiProperty` y `@ApiOperation` el documento es el mismo en `start:dev`, en las pruebas y en el contenedor, y se puede probar. Costo: más decoradores en cuatro DTO y tres controladores. Alternativa descartada: el plugin de CLI.

**3. Publicación solo con `NODE_ENV` `development` o `test`.** Se reutiliza la regla de `showsErrorDetails` (D-47): un valor ausente o mal escrito cierra la documentación. Se monta dentro de `configureApp`, de modo que las pruebas ejercitan lo mismo que `main.ts`. Las rutas `/docs` y `/docs-json` las registra Swagger directamente en el servidor HTTP, fuera de los guards de Nest, por lo que son públicas mientras están publicadas. Alternativa descartada: variable `SWAGGER_ENABLED`, una configuración más que se puede olvidar o dejar encendida.

**4. Dos esquemas de seguridad.** `cookie` (`access_token`) y `bearer` (JWT). Se declaran como requisitos alternativos en cada operación protegida; los endpoints públicos (`login`, `logout` y `health`) no declaran seguridad. El rol exigido (`admin`) se indica en la descripción de las operaciones de escritura. Con la cookie, tras iniciar sesión desde la interfaz, el navegador la envía solo; con `bearer`, se pega el `accessToken` de la respuesta del login.

**5. La defensa CSRF se resuelve en la interfaz.** Las peticiones que modifican datos requieren `X-Requested-With` (D-34). La interfaz de Swagger añade esa cabecera con un interceptor de peticiones, así «Try it out» no recibe un 403 inexplicable. El documento también la declara como parámetro de cabecera de las escrituras, para quien use otra herramienta.

**5 bis. El origen de la propia interfaz.** Un navegador envía `Origin` en los `POST`, `PUT` y `DELETE` incluso al mismo origen, y la defensa CSRF solo aceptaba `CORS_ORIGIN` (el de la web, `:3001`): «Try it out» habría recibido 403 «Origen no permitido». Mientras la documentación está publicada, el guard acepta además el origen de la propia API (`protocolo://Host` de la petición). Una página de otro sitio no puede enviar ese `Origin`, así que la defensa no se debilita; sin documentación publicada la excepción no existe. El guard lee `NODE_ENV` una sola vez al arrancar, como `configureApp`.

**6. Modelos de respuesta como clases descriptivas.** Las respuestas son hoy interfaces, que no existen en tiempo de ejecución. Se crean clases solo con `@ApiProperty` (producto, página, categoría, subcategoría, error, salud, sesión) que el servicio no usa. Una prueba compara las claves de cada clase con las de una respuesta real, para que no se separen.

**7. Una prueba de completitud.** Se enumeran las rutas registradas en Nest y se exige que cada una tenga su operación en el documento; así un endpoint nuevo sin documentar hace fallar las pruebas. El documento se valida además con un validador de OpenAPI (dependencia de desarrollo).

## Risks / Trade-offs

- **[Los decoradores pueden contradecir al código]** → las pruebas comparan el documento con las rutas reales y los modelos con respuestas reales.
- **[La interfaz de Swagger necesita recursos propios y `helmet` aplica una política de contenido]** → se comprueba que la interfaz carga con las cabeceras de seguridad activas; si hiciera falta relajar la política, se limita a `/docs`.
- **[La documentación no está en el contenedor]** → es deliberado; quien la quiera lo hace con la API local (README).
