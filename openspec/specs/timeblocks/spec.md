## Purpose

Sistema de planificación de tiempo diaria. Los usuarios crean bloques de tiempo asociados a hábitos, los reordenan con drag-and-drop, los marcan como completados durante el día, y al cerrar el día los incompletos se marcan como fallados. Las estadísticas de 7 días alimentan los gráficos de progreso del dashboard.

## Requirements

### Requirement: Usuario puede crear un bloque de tiempo
El sistema SHALL crear un bloque de tiempo para un usuario en una fecha y hora específica. Si ya existe un bloque idéntico, devuelve el existente sin crear duplicado.

#### Scenario: Creación exitosa
- **WHEN** POST `/timeblocks` con `{user_address, date, start_time, end_time, habit_id, ...}` y no existe bloque idéntico
- **THEN** el bloque se inserta en MongoDB y se devuelve `{id, message: "Bloque creado"}`

#### Scenario: Duplicado silenciado
- **WHEN** ya existe un bloque con el mismo `(user_address, date, start_time, habit_id)`
- **THEN** se devuelve el ID del existente con `message: "Bloque ya existente (no duplicado)"` sin insertar nuevo

### Requirement: Usuario puede leer sus bloques por fecha
El sistema SHALL retornar todos los bloques de un usuario, opcionalmente filtrados por fecha.

#### Scenario: Lectura por fecha
- **WHEN** GET `/timeblocks?user_address=0x...&date=2026-03-25`
- **THEN** se devuelven solo los bloques de ese usuario para esa fecha

#### Scenario: Lectura sin filtro de fecha
- **WHEN** GET `/timeblocks?user_address=0x...`
- **THEN** se devuelven todos los bloques del usuario (máximo 200)

### Requirement: Usuario puede marcar un bloque como completado o pendiente
El sistema SHALL actualizar el campo `completed` de un bloque verificando que pertenece al usuario.

#### Scenario: Marcar completado exitoso
- **WHEN** PUT `/timeblocks/{id}?user_address=0x...&completed=true`
- **THEN** el campo `completed` se actualiza a `true`

#### Scenario: Bloque de otro usuario rechazado
- **WHEN** el `user_address` no coincide con el propietario del bloque
- **THEN** retorna 404

### Requirement: Usuario puede actualizar la duración de un bloque via drag-and-drop
El sistema SHALL actualizar `start_time` y `end_time` de un bloque verificando propiedad.

#### Scenario: Actualización de duración exitosa
- **WHEN** PUT `/timeblocks/{id}/duration?user_address=0x...&start_time=09:00&end_time=10:00`
- **THEN** el bloque se actualiza con los nuevos horarios

### Requirement: Usuario puede eliminar un bloque
El sistema SHALL eliminar un bloque verificando que pertenece al usuario.

#### Scenario: Eliminación exitosa
- **WHEN** DELETE `/timeblocks/{id}?user_address=0x...`
- **THEN** el bloque se elimina y se devuelve `{message: "Bloque eliminado correctamente"}`

#### Scenario: Bloque no encontrado
- **WHEN** el ID no existe o no pertenece al usuario
- **THEN** retorna 404

### Requirement: El sistema marca como fallados los bloques incompletos al cerrar el día
El sistema SHALL marcar como `failed: true` todos los bloques `completed: false` de un usuario para una fecha específica.

#### Scenario: Cierre de día exitoso
- **WHEN** PUT `/timeblocks/mark-failed?user_address=0x...&date=2026-03-24`
- **THEN** todos los bloques de esa fecha con `completed: false` y `failed ≠ true` se actualizan a `failed: true`

#### Scenario: Respuesta con conteo
- **WHEN** la operación completa
- **THEN** retorna `{marked_failed: N, message: "N bloques marcados como fallados para YYYY-MM-DD"}`

### Requirement: El sistema provee estadísticas de los últimos 7 días
El sistema SHALL calcular en una sola query: total de bloques, completados, completion rate, y racha consecutiva de días con al menos 1 bloque completado.

#### Scenario: Stats exitosas
- **WHEN** GET `/timeblocks/stats?user_address=0x...`
- **THEN** retorna `{daily: [{date, total, completed}×7], weekly_total, weekly_completed, completion_rate, current_streak}`

#### Scenario: Sin bloques en el periodo
- **WHEN** el usuario no tiene bloques en los últimos 7 días
- **THEN** retorna `completion_rate: 0` y `current_streak: 0`

### Requirement: El usuario recibe feedback visual al completar un hábito
El sistema SHALL mostrar un toast con el emoji y nombre del hábito y el progreso del día cuando se marca un timeblock como completado.

#### Scenario: Toast de hábito completado
- **WHEN** `handleComplete(id)` ejecuta con éxito en TimeBlockPlanner
- **THEN** aparece toast con `${emoji} ${nombre} completado` y `${completedToday}/${totalToday} bloques hoy`
