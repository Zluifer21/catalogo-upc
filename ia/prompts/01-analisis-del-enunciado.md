# 01 · Análisis del enunciado y revisión de seguridad

- **Herramienta:** Claude Code
- **Fase:** análisis y planificación (antes de escribir código)

## Prompt

_(Transcrito con la ortografía corregida.)_

> Contexto: Esta carpeta contiene el paquete de una prueba técnica (enunciado en PDF,
datos en CSV, docker-compose, .env.example y README). Aún no hay código.

Tarea, en este orden:
1. Lee las instrucciones completas (PDF y README).
2. Revisa si los archivos de la carpeta son seguros: busca contenido malicioso o
   riesgoso (scripts, contenido activo en el PDF, imágenes o configuraciones
   inseguras, datos anómalos en el CSV) y repórtame lo que encuentres.
3. Con base en lo anterior, vamos a disenar un plan para resolver la prueba.
4. Conversemos el plan antes de ejecutarlo. Después crearemos reglas de trabajo
   para el agente.

Límites: no escribas código, no instales nada ni modifiques archivos del paquete
hasta que aprobemos el plan.

Entrega de esta etapa: un informe de seguridad breve, un resumen de los requisitos,
las ambigüedades o contradicciones que detectes y un plan propuesto.

## Qué hizo la IA

- Listó y leyó los archivos del paquete (compose, `.env.example`, README, CSV y PDF).
- Revisó el PDF en busca de contenido activo (JavaScript, acciones de apertura, archivos incrustados). No encontró nada.
- Analizó el CSV y encontró 120 filas con varias anomalías (UPC duplicados o mal formados, códigos vacíos, fechas inválidas, columnas de más).
- Identificó requisitos con implicaciones de seguridad que necesitaban una decisión de diseño.

## Evaluación

| Resultado | Decisión | Detalle |
|---|---|---|
| Revisión de seguridad del paquete | Aceptado | Sin contenido malicioso. Se propuso acotar el puerto de Postgres a `127.0.0.1` |
| Lectura del PDF | Modificado | La extracción propia salió incompleta. El orquestador generó una versión en Markdown y se trabajó con ella |
| Lista de anomalías del CSV | Aceptado | Base para la política de carga (D-11, D-12) |
| Requisitos con implicaciones de seguridad | Aceptado y ampliado | El orquestador decidió priorizar la seguridad por defecto (D-01 a D-07) |


`


