# MVP Commitment Loop — Validation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Verificar que el MVP del commitment loop ETH funciona end-to-end con todos los cambios ya implementados en el codebase.

**Architecture:** Todo el código ya está implementado. Este plan es de validación, no de implementación. Se verifica: staking deshabilitado, toasts funcionando, $LVLUP visible, flujo depósito→hábitos→settlement completo.

**Tech Stack:** Next.js 16, FastAPI, MongoDB, sonner, wagmi, HabitEscrow (Base Sepolia)

---

## Task 1: Verificar estado del código

**Files:**
- Read: `frontend/src/app/page.tsx`
- Read: `frontend/src/app/layout.tsx`
- Read: `frontend/src/components/dashboard/CharacterHUD.tsx`
- Read: `frontend/src/components/dashboard/CommitmentCard.tsx`
- Read: `frontend/src/components/productivity/TimeBlockPlanner.tsx`

- [x] **Step 1.1: Confirmar StakingCard removido**

Verificar que `page.tsx` no tiene import de StakingCard.
Esperado: ninguna línea con `StakingCard` excepto el comentario JSX `{/* <StakingCard /> */}`.

- [x] **Step 1.2: Confirmar sonner en layout**

Verificar `layout.tsx` tiene `import { Toaster } from 'sonner'` y `<Toaster ... />` dentro del body.
Esperado: Toaster con `position="bottom-right"` y `theme="dark"`.

- [x] **Step 1.3: Confirmar $LVLUP en CharacterHUD**

Verificar `CharacterHUD.tsx` importa `useTokenBalance` y renderiza la sección `$LVLUP`.
Esperado: `{isLvlupLoading ? '...' : parseFloat(lvlupBalance).toFixed(0)}`.

- [x] **Step 1.4: Confirmar toasts en CommitmentCard**

Verificar `CommitmentCard.tsx` tiene `import { toast } from 'sonner'` y llama `toast.success` en DEPOSIT y SETTLE.
Esperado: `toast.success('¡Compromiso activado! 🔒', ...)` y `toast.success('¡Semana completada! 🏆', ...)`.

- [x] **Step 1.5: Confirmar toast en TimeBlockPlanner**

Verificar `TimeBlockPlanner.tsx` tiene `import { toast } from 'sonner'` y llama `toast.success` en `handleComplete`.
Esperado: `toast.success(\`${habitEmoji} ${habitName} completado\`, ...)`.

---

## Task 2: Levantar el entorno

**Files:**
- Read: `backend/.env` (verificar variables)

- [ ] **Step 2.1: Iniciar backend**

```bash
cd /home/j/Dev/lvlup/backend
source venv/bin/activate
uvicorn main:app --reload
```
Esperado: `Application startup complete` en puerto 8000.

- [ ] **Step 2.2: Verificar backend responde**

```bash
curl http://localhost:8000/docs -o /dev/null -s -w "%{http_code}"
```
Esperado: `200`

- [ ] **Step 2.3: Iniciar frontend**

```bash
cd /home/j/Dev/lvlup/frontend
npm run dev
```
Esperado: `Ready in Xms` en puerto 3000, sin errores de TypeScript.

---

## Task 3: Validación visual en navegador (manual)

> Abrir `http://localhost:3000` con MetaMask en Base Sepolia.

- [ ] **Step 3.1: Wallet connect**

Conectar wallet. CharacterHUD debe mostrar 3 columnas: **Oro / $LVLUP / Wallet ETH**.
Si `$LVLUP` muestra `...` unos segundos y luego un número (o 0), está correcto.

- [ ] **Step 3.2: Sin referencias a Staking en la UI**

Hacer scroll completo por la página. No debe aparecer ningún componente de "Stake" o "HabitStaking".
La sección superior debe mostrar solo `CommitmentCard`.

- [ ] **Step 3.3: Depósito ETH + toast**

En CommitmentCard, ingresar `0.001` ETH. Click "Comprometerme". Seleccionar modo en el modal. Confirmar en MetaMask.
Esperado: Toast **"¡Compromiso activado! 🔒"** aparece en bottom-right.

- [ ] **Step 3.4: Completar hábito + toast**

En TimeBlockPlanner, marcar un bloque como completado (click en ✅ o right-click → completar).
Esperado: Toast **"✅ [NombreHábito] completado — X/Y bloques hoy"** aparece.

- [ ] **Step 3.5: Avanzar semana + settlement**

Abrir DevTools (punto bottom-right). Avanzar la semana simulada en 1.
CommitmentCard debe mostrar botón **"Liquidar y Reclamar"**.
Click → confirmar en MetaMask.
Esperado: Toast **"¡Semana completada! 🏆 — Recuperaste X ETH"** aparece.

---

## Task 4: Archivar change en OpenSpec

- [ ] **Step 4.1: Publicar spec permanente**

```bash
mkdir -p /home/j/Dev/lvlup/openspec/specs/mvp-commitment-loop
cp /home/j/Dev/lvlup/openspec/changes/mvp-commitment-loop/specs/mvp-commitment-loop/spec.md \
   /home/j/Dev/lvlup/openspec/specs/mvp-commitment-loop/spec.md
```

- [ ] **Step 4.2: Actualizar specs permanentes modificadas**

Actualizar `openspec/specs/gamification/spec.md` para incluir el requisito de $LVLUP en CharacterHUD.
Actualizar `openspec/specs/habit-escrow-settlement/spec.md` para incluir los toasts.
Actualizar `openspec/specs/timeblocks/spec.md` para incluir el toast de completar.

- [ ] **Step 4.3: Archivar el change**

```bash
openspec archive mvp-commitment-loop -y --skip-specs
```
Esperado: `Change 'mvp-commitment-loop' archived as '2026-03-25-mvp-commitment-loop'`.
