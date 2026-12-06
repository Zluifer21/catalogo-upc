# 06 · Exploración de HU-04 (vista del manager)

- **Herramienta:** Claude Code, con el flujo `explore` de OpenSpec
- **Fase:** planificación, antes de redactar la propuesta de HU-04

## Contexto

Con HU-02 unida a `main`, el orquestador pidió continuar con HU-04. La IA contrastó sus cuatro criterios y su Definition of Done con lo que HU-02 ya implementa.

## Prompt

_(Transcrito sin cambios.)_

> si, continua con HU-04

## Qué hizo la IA

- Leyó los cuatro criterios de HU-04 y la tabla de endpoints del enunciado.
- Comprobó que el listado y el detalle del manager, las acciones ocultas y los 403 de escritura ya existen desde HU-02 (D-43).
- Identificó lo que falta: una comprobación sistemática. Los 403 se prueban con una sola forma de token y en tres rutas, y no hay prueba de que el rol se tome de la base y no del token.
- Planteó al orquestador una sola decisión: el alcance.

## Hallazgos

| Tema | Hallazgo | Resultado |
|---|---|---|
| Criterios 1 a 3 | Ya cumplidos por las pantallas de HU-02 | Se verifican con una prueba por tabla de rol y pantalla |
| Criterio 4 y DoD | El 403 existe, pero con una sola forma de token | Una matriz ruta × identidad × forma de token, con la huella del catálogo antes y después |
| Rol en el token | El rol se lee de la base (D-36) pero ninguna prueba firma un token con un rol falso | Se agrega esa prueba |
| Alcance | La historia es de verificación, no de código nuevo | El orquestador eligió matriz de permisos y verificación, sin adelantar extras |

## Qué se decidió

- Cambio pequeño de OpenSpec, con pruebas dirigidas por tabla, sección «Roles y permisos» en el README e informe `HU-04.md`.
- Sin código funcional nuevo salvo lo que revelen las pruebas.
