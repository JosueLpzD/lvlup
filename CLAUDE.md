# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What is LvlUp

A gamified productivity app that turns daily habits into a game with blockchain rewards. Users stake `$LVLUP` tokens as commitment, complete habits tracked by the app, and receive on-chain payouts (or penalties) via smart contracts on Base Network.

---

## Commands

### Frontend (Next.js)
```bash
cd frontend
npm install          # Install dependencies
npm run dev          # Start dev server at http://localhost:3000
npm run build        # Production build
npm run lint         # Run ESLint
```

### Backend (FastAPI + Python)
```bash
cd backend
source venv/bin/activate          # Linux/Mac
# source venv/Scripts/activate    # Git Bash on Windows
pip install -r requirements.txt   # Install deps (file is inside venv or use pip freeze)
uvicorn main:app --reload         # Start API at http://localhost:8000
# API docs at: http://localhost:8000/docs
```

### Contracts (Foundry)
```bash
cd contracts
forge build                          # Compile contracts
forge test                           # Run all tests
forge test --match-test testFoo -vvv # Run single test with verbose output
forge script script/Deploy.s.sol --rpc-url base_sepolia --broadcast  # Deploy
```

---

## Architecture

The project is a monorepo with three independent layers:

```
frontend/   → Next.js 16 + React 19 + Tailwind v4
backend/    → FastAPI + Python + MongoDB (Motor async)
contracts/  → Solidity 0.8.24 + Foundry + OpenZeppelin
```

### Frontend Architecture

**State management:** Zustand (`src/lib/store/gameStore.ts`) holds all gamification state (user, habits, XP, gold). It syncs with the backend via `PUT /users/:address/state` on every mutation.

**Web3 stack:** Wagmi + Viem + OnchainKit. Config in `src/lib/wagmi.ts`. Chains: Base Sepolia (testnet, id 84532) and Base (mainnet, id 8453). Provider wraps the whole app via `src/providers/Web3Provider.tsx`.

**Blockchain hooks** live in `src/hooks/blockchain/` — one hook per contract interaction (useStaking, useHabitEscrow, useTokenBalance, etc.). Low-level viem/wagmi logic is isolated in `src/infrastructure/adapters/blockchain.ts`.

**Contract addresses** (Base Sepolia) are hardcoded in `src/lib/contracts.ts` along with the full ABIs for all three contracts.

**Design system:** Dark mode first, glassmorphism, OKLCH colors. Read `frontend/.interface-design/system.md` before any UI changes. All new components must include a `data-component` attribute on the root element for Debug UI mode.

**DevTools panel** (`src/components/dev/DevTools.tsx`): bottom-right dot in the UI. Allows simulating dates to test weekly settlement flows without real time passing.

### Backend Architecture

**Entry point:** `backend/main.py` — registers all routers with FastAPI.

**Routers:**
- `timeblock_routes` — TimeBlock planner CRUD
- `navi_routes` — AI assistant (Gemini)
- `config_routes` — User/habit config
- `rewards_routes` — Blockchain reward claim generation
- `staking_routes` — Stake-to-earn sessions
- `extra_life_routes` — Anti-penalty system
- `finance_routes` / `user_routes` — Finance and user profile

**Database:** MongoDB via Motor (async). Connection configured in `backend/config/database.py` using env vars `MONGODB_URI` and `DB_NAME`. Collections: `rewards`, `staking_sessions`, `extra_lives`.

**Blockchain signing:** `backend/services/blockchain_signer.py` holds a `BlockchainSigner` singleton initialized at startup. Uses `eth-account` to sign EIP-712 messages (`generate_settlement_signature`) and simple keccak proofs (`generate_claim_signature`). Requires `SIGNER_PRIVATE_KEY` in env.

**Code standards:** Always use type hints, async/await for I/O, Pydantic models for request/response validation, `HTTPException` for error handling.

### Smart Contracts Architecture

Three contracts deployed on Base Sepolia:

| Contract | Address | Purpose |
|---|---|---|
| `LvlUpToken` | `0xC529...4cca` | ERC-20 with `MINTER_ROLE` access control, 100M max supply |
| `HabitStaking` | `0xDC93...0557` | Stake-to-earn: users lock tokens, earn rewards for habits completed, penalized for failures |
| `HabitEscrow` | `0xc5e5...Bb9C` | Commitment escrow: ETH deposits keyed by `(user, weekId)`, settled via EIP-712 backend signature |

**Settlement flow (HabitEscrow):**
1. User deposits ETH for a given `weekId`
2. At week end, backend evaluates habits and calls `generate_settlement_signature`
3. User calls `withdraw(weekId, amountToReturn, deadline, signature)` on-chain
4. Contract verifies EIP-712 signature and returns the earned portion (penalty = deposit - returned)

---

## Environment Variables

**Backend** (`backend/.env`):
```
MONGODB_URI=mongodb://localhost:27017
DB_NAME=lvlup
SIGNER_PRIVATE_KEY=0x...       # Backend wallet for signing settlement proofs
GEMINI_API_KEY=...             # Google Gemini for Navi AI
BASE_SEPOLIA_RPC_URL=...
```

**Frontend** (`frontend/.env.local`):
```
NEXT_PUBLIC_API_URL=http://localhost:8000
NEXT_PUBLIC_ONCHAINKIT_API_KEY=...   # Coinbase Developer Platform
NEXT_PUBLIC_CHAIN_ID=84532
NEXT_PUBLIC_ALCHEMY_API_KEY=...      # Optional, falls back to public RPC
```

---

## Key Patterns

- **Adding a backend endpoint:** Create Pydantic model in `models/`, add route in `routes/`, register router in `main.py`.
- **Adding a blockchain interaction:** Create/extend a hook in `src/hooks/blockchain/`, use contract constants from `src/lib/contracts.ts`.
- **UI changes:** Consult `frontend/.interface-design/system.md` first. Use Tailwind design tokens (not hard-coded colors). Prefer Server Components; use `"use client"` only when needed.
- **Contract changes:** Update ABI in `src/lib/contracts.ts` after redeployment.

---

## Agent Structure

This project uses Antigravity specialized agents. For parallel work, open `frontend/` and `backend/` as separate workspaces in separate Claude Code windows — each has its own `.agent/` directory with relevant skills and rules.

---

## Development Workflow — OpenSpec (The Law)

**Every feature, fix, or change starts with OpenSpec. No code without a change.**

### Cycle

```
/opsx:propose "descripción"   → genera proposal + design + tasks
/opsx:apply                   → implementa siguiendo los artifacts
/opsx:archive                 → archiva el change completado
```

### Structure

```
openspec/
├── specs/       ← requisitos permanentes del sistema (source of truth)
└── changes/     ← workspace activo de features en curso
```

### Rules

1. Never start coding without an active change in `openspec/changes/`.
2. The `openspec/specs/` directory is the authoritative description of what the system does.
3. When requirements change, update the relevant spec before touching code.
4. Use `/opsx:explore` to read existing specs before proposing changes to existing capabilities.

---

## Code Standards

`ai-specs/` es la fuente de verdad para estándares de código. Consolida y extiende los estándares de los CLAUDE.md por capa.

| Capa | Standards | Contexto detallado |
|---|---|---|
| Frontend | `ai-specs/frontend-standards.md` | `frontend/CLAUDE.md` |
| Backend | `ai-specs/backend-standards.md` | `backend/CLAUDE.md` |
| Contracts | `ai-specs/contracts-standards.md` | `contracts/CLAUDE.md` |

Estos estándares no son negociables.
