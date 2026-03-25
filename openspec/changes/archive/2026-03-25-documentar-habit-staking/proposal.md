## Why

HabitStaking es el contrato stake-to-earn con tokens $LVLUP. Existe y funciona en producción pero no tiene spec formal. Sin documentación, cambios futuros al cálculo de recompensas o al ciclo de staking podrían romper el balance económico del juego sin una referencia clara de los requisitos.

## What Changes

Sin cambios de código. Documentación pura del sistema existente.

## Capabilities

### New Capabilities

- `habit-staking`: Sistema de stake-to-earn con tokens $LVLUP. Cubre el ciclo completo: stake de tokens, reporte de hábitos por el backend (REPORTER_ROLE), cálculo proporcional de recompensas + bonus del penalty pool, y claim al final del ciclo.

### Modified Capabilities

*(ninguna)*

## Impact

- `contracts/src/rewards/HabitStaking.sol`
- `frontend/src/hooks/blockchain/useStaking.ts`
- `backend/routes/staking_routes.py`
