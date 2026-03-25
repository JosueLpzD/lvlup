## Context

El sistema de gamificación transforma la productividad en un RPG. El estado completo (usuario, hábitos, recompensas, historial) vive en un Zustand store en el cliente. Cada mutación persiste en el backend via `PUT /users/:address/state`. Al conectar la wallet, se carga el perfil del servidor via `GET /users/:address`.

## Goals / Non-Goals

**Goals:** Documentar el modelo de datos, las reglas de XP/gold/level, y el ciclo de sincronización.
**Non-Goals:** Cambiar la economía del juego.

## Decisions

### Zustand como fuente de verdad en cliente
Todo el estado de juego está en el store. El backend es persistencia, no source of truth en runtime.
**Por qué:** Permite UX instantánea (sin esperar al server) y simplifica la lógica de UI.

### Sincronización optimista en cada mutación
Cada `addXP`, `completeHabit`, `addHabit` llama `syncState()` después del `set()`. La UI se actualiza inmediatamente, el server se actualiza de forma asíncrona.
**Por qué:** El juego debe sentirse responsivo. Los fallos de red son silenciosos (solo se loguean) para no interrumpir la experiencia.

### Gold = 0.5x XP
`gold += Math.floor(xpValue * 0.5)`. El gold se gana automáticamente al ganar XP, no es una moneda separada que el usuario gestiona.
**Por qué:** Reduce la fricción. El usuario solo piensa en completar hábitos, no en dos economías paralelas.

### Level-up via LEVEL_THRESHOLDS lookup
Los niveles se calculan buscando en un array de umbrales `{level, minXP}`. No hay fórmula dinámica.
**Por qué:** Permite ajustar la curva de progresión sin cambiar código — solo el array de thresholds.

### Atributos por tipo de hábito
Cada hábito tiene un `attribute` (strength, intellect, spirit, vitality). El XP ganado sube tanto el XP total como el XP del atributo correspondiente.
**Por qué:** Añade dimensión RPG al sistema. El usuario especializa su personaje según sus hábitos.

## Open Questions

- `buyReward` está como TODO en el store. La lógica del LootShop está pendiente de implementar.
