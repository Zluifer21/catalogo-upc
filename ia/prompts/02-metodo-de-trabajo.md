# 02 · Método de trabajo (OpenSpec y ramas por historia)

- **Herramienta:** Claude Code
- **Fase:** planificación

## Prompt

_(Transcrito con la ortografía corregida.)_

> Contexto: Voy a desarrollar la prueba técnica con OpenSpec (desarrollo guiado por especificaciones). Yo dirijo el trabajo y tú ejecutas: defino las decisiones y apruebo cada propuesta antes de implementarla.

Objetivo: que cualquier persona que revise el repositorio pueda seguir, desde el
historial de Git y la carpeta ia/, cómo se pasó de cada historia de usuario a su
especificación, su implementación y sus pruebas, y por qué se tomó cada decisión.

Propón:
1. Cómo organizar OpenSpec (especificaciones y cambios) para que cada historia de
   usuario sea trazable de extremo a extremo.
2. Una convención de ramas y de commits (Conventional Commits) que haga legible el
   avance por historia.
3. Qué documentar en ia/ para dejar registro de decisiones, alternativas descartadas
   y verificaciones realizadas.

Restricción: antes de implementar nada, presenta la propuesta para que la apruebe.

Preguntas posteriores del orquestador sobre el mismo tema:

>
```
Define cómo se representa cada historia de usuario en el historial de Git (un commit,
una rama con varios commits u otra opción) y justifica la elección frente a los
criterios de la prueba: trabajo incremental y mensajes de commit claros.
```


>
 ```
Incluye en el plan inicial el método de trabajo: uso de OpenSpec, una rama por historia
con varios commits, convención de commits y puertas de calidad. Actualiza el plan antes
de cada commit.
```

## Qué aportó cada parte

**Orquestador:**
- OpenSpec como herramienta de desarrollo guiado por especificaciones.
- Una rama por historia de usuario, con commits cortos.
- Que la gestión se vea reflejada en el historial de commits.

**IA (añadido sobre esa base, aprobado y ajustado por el orquestador):**
- Estructura con OpenSpec: una especificación por capacidad y un cambio por historia.
- Unir cada rama con `merge --no-ff`, para que `git log --first-parent` muestre una línea por historia.
- Trailers en los commits (`Change`, `Spec`, `Decision`) y un registro de decisiones.
- Puertas de calidad antes de cada merge.

## Evaluación

| Propuesta | Origen | Decisión | Detalle |
|---|---|---|---|
| OpenSpec como herramienta | Orquestador | Adoptado | Columna vertebral del método (D-15) |
| Una rama por historia con commits cortos | Orquestador | Adoptado | Sección 9 del plan maestro |
| Un commit por historia (consulta del orquestador) | Orquestador | Modificado | La IA señaló que el enunciado exige trabajo incremental; se mantuvo la rama con varios commits y un merge como hito |
| `merge --no-ff`, trailers y puertas de calidad | IA | Aceptado | Sección 9 del plan maestro |
| Documentar el método en el plan inicial | IA | Aceptado | Sección 9 del plan maestro |
| Registro de decisiones con IDs | IA | Aceptado | `ia/decisiones.md` |

