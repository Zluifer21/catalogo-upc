# 03 · Exploración de las decisiones de diseño de HU-01

- **Herramienta:** Claude Code, con el flujo `explore` de OpenSpec
- **Fase:** planificación, después de redactar la propuesta de HU-01 y antes de aprobarla

## Contexto

La propuesta de HU-01 se redactó sin pasar por `explore`. Al preguntárselo el orquestador, la IA reconoció que se había saltado ese paso y que tampoco había ejecutado `openspec list --specs`. El orquestador pidió ejecutarlo sobre las decisiones del diseño.

## Prompt

_(Transcrito sin cambios.)_

> sí, ejecuta explore sobre esas decisiones

## Qué hizo la IA

- Revisó el estado de OpenSpec (un cambio en curso, ninguna especificación previa).
- Contrastó cada decisión del diseño con evidencia: el CSV real, el registro de npm y las reglas del enunciado.
- Planteó al orquestador solo las tres decisiones que no podía resolver sola.

## Hallazgos y decisiones

| Decisión del diseño | Hallazgo | Resultado |
|---|---|---|
| Subcategoría pertenece a la categoría por prefijo del código | De 18 códigos observados, el único con dos categorías es `LAC-LEC` (11 filas con `LAC`, 1 con `BEB`); por mayoría o por prefijo el resultado coincide | Se mantiene |
| La carga no sobrescribe productos existentes | Choca con "el CSV es la fuente oficial", es una decisión de producto | El orquestador confirmó no sobrescribir |
| `bcryptjs` | `bcrypt` 6.0 usa binarios precompilados; el argumento de "sin compilar" era más débil de lo planteado | Se mantiene `bcryptjs`, con una justificación más modesta |
| Carga atómica en una transacción | Sin costo apreciable con 120 filas | Se mantiene |
| `data/productos.csv` en el repositorio | Los autores son seudónimos, sin datos personales | El orquestador confirmó publicarlo |
| Rellenar con un cero los UPC de 11 dígitos | Solo hay una fila afectada (Id 103) y su UPC completado coincide con el de otro producto distinto (Id 102) | **Descartado:** el UPC se rechaza y no se corrige |

El cambio de la última fila modificó el resultado esperado de la carga: de 107 cargadas, 3 duplicadas y 10 rechazadas a 107 cargadas, 2 duplicadas y 11 rechazadas.

## Evaluación

| Propuesta de la IA | Decisión | Detalle |
|---|---|---|
| Completar con cero los UPC de 11 dígitos (diseño inicial) | Descartado | La propia exploración la contradijo con los datos (D-21) |
| Resto de decisiones del diseño | Aceptado | Registradas como D-19, D-20, D-22 y D-23 |
