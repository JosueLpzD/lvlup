## Purpose

Sistema de compromisos semanales con ETH. Los usuarios depositan ETH como apuesta a sus hábitos de la semana. Al cierre, el oráculo (backend) evalúa los hábitos completados, firma un monto de retorno via EIP-712, y el usuario ejecuta el retiro on-chain. La diferencia entre el depósito y el monto retornado es la penalización, que va a la tesorería del proyecto.

## Requirements

### Requirement: Usuario puede depositar ETH como compromiso semanal
El sistema SHALL permitir a cualquier dirección depositar ETH especificando un `weekId`. Depósitos múltiples para el mismo `weekId` se acumulan (top-up permitido).

#### Scenario: Depósito exitoso
- **WHEN** el usuario llama `deposit(weekId)` con `msg.value > 0`
- **THEN** el contrato incrementa `deposits[user][weekId]` con el monto enviado y emite `Deposited(user, weekId, amount)`

#### Scenario: Depósito con valor cero rechazado
- **WHEN** el usuario llama `deposit(weekId)` con `msg.value == 0`
- **THEN** el contrato revierte con `InvalidAmount()`

#### Scenario: Top-up permitido
- **WHEN** el usuario llama `deposit(weekId)` por segunda vez con el mismo `weekId`
- **THEN** el nuevo monto se suma al depósito existente

### Requirement: El oráculo genera firma EIP-712 para autorizar retiros
El backend SHALL generar una firma EIP-712 usando el struct `Settlement{user, weekId, amountToReturn, deadline}` con domain `HabitEscrow v1`, incluyendo `chainId` y `verifyingContract`.

#### Scenario: Firma generada correctamente
- **WHEN** el backend llama `generate_settlement_signature(user, week_id, amount_to_return, deadline, contract_address, chain_id)`
- **THEN** retorna una firma hex válida que el contrato verifica con `ECDSA.recover`

#### Scenario: Firma no portable entre contratos
- **WHEN** se usa una firma generada para un contrato distinto o en otra chain
- **THEN** el contrato rechaza la firma con `InvalidSignature()`

### Requirement: Usuario puede retirar fondos presentando firma del oráculo
El sistema SHALL permitir `withdraw(weekId, amountToReturn, deadline, signature)`. El contrato verifica la firma, devuelve `amountToReturn` al usuario y envía la penalización a la tesorería en la misma transacción.

#### Scenario: Retiro exitoso con penalización parcial
- **WHEN** el usuario llama `withdraw` con firma válida, dentro del deadline, y `amountToReturn < totalDeposited`
- **THEN** el contrato transfiere `amountToReturn` al usuario, `totalDeposited - amountToReturn` a `treasury`, borra el depósito, marca la firma como usada, y emite `Withdrawn(user, weekId, amountToReturn, penalty)`

#### Scenario: Retiro total sin penalización
- **WHEN** `amountToReturn == totalDeposited`
- **THEN** el contrato transfiere el total al usuario y envía `0` a tesorería

#### Scenario: Firma expirada rechazada
- **WHEN** `block.timestamp > deadline`
- **THEN** el contrato revierte con `SignatureExpired()`

#### Scenario: Firma reutilizada rechazada
- **WHEN** el digest de la firma ya está marcado como usado
- **THEN** el contrato revierte con `SignatureUsed()`

#### Scenario: Firma de firmante incorrecto rechazada
- **WHEN** la firma fue generada por una clave distinta a `oracleSigner`
- **THEN** el contrato revierte con `InvalidSignature()`

#### Scenario: Retiro sin depósito previo rechazado
- **WHEN** `deposits[user][weekId] == 0`
- **THEN** el contrato revierte con `NoDepositFound()`

#### Scenario: amountToReturn mayor al depósito rechazado
- **WHEN** `amountToReturn > deposits[user][weekId]`
- **THEN** el contrato revierte con `InvalidAmount()`

### Requirement: El frontend orquesta el flujo completo de settlement
El hook `useHabitEscrow` SHALL solicitar la firma al backend y ejecutar la transacción on-chain en un solo flujo.

#### Scenario: Flujo de settlement exitoso
- **WHEN** el usuario invoca `settleAndWithdraw()`
- **THEN** el hook POST a `/finance/settlement/sign` con `{user_address, week_id, deposit_amount}`, recibe `{signature, amount_to_return, deadline, week_id}`, y llama `withdraw()` on-chain

#### Scenario: Modo debug disponible
- **WHEN** `settleAndWithdraw(isDebug=true)` es invocado
- **THEN** el hook usa `/finance/debug/settle` en lugar de `/finance/settlement/sign`

#### Scenario: Lectura del depósito actual
- **WHEN** el hook está montado con wallet conectada
- **THEN** lee `deposits[address][weekId]` del contrato y expone el valor en ETH via `depositAmount`

### Requirement: El usuario recibe feedback visual al depositar ETH
El sistema SHALL mostrar un toast de éxito cuando la transacción de depósito se confirma on-chain.

#### Scenario: Toast de depósito exitoso
- **WHEN** `isSuccess && actionType === 'DEPOSIT'`
- **THEN** aparece toast con título "¡Compromiso activado! 🔒" y descripción con el weekId

### Requirement: El usuario recibe feedback visual al liquidar
El sistema SHALL mostrar un toast de éxito con el ETH recuperado cuando el settlement se confirma.

#### Scenario: Toast de settlement exitoso
- **WHEN** `isSuccess && actionType === 'SETTLE'`
- **THEN** aparece toast con título "¡Semana completada! 🏆" y el monto ETH recuperado en la descripción
