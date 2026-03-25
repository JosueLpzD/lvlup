# Contracts Standards — LvlUp

Stack: Solidity 0.8.24 · Foundry · OpenZeppelin 5.x · Base Network (Base Sepolia + Base)

> Estos estándares son obligatorios. Léelos antes de escribir cualquier código Solidity.

---

## Solidity — Estándares Generales

- Target `^0.8.24` — nunca pragmas flotantes en contratos de producción.
- Heredar de OpenZeppelin cuando la funcionalidad existe — no reimplementar patrones estándar.
- Contratos que manejan fondos de usuarios deben ser pausables (`Pausable`).
- **Custom errors** en vez de `require` con strings — menos gas, mejor DX.
- `msg.sender` siempre para autorización — **nunca** `tx.origin`.
- Marcar funciones que no modifican estado como `view` o `pure`.

## Contratos Deployados (Base Sepolia)

| Contrato | Dirección | Propósito |
|---|---|---|
| `LvlUpToken` | `0xC5290687cd3b687F2b265c52604Ff6d8C1264cca` | ERC-20 con `MINTER_ROLE`, max supply 100M |
| `HabitStaking` | `0xDC93b896E605634bb7fD83B07e0FFc7fbab90557` | Stake-to-earn: bloquear tokens, recompensar/penalizar |
| `HabitEscrow` | `0xc5e50c228cb88c752CDAa31270156D977c14Bb9C` | Escrow ETH por `(user, weekId)`, liquidado con EIP-712 |

Después de cualquier redeployment, actualizar ABIs y direcciones en `frontend/src/lib/contracts.ts` inmediatamente.

## Seguridad — Patrón CEI (OBLIGATORIO)

Checks-Effects-Interactions en **todas** las funciones con llamadas externas:

```solidity
function withdraw(uint256 amount) external {
    // 1. CHECKS — validar condiciones
    require(balances[msg.sender] >= amount, "Insufficient");
    // 2. EFFECTS — actualizar estado ANTES de llamadas externas
    balances[msg.sender] -= amount;
    // 3. INTERACTIONS — llamadas externas siempre al final
    (bool success, ) = msg.sender.call{value: amount}("");
    require(success, "Transfer failed");
}
```

**Reglas de seguridad:**
- `ReentrancyGuard` de OpenZeppelin en funciones con transferencias ETH/tokens.
- `AccessControl` para roles múltiples, `Ownable` para control simple.
- Validar todos los parámetros de entrada al inicio de cada función.
- Invalidar firmas después de usarlas — trackear nonces o pares `(user, weekId)` usados.

## EIP-712 (HabitEscrow)

```
1. Usuario deposita ETH → deposit(weekId)
2. Fin de semana: backend evalúa hábitos
3. Backend genera firma EIP-712 con amountToReturn
4. Usuario llama withdraw(weekId, amountToReturn, deadline, signature)
5. Contrato verifica firma y devuelve la porción ganada (penaliza el resto)
```

El struct debe coincidir **exactamente** entre contrato y backend:

```solidity
struct Settlement {
    address user;
    uint256 weekId;
    uint256 amountToReturn;
    uint256 deadline;
}
```

- Domain separator: incluir `name`, `version`, `chainId`, `verifyingContract`.
- Verificar que `deadline` no ha pasado antes de procesar.
- Nunca reusar una firma — marcar como usada después del primer uso.

## Eventos

- Emitir un evento para todo cambio de estado relevante al frontend o indexers.
- Nombres en tiempo pasado: `Staked`, `Withdrawn`, `RewardPaid`, `PenaltyApplied`.
- **SIEMPRE** indexar parámetros `address` en eventos.

## Optimización de Gas

| Técnica | Ahorro | Ejemplo |
|---|---|---|
| Pack storage | ~20k gas | `uint128 a; uint128 b;` en el mismo slot |
| `calldata` vs `memory` | ~200 gas | `function f(bytes calldata data)` |
| Custom errors | ~50 gas | `error Unauthorized();` |
| `unchecked` math | ~40 gas | `unchecked { i++; }` en loops |

- Preferir `uint256` sobre uints más pequeños salvo para packing en structs.
- Evitar loops sobre arrays sin límite en funciones que modifican estado.

## Testing (Foundry)

```solidity
// test/MyContract.t.sol
pragma solidity ^0.8.24;
import {Test, console} from "forge-std/Test.sol";
import {MyContract} from "../src/MyContract.sol";

contract MyContractTest is Test {
    MyContract public target;
    address public user = address(0x1);

    function setUp() public {
        target = new MyContract();
    }

    function test_AlgoEspecifico() public { ... }

    function testFuzz_ConInputsAleatorios(uint256 amount) public {
        amount = bound(amount, 1, 1_000_000 ether);
        // ...
    }
}
```

**Reglas de testing:**
- Toda función pública/externa requiere al menos un test.
- Cubrir: happy path, revert cases, edge cases (zero, max, callers no autorizados).
- Fuzz testing en funciones que aceptan input numérico del usuario.
- Nunca testear sin verificar eventos — usar `vm.expectEmit`.

### Cheatcodes más usados

```solidity
vm.prank(user);                          // Siguiente llamada como `user`
vm.startPrank(user); ... vm.stopPrank(); // Múltiples llamadas como `user`
vm.deal(user, 10 ether);                 // Dar ETH a una dirección
vm.warp(block.timestamp + 7 days);       // Avanzar tiempo
vm.expectRevert(ContractError.selector); // Esperar revert específico
vm.expectEmit(true, true, false, true);  // Esperar un evento
```

## Comandos Foundry

```bash
forge build                                           # Compilar
forge test                                            # Todos los tests
forge test --match-test testNombreFuncion -vvv        # Test específico
forge coverage                                        # Reporte de cobertura
forge snapshot                                        # Gas snapshot
forge script script/Deploy.s.sol --rpc-url base_sepolia --broadcast          # Deploy
forge script script/Deploy.s.sol --rpc-url base_sepolia --broadcast --verify # Deploy + verify
```

## Checklist antes de deploy a mainnet

- [ ] Todos los tests pasan con `forge test`
- [ ] Fuzz testing ejecutado con suficientes runs
- [ ] Patrón CEI en todas las funciones con calls externas
- [ ] `ReentrancyGuard` en funciones con transferencias ETH/tokens
- [ ] Access control en todas las funciones admin
- [ ] Custom errors implementados (no strings en require)
- [ ] Eventos emitidos para todos los cambios de estado
- [ ] ABIs actualizados en `frontend/src/lib/contracts.ts`
- [ ] Auditoría de seguridad completada
