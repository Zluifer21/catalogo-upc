# Design

## Context

HU-02 dejó funcionando el control por rol: un `RolesGuard` global tras el guard de sesión, `@Roles('admin')` en las tres rutas de escritura y pantallas que ocultan las acciones al manager y lo apartan de los formularios. HU-04 no necesita mecanismo nuevo; necesita que cada garantía quede comprobada y a la vista. Motivación y alcance: ver `proposal.md`.

## Goals / Non-Goals

**Goals:**
- Que añadir una ruta o cambiar un guard sin respetar los roles haga fallar una prueba.
- Que el evaluador vea la matriz de permisos completa, con su evidencia.

**Non-Goals:**
- Permisos por campo o por producto, roles nuevos o administración de usuarios.
- Un navegador real: las pantallas siguen verificándose con pruebas de componentes (D-39).

## Decisions

**1. Una tabla de rutas, no una prueba por ruta.** La prueba de integración define una lista de casos `{ método, ruta, cuerpo válido, estado por identidad }` y la recorre con cada identidad y cada forma de token. Una ruta nueva de escritura se añade con una línea y queda cubierta; el cuerpo es siempre válido para que un 403 no pueda confundirse con un 400. Alternativa descartada: ampliar las pruebas sueltas de HU-02, que cubren tres rutas con una sola forma de token.

**2. El catálogo no cambia tras un rechazo.** Cada caso de escritura rechazada compara una huella del catálogo (número de filas y contenido ordenado) antes y después. Un 403 que ya hubiera ejecutado la escritura sería el peor fallo posible y un código de estado solo no lo detectaría.

**3. El rol sale de la base, probado con un token falsificado.** El caso firma con el secreto real un token cuyo `role` es `admin` pero cuyo `sub` es el del manager, y espera 403; y desactiva al manager con un token vigente y espera 401. Esto prueba D-36 por el camino que un atacante intentaría, sin depender del código de `AuthGuard`.

**4. Pantallas por tabla de rol.** La prueba de componentes recorre las cuatro pantallas con cada rol y declara qué enlaces y botones existen y si hay redirección. El error 403 de la API, mostrado si una escritura llega al servidor, ya está probado en HU-02.

**5. Sin cambios de código previstos.** Si la tabla descubre un hueco, se corrige en esta rama con su prueba; si no, la rama contiene solo pruebas y documentación.

## Risks / Trade-offs

- **[Duplica parte de lo probado en HU-02]** → es deliberado: la tabla sustituye a casos sueltos como garantía de conjunto, y las pruebas de HU-02 siguen cubriendo el comportamiento de cada ruta.
- **[Las pruebas de pantallas no sustituyen a un navegador]** → límite ya documentado; el recorrido manual descrito en el README sigue siendo el paso final.
