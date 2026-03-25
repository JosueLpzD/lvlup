## Why

El sistema HabitEscrow + Settlement ya existe y funciona en producción, pero no está documentado en OpenSpec. Sin documentación formal de sus requisitos, cualquier cambio futuro (nuevo frontend hook, cambio de backend signing, upgrade de contrato) puede romper el flujo sin que quede claro qué comportamiento se está violando.

## What Changes

- **Sin cambios de código.** Este change es documentación pura.
- Se crea `openspec/specs/habit-escrow-settlement/spec.md` con los requisitos formales del sistema.
- Cualquier change futuro que toque este flujo deberá referenciar y respetar esta spec.

## Capabilities

### New Capabilities

- `habit-escrow-settlement`: El flujo completo de compromisos semanales con ETH. Cubre depósito, evaluación off-chain por el oráculo, firma EIP-712, retiro on-chain y distribución de penalizaciones a la tesorería.

### Modified Capabilities

*(ninguna — solo documentación de lo existente)*

## Impact

- `contracts/src/finance/HabitEscrow.sol` — contrato principal documentado
- `backend/services/blockchain_signer.py` — servicio de firma EIP-712 documentado
- `frontend/src/hooks/blockchain/useHabitEscrow.ts` — hook de integración documentado
- `backend/routes/finance_routes.py` — endpoints de settlement documentados
