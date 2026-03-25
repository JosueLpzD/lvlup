## ADDED Requirements

### Requirement: Usuario puede depositar ETH como compromiso semanal
El sistema SHALL permitir a cualquier dirección depositar ETH en el contrato especificando un `weekId`. Depósitos múltiples para el mismo `weekId` se acumulan (top-up permitido).

#### Scenario: Depósito exitoso
- **WHEN** el usuario llama `deposit(weekId)` con `msg.value > 0`
- **THEN** el contrato incrementa `deposits[user][weekId]` con el monto enviado y emite `Deposited(user, weekId, amount)`

#### Scenario: Depósito con valor cero rechazado
- **WHEN** el usuario llama `deposit(weekId)` con `msg.value == 0`
- **THEN** el contrato revierte con `InvalidAmount()`

#### Scenario: Top-up permitido
- **WHEN** el usuario llama `deposit(weekId)` por segunda vez con el mismo `weekId`
- **THEN** el nuevo monto se suma al depósito existente (no lo reemplaza)

---

### Requirement: El oráculo genera firma EIP-712 para autorizar retiros
El backend SHALL generar una firma EIP-712 usando el struct `Settlement` que autorice exactamente cuánto ETH devolver al usuario para un `weekId` dado.

#### Scenario: Firma generada correctamente
- **WHEN** el backend llama `generate_settlement_signature(user, week_id, amount_to_return, deadline, contract_address, chain_id)`
- **THEN** retorna una firma hex válida sobre el struct `Settlement{user, weekId, amountToReturn, deadline}` usando el domain `HabitEscrow v1` con el `chainId` y `verifyingContract` correctos

#### Scenario: Firma no portable entre contratos
- **WHEN** se intenta usar una firma generada para un contrato en otra dirección o chain
- **THEN** el contrato rechaza la firma con `InvalidSignature()`

---

### Requirement: Usuario puede retirar fondos presentando firma del oráculo
El sistema SHALL permitir al usuario ejecutar `withdraw(weekId, amountToReturn, deadline, signature)`. El contrato verifica la firma, devuelve `amountToReturn` al usuario y envía la penalización a la tesorería.

#### Scenario: Retiro exitoso con penalización parcial
- **WHEN** el usuario llama `withdraw` con firma válida, dentro del deadline, y `amountToReturn < totalDeposited`
- **THEN** el contrato transfiere `amountToReturn` al usuario, transfiere `totalDeposited - amountToReturn` a `treasury`, borra el depósito, marca la firma como usada, y emite `Withdrawn(user, weekId, amountToReturn, penalty)`

#### Scenario: Retiro total (sin penalización)
- **WHEN** el usuario llama `withdraw` con `amountToReturn == totalDeposited`
- **THEN** el contrato transfiere el total al usuario y envía `0` a tesorería

#### Scenario: Firma expirada rechazada
- **WHEN** `block.timestamp > deadline`
- **THEN** el contrato revierte con `SignatureExpired()`

#### Scenario: Firma reutilizada rechazada
- **WHEN** el usuario intenta usar la misma firma por segunda vez
- **THEN** el contrato revierte con `SignatureUsed()`

#### Scenario: Firma de otro firmante rechazada
- **WHEN** la firma fue generada por una clave distinta a `oracleSigner`
- **THEN** el contrato revierte con `InvalidSignature()`

#### Scenario: Retiro sin depósito previo rechazado
- **WHEN** `deposits[user][weekId] == 0`
- **THEN** el contrato revierte con `NoDepositFound()`

#### Scenario: `amountToReturn` mayor al depósito rechazado
- **WHEN** `amountToReturn > deposits[user][weekId]`
- **THEN** el contrato revierte con `InvalidAmount()`

---

### Requirement: El frontend solicita firma al backend y ejecuta el retiro
El hook `useHabitEscrow` SHALL orquestar el flujo completo del lado del cliente: leer el depósito actual, solicitar la firma al backend, y ejecutar la transacción on-chain.

#### Scenario: Flujo de settlement exitoso
- **WHEN** el usuario invoca `settleAndWithdraw()`
- **THEN** el hook POST al endpoint `/finance/settlement/sign` con `{user_address, week_id, deposit_amount}`, recibe `{signature, amount_to_return, deadline, week_id}`, y llama `withdraw()` on-chain con esos parámetros

#### Scenario: Modo debug disponible
- **WHEN** `settleAndWithdraw(isDebug=true)` es invocado
- **THEN** el hook usa el endpoint `/finance/debug/settle` en lugar de `/finance/settlement/sign`

#### Scenario: Lectura del depósito actual
- **WHEN** el hook está montado con una wallet conectada
- **THEN** lee `deposits[address][weekId]` del contrato y expone el valor formateado en ETH via `depositAmount`
