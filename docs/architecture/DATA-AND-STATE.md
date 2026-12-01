<!-- arch-meta: {"verified_commit": "5868792", "verified_date": "2026-12-01", "watches": ["src/engine", "src/screens", "src/services", "src/state", "public"]} -->

# GURU PWA — Data & State

## Domain Model

```mermaid
erDiagram
  USER_PROFILE ||--o{ PERSON : "tracks circle"
  USER_PROFILE ||--o{ GOAL : "caps at 3 active"
  USER_PROFILE ||--o{ INBOX_ITEM : "captures"
  PERSON ||--o{ MEETING_BRIEF : "prepares"
  USER_PROFILE ||--o| LIVE_SERVER_SESSION : "optional sync"
```

## State & Persistence Boundaries

| Domain | Type / Module | Storage & Invariants |
| --- | --- | --- |
| App Store & Actions | `src/state/store.ts`, `src/state/actions.ts`, `src/types.ts` | Central client state persisted locally for offline operation; mutations go through typed action helpers |
| Profile & Places | `src/engine/profile.ts`, `src/engine/places.ts`, `src/engine/dates.ts`, `src/engine/verify.ts` | Stores user birth date/time/location (with lunar date conversion via `src/engine/lunar.ts`) |
| People, Tiers & Goals | `src/engine/people.ts`, `src/engine/tiers.ts`, `src/engine/goals.ts`, `src/engine/inbox.ts` | Enforces active goal cap and relationship tier framing (`src/engine/framing.ts`) |
| Sample Dataset | `src/engine/sample.ts` | Deterministic demo circle so new beta users can explore before entering personal birth data |
| Service Worker Cache | `public/push-sw.js`, `vite.config.ts` | Precaches app shell assets for offline first-load; receives push payloads on mobile devices |
