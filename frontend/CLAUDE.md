# CLAUDE.md — Frontend

This file provides guidance to Claude Code when working inside the `frontend/` directory.

## Stack

- **Framework:** Next.js 16 con App Router
- **UI:** React 19 + Tailwind CSS v4 + Shadcn UI
- **Blockchain:** OnchainKit + Wagmi + Viem
- **Estado global:** Zustand (`src/lib/store/gameStore.ts`)
- **Iconos:** lucide-react

---

## Next.js — App Router

- **SIEMPRE** usar el App Router (directorio `app/`). No usar Pages Router.
- Colocar componentes genéricos usados solo por una ruta dentro de `app/ruta/_components/`.
- Usar Server Actions para todas las mutaciones (formularios, actualizaciones de datos). Definirlas en un archivo separado `actions.ts` o inline con `"use server"`.
- Usar la Metadata API para SEO: exportar `metadata` o `generateMetadata` desde `layout.tsx` o `page.tsx`.
- **SIEMPRE** usar `next/image` para imágenes.

---

## React 19 — Componentes

- **SIEMPRE** asumir que un componente es Server Component a menos que necesite interactividad.
- **SOLO** agregar `"use client"` cuando se use: `useState`, `useReducer`, `useEffect`, event listeners (`onClick`, `onChange`), o APIs del browser.
- Usar `async/await` en Server Components para fetch de datos.
- **EVITAR** `useMemo` y `useCallback` a menos que sea para optimizar un bottleneck verificado.
- Nombrar componentes en PascalCase. Exportar como `default` salvo barrels de utilidades.

---

## TypeScript — Patrones Estrictos

```typescript
// ✅ SIEMPRE: Objeto const primero, luego extraer el tipo
const STATUS = {
  ACTIVE: "active",
  INACTIVE: "inactive",
} as const;
type Status = (typeof STATUS)[keyof typeof STATUS];

// ❌ NUNCA: Union types directos
type Status = "active" | "inactive";
```

- **NUNCA** usar `any`. Usar `unknown` y narrowing si es necesario.
- **SIEMPRE** definir el tipo de retorno en funciones exportadas.
- Interfaces planas: un nivel de profundidad. Objetos anidados → interfaz dedicada.

---

## Tailwind CSS v4

- Tailwind v4 usa variables CSS para configuración. Revisar `globals.css` para tokens (`--color-*`, `--font-*`). No buscar `tailwind.config.js` si no existe.
- Usar `clsx` o `cn` (utilidad de shadcn) para clases condicionales.
- Clases ordenadas: layout → spacing → typography → effects.
- **SIEMPRE** diseñar mobile-first. Usar prefijos `sm:`, `md:`, `lg:` para pantallas más grandes.
- **EVITAR** valores arbitrarios `w-[123px]` salvo que sea absolutamente necesario.

---

## Sistema de Diseño

**Leer `frontend/.interface-design/system.md` ANTES de cualquier cambio de UI.** Contiene tokens, decisiones de diseño y patrones del proyecto.

- **Personalidad:** Premium, Dark mode primero, Glassmorphism, acentos neón.
- **Colores:** Usar tokens del sistema (`bg-background`, `bg-card`, `text-foreground`, `text-muted-foreground`). No colores hardcodeados.
- **Glassmorphism:** `backdrop-blur-md` + `bg-background/80` para overlays y headers sticky.
- **SIEMPRE** agregar `data-component="NombreComponente"` en el elemento raíz de cada componente nuevo (requerido para el modo Debug UI).

---

## UI — Shadcn

- Usar Radix UI primitives (via shadcn) para componentes interactivos accesibles.
- Mantener componentes pequeños y enfocados.
- Cuando se necesite agregar un componente de shadcn, buscar su nombre exacto antes de instalar.

---

## Blockchain — Arquitectura Web3

La lógica blockchain está separada en tres capas:

```
components/web3/           ← Solo UI, sin lógica viem directa
hooks/blockchain/          ← Custom hooks (useStaking, useHabitEscrow, etc.)
infrastructure/adapters/   ← Clientes viem, lógica core
```

**Nunca** usar `createPublicClient` o lógica de viem directamente dentro de un componente. Siempre pasar por el adapter.

```typescript
// ❌ MAL — viem en componente
import { createPublicClient } from 'viem'
function MyComponent() { const client = createPublicClient({...}) }

// ✅ BIEN — viem en adapter
import { publicClient } from '@/infrastructure/adapters/blockchain'
```

### Patrones Wagmi

```typescript
// Leer estado
import { useAccount, useBalance, useChainId } from 'wagmi'

// Escribir transacciones
import { useWriteContract, useWaitForTransactionReceipt } from 'wagmi'
const { writeContract, data: hash } = useWriteContract()
const { isLoading, isSuccess } = useWaitForTransactionReceipt({ hash })
```

### Manejo de errores de contratos

```typescript
import { BaseError, ContractFunctionRevertedError } from 'viem'
try {
  await writeContract(...)
} catch (err) {
  if (err instanceof BaseError) {
    const revertError = err.walk(e => e instanceof ContractFunctionRevertedError)
    if (revertError) { /* manejar error específico del contrato */ }
  }
}
```

### OnchainKit

- Provider configurado en `src/providers/Web3Provider.tsx`.
- Wagmi config en `src/lib/wagmi.ts`. Chains: Base Sepolia (84532) y Base (8453).
- Contratos y ABIs en `src/lib/contracts.ts`.
- Seleccionar chain según env: `NEXT_PUBLIC_CHAIN_ID === '8453'` → mainnet, si no → testnet.

---

## Seguridad Web3

- **NUNCA** exponer private keys en el frontend (ni en `.env.local` con prefijo `NEXT_PUBLIC_`).
- **SIEMPRE** validar inputs antes de transacciones: `BigInt(input)`, verificar `> 0n`.
- Usar wallet signatures en vez de private keys del lado del cliente.
- Verificar chain ID correcto antes de transacciones.
