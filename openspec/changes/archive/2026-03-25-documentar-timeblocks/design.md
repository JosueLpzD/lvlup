## Context

TimeBlocks son bloques de tiempo que el usuario planifica en su día. Cada bloque pertenece a un usuario (wallet address en lowercase), tiene una fecha, hora de inicio/fin, y está asociado a un hábito. El frontend usa dnd-kit para drag-and-drop. El backend almacena en MongoDB colección `timeblocks`.

## Goals / Non-Goals

**Goals:** Documentar los 6 endpoints, la lógica de cierre de día, y la protección de duplicados.
**Non-Goals:** Cambiar el modelo de datos.

## Decisions

### wallet address en lowercase como identificador
Todos los queries usan `user_address.lower()`. No hay autenticación JWT — el address de wallet es el identificador de usuario.
**Por qué:** El proyecto usa wallet-based identity. Normalizar a lowercase evita bugs de case mismatch.

### Protección de duplicados en POST
Antes de insertar, busca un bloque con el mismo `(user_address, date, start_time, habit_id)`. Si existe, devuelve el existente con status 200 en vez de error.
**Por qué:** El frontend puede reenviar la misma creación si hay un retry. Silenciar el duplicado es más robusto que fallar.

### mark-failed al cerrar el día
`PUT /timeblocks/mark-failed` marca todos los bloques `completed=False, failed≠True` de un día como `failed=True`. Se llama cuando el usuario avanza de día.
**Por qué:** Distingue entre "no completado aún" (puede completarse) y "fallado definitivamente" (el día cerró). Esto alimenta las estadísticas de completion rate.

### Estadísticas calculadas en el backend
`GET /timeblocks/stats` calcula los últimos 7 días en el servidor con una sola query MongoDB `$in`.
**Por qué:** Evitar traer todos los timeblocks al cliente para calcular stats en el browser. El backend está mejor posicionado para agregación.

## Open Questions

- `current_streak` se calcula de atrás hacia adelante hasta el primer día sin completados. ¿Debería considerar días sin bloques como "día neutral" o como ruptura de racha?
