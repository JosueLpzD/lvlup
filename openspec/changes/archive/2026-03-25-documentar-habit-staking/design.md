## Context

HabitStaking permite a los usuarios bloquear tokens $LVLUP apostando a sus hábitos de la semana. El backend reporta cada hábito completado on-chain usando `REPORTER_ROLE`. Al final del ciclo (7 días por defecto), el usuario reclama sus tokens con recompensas calculadas proporcionalmente a los hábitos cumplidos. Quienes no cumplen pierden tokens al penalty pool, que luego se distribuye como bonus entre los cumplidores.

## Goals / Non-Goals

**Goals:** Documentar la economía, el ciclo de vida del stake, y las decisiones de diseño.
**Non-Goals:** Cambiar el contrato o sus parámetros.

## Decisions

### Cálculo proporcional (no binario)
El usuario recupera `amount * (habitsCompleted / habitsRequired)`. Si cumplió 3 de 5 → recupera 60% del stake. No es todo-o-nada.
**Por qué:** Penalizar el incumplimiento parcial es más justo y reduce el riesgo de que usuarios abandonen al fallar un hábito.

### Penalty pool compartido
Los tokens penalizados no se queman ni van a tesorería — se redistribuyen como bonus entre los cumplidores proporcional a su completion rate, con cap en `penaltyPool / 10` por usuario.
**Por qué:** Crea un incentivo adicional para cumplir más que los demás usuarios, no solo cumplir el mínimo.

### REPORTER_ROLE en vez de firma por hábito
El backend llama `reportHabitCompleted(user)` directamente usando `AccessControl`. No hay firma por evento como en HabitEscrow.
**Por qué:** Los hábitos se reportan frecuentemente (varios por día). Generar una firma EIP-712 por cada reporte sería costoso en UX. El modelo de confianza aquí es "el backend tiene el rol", no "el usuario presenta una prueba".

### Un stake activo por usuario a la vez
`if (stakes[msg.sender].active) revert AlreadyStaking()` — no se puede tener dos stakes simultáneos.
**Por qué:** Simplifica la contabilidad y evita bugs de solapamiento de ciclos.

## Risks / Trade-offs

- **Backend centralizado** → Si el backend falla, los hábitos no se reportan y el usuario es penalizado injustamente. Mitigación futura: mecanismo de disputa o auto-reporte con prueba.
- **Penalty pool bonus impredecible** → El usuario no sabe cuánto bonus recibirá hasta el momento del claim porque depende del comportamiento de otros usuarios. Esto es intencional (mecánica de juego), pero debe comunicarse en la UI.

## Open Questions

- ¿Cómo decide el backend cuándo llamar `reportHabitCompleted`? ¿Al completar un TimeBlock? ¿Manualmente? (pendiente documentar en `documentar-gamification`).
