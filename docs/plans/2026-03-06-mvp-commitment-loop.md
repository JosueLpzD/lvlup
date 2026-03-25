# MVP Commitment Loop — Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Deliver a fully testable ETH commitment loop — deposit → complete habits → settle — with clean UI feedback and no staking references.

**Architecture:** Remove all HabitStaking UI. Add sonner toasts as the global notification layer. Plug toasts into CommitmentCard (deposit/settle events) and TimeBlockPlanner (habit completion). Add $LVLUP read-only balance to CharacterHUD.

**Tech Stack:** Next.js 16 App Router, React 19, Tailwind v4, sonner (toasts), wagmi, useTokenBalance hook (already exists).

---

## Task 1: Remove StakingCard from the UI

**Files:**
- Modify: `frontend/src/app/page.tsx:12`

**Step 1: Remove the dead import**

Open `frontend/src/app/page.tsx`. Delete line 12:
```tsx
import { StakingCard } from "@/components/dashboard/StakingCard";
```

The component is already commented out in JSX (line 27), so removing the import is sufficient. Do NOT delete `StakingCard.tsx` yet — the file can stay for reference.

**Step 2: Verify no TypeScript errors**

```bash
cd frontend && npm run build 2>&1 | head -30
```
Expected: Build completes without new errors referencing `StakingCard`.

**Step 3: Commit**

```bash
git add frontend/src/app/page.tsx
git commit -m "chore: remove StakingCard import from page (commented out, dead code)"
```

---

## Task 2: Install sonner and add the Toaster to the app layout

**Files:**
- Modify: `frontend/src/app/layout.tsx`

**Step 1: Install sonner**

```bash
cd frontend && npm install sonner
```
Expected: `sonner` appears in `package.json` dependencies.

**Step 2: Verify install**

```bash
cd frontend && node -e "require('sonner'); console.log('ok')"
```
Expected: `ok`

**Step 3: Add `<Toaster>` to the root layout**

Open `frontend/src/app/layout.tsx`. At the top, add the import:
```tsx
import { Toaster } from 'sonner';
```

Inside the `<body>` (or inside the outermost provider), add the Toaster before the closing tag:
```tsx
<Toaster
  position="bottom-right"
  theme="dark"
  richColors
  toastOptions={{
    style: {
      background: 'hsl(240 10% 10%)',
      border: '1px solid hsl(240 5% 18%)',
      color: 'white',
    },
  }}
/>
```

**Step 4: Verify dev server starts without errors**

```bash
cd frontend && npm run dev 2>&1 | head -20
```
Expected: Server starts on port 3000 without import errors.

**Step 5: Commit**

```bash
git add frontend/src/app/layout.tsx frontend/package.json frontend/package-lock.json
git commit -m "feat: add sonner Toaster to root layout for global notifications"
```

---

## Task 3: Add $LVLUP token balance to CharacterHUD

**Files:**
- Modify: `frontend/src/components/dashboard/CharacterHUD.tsx`

**Context:** `useTokenBalance` already exists at `frontend/src/hooks/blockchain/useTokenBalance.ts`. It returns `{ balance, isLoading }` where `balance` is a formatted string (e.g. `"1000.0"`).

**Step 1: Add the import**

Open `CharacterHUD.tsx`. The current imports are at lines 1-12. Add `useTokenBalance` to the existing blockchain hooks import:

Old (line 11):
```tsx
import { useWalletBalance } from "@/hooks/blockchain";
```
New:
```tsx
import { useWalletBalance, useTokenBalance } from "@/hooks/blockchain";
```

**Step 2: Add the hook call**

After line 16 (`const walletBalance = useWalletBalance();`), add:
```tsx
const { balance: lvlupBalance, isLoading: isLvlupLoading } = useTokenBalance();
```

**Step 3: Add the $LVLUP display in the Currency section**

Find the Currency & Wallet section (around line 80). Currently it has "Oro" and "Wallet". Add a third column for $LVLUP **between** Oro and Wallet:

```tsx
{/* $LVLUP Token Balance */}
<div className="flex flex-col items-end border-r border-white/10 pr-3 mr-3">
    <div className="text-xs text-zinc-500 uppercase font-bold">$LVLUP</div>
    <div className="text-amber-400 font-mono font-bold flex items-center gap-1">
        <Coins size={14} className="text-amber-500" />
        {isLvlupLoading ? '...' : parseFloat(lvlupBalance).toFixed(0)}
    </div>
</div>
```

**Step 4: Verify layout looks correct**

Start dev server and open `http://localhost:3000`. The CharacterHUD should now show three items: Oro / $LVLUP / Wallet.

**Step 5: Commit**

```bash
git add frontend/src/components/dashboard/CharacterHUD.tsx
git commit -m "feat: show $LVLUP token balance in CharacterHUD"
```

---

## Task 4: Add toasts to CommitmentCard (deposit + settlement)

**Files:**
- Modify: `frontend/src/components/dashboard/CommitmentCard.tsx`

**Context:** CommitmentCard has a `useEffect` at line 108 that fires when `isSuccess && hash`. It branches on `actionType`:
- `'DEPOSIT'` → saved to backend → good place for success toast
- `'SETTLE'` → confirmed settlement → show "¡Semana completada!" toast

**Step 1: Add sonner import**

At the top of `CommitmentCard.tsx`, add:
```tsx
import { toast } from 'sonner';
```

**Step 2: Add deposit success toast**

Inside the `updateBackend` function (around line 116), after the DEPOSIT fetch succeeds, add:
```tsx
if (actionType === 'DEPOSIT') {
    // ... existing fetch ...
    toast.success('¡Compromiso activado! 🔒', {
        description: `Depositaste ETH para la semana ${testWeekId}. ¡Cumple tus hábitos!`,
    });
}
```

**Step 3: Add settlement success toast**

In the same function, after the SETTLE fetch succeeds:
```tsx
} else if (actionType === 'SETTLE') {
    // ... existing fetch ...
    const returnedEth = settlementAmount
        ? (Number(settlementAmount) / 1e18).toFixed(4)
        : '?';
    toast.success('¡Semana completada! 🏆', {
        description: `Recuperaste ${returnedEth} ETH. ¡Bien jugado!`,
        duration: 6000,
    });
}
```

**Step 4: Add error toast for failed transactions**

Find where errors are currently only `console.error`'d. Add a toast for transaction errors. Look for existing catch blocks in `CommitmentCard` or in `useHabitEscrow`. In the `updateBackend` catch block (around line 147):
```tsx
} catch (e) {
    console.error("Failed to update backend with TX hash:", e);
    toast.error('Error al actualizar el backend', {
        description: 'La transacción se procesó pero no se pudo registrar. Recarga la página.',
    });
}
```

**Step 5: Verify toast appears**

In dev server, connect wallet and deposit a small ETH amount. Confirm in MetaMask. A "¡Compromiso activado!" toast should appear bottom-right.

**Step 6: Commit**

```bash
git add frontend/src/components/dashboard/CommitmentCard.tsx
git commit -m "feat: add sonner toasts for deposit and settlement in CommitmentCard"
```

---

## Task 5: Add habit completion toast in TimeBlockPlanner

**Files:**
- Modify: `frontend/src/components/productivity/TimeBlockPlanner.tsx`

**Context:** `handleComplete` at line 374 marks a block as complete and calls `timeblockService.updateStatus`. After the API call succeeds (line 386), it emits a Navi event. Good place for a toast.

**Step 1: Add sonner import**

At the top of `TimeBlockPlanner.tsx`, add:
```tsx
import { toast } from 'sonner';
```

**Step 2: Calculate weekly progress for the toast message**

Inside `handleComplete`, after the optimistic update (line 380), calculate how many blocks are completed today:
```tsx
// Count completed blocks after optimistic update (for the toast)
const updatedBlocks = blocks.map(b => b.id === id ? { ...b, completed: true } : b);
const completedToday = updatedBlocks.filter(b => b.completed).length;
const totalToday = updatedBlocks.length;
```

**Step 3: Fire the toast after successful API call**

After `await timeblockService.updateStatus(id, true, address)` (line 386), add:
```tsx
const habitEmoji = habit?.emoji ?? '✅';
const habitName = habit?.title ?? 'Hábito';
toast.success(`${habitEmoji} ${habitName} completado`, {
    description: `${completedToday}/${totalToday} bloques hoy`,
});
```

**Step 4: Verify toast appears**

Open the TimeBlock Planner in dev server. Complete a habit block (right-click → confirm). A toast should appear with the habit emoji and name.

**Step 5: Commit**

```bash
git add frontend/src/components/productivity/TimeBlockPlanner.tsx
git commit -m "feat: show habit completion toast in TimeBlockPlanner"
```

---

## Task 6: End-to-end validation of the full loop

**This is manual testing — no code changes.**

**Checklist:**

1. **Wallet connect:** Open `http://localhost:3000`. Connect MetaMask (Base Sepolia). CharacterHUD shows ETH balance and $LVLUP balance.

2. **Deposit:** In CommitmentCard, enter `0.001` ETH, select HARD mode, click "Depositar". Confirm in MetaMask. Toast: "¡Compromiso activado! 🔒" appears.

3. **Daily use:** In TimeBlock Planner, drag a habit to a time slot. Mark it complete. Toast: "✅ [HabitName] completado (1/3 bloques hoy)".

4. **Simulate week end:** Open DevTools (bottom-right dot). Advance simulated week by 1. CommitmentCard shows "Liquidar y Reclamar" button.

5. **Settlement:** Click "Liquidar y Reclamar". Confirm in MetaMask. Toast: "¡Semana completada! 🏆 Recuperaste X ETH."

6. **Verify clean state:** After settlement, CommitmentCard shows "Depositar" form again. No staking references visible anywhere in the UI.

**If any step fails:** Check browser console for errors. Most common issues:
- Backend not running: `cd backend && uvicorn main:app --reload`
- Wrong network: CharacterHUD NetworkStatus banner will appear
- No $LVLUP balance: Expected — token balance shows 0, that's fine

---

## Summary

| Task | File(s) | What |
|------|---------|------|
| 1 | `page.tsx` | Remove StakingCard import |
| 2 | `layout.tsx`, `package.json` | Install sonner + Toaster |
| 3 | `CharacterHUD.tsx` | Add $LVLUP balance display |
| 4 | `CommitmentCard.tsx` | Deposit + settlement toasts |
| 5 | `TimeBlockPlanner.tsx` | Habit completion toast |
| 6 | — | Manual E2E validation |
