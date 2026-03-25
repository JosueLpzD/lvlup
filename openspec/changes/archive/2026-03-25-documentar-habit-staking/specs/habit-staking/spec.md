## Purpose

Sistema stake-to-earn con tokens $LVLUP. Los usuarios bloquean tokens comprometiéndose a completar N hábitos en un ciclo de 7 días. El backend reporta cada hábito completado on-chain. Al final del ciclo, el usuario reclama tokens proporcionalmente a los hábitos cumplidos más un bonus del penalty pool de quienes no cumplieron.

## Requirements

### Requirement: Usuario puede stakear tokens comprometiéndose a N hábitos
El sistema SHALL permitir stakear cualquier cantidad de tokens $LVLUP especificando cuántos hábitos se compromete a completar en el ciclo. Solo se permite un stake activo por usuario a la vez.

#### Scenario: Stake exitoso
- **WHEN** el usuario llama `stake(amount, habitsRequired)` con `amount > 0` y `habitsRequired > 0` sin stake activo previo
- **THEN** el contrato transfiere `amount` tokens del usuario al contrato, registra el stake con `endTime = block.timestamp + stakeDuration`, y emite `Staked(user, amount, habitsRequired, endTime)`

#### Scenario: Stake con amount cero rechazado
- **WHEN** `amount == 0`
- **THEN** el contrato revierte con `InsufficientAmount()`

#### Scenario: Stake sin hábitos rechazado
- **WHEN** `habitsRequired == 0`
- **THEN** el contrato revierte con `ZeroHabits()`

#### Scenario: Segundo stake rechazado si hay uno activo
- **WHEN** el usuario ya tiene un stake con `active == true`
- **THEN** el contrato revierte con `AlreadyStaking()`

### Requirement: El backend reporta hábitos completados on-chain
El sistema SHALL permitir que direcciones con `REPORTER_ROLE` incrementen el contador de hábitos completados de un usuario activo. El contador no puede exceder `habitsRequired`.

#### Scenario: Reporte exitoso
- **WHEN** una dirección con `REPORTER_ROLE` llama `reportHabitCompleted(user)` y el usuario tiene stake activo con `habitsCompleted < habitsRequired`
- **THEN** `habitsCompleted` se incrementa en 1 y se emite `HabitCompleted(user, habitNumber)`

#### Scenario: Reporte ignorado si ya alcanzó el máximo
- **WHEN** `habitsCompleted >= habitsRequired`
- **THEN** el contrato no modifica el estado (silencioso, no revierte)

#### Scenario: Reporte rechazado si no hay stake activo
- **WHEN** el usuario no tiene stake activo
- **THEN** el contrato revierte con `NotStaking()`

### Requirement: Usuario puede reclamar recompensas al final del ciclo
El sistema SHALL calcular y transferir tokens al usuario al final del ciclo. La recompensa base es proporcional a los hábitos cumplidos. Un bonus adicional proviene del penalty pool.

#### Scenario: Claim con cumplimiento total
- **WHEN** `habitsCompleted == habitsRequired` y `block.timestamp >= endTime`
- **THEN** el usuario recibe el 100% del stake más su porción del penalty pool

#### Scenario: Claim con cumplimiento parcial
- **WHEN** `habitsCompleted < habitsRequired` y `block.timestamp >= endTime`
- **THEN** `baseReward = amount * (habitsCompleted / habitsRequired)`, `penalty = amount - baseReward` se agrega al `penaltyPool`, y el usuario recibe `baseReward + bonus`

#### Scenario: Claim antes del fin del ciclo rechazado
- **WHEN** `block.timestamp < endTime`
- **THEN** el contrato revierte con `StakePeriodNotEnded()`

#### Scenario: Doble claim rechazado
- **WHEN** el usuario ya reclamó (`claimed == true`)
- **THEN** el contrato revierte con `AlreadyClaimed()`

#### Scenario: Bonus del penalty pool
- **WHEN** el usuario cumplió al menos 1 hábito y `penaltyPool > 0`
- **THEN** `bonus = penaltyPool * completionRate / 10`, con cap en el `penaltyPool` disponible, y `penaltyPool` se reduce en el bonus pagado
