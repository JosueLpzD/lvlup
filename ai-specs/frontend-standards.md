# Frontend Standards — LvlUp

Stack: Next.js 16 · React 19 · Tailwind v4 · Wagmi · Viem · Zustand · OnchainKit · Shadcn UI

> Estos estándares son obligatorios. Léelos antes de escribir cualquier código frontend.

---

## Next.js — App Router

- **SIEMPRE** usar el App Router (directorio `app/`). Nunca el Pages Router.
- Colocar componentes usados solo por una ruta dentro de `app/ruta/_components/`.
- Usar Server Actions para mutaciones — definirlas en `actions.ts` o inline con `"use server"`.
- Usar la Metadata API para SEO: exportar `metadata` o `generateMetadata` desde `layout.tsx` o `page.tsx`.
- **SIEMPRE** usar `next/image` para imágenes — nunca `<img>` directamente.

## React 19 — Componentes

- Asumir **Server Component por defecto**. Agregar `"use client"` solo cuando se necesite:
  - `useState`, `useReducer`, `useEffect`
  - Event listeners (`onClick`, `onChange`)
  - APIs del browser
- Usar `async/await` en Server Components para fetch de datos.
- **EVITAR** `useMemo` y `useCallback` salvo para optimizar un bottleneck verificado.
- Nombres en PascalCase. Exportar como `default` salvo barrels de utilidades.
- Todo componente nuevo lleva `data-component="NombreComponente"` en el elemento raíz — requerido para Debug UI mode.

## TypeScript

- **NUNCA** usar `any`. Usar `unknown` con narrowing si es necesario.
- **SIEMPRE** tipar parámetros y retornos en funciones exportadas.
- Interfaces planas — un nivel de profundidad. Si hay objetos anidados, crear una interfaz dedicada.

```typescript
// ✅ SIEMPRE: const object primero, luego extraer el tipo
const STATUS = {
  ACTIVE: "active",
  INACTIVE: "inactive",
} as const;
type Status = (typeof STATUS)[keyof typeof STATUS];

// ❌ NUNCA: union types directos
type Status = "active" | "inactive";
```

## Tailwind CSS v4

- Tailwind v4 usa variables CSS para configuración. Los tokens están en `globals.css` (`--color-*`, `--font-*`). No buscar `tailwind.config.js`.
- Usar `clsx` o `cn` (shadcn) para clases condicionales.
- Clases ordenadas: layout → spacing → typography → effects.
- **Mobile-first** siempre. Prefijos `sm:`, `md:`, `lg:` para pantallas más grandes.
- **EVITAR** valores arbitrarios `w-[123px]` salvo que sea absolutamente necesario.
- **NUNCA** colores hardcodeados. Usar tokens del sistema de diseño.

## Sistema de Diseño

**Leer `frontend/.interface-design/system.md` ANTES de cualquier cambio de UI.**

- Personalidad: Premium · Dark mode primero · Glassmorphism · Acentos neón
- Colores: tokens del sistema únicamente (`bg-background`, `bg-card`, `text-foreground`, `text-muted-foreground`, `chart-1`...)
- Glassmorphism: `backdrop-blur-md` + `bg-background/80` para overlays y headers sticky
- Skills requeridas para trabajo de UI: `ui`, `ui-ux-pro-max`, `nextjs`, `react`, `tailwind`, `typescript`

## Estado Global (Zustand)

- Todo el estado de gamificación (usuario, hábitos, XP, gold) vive en `src/lib/store/gameStore.ts`.
- **Cada mutación** en el store debe disparar `PUT /users/:address/state` para sincronizar con el backend.
- No crear estado paralelo para datos que ya viven en el store.
- Derivar valores desde el estado del store — no duplicar estado.

## Arquitectura Web3

La lógica blockchain está separada en tres capas — respetar esta separación estrictamente:

```
components/web3/           ← Solo UI, sin lógica viem directa
hooks/blockchain/          ← Custom hooks (useStaking, useHabitEscrow, etc.)
infrastructure/adapters/   ← Clientes viem, lógica core
```

```typescript
// ❌ MAL — viem directo en componente
import { createPublicClient } from 'viem'
function MyComponent() { const client = createPublicClient({...}) }

// ✅ BIEN — viem aislado en adapter
import { publicClient } from '@/infrastructure/adapters/blockchain'
```

- Contratos y ABIs: **solo** en `src/lib/contracts.ts`. Nunca hardcodear direcciones fuera de ahí.
- Wagmi config en `src/lib/wagmi.ts`. Chains: Base Sepolia (84532) y Base (8453).
- Un hook por interacción de contrato en `src/hooks/blockchain/`.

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

## Seguridad Web3

- **NUNCA** exponer private keys en el frontend — ni en variables `NEXT_PUBLIC_`.
- **SIEMPRE** validar inputs antes de transacciones: `BigInt(input)`, verificar `> 0n`.
- Usar wallet signatures en vez de private keys del lado del cliente.
- Verificar chain ID correcto antes de transacciones.
- Seleccionar chain según env: `NEXT_PUBLIC_CHAIN_ID === '8453'` → mainnet, si no → testnet.

## Shadcn UI

- Usar Radix UI primitives (via shadcn) para componentes interactivos accesibles.
- Antes de instalar un componente shadcn, buscar su nombre exacto.
- Mantener componentes pequeños y enfocados.

## Data Fetching

- Server Components para fetch inicial siempre que sea posible.
- Para fetch client-side, usar `fetch` con `async/await` — sin librerías adicionales.
- Siempre manejar estados de loading y error explícitamente.

## Convenciones de nombres

| Tipo | Convención |
|---|---|
| Componentes | `PascalCase.tsx` |
| Hooks | `useCamelCase.ts` |
| Utilidades | `camelCase.ts` |
| Tipos | `camelCase.types.ts` |
| Server Actions | `camelCase.actions.ts` |
