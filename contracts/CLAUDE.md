# CLAUDE.md — Contracts

This file provides guidance to Claude Code when working inside the `contracts/` directory.

## Stack

- **Lenguaje:** Solidity 0.8.24
- **Toolchain:** Foundry (forge, cast, anvil)
- **Librerías:** OpenZeppelin Contracts
- **Red:** Base Network (L2 de Coinbase)

---

## Comandos Foundry

```bash
forge build                                    # Compilar contratos
forge test                                     # Ejecutar todos los tests
forge test --match-test testNombreFuncion -vvv # Test específico con verbose
forge coverage                                 # Reporte de cobertura
forge snapshot                                 # Gas snapshot
forge script script/Deploy.s.sol --rpc-url base_sepolia --broadcast          # Deploy
forge script script/Deploy.s.sol --rpc-url base_sepolia --broadcast --verify # Deploy + verify
```

---

## Contratos Deployados (Base Sepolia)

| Contrato | Dirección | Propósito |
|---|---|---|
| `LvlUpToken` | `0xC5290687cd3b687F2b265c52604Ff6d8C1264cca` | ERC-20 con `MINTER_ROLE`, max supply 100M |
| `HabitStaking` | `0xDC93b896E605634bb7fD83B07e0FFc7fbab90557` | Stake-to-earn: bloquear tokens y ganar por hábitos |
| `HabitEscrow` | `0xc5e50c228cb88c752CDAa31270156D977c14Bb9C` | Escrow ETH por `(user, weekId)`, liquidado con firma EIP-712 |

Si se redeploya un contrato, actualizar las direcciones en `frontend/src/lib/contracts.ts`.

---

## Estructura de Tests (Foundry)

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

### Cheatcodes (vm) más usados

```solidity
vm.prank(user);                          // Siguiente llamada como `user`
vm.startPrank(user); ... vm.stopPrank(); // Múltiples llamadas como `user`
vm.deal(user, 10 ether);                 // Dar ETH a una dirección
vm.warp(block.timestamp + 7 days);       // Avanzar tiempo
vm.expectRevert(ContractError.selector); // Esperar revert específico
vm.expectEmit(true, true, false, true);  // Esperar un evento
```

---

## Seguridad en Solidity

### Patrón Checks-Effects-Interactions (CEI) — OBLIGATORIO

```solidity
function withdraw(uint256 amount) external {
    // 1. CHECKS — validar condiciones
    require(balances[msg.sender] >= amount, "Insufficient");
    // 2. EFFECTS — actualizar estado
    balances[msg.sender] -= amount;
    // 3. INTERACTIONS — llamadas externas al final
    (bool success, ) = msg.sender.call{value: amount}("");
    require(success, "Transfer failed");
}
```

### Reglas generales

- Usar `ReentrancyGuard` de OpenZeppelin en funciones con transferencias ETH/tokens.
- Usar `AccessControl` para roles múltiples, `Ownable` para control simple.
- Errores custom en vez de `require` con strings (menos gas, más claro).
- Usar `msg.sender` siempre, nunca `tx.origin`.
- Emitir eventos para todos los cambios de estado importantes.

### Optimización de gas

| Técnica | Ahorro | Ejemplo |
|---|---|---|
| Pack storage | ~20k gas | `uint128 a; uint128 b;` en el mismo slot |
| `calldata` en vez de `memory` | ~200 gas | `function f(bytes calldata data)` |
| Errores custom | ~50 gas | `error Unauthorized();` |
| `unchecked` math | ~40 gas | `unchecked { i++; }` en loops |

---

## Flujo de Liquidación EIP-712 (HabitEscrow)

El backend firma con EIP-712 y el usuario llama `withdraw()` on-chain:

```
1. Usuario deposita ETH → deposit(weekId)
2. Fin de semana: backend evalúa hábitos
3. Backend genera firma EIP-712 con amountToReturn
4. Usuario llama withdraw(weekId, amountToReturn, deadline, signature)
5. Contrato verifica firma y devuelve la porción ganada (penaliza el resto)
```

El struct EIP-712 debe coincidir exactamente entre el contrato y el backend:
```solidity
struct Settlement {
    address user;
    uint256 weekId;
    uint256 amountToReturn;
    uint256 deadline;
}
```

---

## Checklist antes de deploy a mainnet

- [ ] Todos los tests pasan con `forge test`
- [ ] Fuzz testing ejecutado con suficientes runs
- [ ] Patrón CEI en todas las funciones con calls externas
- [ ] ReentrancyGuard en funciones sensibles
- [ ] Access control en todas las funciones admin
- [ ] Auditoría de seguridad completada
