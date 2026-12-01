<!-- arch-meta: {"verified_commit": "5868792", "verified_date": "2026-12-01", "watches": ["src/engine", "src/screens", "src/services", "src/state", "public"]} -->

# GURU PWA — System Design (HLD)

## Application Layers

```mermaid
flowchart TB
  Router["Tab Router & App Shell\n(src/App.tsx, src/router.ts)"]
  Screens["5 Folio Screens + SignIn\nToday | Plan | People | Chat | Me\n(src/screens/*)"]
  Components["Shared UI & Visuals\nWheel, MeetingSheet, EmailCodeForm,\nLunarConverter, AddToCalendar\n(src/components/*)"]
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
| Screens | 5-tab Folio UI (`Today`, `Plan`, `People`, `PersonDetail`, `Chat`, `Me`), closed-beta sign-in, and live server status cards | `src/screens/Today.tsx`, `src/screens/Plan.tsx`, `src/screens/People.tsx`, `src/screens/PersonDetail.tsx`, `src/screens/Chat.tsx`, `src/screens/Me.tsx`, `src/screens/SignIn.tsx`, `src/screens/LiveServerCards.tsx` |
| Ephemeris & Timing Engine | Western (`celestine`) + Eastern/Lunar charts, synastry, daily timing windows, framing, 3-goal cap, and local coach | `src/engine/astro.ts`, `src/engine/eastern.ts`, `src/engine/lunar.ts`, `src/engine/synastry.ts`, `src/engine/timing.ts`, `src/engine/goals.ts`, `src/engine/guruCoach.ts`, `src/engine/framing.ts` |
| Live Server & AI Services | Optional connection to the live GURU server for email-OTP sign-in, synced calendar, AI replies, and Web Push alerts | `src/services/apiAdapter.ts`, `src/services/aiProvider.ts`, `src/services/push.ts` |
| PWA Shell | Offline precaching, install prompts/banners, and push notification handler | `src/pwa/install.ts`, `src/pwa/PwaBanners.tsx`, `public/push-sw.js`, `scripts/make-icons.mjs` |
