## Purpose

MVP del commitment loop ETH: flujo completo de depósito → completar hábitos → liquidar semanal, con feedback visual en todos los eventos importantes. Staking de $LVLUP deshabilitado en la UI para enfocar el producto en el loop ETH.

## Requirements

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

### Requirement: El usuario recibe feedback visual al completar un hábito
El sistema SHALL mostrar un toast con el emoji y nombre del hábito y el progreso del día.

#### Scenario: Toast de hábito completado
- **WHEN** `handleComplete(id)` ejecuta con éxito en TimeBlockPlanner
- **THEN** aparece toast con `${emoji} ${nombre} completado` y `${completedToday}/${totalToday} bloques hoy`

### Requirement: CharacterHUD muestra balance de $LVLUP
El sistema SHALL mostrar el balance del token $LVLUP del usuario conectado junto a Oro y ETH.

#### Scenario: Balance visible con wallet conectada
- **WHEN** la wallet está conectada y `useTokenBalance` retorna un valor
- **THEN** CharacterHUD muestra la sección $LVLUP con el balance formateado a 0 decimales

#### Scenario: Loading state
- **WHEN** `isLvlupLoading === true`
- **THEN** CharacterHUD muestra '...' en lugar del balance

### Requirement: Staking deshabilitado en la UI
El sistema SHALL no mostrar ningún componente de staking o HabitStaking en la interfaz principal.

#### Scenario: Sin UI de staking
- **WHEN** el usuario navega por la aplicación completa
- **THEN** no aparece ningún componente StakingCard ni referencia a HabitStaking
