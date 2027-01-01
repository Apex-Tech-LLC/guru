<!-- arch-meta: {"verified_commit": "5868792", "verified_date": "2026-12-01", "watches": ["src/engine", "src/screens", "src/services", "src/state", "public"]} -->

# GURU PWA — Core Flows

## 1. Closed-Beta Unlock & Live Server Sign-In

```mermaid
sequenceDiagram
  participant U as User
  participant Gate as src/engine/betaGate.ts
  participant Welcome as src/screens/welcome/Gate.tsx
  participant SignIn as src/screens/me/ServerSheet.tsx
  participant API as src/services/apiAdapter.ts
  participant Store as src/state/store.ts

  U->>Gate: Open URL (?invite=CODE) or enter invite code
  Gate-->>Welcome: Unlock closed-beta shell
  alt Standalone local mode
    U->>Store: Enter birth details or load sample circle (src/engine/sample.ts)
  else Live GURU server mode
    U->>SignIn: Submit email via src/screens/me/ServerSheet.tsx
    SignIn->>API: Request & verify email OTP code
    API-->>Store: Hydrate server profile, people, goals & calendar
  end
```

## 2. Daily Timing, Meeting Prep & Calendar Export

- **Today & Timing:** `src/screens/today/Today.tsx` combines `src/engine/timing.ts`, `src/engine/astro.ts`, `src/engine/eastern.ts`, and `src/engine/goals.ts` to compute focus windows and up to three active goals.
- **People & Meetings:** `src/screens/people/People.tsx` and `src/screens/people/PersonPage.tsx` compute relationship dynamics (`src/engine/synastry.ts`, `src/engine/people.ts`) and open `src/screens/meetings/MeetingSheet.tsx` and `src/screens/charts/Wheel.tsx`.
- **Calendar & Push:** `src/screens/mornings/CalendarOutSheet.tsx` generates `.ics` downloads via `src/engine/ics.ts`, while `src/services/push.ts` registers Web Push subscriptions handled by `public/push-sw.js`.
- **Ask:** `src/screens/ask/Ask.tsx` is currently a placeholder. The pure reader exposes separate time and person queries in `src/engine/sentence/index.ts`; a consumer can read these without creating a meeting.
