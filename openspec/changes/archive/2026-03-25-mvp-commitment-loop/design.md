## Context

El MVP simplifica LvlUp a su flujo más valioso: el compromiso semanal con ETH. Se removió HabitStaking de la UI porque introduce complejidad innecesaria para validar el producto. El foco es el loop ETH: depositar → completar timeblocks → liquidar con EIP-712.

## Goals / Non-Goals

**Goals:** MVP funcional con feedback visual completo en todos los eventos importantes.
**Non-Goals:** Staking de $LVLUP tokens, LootShop funcional, notificaciones push.

## Decisions

### sonner como sistema de toasts
Toaster configurado en el root layout con tema dark, posición bottom-right, y colores del design system (`hsl(240 10% 10%)`).
**Por qué:** sonner es el estándar de facto en el ecosistema Next.js/shadcn. No requiere context provider.

### $LVLUP como balance de solo lectura
Se muestra el balance del token en CharacterHUD pero no hay funcionalidad de stake desde la UI.
**Por qué:** El usuario necesita ver sus tokens para entender el sistema, pero el staking no es parte del MVP commitment loop.

### Staking deshabilitado en frontend (no eliminado del backend)
El StakingCard se remueve del UI pero `staking_routes.py` permanece en el backend.
**Por qué:** El staking puede re-habilitarse en el futuro. Mantener el backend evita trabajo de re-implementación.

## Open Questions

- LootShop `buyReward()` sigue siendo TODO — ¿es parte del siguiente milestone?
