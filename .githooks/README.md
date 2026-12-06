# Hooks de Git

Este repositorio versiona sus hooks en `.githooks/` para que cualquiera los active con un comando, sin instalar dependencias adicionales.

## Activación

Una sola vez después de clonar el repositorio:

```bash
git config core.hooksPath .githooks
```

Requisitos: haber instalado las dependencias de la API y de la web (`cd api && npm ci` y `cd web && npm ci`). Para validar las especificaciones se usa la CLI `openspec`; si no está instalada, esa validación se omite con un aviso.

## Qué ejecuta `pre-commit`

Antes de cada commit se ejecutan, en este orden y solo si el commit toca esos archivos:

| Validación | Comando | Se ejecuta si el commit toca |
|---|---|---|
| Lint | `npm run lint:check` (ESLint y Prettier, sin modificar archivos) | `api/` |
| Tipos | `npm run typecheck` (`tsc --noEmit`) | `api/` |
| Pruebas | `npm test` (Jest) | `api/` |
| Lint, tipos y pruebas de la web | `npm run lint:check`, `npm run typecheck` y `npm test`, desde `web/` | `web/` |
| Especificaciones | `openspec validate --all --strict` | `openspec/` |

Si una validación falla, el commit se cancela y se muestra qué falló. Los mismos comandos se pueden ejecutar a mano desde `api/` y `web/`.

El lint del hook no corrige archivos para no cambiar nada durante el commit. Para corregir los problemas automáticamente: `npm run lint` en `api/` o `web/`, revisar los cambios y volver a agregarlos con `git add`.

## Límites

- Las validaciones se ejecutan sobre el árbol de trabajo, no solo sobre lo que está en el área de preparación (`git add`). Si hay cambios sin agregar, el resultado puede diferir de lo que se confirma.
- Las pruebas de integración (`cd api && npm run test:e2e`) necesitan la base de datos levantada y no se ejecutan en el hook; se ejecutan al cerrar cada historia.
- Un commit que solo toca documentación (`ia/`, `README.md`, etc.) no ejecuta validaciones de código.
- En un caso excepcional se puede saltar el hook con `git commit --no-verify`. No es la práctica habitual y el motivo debería quedar explicado en el mensaje del commit.
