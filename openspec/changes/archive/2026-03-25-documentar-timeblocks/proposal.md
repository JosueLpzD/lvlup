## Why

El sistema de TimeBlocks es el planificador de productividad diaria de LvlUp. El backend tiene 6 endpoints y el frontend tiene drag-and-drop con dnd-kit. Sin spec, la lógica de cierre de día (mark-failed), protección de duplicados, y cálculo de estadísticas puede romperse en futuros cambios.

## What Changes

Sin cambios de código. Documentación pura del sistema existente.

## Capabilities

### New Capabilities

- `timeblocks`: CRUD de bloques de tiempo por usuario y fecha. Cubre: crear con protección de duplicados, leer por día, marcar completado, actualizar duración via drag-and-drop, eliminar, marcar fallados al cerrar el día, y estadísticas de los últimos 7 días.

### Modified Capabilities

*(ninguna)*

## Impact

- `backend/routes/timeblock_routes.py`
- `frontend/src/components/productivity/TimeBlockPlanner`
- `frontend/src/hooks/useDndTimeBlock.ts`
- `frontend/src/services/timeblockService.ts`
