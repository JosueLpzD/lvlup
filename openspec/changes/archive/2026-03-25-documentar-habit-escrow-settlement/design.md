## Context

HabitEscrow es el contrato de compromisos semanales de LvlUp. Los usuarios depositan ETH como "apuesta" a sus hábitos de la semana. Al final de cada semana, el backend (oráculo) evalúa cuántos hábitos se completaron, genera una firma EIP-712 autorizando el retiro parcial o total, y el usuario ejecuta la transacción on-chain. La diferencia entre el depósito y el monto retornado es la penalización, que va a la tesorería del proyecto.

Este documento describe la arquitectura del sistema existente, no propone cambios.

## Goals / Non-Goals

**Goals:**
- Documentar la arquitectura y las decisiones técnicas del flujo
- Servir como referencia para futuros changes que toquen este sistema

**Non-Goals:**
- Cambiar cualquier comportamiento existente
- Proponer mejoras

## Decisions

### EIP-712 para autorización del retiro
**Decisión:** El backend firma un struct `Settlement` con EIP-712 typed data en lugar de un mensaje arbitrario (keccak simple).

**Por qué:** EIP-712 produce firmas legibles por el usuario en wallets como MetaMask (muestra campos con nombre en lugar de un hash opaco). Además, el domain separator incluye `chainId` y `verifyingContract`, lo que hace que las firmas no sean portables entre contratos o cadenas.

**Alternativa descartada:** Mensaje keccak simple — usado en `generate_claim_signature` para recompensas de hábitos, pero descartado para settlement porque los montos de ETH involucrados justifican la transparencia de EIP-712.

### Firma única por digest (anti-replay)
**Decisión:** El contrato guarda un mapping `isSignatureUsed[digest] → bool`. Una vez usada, la firma no puede reutilizarse.

**Por qué:** Sin esto, un usuario podría llamar `withdraw()` múltiples veces con la misma firma del oráculo.

### Penalización directa a tesorería
**Decisión:** La diferencia `totalDeposited - amountToReturn` se transfiere en la misma transacción directamente a `treasury`.

**Por qué:** Simplifica la contabilidad on-chain. El oráculo ya calculó la penalización off-chain al determinar `amountToReturn`.

### Top-up permitido mid-week
**Decisión:** `deposit()` usa `+=` en lugar de requerir que no exista depósito previo.

**Por qué:** El usuario puede querer aumentar su compromiso después del depósito inicial. No hay razón para bloquearlo.

## Risks / Trade-offs

- **Oráculo centralizado** → El sistema depende de que el backend sea honesto al calcular `amountToReturn`. Mitigación: la firma incluye `deadline` para limitar la ventana de validez; a futuro un sistema de disputa on-chain podría reemplazar la confianza ciega.
- **Deadline corto** → Si el backend genera una firma con deadline muy corto, el usuario puede no tener tiempo para enviar la transacción. Mitigación: el backend debe usar deadlines de al menos 24h.
- **Reentrancia** → Mitigado con `ReentrancyGuard` y el patrón CEI: el depósito se borra (`delete deposits[msg.sender][weekId]`) antes de las transferencias.

## Migration Plan

*(N/A — este change no despliega nada)*

## Open Questions

- ¿Cómo se calcula exactamente `amountToReturn` en el backend? La lógica de evaluación de hábitos no está documentada aún (pendiente en change `documentar-sistema-habitos`).
- ¿Cuál es el porcentaje de penalización por hábito fallido? ¿Es proporcional o fijo?
