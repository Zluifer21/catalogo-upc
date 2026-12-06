# 08 · Exploración de la documentación con Swagger

- **Herramienta:** Claude Code, con el flujo `explore` de OpenSpec
- **Fase:** planificación, antes de redactar la propuesta

## Contexto

Con las cuatro historias obligatorias y el extra HU-E2 en `main`, el orquestador pidió terminar con la documentación y usar Swagger para la API.

## Prompt

_(Transcrito sin cambios.)_

> haz commit, y luego terminemos con la documentacion, usemos tambien swagger para el API

## Qué hizo la IA

- Tomó «haz commit» como la orden de unir HU-E2 a `main`, porque el árbol ya estaba limpio, y lo dijo.
- Comprobó qué versión de `@nestjs/swagger` sirve: la 12 exige NestJS 12 (el mismo caso que D-28) y la línea 11.4 declara `@nestjs/core ^11`.
- Identificó el riesgo de seguridad de publicar el contrato sin sesión y planteó al orquestador una sola decisión: cuándo se expone.
- Separó el trabajo en dos cambios: Swagger y la documentación final.

## Hallazgos

| Tema | Hallazgo | Resultado |
|---|---|---|
| Versión | `@nestjs/swagger` 12 no corre sobre NestJS 11 | Línea 11.4 (D-56) |
| Exposición | `/docs` público es un mapa de la API | Solo con `NODE_ENV` `development` o `test`, como el detalle de errores (D-47) |
| Plugin de CLI | Jest compila sin el plugin: el documento de las pruebas diferiría del real | Decoradores explícitos |
| Defensa CSRF | «Try it out» recibiría 403 sin `X-Requested-With` | La interfaz añade la cabecera a las escrituras |
| Deriva | Una ruta nueva podría quedar sin documentar | Prueba de completitud contra las rutas registradas |

## Qué se decidió

- Documentación solo en desarrollo y pruebas (opción recomendada por la IA y aprobada por el orquestador).
