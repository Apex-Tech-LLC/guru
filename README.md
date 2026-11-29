# GURU

Your day, your people, your timing. GURU is a closed-beta web app you can install on your phone or computer. It reads your birth chart to plan your day, prepares you for meetings with the people you work and live with, and keeps your goals to three at a time.

**Live app:** https://apex-tech-llc.github.io/guru/

## Getting in

GURU is in closed beta. You need an invite code from the GURU team.

- Open the live app and enter the code. Capital or small letters both work.
- Or open a direct invite link, which unlocks straight away: `https://apex-tech-llc.github.io/guru/?invite=<your code>`

After that, enter your birthday, or start with a sample circle of made-up people and meetings to look around first.

To install it, use **Install** in the Me tab, or your browser's Share or menu button, then "Add to Home Screen". It works offline after the first visit.

## What is in it

| Tab | What it does |
| --- | --- |
| **Today** | Notes GURU kept for you while you were away, a prep card for each coming meeting (each person's last note, how they tick and a work-safe next move), the best and careful hours of the day, morning and evening guidance, and a one-tap "how did today go". |
| **Plan** | Week (7-day strip, Sunday Reset, Pick a Date), Month (calendar and turning points), Year (birthday to birthday, four seasons, strongest months) and 7-year life chapters. Up to three goals per span, plus weekly and monthly reviews. |
| **People** | Inner Circle, Active Orbit and Everyone Else, with Going Cold and Upcoming Birthday reminders. Adding someone runs a fixed-rule Verify Match. Each person has facts, notes, a "how they tick" manual, a reading and a two-chart view. |
| **Chat** | Ask GURU in plain words. A built-in offline coach answers from your own data; you can add your own AI key for longer answers. |
| **Me** | Birth profile, a Lunar ↔ Western date converter (with the old South Vietnam UTC+8 clock rule), your chart, Tử Vi, BaZi and relocation, settings, light and dark mode, calendar and data downloads. |

### Rules the app keeps

- Every fact is marked **Verified**, **Estimated** or **Not Public**, so you always know how sure GURU is.
- Work contacts (boss, coworker, co-founder, client, investor) get work advice only: no romance wording, no scores, no couple views.
- GURU never guesses pronouns from a name. Until you set one, it says "they" and "their".
- Calendar files go to a calendar called "Guru Cosmic Timing" and show as free, so they never block a meeting.

## Privacy

Everything you enter stays in your own browser. Nothing is sent anywhere unless you add an AI key (then only your question and the facts it needs go to the AI provider you chose) or connect a GURU server. Exports never include keys.

## Connecting a live GURU server

The app works fully on its own today. Its data layer sits behind one adapter (`src/services/apiAdapter.ts`), so a GURU server can be connected later from the Me tab without changing the screens. The adapter expects these endpoints:

```
GET  /app/today          POST /app/today  { action: "add_to_calendar", source, ref }
GET  /app/plan?horizon=week|month|year|life
GET  /app/people
GET  /app/me             POST /app/me     { action: "calendar_feed", enable, rotate? }
GET  /app/goals          POST /app/goals
GET  /app/push           POST /app/push   { action: "subscribe" | "unsubscribe" | "test" }
GET  /app/chat/passport
```

These need the sign-in token, sent as `Authorization: Bearer <token>`. Every answer uses one envelope:

```json
{ "ok": true, "data": {}, "meta": {} }
{ "ok": false, "error": { "code": "", "message": "", "retry": false, "field": "", "details": {} } }
```

Sign-in is an emailed one-time code through the server's PocketBase, which answers in its own plain JSON (the adapter wraps it into the envelope above):

```
POST /pb/api/collections/users/request-otp   { email }             -> { otpId }
POST /pb/api/collections/users/auth-with-otp { otpId, password }   -> { token, record? }
```

Signed in, Me also offers a private calendar feed and phone alerts (Web Push, handled by `public/push-sw.js`), and Today can write items straight to the server calendar. With no server address, none of this shows and everything stays on the device.

## Working on it

Needs Node 22.

```bash
npm install
npm run dev          # local dev server
npm run typecheck
npm test             # unit tests
npm run build        # production build in dist/
npm run preview      # serves dist/ at http://localhost:4173/guru/
npm run icons        # redraws the app icons into public/
GURU_INVITE=<code> npm run test:e2e   # browser check against the preview build
```

Every push to `main` runs the type check, the tests and the build, then deploys to GitHub Pages.

## Credits

- Interface patterns adapted from [shadcn/ui](https://ui.shadcn.com) (MIT).
- Badge colours from [Radix Colors](https://www.radix-ui.com/colors) (MIT).
- Headings set in [Newsreader](https://github.com/productiontype/Newsreader) by Production Type (SIL Open Font License; licence text in `public/fonts/OFL-Newsreader.txt`).
- Icons drawn for GURU in the style of [Lucide](https://lucide.dev); no Lucide files are copied.
- Planet positions from [celestine](https://www.npmjs.com/package/celestine).
- Lunar calendar maths after Hồ Ngọc Đức's published algorithm.

## Licence

MIT. See [LICENSE](LICENSE).
