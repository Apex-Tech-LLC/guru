<!-- arch-meta: {"verified_commit": "5868792", "verified_date": "2026-12-01", "watches": ["src/engine", "src/screens", "src/services", "src/state", "public"]} -->

# GURU PWA — Architecture Overview

GURU PWA (`Apex-Tech-LLC/guru`) is the installable, offline-first Folio 5-tab timing and relationship-intelligence SPA + PWA built with React 19, Vite, Tailwind CSS 4, Workbox, and the `celestine` ephemeris engine (`package.json`). It supports both standalone local-first calculation and wiring to a live GURU backend server (`src/services/apiAdapter.ts`).

## Document Map

| Document | Scope | Key Paths |
| --- | --- | --- |
| [System Design](SYSTEM-HLD.md) | 5-tab Folio shell, local astro/timing engine, live-server adapter, and PWA service workers | `src/App.tsx`, `src/router.ts`, `src/engine/astro.ts`, `src/services/apiAdapter.ts` |
| [Core Flows](CORE-FLOWS.md) | Invite-code beta gate, onboarding & sample circle, meeting prep, chat coach, ICS export & Web Push | `src/engine/betaGate.ts`, `src/screens/SignIn.tsx`, `src/screens/Today.tsx`, `src/services/push.ts` |
| [Data & State](DATA-AND-STATE.md) | Client state store, actions, profile/people/goals/inbox models, and offline caching | `src/state/store.ts`, `src/state/actions.ts`, `src/types.ts`, `public/push-sw.js` |

## Stack & Verification

- **Build & deploy:** Vite + TypeScript (`vite.config.ts`, `tsconfig.json`) deployed to GitHub Pages via `.github/workflows/deploy.yml`.
- **Tests:** Vitest unit suite (`tests/unit/ephemeris.test.ts`, `tests/unit/apiAdapter.test.ts`, `tests/unit/betaGate.test.ts`, `tests/unit/goals.test.ts`, `tests/unit/ics.test.ts`, `tests/unit/lunar.test.ts`, `tests/unit/push.test.ts`, `tests/unit/tiers.test.ts`, `tests/unit/guard.test.ts`) plus Playwright check (`scripts/e2e-check.mjs`).
