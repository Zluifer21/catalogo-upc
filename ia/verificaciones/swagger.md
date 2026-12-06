# Verificación de la documentación Swagger

Recorrido de cada escenario de la especificación `documentacion-api` (16) contra el comportamiento real. Para cada uno se indica la evidencia: una prueba automática o una comprobación manual con la API en marcha.

Las pruebas se ejecutan desde `api/` (`npm test` y `npm run test:e2e`). Las de integración usan PostgreSQL real en una base temporal.

## Resultado

Los 16 escenarios se cumplen. Puertas de calidad al cierre: `openspec validate --strict`, `docker compose config`, lint, tipos y build de la API y de la web sin errores; 331 pruebas unitarias y 261 de integración en la API (34 son del documento); 130 pruebas de componentes en la web. La imagen de Docker sigue construyéndose con la librería incluida.

Limitación: en este entorno no hay navegador, así que la interfaz dibujada y el botón «Try it out» no se ejecutaron de verdad. Se verificaron las cabeceras, los archivos de la interfaz, el script con el interceptor y las mismas peticiones que hace el navegador (con `Origin` y `X-Requested-With`) contra la API en marcha. Queda como paso manual del orquestador abrir `http://localhost:3000/docs`, iniciar sesión y probar una operación.

## Revisión (`/code-review high`)

Cinco observaciones, todas resueltas. La más importante era un fallo real que las pruebas no veían:

| # | Observación | Resolución |
|---|---|---|
| 1 | **Importante.** Un navegador envía `Origin: http://localhost:3000` en los `POST`, `PUT` y `DELETE` hechos desde `/docs`, y la defensa CSRF solo aceptaba `CORS_ORIGIN` (`:3001`): «Try it out» del login habría recibido 403 «Origen no permitido» y todo el flujo del README fallaba. Las pruebas con `curl` y Supertest no envían `Origin`. | El guard acepta además el origen de la propia API mientras la documentación está publicada, y lo lee una sola vez al arrancar. Ninguna página de otro sitio puede enviar ese `Origin`. Pruebas unitarias y de integración (con `Origin`), cuatro mutaciones y comprobación contra la API real: con el origen propio 200, con uno ajeno 403, y en producción 403. |
| 2 | Las descripciones de error compartidas eran incorrectas en el login (el 401 hablaba de sesión y el 403 del rol `admin`). | Descripciones propias: credenciales inválidas y defensa CSRF. Prueba en el contrato. |
| 3 | El comentario del controlador de productos había quedado sobre una constante. | Movido a la clase. |
| 4 | Publicar la documentación reutilizaba una función sobre el detalle de errores. | Regla con nombre, `exposesApiDocs`, que hoy coincide con la anterior, y `NODE_ENV` leído una vez. |
| 5 | La reescritura de la política de contenido dependía del orden de las directivas y no cubría `Report-Only`. | Se separa por `;` y se filtra la directiva. 5 pruebas unitarias con la directiva al inicio, en medio y al final. |

## Capacidad `documentacion-api`

| # | Escenario | Evidencia |
|---|---|---|
| 1 | Interfaz disponible | Integración: `/docs` responde 200 sin sesión y sus tres archivos también; manual: 200 con la API en desarrollo |
| 2 | Documento válido | Integración: pasa el validador de OpenAPI; título, descripción y las cuatro etiquetas |
| 3 | Producción | Integración: `production` da 404 en `/docs`, `/docs-json` y los archivos de la interfaz; manual: 404 con `NODE_ENV=production`; mutación: publicar siempre falla 4 pruebas |
| 4 | Sin configurar o mal escrito | Integración: `prod`, vacío y sin definir dan 404; mutación: publicar salvo con `production` exacto falla 3 |
| 5 | Ninguna ruta sin documentar | Integración: las rutas leídas de los controladores registrados son exactamente las del documento; mutación: excluir `/health` falla 3 |
| 6 | Respuestas y errores | Integración: toda operación tiene resumen y respuesta de éxito, y cada error usa el esquema común; mutación: quitar el 403 del alta falla 1 |
| 7 | Descripciones de error fieles | Integración: el 401 del login habla de credenciales y el 403 del login y del logout de la defensa CSRF |
| 8 | Cuerpos con ejemplo | Integración: campos obligatorios, un ejemplo por campo y los límites del modelo; mutación: un campo sin ejemplo falla 1 |
| 9 | Los modelos coinciden con las respuestas reales | Integración: las propiedades de cada modelo igualan las de una respuesta real; mutación: una propiedad inexistente falla 1 |
| 10 | Endpoints protegidos | Integración: cookie o Bearer y respuesta 401 en cada operación protegida; mutación: categorías sin seguridad falla 1 |
| 11 | Endpoints públicos | Integración: login, logout y `/health` sin seguridad; mutación: login con seguridad falla 1 |
| 12 | Operaciones de administrador | Integración: alta, edición y baja dicen que requieren el rol `admin` y declaran 403, y ninguna otra lo dice |
| 13 | Cabecera de defensa CSRF | Integración: el script de la interfaz contiene el interceptor; manual: login con `X-Requested-With: swagger-ui` responde 200; mutación: sin interceptor falla 1 |
| 14 | Origen de la propia interfaz | Integración: con `Origin` propio el login da 200; con un origen ajeno, sin la cabecera o con la documentación sin publicar da 403; manual con la API real: 200 con el origen propio, 403 con `https://evil.example` y 403 en producción |
| 15 | Cabecera documentada | Integración: `X-Requested-With` obligatoria en todas las operaciones que modifican datos, y solo en ellas; mutación: `DELETE` sin la cabecera falla 1 |
| 16 | Documento sin secretos | Integración: no contiene `JWT_SECRET`, la contraseña de la base de datos ni hashes; mutación: incluir el `JWT_SECRET` real falla 1 |
