## Why

El sistema de gamificación (XP, niveles, gold, atributos, hábitos) es el núcleo del frontend de LvlUp. Vive en el Zustand store y se sincroniza con el backend en cada mutación. Sin spec formal, cambios al cálculo de XP, gold, o level-up pueden romper la economía del juego silenciosamente.

## What Changes

Sin cambios de código. Documentación pura del sistema existente.

## Capabilities

### New Capabilities

- `gamification`: Estado global del juego (user stats, habits, rewards, history) gestionado en Zustand. Cubre: cálculo de XP y gold, level-up automático, completar hábitos con streak, sincronización con backend en cada mutación.

### Modified Capabilities

*(ninguna)*

## Impact

- `frontend/src/lib/store/gameStore.ts`
- `frontend/src/lib/gamification/types.ts`
- `backend/routes/user_routes.py` (PUT /users/:address/state, GET /users/:address)
