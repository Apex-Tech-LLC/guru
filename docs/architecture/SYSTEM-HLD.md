<!-- arch-meta: {"verified_commit": "5868792", "verified_date": "2026-12-01", "watches": ["src/engine", "src/screens", "src/services", "src/state", "public"]} -->

# GURU PWA — System Design (HLD)

## Application Layers

```mermaid
flowchart TB
  Router["Tab Router & App Shell\n(src/App.tsx, src/router.ts)"]
  Screens["5 Leaf Screens + Welcome\nToday | Plan | People | Ask | Me\n(src/screens/*)"]
  Components["Shared UI & Visuals\nShared controls and lazy sheets\n(src/parts/*, src/screens/*)"]
  Store["State Store & Actions\n(src/state/store.ts, src/state/actions.ts)"]
  Engine["Local Astrology & Planning Engine\n(src/engine/* + celestine)"]
  Services["Live Server & Push Services\napiAdapter.ts | aiProvider.ts | push.ts"]
  SW["Workbox + Push Service Worker\n(public/push-sw.js, src/pwa/install.ts)"]

  Router --> Screens
  Screens --> Components
  Screens --> Store
  Store --> Engine
  Store --> Services
  Services --> SW
```

## Modules

| Layer | Responsibility | Key Files |
| --- | --- | --- |
| Screens | 5-tab Leaf UI (`Today`, `Plan`, `People`, `PersonPage`, `Ask`, `Me`), closed-beta welcome, and optional server sign-in | `src/screens/today/Today.tsx`, `src/screens/plan/Plan.tsx`, `src/screens/people/People.tsx`, `src/screens/people/PersonPage.tsx`, `src/screens/ask/Ask.tsx`, `src/screens/me/Me.tsx`, `src/screens/welcome/Gate.tsx`, `src/screens/me/ServerSheet.tsx` |
| Ephemeris & Timing Engine | Western (`celestine`) + Eastern/Lunar charts, synastry, daily timing windows, framing, 3-goal cap, and local coach | `src/engine/astro.ts`, `src/engine/eastern.ts`, `src/engine/lunar.ts`, `src/engine/synastry.ts`, `src/engine/timing.ts`, `src/engine/goals.ts`, `src/engine/guruCoach.ts`, `src/engine/framing.ts` |
| Live Server & AI Services | Optional connection to the live GURU server for email-OTP sign-in, synced calendar, AI replies, and Web Push alerts | `src/services/apiAdapter.ts`, `src/services/aiProvider.ts`, `src/services/push.ts` |
| PWA Shell | Offline precaching, install prompts/banners, and push notification handler | `src/pwa/install.ts`, `src/pwa/updates.ts`, `public/push-sw.js`, `scripts/make-icons.mjs` |
