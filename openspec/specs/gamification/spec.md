## Purpose

Sistema de gamificación que convierte la productividad diaria en un RPG. El estado (usuario, hábitos, recompensas, historial) vive en un Zustand store en el cliente y se sincroniza con el backend en cada mutación. Cada acción del usuario genera XP, gold, y progresión de atributos.

## Requirements

### Requirement: El estado de juego se carga desde el backend al conectar wallet
El sistema SHALL cargar el perfil completo del usuario (user, habits, rewards, history) desde `GET /users/:address` cuando el usuario conecta su wallet.

#### Scenario: Carga exitosa
- **WHEN** el usuario conecta su wallet y `fetchUser(address)` se ejecuta
- **THEN** el store se actualiza con `{user, habits, rewards, history}` del servidor y se establece `walletAddress`

#### Scenario: Sin hábitos en servidor
- **WHEN** el servidor devuelve `habits: []`
- **THEN** el store establece `habits: []` sin aplicar hábitos por defecto del estado inicial

### Requirement: Completar un hábito genera XP, gold y actualiza el streak
El sistema SHALL registrar la fecha de completado, incrementar el streak, y otorgar XP y gold correspondientes al valor del hábito.

#### Scenario: Completar hábito exitoso
- **WHEN** el usuario llama `completeHabit(habitId)` y el hábito no fue completado hoy
- **THEN** la fecha de hoy se agrega a `completedDates`, `streak` incrementa en 1, se gana `habit.xpValue` XP en el atributo del hábito, y `gold += Math.floor(xpValue * 0.5)`

#### Scenario: Hábito ya completado hoy ignorado
- **WHEN** la fecha de hoy ya está en `completedDates`
- **THEN** no se realiza ninguna acción

### Requirement: El XP determina el nivel del personaje
El sistema SHALL calcular el nivel automáticamente en cada ganancia de XP usando un array de umbrales `LEVEL_THRESHOLDS`.

#### Scenario: Level up automático
- **WHEN** `totalXP` supera el `minXP` de un nivel superior
- **THEN** `level` se actualiza al nivel correspondiente en la misma operación de `addXP`

#### Scenario: XP de atributo independiente
- **WHEN** se gana XP con un hábito de `attribute: "strength"`
- **THEN** `attributes.strength` incrementa con el mismo valor que `totalXP`

### Requirement: Cada mutación del store sincroniza con el backend
El sistema SHALL llamar `syncState()` después de cada `addXP`, `completeHabit`, `addHabit`, y `resetProgress`, enviando el estado completo via `PUT /users/:address/state`.

#### Scenario: Sync exitoso
- **WHEN** `syncState()` se ejecuta con `walletAddress` definido
- **THEN** se hace PUT a `/users/:address/state` con `{user, habits, rewards, history}`

#### Scenario: Sync sin wallet ignorado
- **WHEN** `walletAddress` es null
- **THEN** `syncState()` retorna sin hacer ningún request

### Requirement: CharacterHUD muestra balance de $LVLUP
El sistema SHALL mostrar el balance del token $LVLUP del usuario conectado junto a Oro y ETH en el CharacterHUD.

#### Scenario: Balance visible con wallet conectada
- **WHEN** la wallet está conectada y `useTokenBalance` retorna un valor
- **THEN** CharacterHUD muestra la sección $LVLUP con el balance formateado a 0 decimales

#### Scenario: Loading state
- **WHEN** `isLvlupLoading === true`
- **THEN** CharacterHUD muestra '...' en lugar del balance
