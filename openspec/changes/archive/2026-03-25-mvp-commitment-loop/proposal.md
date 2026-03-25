## Why

El MVP de LvlUp es el flujo de compromiso ETH completo: depositar → cumplir hábitos → liquidar. Todos los cambios de código ya estaban implementados al crear este change. Este change documenta el estado final del MVP y sirve como punto de validación oficial antes de declarar el MVP listo.

## What Changes

- Staking eliminado de la UI (StakingCard removido de page.tsx)
- sonner instalado como sistema global de toasts
- $LVLUP balance (solo lectura) integrado en CharacterHUD
- Toasts de feedback en CommitmentCard (depósito, settlement, error)
- Toasts de feedback en TimeBlockPlanner (completar hábito)

## Capabilities

### New Capabilities

- `mvp-commitment-loop`: Flujo ETH completo con feedback visual. Cubre: depósito con toast de confirmación, completar hábitos con toast de progreso, liquidación semanal con toast de resultado, y balance $LVLUP visible en HUD.

### Modified Capabilities

- `gamification`: CharacterHUD ahora muestra balance $LVLUP además de Oro y ETH.
- `habit-escrow-settlement`: CommitmentCard ahora tiene toasts integrados en todos los eventos on-chain.
- `timeblocks`: TimeBlockPlanner ahora muestra toast al completar cada bloque.

## Impact

- `frontend/src/app/page.tsx` — StakingCard removido
- `frontend/src/app/layout.tsx` — Toaster de sonner agregado
- `frontend/src/components/dashboard/CharacterHUD.tsx` — $LVLUP balance
- `frontend/src/components/dashboard/CommitmentCard.tsx` — toasts
- `frontend/src/components/productivity/TimeBlockPlanner.tsx` — toasts
