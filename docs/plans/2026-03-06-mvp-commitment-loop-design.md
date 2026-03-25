# MVP Design — Loop Único: ETH Commitment
**Fecha:** 2026-03-06
**Estado:** Aprobado por usuario

---

## Modelo de Negocio Simplificado

Un solo mecanismo de compromiso: el usuario deposita ETH, cumple hábitos durante la semana, y recupera su ETH al final (con penalización si falla).

El token `$LVLUP` existe en el contrato pero no tiene utilidad en este MVP — solo se muestra el balance en el HUD como información.

**Todo lo relacionado con staking ($LVLUP staking, HabitStaking contract) se elimina del frontend.**

---

## Flujo Completo

```
1. SETUP
   - Wallet conectada → perfil creado en backend
   - $LVLUP balance visible en CharacterHUD (solo lectura)

2. COMPROMISO
   - Usuario ingresa monto en ETH
   - Selecciona modo HARD (todos los hábitos) o CUSTOM (hábitos específicos)
   - Deposita ETH en HabitEscrow(weekId)
   - Backend guarda config: user_address, week_id, mode, selected_habits

3. USO DIARIO
   - Usuario crea timeblocks en el planificador
   - Marca hábitos como completados
   - Backend registra completion en MongoDB
   - Toast: "Hábito completado ✅ (N/M esta semana)"

4. LIQUIDACIÓN (fin de semana)
   - DevTools time-travel activa el botón cuando simulatedWeek > contractWeek
   - Usuario clica "Liquidar y Reclamar"
   - Backend calcula payout:
     - ≥80% completados → devuelve 100%
     - <80% completados → penalización 10% (devuelve 90%)
   - Backend firma EIP-712 settlement
   - Usuario confirma en MetaMask
   - Toast: "¡Semana completada! Recibiste X ETH 🏆"
```

---

## Piezas a Implementar

| # | Pieza | Tipo | Archivo(s) |
|---|-------|------|-----------|
| 1 | Eliminar StakingCard y referencias staking | Cleanup | `StakingCard.tsx`, `page.tsx`, `AppShell.tsx` |
| 2 | Sistema de toasts global | Nuevo | `frontend/src/components/ui/Toast.tsx`, `providers/` |
| 3 | $LVLUP balance en CharacterHUD | Modificar | `CharacterHUD.tsx`, `useTokenBalance.ts` |
| 4 | Toasts en flujo de commitment | Modificar | `CommitmentCard.tsx`, `useHabitEscrow.ts` |
| 5 | Toast en completion de timeblock | Modificar | `TimeBlockPlanner.tsx` |
| 6 | Validación end-to-end del loop | Testing | Manual |

---

## Lo que NO se toca

- `HabitEscrow.sol` — el contrato funciona correctamente
- `CommitmentCard.tsx` — flujo deposit/settle funciona
- `TimeBlockPlanner.tsx` — CRUD + completion funciona
- Backend `finance_routes.py` — cálculo de payout correcto
- DevTools time-travel — funciona para simular fin de semana

---

## Contratos Relevantes (Base Sepolia)

| Contrato | Dirección | Uso en MVP |
|----------|-----------|------------|
| `LvlUpToken` | `0xC529...4cca` | Solo leer balance |
| `HabitEscrow` | `0xc5e5...Bb9C` | Deposit + Withdraw |
| `HabitStaking` | `0xDC93...0557` | No se usa en MVP |
