<!-- arch-meta: {"verified_commit": "5868792", "verified_date": "2026-12-01", "watches": ["src/engine", "src/screens", "src/services", "src/state", "public"]} -->

# GURU PWA — Core Flows

## 1. Closed-Beta Unlock & Live Server Sign-In

```mermaid
sequenceDiagram
  participant U as User
  participant Gate as src/engine/betaGate.ts
  participant SignIn as src/screens/SignIn.tsx
  participant API as src/services/apiAdapter.ts
  participant Store as src/state/store.ts

  U->>Gate: Open URL (?invite=CODE) or enter invite code
  Gate-->>SignIn: Unlock closed-beta shell
  alt Standalone local mode
    U->>Store: Enter birth details or load sample circle (src/engine/sample.ts)
  else Live GURU server mode
    U->>SignIn: Submit email via src/components/EmailCodeForm.tsx
    SignIn->>API: Request & verify email OTP code
    API-->>Store: Hydrate server profile, people, goals & calendar
  end
```

## 2. Daily Timing, Meeting Prep & Calendar Export

- **Today & Timing:** `src/screens/Today.tsx` combines `src/engine/timing.ts`, `src/engine/astro.ts`, `src/engine/eastern.ts`, and `src/engine/goals.ts` to compute focus windows and up to three active goals.
- **People & Meetings:** `src/screens/People.tsx` and `src/screens/PersonDetail.tsx` compute relationship dynamics (`src/engine/synastry.ts`, `src/engine/people.ts`) and open `src/components/MeetingSheet.tsx` and `src/components/Wheel.tsx`.
- **Calendar & Push:** `src/components/AddToCalendar.tsx` generates `.ics` downloads via `src/engine/ics.ts`, while `src/services/push.ts` registers Web Push subscriptions handled by `public/push-sw.js`.
- **Chat Coach:** `src/screens/Chat.tsx` dispatches through `src/services/aiProvider.ts` (falling back to local `src/engine/guruCoach.ts` when offline).
