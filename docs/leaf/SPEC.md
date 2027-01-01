# The day leaf: GURU redesign and gap-fill

Read this file fully before you touch code. Work packages and file ownership are in section 12.
The pictures in `docs/leaf/prototype/*.png` are the visual target; the HTML and CSS beside them are exact
(open them, copy values from them). Where the prototype and this text differ, this text wins.

## 1. What we are building and why

GURU is a private life assistant that uses astrology for timing and for understanding people. It runs in
the browser, works offline, and keeps everything on the device.

People open it for four moments. Each must take under a minute:

| Moment | What they get |
|---|---|
| Morning | One look at today's leaf: what kind of day, what to do, when |
| Before a meeting | One opener, two dos, two skips, what you still owe this person |
| After a meeting | "How did it go?", one note, one follow-up |
| Evening | "Did today match?", tomorrow in one line |

What was wrong with the old version, so you do not rebuild it:
identical bordered boxes everywhere; advice for hours already past; the same sentence repeated on one page;
a "best hour" that was close to random; the same yearly seasons for every user; a promise that check-ins tune
the advice when nothing used them; a long form called "Sign in" as the first impression.

**Rules that must keep holding (all have tests today; keep them passing):**

1. Birth data tiers. No birth time means no Rising sign, no houses, never a made-up one. Say "Not known".
2. Workplace people (`boss`, `coworker`, `co-founder`, `client`, `investor`) never get romance wording, a closeness
   score or a couple view. All person text goes through `guardText` / `guardSections`.
3. Pronouns are never guessed. `they` until told.
4. Nothing found by lookup or import is saved before the user confirms it.
5. Calm and practical. Never fatalistic, never threatening, never "bad luck".
6. The invite code is never in the bundle, only its hash. No private addresses, keys or emails in the repo.
7. Everything works offline with no server, no account and no AI key.

## 2. The idea

The Vietnamese *lịch bloc*: a thick tear-off calendar on the wall, one leaf per day, a huge number, a line to
think about. Today **is** that leaf. Every morning GURU tears off yesterday.

- **A leaf belongs to a weekday, and each weekday has its planet's ink.** Sunday Sun, Monday Moon, Tuesday Mars,
  Wednesday Mercury, Thursday Jupiter, Friday Venus, Saturday Saturn. The ink is the only accent colour on the
  screen. Ink never means good or bad.
- **People are leaves too.** A person's page opens on the leaf of the day they were born, in that weekday's ink.
  So does Me. Someone without a birthday has a blank grey leaf that asks for one.
- **One picture for time: the tide.** Your day is a curve. High water is a good time, low water is a careful time.
  Weeks, months, years and long cycles all use the same level picture.
- **Two voices.** Serif (Faustina) is GURU talking. Sans (Commissioner) is facts and controls. Never mix them:
  if it is an interpretation it is serif or plain body text in GURU's words; if it is a time, a name, a label or a
  button it is sans. Phudu is only for date numerals, initials in person marks, years in Life, and the wordmark.

Everything below the leaf is quiet. The leaf is the one bold thing. Do not add gradients, glows, glass, emoji,
decorative icons, drop shadows on cards, all-caps labels, eyebrow labels, middle dots between facts, or arrows after link text.

## 3. Design system

### 3.1 Tokens

`docs/leaf/prototype/tokens.css` holds the seven inks plus `blank`, light and dark. Copy it verbatim to
`src/styles/tokens.css`. All pairs were checked: white on ink >= 5.1, accent on canvas/paper/wash >= 5.3,
text-2 on every surface >= 5.6.

| Token | Use |
|---|---|
| `--ink` | leaf fill, primary buttons, selected chip, person mark. White text on it |
| `--ink-deep` | pressed state of ink |
| `--accent` | links, icons, curve and text accents on canvas or paper |
| `--wash` | quiet button fill, empty level cell, segmented track, tag |
| `--canvas` / `--paper` | page / raised surface, sheet, tab bar, field |
| `--line` | hairlines, field outline |
| `--text` / `--text-2` | body / secondary. There is no third grey |
| `--lvl` | the water in a level cell |

`data-theme` (`light` or `dark`) goes on `<html>`. `data-day` (`sun`…`sat`, `blank`) goes on `.app`, and again on any
element that needs another day's ink (a mini leaf, a person mark, a person page).

Which day colours the page: Today shows the viewed day's ink; Plan, People list and Ask use today's; Person uses the
person's birth weekday (or `blank`); Me and Welcome use the user's birth weekday once known, today's before that.

`<meta name="theme-color">` follows what is at the top of the screen: the ink on leaf screens (Today, Person, Me,
Welcome), the canvas elsewhere. Read the computed value, set it after each route, day or theme change.

### 3.2 Type

Self-hosted variable fonts, Latin plus Vietnamese, from `docs/leaf/prototype/f/` (OFL; add the licence texts).
`font-display: swap`; preload only the three Latin files. Remove Newsreader at the end.

| Role | Font | Size / line / weight |
|---|---|---|
| Date numeral | Phudu | 148 / .74 / 700, tracking -.02em. 128 under 360px wide. 250 on desktop |
| Say (headline) | Faustina | 31 / 1.16 / 500, balance. 40 on desktop |
| Voice | Faustina | 21 / 1.32 / 450. In chat 19 / 1.42 |
| Screen title | Commissioner | 26 / 1.2 / 600 |
| Section heading | Commissioner | 19 / 1.3 / 600 |
| Big value | Commissioner | 23 / 1.2 / 600 |
| Body | Commissioner | 16 / 1.45 / 400. Strong is 600 |
| Small | Commissioner | 15 / 1.42 / 400, `--text-2` |
| Tab label, axis | Commissioner | 12.5 / 1.2 / 600 |

Nothing under 12.5px. Tabular figures (`font-variant-numeric: tabular-nums`) for every time, date and count.
Sizes are in `rem` so the user's text size setting works. Sentence case everywhere.

### 3.3 Space and shape

Side margin 20 (16 under 360px). Between sections 36. Heading to content 12. Row min height 64. Hairlines only
between rows of the same list. Radius follows size: sheet 24, paper 18, field 12, mini leaf 6-8, buttons and chips full.
A screen has at most two `paper` surfaces in view; use space, not boxes.

Touch targets are at least 44 by 44. Primary button 48 high, 54 in Welcome. The page never scrolls sideways at
320, 360, 390, 430, 768, 1024, 1440.

### 3.4 Layout

- **Phone (< 700px):** leaf full-bleed under the status bar (`env(safe-area-inset-top)`), content, fixed tab bar with
  `env(safe-area-inset-bottom)`. The document scrolls, not an inner div, so mobile browser bars collapse.
- **Tablet (700-1099px):** left rail 92px, one column max 640px, leaf 480px tall max.
- **Desktop (>= 1100px):** rail 92px, leaf column 480px fixed full height, content in two columns max 980px. See `desk.png`.
  Screens with no leaf (Plan, People, Ask) use rail plus a column of max 1040px; Plan week and month sit side by side,
  People is list plus open person.

Under the leaf's bottom edge two thin strips (5px inset 10px, 4px inset 20px) show the ink of tomorrow and the day
after, like the pages below. Phone only.

### 3.5 Motion

One orchestrated moment: **the tear.** The first time Today opens on a new date, yesterday's leaf lies on top and tears
off (about 650 ms, lifts from the bottom edge, rotates 6 degrees, falls away), then the curve draws left to right once
(500 ms). Tap skips it. Swiping or using the arrows to change day uses a shorter tear (260 ms). The new content is in the
DOM and usable from the first frame; the old leaf is an `aria-hidden` overlay with `pointer-events: none`.

Tapping a mini leaf anywhere grows it into that day's leaf with a view transition
(`document.startViewTransition`, name `leaf`), falling back to a plain change.
Sheets slide up 220 ms. Route changes cross-fade 140 ms. Nothing else moves by itself.
`prefers-reduced-motion: reduce` turns all of it into instant changes. Easing `cubic-bezier(.2,.8,.2,1)`.
`navigator.vibrate?.(8)` on a tear, a finished goal and a saved check-in.

### 3.6 Components (`src/components/ui/`, `src/components/leaf/`)

Build once, use everywhere. Props are the contract; styling comes from the prototype.

```ts
// ui
Button({ kind?: 'ink'|'quiet'|'onLeaf'|'text'|'danger', size?: 'm'|'l', wide?, busy?, ...button })
IconButton({ icon, label, kind?: 'plain'|'wash'|'onLeaf', ...button })   // label is required
Chip({ on?, ...button })            ChipGroup({ label, value, onChange, options, multi? })
Segmented({ label, value, onChange, options })     // role=tablist, arrow keys
Field({ label, hint?, error?, children })  TextInput  TextArea  Select  Switch({label, checked, onChange})
DateField({ label, value, onChange, allowNoYear?, max? })  // day / month / year boxes, real validation, order by locale
TimeField({ label, value, onChange })                      // native time input, 44px
PlaceField({ label, value, onChange })                     // city search, section 7.10
Section({ title, action?, children })      Row({ lead?, title, sub?, end?, href?, onClick? })
LevelMark({ level, kind: 'good'|'careful' })  Tag({ tier })  Check({ checked, onChange, label })
MiniLeaf({ date | day, numeral, size: 's'|'m', onClick? })   PersonMark({ person, size })
Sheet({ title, open, onClose, children, footer? })  // dialog, focus trap, Esc, back button closes it, scroll lock, drag down to close
Disclosure({ summary, children })   Empty({ title, text, action })   toast(text, { undo? })
// leaf
Leaf({ day, numeral, lines, say, sub?, top, strips?, children })
Tide({ tide, now?, onLeaf?, second?, height?, scrub? })    Swell({ cycle, from, to, now })
MonthGrid({ days, selected, onSelect })                    Tear (overlay controller)
```

**Tide** draws: filled curve; best good window brighter with a thick line; other good windows lighter; careful windows
hatched; a baseline with hours every 3 h; "Best" above the best window; a now-dot on today. The part before now is
dimmed. Dragging or arrow keys move a reader line that shows the time and a short phrase
("3:20 pm, good for asks"). It is `role="slider"` with `aria-valuetext`, and has a hidden sentence that says all windows in words.
Width comes from a ResizeObserver, never from stretching the SVG. Vertical swipes on it must still scroll the page.

Good is solid, careful is hatched plus the word "Careful". Never red and green, never colour alone.

### 3.7 Icons

One stroke set, 24 grid, 1.8 stroke, round joins, in `src/components/Icons.tsx`: today is not an icon but a small leaf with
today's number. App icon: `docs/leaf/prototype/icon.html`. For the maskable icon draw the same curve at 80% but
let the line and the water run off all edges. Regenerate with `scripts/make-icons.mjs`; favicon too.

## 4. Words

### 4.1 Voice

`VOICE.md` next to this file has the test for a line and the model lines. Read it before you write or review a single string.

GURU sounds like a well-read friend who has seen your calendar. Short sentences. Verbs first. Things you can touch: a
number, a date, a draft, a door, a phone. Every line is something you could do today.

- **Plain for everyone.** Many readers learned English as a second language. Literal words, no idioms, no slang.
- Headline: at most two sentences, at most 68 characters together.
- Plain English mode (default) has no astrology words at all: no planet, sign, house, aspect, transit, retrograde, chart ruler,
  and no "Jupiter's day". In `astro` mode add the reason in astrology terms after the plain line.
- Never: energy, vibe, universe, cosmic, align, journey, embrace, navigate, unlock, harness, manifest, elevate, empower,
  tapestry, delve, "lean into", "hold space", "show up as", "it's not X, it's Y", exclamation marks, em dashes,
  rhetorical questions, "remember that", "consider".
- Nothing invented. Say what another person does or wants only when a note or the calendar says so. No made-up amounts, events or moods.
- Workday lines only on workdays, home lines only on days off.
- No line or title appears twice on one screen. Lines rotate through their pool in a fixed order, so the same day always reads the same
  and a line comes back only after the whole pool has been used. A headline does not come back within a week.
- Times read "2:20 to 3:30 pm" (12-hour) or "14:20 to 15:30" (24-hour), by the clock setting.

Good: "A good day to ask. Make the request you keep putting off." / "A quieter day. Finish what is already on your desk." /
"Write it down before you say it." / "Say your price, then stop talking." / "Answer tomorrow. It will read better."
Bad: "A clear-headed morning. Good for hard conversations." (vague) / "Trust the process." / "Big energy today!" / "Avoid conflict." (no action) /
"Bring receipts." (slang) / "Minh is short on time until four." (we do not know that)

### 4.2 Fixed names

Tabs: Today, Plan, People, Ask, Me. Day kinds: Strong day, Steady day, Slow day. Windows: "Best", "Good", "Careful".
Check-in: "Did today match?" with Spot on, Partly, Not really. Tiers on facts: Verified → "Confirmed",
Estimated → "Best guess", Not public → "Not known". (Code keeps `verified|estimated|not_public`.)
Tier tags appear on birth facts only, never next to advice.

Buttons say what happens, and the message after it says only what is certain: "Save" then "Saved"; "Add to calendar" then
"Google Calendar is open. Save the event there." or "Calendar file ready. Open it to add the event." (7.8).
Delete always offers "Undo" in the toast for 8 seconds instead of asking first; only "Delete everything" asks first.

### 4.3 Content files (`src/content/`)

Plain data, typed, no logic. Every line has a stable `id`. The counts are minimums; a pool of good lines beats a longer pool.

```ts
type When = 'any' | 'work' | 'home'
interface Line { id: string; text: string; when?: When }        // default 'any'
type Target = 'Sun'|'Moon'|'Mercury'|'Venus'|'Mars'|'Jupiter'|'Saturn'|'Ascendant'|'Midheaven'

day.ts        OPENERS: Record<'strong'|'steady'|'slow', Line[]>        // 8 each, 2-6 words + full stop, max 26 chars, true on any such day
              OPENERS_FOR: Record<Target, Record<'strong'|'steady'|'slow', Line[]>>   // 3 each, max 26 chars, names what the day is good for, true next to every move of that target
              MOVES:   Record<Target, { lean: Line[]; ease: Line[] }>  // lean 12 (>=5 work, >=5 home), ease 10. Max 52 chars
              SKIPS:   Record<Target, Line[]>                          // 10 each, start with a noun or -ing verb, max 52
              TOMORROW: Record<'strong'|'steady'|'slow', Line[]>       // 10 each
windows.ts    type Slot = 'morning'|'work'|'evening'|'home'
              GOOD_FOR: Record<Ruler, Record<Slot, string[]>>          // 3 each, max 36: "requests and first meetings"
              CAREFUL:  Record<Ruler, Line[]>                          // 6 each, what to do instead
why.ts        WHY_DAY:  Record<Target, { up: string; down: string }>   // max 56: "You come across clearly"
              WHY_HOUR: Record<Ruler, { up: string; down: string }>    // max 56
cycles.ts     CYCLES: Record<SlowBody, Record<CyclePoint, { open: {title, text}, test: {title, text} }>>   // title max 34, text max 92, all titles different
milestones.ts MILESTONES: Record<MilestoneKind, { title: string; past: string; now: string; ahead: string }>  // plain titles, no planet
              CHAPTERS: 13 seven-year chapters { title, text, question }
turning.ts    TURNING: Record<'new-moon'|'full-moon'|'season'|'check-start'|'check-end'|'sun-eclipse'|'moon-eclipse', { title: string; lines: Line[] }>  // 6 lines each, max 92.
              // 'season' only shows in astro mode; 'check-*' are the start and end of Mercury retrograde, in plain words; {until} placeholder
              YEAR: Record<'open'|'test'|'mixed'|'quiet', Line[]>      // 5 each, max 110, {from} / {until} month names
signs.ts      SIGN: Record<SignName, { sunLine, moonLine, risingLine, drives, settles, meets }>   // second person, plain
people.ts     TRAITS: Record<Situation, Record<SignName, { work: string; personal: string }>>
              // ask (Mercury), bad-news (Mercury), quiet (Moon), disagree (Mars), thanks (Venus), cares (Sun). {name} placeholder
              TODAY_WITH: Record<'strong'|'steady'|'slow', { work: Line[]; personal: Line[] }>          // 10 each
              PAIR: Record<'Sun'|'Moon'|'Mercury'|'Venus'|'Mars'|'Saturn'|'Ascendant', { easy: {work, personal}, hard: {work, personal} }>
prep.ts       OPENERS_BY_ELEMENT: Record<Element, { work: Line[]; personal: Line[] }>   // 6 each, a sentence you can say out loud, in quotes
              PREP_DO / PREP_SKIP by element, 6 each per lens
              TIMING: Record<'best'|'good'|'even'|'careful', { work: Line[]; personal: Line[] }>        // 5 each, max 84: what this hour is good for
              MESSAGES: reach-out texts by lens, 6 each; birthday texts by lens, 5 each
discovery.ts  section 6.8
terms.ts      GLOSSARY for astro mode: planet, sign, aspect names in one plain line each; DAY_NAME ("Jupiter's day") for astro mode
```

`src/content/pick.ts`:

```ts
/** Walks a seeded shuffle of the lines that fit, by day number: the same day gives the same line, and a line comes back only when the pool is used up. */
export function pick(pool: Line[], seed: string, dayNumber: number, opts?: { when?: When; used?: Set<string>; skip?: number }): Line
```

`used` is shared by one screen so nothing repeats on it. When a filter leaves few lines, the rotation is over those lines.

**First words.** No first word appears more than twice in a pool. Pools that show one line at a time are free of this: OPENERS, OPENERS_FOR,
TOMORROW and the milestone titles.

## 5. Engine: the day, the hours, the long cycles

All new code goes in the files below. Pure functions, no DOM, no storage. Times are local device time. Keep `src/engine/timing.ts`
working until the old screens are gone; delete it in the last package.

### 5.1 `src/engine/sky.ts`

```ts
export type DayKey = 'sun'|'mon'|'tue'|'wed'|'thu'|'fri'|'sat'
export type Ruler = 'Sun'|'Moon'|'Mars'|'Mercury'|'Jupiter'|'Venus'|'Saturn'
export function dayKey(d: Date | string): DayKey            // string is YYYY-MM-DD, read as a calendar date, no time zone shift
export const DAY_RULER: Record<DayKey, Ruler>
export function sunTimes(day: Date, place: LatLon): { rise: Date; set: Date } | null      // null in polar day or night
export interface LatLon { lat: number; lon: number; tz?: string }
export function hourRuler(t: Date, place: LatLon): Ruler | null    // planetary hours: day and night each split in 12, Chaldean order
export function moonPhase(t: Date): { key: MoonPhaseKey; lit: number; waxing: boolean }
```

`hourRuler` works on the place's own calendar: its date from `tz`, or from the Sun (`UTC + lon / 15` hours) when there is no zone. The same place and
moment give the same ruler on a phone in any time zone.

Sunrise: hour angle at altitude -0.833 degrees, from the Sun's ecliptic longitude and the equation of time.
Within 2 minutes of published times for at least 5 places on 4 dates, including Ho Chi Minh City, Los Angeles, Oslo, Sydney
and a date next to a clock change. Cite the source in the test.

### 5.2 `src/engine/day.ts` (what kind of day)

```ts
export interface Part { from: string; to: string; aspect: string; value: number }   // value in points, signed
export interface DayIndex { date: string; score: number; quality: 'strong'|'steady'|'slow'; parts: Part[] }
export function dayIndex(chart: NatalChart, day: Date, tune?: Tuning): DayIndex
export function dayRange(chart: NatalChart, from: Date, count: number, tune?: Tuning): DayIndex[]
```

- Targets: natal Sun, Moon, Mercury, Venus, Mars, Jupiter, Saturn, and Ascendant and Midheaven when the time is known.
  Natal Moon counts half when the birth time is not known.
- Effect `eff(t, n, feel)`: as today's `effectOf`: `feel === 0 ? NATURE[t]*.7 + NATURE[n]*.3 : feel*.65 + NATURE[t]*.25 + NATURE[n]*.1`.
- Closeness: `cos²(π/2 · orb / limit)`, limits from `ASPECTS` at scale 1 for every body (today's `readDay` widens the Moon by 1.2; this one does not).
- Raw day value: sum of `weight · eff · closeness` with weights Moon 9 (read at 9:00, 13:00 and 18:00, each divided by 1.6), Sun 4.5,
  Mercury 4.5, Venus 5.5, Mars 5, Jupiter 4, Saturn 4 at 12:00. Mercury retrograde adds -2.5.
- Score: compare with the 61 days centred on that day: `z = (raw - mean) / max(sd, 3)`, `score = clamp(4, 97, round(50 + 15z))`.
  Strong >= 60, slow <= 41, else steady.
- `parts`: same factors with their share of the raw value, biggest first.
- Cache raw values per chart and date (small LRU). A month of days must take under 60 ms on a laptop.

`docs/leaf/prototype/engine/` has the reference code these numbers came from. Port it, do not import it.

Checked on 14 random charts over 365 days: strong 78-101, steady 147-190, slow 92-117 days a year, longest strong run 7.
Test that the bands hold (strong 60-120, slow 70-140; no run of strong or of slow days longer than 10, a run of steady days at most 12) on 14 charts in three time zones.

### 5.3 `src/engine/tide.ts` (the hours)

```ts
export interface TideWindow { start: Date; end: Date; peak: Date; level: number; kind: 'good'|'careful'; slot: 'morning'|'work'|'evening'|'home'; ruler: Ruler; parts: HourPart[] }
export interface Tide { date: string; from: number; to: number; points: { t: number; m: number; level: number }[]; mean: number; good: TideWindow[]; careful: TideWindow[]; sun: {rise: Date; set: Date}|null; sharp: boolean }
export function dayTide(chart: NatalChart, day: Date, place: LatLon | undefined, opts?: { from?: number; to?: number; workHours?: [number, number]; workdays?: number[]; tune?: Tuning }): Tide
export function nextGood(t: Tide, now: Date): TideWindow | null
export function levelAt(t: Tide, when: Date): number
export function partsAt(t: Tide, when: Date): HourPart[]
```

Every 10 minutes of real time from `from` to `to` (default 7:00 to 22:00, the user's waking hours). `t` is the moment, `m` the minute on the clock. Look-ups and
drawing go by `t`, so days with 23 and 25 hours come out right:

- `base = 50 + (dayScore - 50) * .35`
- Moon to natal targets: `13 · eff · closeness`, orb scale .9.
- With a place: natal planets on the Rising point (×1), the Peak (×1) and the Setting point (×.65): `NATURE[p] · 11 · w · exp(-.5 (sep/9°)²)`.
- With a place: the planetary hour's ruler, `{Sun:.5, Moon:.15, Mercury:.35, Venus:1, Mars:-.7, Jupiter:1, Saturn:-.9} × 9`, blended over ±3 steps with a Gaussian (sigma 1.6 steps).
- `level = 50 + 46 · tanh((base - 50 + sum) / 46)`.

Windows: start at each local high (or low), grow while the level stays within `max(3, 40% of its distance to the day's mean)`,
30 to 120 minutes. Keep up to 3 good (peak at least mean + 3) and 2 careful (at most mean - 3). Two of the same kind are at least 30 minutes apart; a good and a careful one never overlap.
`good` is sorted best first. `slot` goes by the start: `morning` before the work hours begin (on every day), `evening` after they end, `work` inside them on a workday, else `home`.
`ruler` is the planet behind the biggest helpful (or unhelpful) part, natal planet first, hour ruler otherwise.
`sharp` is false with no place or no birth time.

Reference: for the sample chart (1988-07-20 07:15, 10.82, 106.63, Asia/Ho_Chi_Minh) living at 34.05, -118.24 in Los Angeles time,
`docs/leaf/prototype/data.js` has 42 days of the expected output (`date, score, curve [minute, level], good, bad`). Match scores
within 1 and levels within 1.0. (The run used the device zone America/Los_Angeles: set `TZ` in that test.)

### 5.4 `src/engine/cycles.ts` (the long swells)

```ts
export type SlowBody = 'Jupiter'|'Saturn'|'Uranus'|'Neptune'|'Pluto'
export type CyclePoint = 'Sun'|'Moon'|'Mercury'|'Venus'|'Mars'|'Ascendant'|'Midheaven'
export interface Cycle { id: string; body: SlowBody; point: CyclePoint; aspect: AspectType; tone: 'open'|'test'; start: Date; end: Date; peaks: Date[]; curve: { t: number; v: number }[]; weight: number }
export function cycles(chart: NatalChart, from: Date, to: Date): Cycle[]          // cached
export function runningNow(list: Cycle[], now: Date): Cycle[]                     // strongest first
```

Orbs: Jupiter 3, Saturn 2.5, Uranus 2, Neptune 1.6, Pluto 1.6 degrees. Five aspects. Sample every 3 days, join passes less than 150 days
apart into one cycle, refine each peak to the day. `v` is `1 - orb/limit` (0 between passes). `tone`: trine and sextile are open; square and
opposition test; conjunction is open for Jupiter, test for the others. `weight` = body {Pluto 5, Neptune 4.5, Uranus 4.5, Saturn 4, Jupiter 2.5}
× point {Sun, Moon, Ascendant, Midheaven 1; others .7} × aspect {conjunction 1, opposition .95, square .95, trine .7, sextile .5}.
Drop a cycle whose peak never gets above .35. A cycle is always complete: sample on one fixed 3-day grid and follow it past the asked range until it has been empty for
150 days, so 2027 and 2028 return the same object (id, start, end, peaks, curve) for a cycle that runs through both. Expected for the sample chart in 2027: `docs/leaf/prototype/cycles.js` (17 cycles).
The Year screen shows at most 7, by weight.

### 5.5 `src/engine/milestones.ts`

```ts
export type MilestoneKind = 'jupiter-return'|'saturn-square'|'saturn-opposition'|'saturn-return'|'uranus-square'|'uranus-opposition'|'uranus-return'|'neptune-square'|'pluto-square'|'node-return'
export interface Milestone { id: string; kind: MilestoneKind; nth: number; age: number; start: Date; peak: Date; end: Date; state: 'past'|'now'|'ahead' }
export function milestones(chart: NatalChart, birthDate: string, now: Date): Milestone[]    // birth to age 90, dated by real exact passes
```

A planet often passes the point three times (forward, back, forward again). That is one milestone: join passes less than 400 days apart, `peak` is the middle pass.

Life shows the last two, any running one, and the next four. Lazy and cached; under 400 ms on a laptop.

### 5.6 `src/engine/together.ts`

```ts
export interface SharedWindow { start: Date; end: Date; level: number; mine: number; theirs: number }
export function sharedTimes(me: {chart, place}, them: {chart, place?, hours?: [number, number]}, from: Date, days: number, opts: { hours: [number, number]; weekdays: number[]; tune?: Tuning }): SharedWindow[]   // best 3, on different days when possible
```

When their place has a zone, a time counts only if it also lies inside `them.hours` (default 8:00 to 21:00) on their clock: a call with someone in Sài Gòn is offered in the
California evening, never at 3 in the morning there.

Level is `.6 · min + .4 · mean` of both curves. Work people: work hours on workdays. Others: evenings and days off. Never offer a past time.

### 5.7 `src/engine/finddate.ts`

```ts
export type Purpose = 'ask'|'hard-talk'|'first-meeting'|'sign'|'launch'|'travel'|'together'|'start'|'finish'
export interface DateReason { body: string; value: number }     // the target ('Venus'), or 'Day' (score - 50), 'Phase' (the Moon's), 'Person' (their score - 50)
export interface DatePick { date: string; index: DayIndex; window: TideWindow | null; fit: number; reasons: DateReason[]; retrograde: boolean }
export function findDates(input: { chart, place, purpose, from: Date, days: number, weekdays?: number[], person?: { chart, place? }, tune?, count?: number
                                   hours?: [number, number]; workHours?: [number, number]; workdays?: number[]; within?: [number, number] }): DatePick[]
```

`fit` starts from the day score, then adds what matters for that purpose: helpful parts on the purpose's planets
(ask: Jupiter, Venus, Sun; hard-talk: Mercury, Saturn; first-meeting: Venus, Ascendant; sign: Mercury, Saturn, Jupiter; launch: Sun, Midheaven, Jupiter;
travel: Mercury, Jupiter; together: Venus, Moon; start: waxing Moon, Mars, Sun; finish: waning Moon, Saturn), minus Mercury retrograde for sign,
launch and travel, plus the other person's day when given. Picks are at least 2 days apart, and there are always `count` of them when the range has room. `reasons` are the
three biggest contributions as data; the words come from the reading layer. The window is the best good one inside `within` (work hours for work people, evenings and days off for
the others), else `null`. `hours`, `workHours` and `workdays` are the user's own and go to `dayTide`.

### 5.8 `src/engine/almanac.ts`

```ts
export function almanac(day: Date): { lunar: LunarDate; label: string; dayName: string; yearName: string; lucky: { name: string; from: number; to: number }[] }
```

Lunar date from `lunar.ts` (time zone 7). Day stem `(jd + 9) % 10`, branch `(jd + 1) % 12` with the integer Julian day of that date
(1 Jan 2000 is Mậu Ngọ). Lucky hours (giờ hoàng đạo) by day branch, each branch hour starting 23:00 for Tý:
Tý/Ngọ `110100101100`, Sửu/Mùi `001101001011`, Dần/Thân `110011010010`, Mão/Dậu `101100110100`, Thìn/Tuất `001011001101`, Tỵ/Hợi `010010110011`.

### 5.9 `src/engine/track.ts` (check-ins that really do something)

```ts
export interface TrackRecord { days: { date: string; rating: PulseRating | null }[]; rated: number; spotOn: number; partly: number; off: number }
export function trackRecord(pulses: Pulse[], now: Date, n?: number): TrackRecord       // day check-ins only, last n days, default 14
export type Tuning = Partial<Record<string, number>>                                    // transit body -> .6 to 1.4
export function tuning(chart: NatalChart, pulses: Pulse[], day: Date): Tuning           // for the reading of `day`. {} until 5 earlier days are rated
export function learned(t: Tuning): { up: string[]; down: string[] }
```

For each rated day take the untuned `parts` worth at least 15% of the day; credit their transit body +1 for spot on, 0 for partly, -1 for not
really, weighted by share. `tune = clamp(.6, 1.4, 1 + .5 · credit / (n + 6))`. The tuned weights are used by `dayIndex` and `dayTide`.
Only check-ins from days before `day` count, so rating a day never rewrites that day, and an old day still reads as it did.
Me says in words what changed ("Moon days count for more with you now.").

### 5.10 `src/reading/*` (engine + words = everything a screen shows)

One layer turns numbers and content into finished sentences and rows. Screens lay them out; they never pick, count or join text that depends on data.
Ask uses the same functions, so the coach and the screens can never disagree. Pure functions: data, a date and `now` in, plain objects out.

`docs/leaf/prototype/read.mjs` is a working reference for one made-up user (its first lines say how to run it). It shows what the result should feel like; the drawings were
made with it. Where it and this text differ, this text wins.

**Rules for the whole layer**

- **Who writes what.** Section titles, buttons, labels and help sentences that never change belong to the screens. Everything that depends on data (a day, a person, a count, a date,
  a time) comes from here as finished text, in the user's own clock and date order.
- Plain mode never contains an astrology word. The only exceptions are the small source lines of "your chart" and "their chart" (`source`, `signs`, everything in `charts.ts`).
  In `astro` mode the same row also carries `term` ("Moon trine your natal Venus"); in plain mode `term` is missing.
- The seed is the profile's birth date plus the pool's name, so a line stays the same all day, in every tab and after a reload. One `used` set per call: no line or title twice in one result.
- All text about a person goes through `guardText` with that person's framing.
- `basis` says what a reading stands on. `date`: no Rising, no houses, softer hours, and nothing said about it here (the screen offers the birth time once). `none`: see `day.ts`.
- Nothing returns `undefined`, `NaN`, an empty string or a raw id in a text field. What is not known is `null`, and the screen has a designed state for it.
- Dates count by calendar day, never by 24 hours, so a clock change moves nothing. Never "in 1 days", never "1 days since".
- Cache by everything the result depends on (chart, date, place, device zone, hours, workdays, tuning, reading style, formats), never by the whole data object. Keep caches small.
- Cold, on a laptop: a day 30 ms, a week 150, a month 120, a year 250, life 450, a person 60, prep 40, a list of 200 people 40.

**`src/lib/format.ts`** (English words always; order and clock by region and setting)

```ts
export interface Format {
  hour12: boolean; dayFirst: boolean; weekStart: 0 | 1 | 6
  time(d: Date): string                                                  // "3:50 pm", "3 pm", "15:50"
  range(a: Date, b: Date): string                                        // "3 to 3:50 pm", "11:20 am to 12:40 pm", "14:20 to 15:30"
  day(d: Date, o?: { weekday?: boolean; year?: boolean }): string        // "17 January" ("January 17" in US English), "Thursday, 14 January"
  relative(d: Date, now: Date): string                                   // "today", "tomorrow", "yesterday", "on Monday" (the next six days), "on 17 January"
  countdown(d: Date, now: Date): string | null                           // "in 52 min", "in 1 h 20 min"; null from a day on, and once it has started
}
export function formatOf(settings: Pick<Settings, 'clock'>, locale?: string): Format        // cached; the week starts where `Intl.Locale` says, else on Monday
```

**`src/reading/shared.ts`**

```ts
export type Basis = 'full' | 'date' | 'none'            // birth time known / birthday only / no birthday yet
export type Quality = DayIndex['quality']               // strong, steady, slow
export type Level = 0 | 1 | 2 | 3 | 4                   // the water in a day cell
export type HourKind = 'best' | 'good' | 'even' | 'careful'
export type State = 'past' | 'now' | 'ahead'
export interface WhyRow { id: string; text: string; value: number; term?: string }                            // value -100..100, for the signed bar
export interface Face { id: string; name: string; first: string; initials: string; key: DayKey | 'blank' }    // what a person mark needs
export interface Reader { data: AppData; now: Date; basis: Basis; chart: NatalChart | null; place: LatLon | null; f: Format; astro: boolean; seed: string; tuneFor(day: Date): Tuning }
export function readerOf(data: AppData, now: Date): Reader               // cheap, made by every function below; R2 uses it too
```

**`src/reading/day.ts`**

```ts
export interface HourRead { kind: HourKind; label: string; text: string }          // "Good hour" (Best, Good, Ordinary, Careful), "A good hour for this. Make the request early."
export interface WindowRow {
  id: string; start: Date; end: Date; peak: Date; level: number
  kind: 'best' | 'good' | 'careful'; slot: Slot; state: State
  when: string                                          // "3 to 3:50 pm"
  title: string                                         // best and good: what it is good for, "requests and first meetings". Careful: what to do instead, "Draft it now, send it later."
  why: WhyRow[]                                         // the two biggest reasons for this hour
}
export interface DayReading {
  date: string; key: DayKey; numeral: number; weekday: string; month: string        // "Thursday", "January 2027"
  basis: Basis; quality: Quality | null; score: number | null; level: Level | null
  kind: string | null                                   // "Strong day"; null without a birthday
  dayName: string | null                                // "Jupiter's day", only in astro mode
  lunar: string | null                                  // "29 tháng 11", only with the lunar setting on
  moon: { lit: number; waxing: boolean }                // at 9 pm that day
  say: string                                           // the headline: opener and move
  line: string                                          // the move alone
  do: [string, string]; skip: [string, string]
  tide: Tide | null; windows: WindowRow[]               // in time order
  next: WindowRow | null                                // the best or good window that runs now or is still ahead today. Always one of `windows`
  foot: { title: string; text: string; window: WindowRow } | null                   // the bottom line of the leaf
  meetings: { id: string; title: string; start: Date; end: Date; hour: HourRead | null }[]
}
export function dayReading(data: AppData, day: Date, now: Date): DayReading
export function hoursOf(data: AppData, day: Date, now: Date): { tide: Tide | null; windows: WindowRow[] }     // the curve alone, for sheets that choose a time
export function hourRead(data: AppData, start: Date, end: Date, lens: 'work' | 'personal', seed?: string): HourRead | null
export function hourNow(data: AppData, now: Date): { kind: HourKind; text: string } | null
export function tomorrowOf(data: AppData, day: Date, now: Date): { date: string; key: DayKey; numeral: number; quality: Quality | null; sub: string | null; line: string; window: WindowRow | null }
export function whyDay(data: AppData, day: Date, now: Date): { compared: string; place: number; around: { date: string; level: number }[]; day: WhyRow[]; hours: { id: string; when: string; kind: WindowRow['kind']; text: string }[] } | null
export function lunarDay(data: AppData, day: Date, now: Date): { title: string; hours: { when: string; name: string; state: State }[] } | null
```

- **A day says the same thing everywhere.** `planDay(d).line` is `dayReading(d).line`, the move inside the headline. Tapping "Make the request you keep putting off." in the week opens a leaf that says
  "A good day to ask. Make the request you keep putting off."
- **A day's words never change while it runs**: not on a reload, in another tab, after adding a person or after rating a day. Only window states, `next`, `foot` and countdowns move. So the
  tuning for a date counts only check-ins for dates at least two days earlier (give `tuning` the day before).
- **Themes.** First add up the parts per natal point; only then are there helpful and unhelpful points. Leave out `to: 'retrograde'`. When too few are left, the weekday's own point fills in, then the Sun.
- **`say`** = opener + move. The move comes from the most helpful point (`lean`), on a slow day from the most unhelpful one (`ease`). Work lines only on the user's workdays, home lines only on days off.
  Even day numbers take the opener from `OPENERS[quality]`, odd ones from `OPENERS_FOR[point][quality]`, both by `floor(dayNumber / 2)`; when opener and move share a word stem (three letters or more, without
  day, today, the, and, for, you, your, not, one, with), the next opener. No headline comes back within a week.
- **`do`** = two moves from the next helpful points, on a slow day two `ease` lines from the next unhelpful ones, so a page never asks for more on a day that has less.
  **`skip`** = two from the most unhelpful points (it may share the headline's point). Always exactly two and two.
- **`level`**: slow 0 under a score of 23, else 1; steady 2; strong 3 under 78.5, else 4.
- **Windows**: the best of the good ones is `best`. The title fits the slot: a careful window takes `work` lines only when its slot is `work`. `GOOD_FOR` holds plain strings, give them ids for `pick`.
- **`foot`**: today, the window in `next`: "3 to 3:50 pm" / "Best for requests and first meetings" (or "Good for …"). After the last one: "Tomorrow" / "Best 10:20 to 10:50 am for writing today's list". Another day
  that is still to come: its best window. A day that is over, or nothing to offer: null.
- **`hourRead`**: the kind of the window that covers at least half of the time, else `even`. Text from `TIMING`. **`hourNow`**: "One of your best hours until 3:50 pm", "A good hour until …", "A careful hour until …",
  "An ordinary hour until 3 pm", "An ordinary evening from here"; null outside the waking hours.
- **`tomorrowOf`**: `sub` "Steady day. Best 10:20 to 10:50 am"; `line` is one of the `TOMORROW` lines.
- **`whyDay`**: `compared` "Stronger than 48 of the 60 days around it" or "Quieter than 41 of the 60 days around it"; `place` 0 to 100 on that strip; `around` the 61 days it was compared with, level 0 to 100;
  `day` up to three helpful and two unhelpful points, each with one sentence, biggest first; `hours` one reason per window.
- **`lunarDay`** (setting on, else null): "29 tháng 11, ngày Giáp Tý" and the almanac's good hours, today only those still to come ("3 to 5 pm", "giờ Thân").
- **No birthday** (`basis: 'none'`): `OPENERS.steady` plus a `lean` move of the weekday's ruler; `do` and `skip` from the Moon's phase and the weekday; no score, kind, curve or windows, and no pretence.

**`src/reading/plan.ts`**

```ts
export interface Mark { id: string; kind: 'meeting' | 'birthday' | 'follow-up' | 'date'; text: string; link: string | null }          // "One to one with Dana, 3 pm", "Dana's birthday"
export interface PlanDay { date: string; key: DayKey; numeral: number; weekday: string; title: string; lunar: string | null; quality: Quality | null; kind: string | null; score: number | null; level: Level | null; line: string; best: WindowRow | null; marks: Mark[]; when: 'past' | 'today' | 'ahead' }
export interface MonthDay { date: string; numeral: number; lunar: string | null; level: Level | null; quality: Quality | null; marks: Mark[]; when: 'past' | 'today' | 'ahead'; label: string }       // label is what a screen reader says
export interface Turning { id: string; kind: 'moon' | 'check' | 'eclipse' | 'peak' | 'season' | 'lunar' | 'date'; at: Date; date: string; key: DayKey; numeral: number; title: string; text: string; sky: string | null; term?: string }
export interface CycleRow { id: string; title: string; text: string; tone: 'open' | 'test'; state: State; start: Date; end: Date; peaks: Date[]; curve: { t: number; v: number }[]; when: string; term?: string }
export interface MilestoneRow { id: string; title: string; text: string; state: State; when: string; age: number; peak: Date; term?: string }
export interface DateRow { id: string; kind: 'birthday' | 'date'; date: string; key: DayKey; numeral: number; title: string; sub: string; personId: string | null }
export interface GoalRow { id: string; title: string; done: boolean; times: { done: number; of: number; text: string } | null }       // "2 of 3 times"
export interface PickRow { date: string; key: DayKey; numeral: number; title: string; sub: string; text: string; window: { start: Date; end: Date; when: string } | null; fit: number }
export function planDay(data: AppData, day: Date, now: Date): PlanDay
export function weekReading(data: AppData, from: Date, now: Date): { title: string; days: PlanDay[]; line: string }
export function monthReading(data: AppData, year: number, month0: number, now: Date): { title: string; blanks: number; weekdays: string[]; days: MonthDay[]; turning: Turning[] }
export function yearReading(data: AppData, year: number, now: Date): { line: string; weeks: { from: string; level: number }[]; running: CycleRow[]; coming: CycleRow[]; eclipses: Turning[] } | null
export function lifeReading(data: AppData, now: Date): { age: number; chapter: { from: number; to: number; title: string; text: string; question: string }; milestones: MilestoneRow[] } | null
export function datesAhead(data: AppData, now: Date, days?: number): DateRow[]                                  // default 14
export function goalRows(data: AppData, horizon: Horizon, now: Date): GoalRow[]
export function datePicks(data: AppData, ask: { purpose: Purpose; personId?: string; days: 14 | 30 | 90 }, now: Date): PickRow[]
```

- **Week**: seven days from any day, seven different lines. Title "7 to 13 January" ("29 January to 4 February"). Line, always counted from `days`: "Two strong days this week: today and Monday." For another week without "this week";
  none: "No strong day this week. Friday is the best of it." Without a birthday it says "Add your birthday to see which days are strong."
- **Month**: levels only, no hour curves (too slow for 31 days); `planDay` fills the card when a day is tapped. `blanks` and `weekdays` follow `f.weekStart`. `lunar` is the day, "1/12" on the first of a lunar month.
  `label`: "Thursday, 7 January. Strong day. One to one with Dana, 3 pm".
- **Turning points**: at most six, the most useful first, then put in date order: the user's own dates, the weeks to double-check (Mercury's stations, `until` the next one), eclipses, a cycle of the user's own at its peak, new and full moon,
  lunar holidays with the lunar setting on (`HOLIDAYS`, never the plain 1st and 15th), a change of season only in `astro` mode. An eclipse replaces the new or full moon of that day. `sky` is the small everyday name ("Full moon").
- **Year**: `line` from `YEAR`, with the month names of the strongest opening cycle that ends this year and the strongest testing one that starts after it. At most seven cycles by weight, no title twice, running ones by end, coming ones by start; a
  cycle that is over is left out. `when`: "Until 14 March, strongest around 2 February", "From May, strongest around 9 June" (with the year when it is another one). `weeks`: the mean of seven days, smoothed over five weeks.
- **Life**: seven-year chapters by age from `CHAPTERS`; the last two milestones behind, any that is running, the next four. `when`: "2020, when you were 29", "Until March 2028", "2031, when you are 41".
- **`datePicks`**: always three different days when the range has room, strongest first. Title "Thursday, 14 January", sub "Strong day, best 3 to 4 pm", text at most two reasons from `WHY_DAY` and `WHY_DATE` joined with a full stop, or with
  ", though" when the second one speaks against it. No two picks with the same text. With a person whose birthday is not known, or a personId that no longer exists, the picks stand on the user alone and never mention them.
- **`datesAhead`**: birthdays and dates to remember, nearest first. `sub`: "Tomorrow", "On Monday", "17 January, 10 tháng 12" for lunar dates.

**`src/reading/recap.ts`** (what really happened: here GURU proves itself or admits that it does not)

```ts
export function record(data: AppData, now: Date): { days: { date: string; numeral: number; weekday: string; rating: PulseRating | null; label: string }[]; rated: number; line: string; learned: string | null }
export interface RecapLine { id: string; text: string; kind: HourKind | null; personId: string | null; holds: boolean }
export function recap(data: AppData, now: Date): { lines: RecapLine[]; need: string | null }
export function askCheckIn(data: AppData, now: Date): { date: string; when: 'today' | 'yesterday'; said: Quality } | null
export function reviewState(data: AppData, now: Date): { open: boolean; from: string; last: { text: string; when: string } | null; facts: string[] }
```

- `record`: the last 14 days before today. `line`: "GURU matched 9 of your last 12 days." with Spot on 1 and Partly half, rounded down; under five rated days "Rate 3 more days and GURU starts to adjust to you." (one: "Rate 1 more day …").
  `learned`: "Your answers taught GURU that friendly days count more for you, and serious ones less." from `learned()` and the `LEARNED` words; null until the weights have moved.
- `recap` counts only what GURU said at the time (`Pulse.said`, `Meeting.said`), never a value worked out afterwards, over the last 60 days. Lines: meetings that went well by kind of hour, days that matched by kind of day, the person your
  meetings go best with (work and private apart). Each needs at least five cases, gives the counts ("4 of your 5 good meetings were in a best or good hour."), never a percentage under 20 cases, never a claim of cause.
  When the hour made no difference it says so: "Careful hours went as well as the others for you. You don't need to plan around them." (`holds: false`). Under five cases `need`: "After 5 meetings with an answer, GURU can show what works for you. 3 to go."
- `askCheckIn`: today after 5 pm when it is not rated, yesterday before noon when it is not; null without a birthday. `said` is what the leaf said and is saved with the answer.
- `reviewState`: `open` on the last day of the week and the first one of the next. `facts`, at most three, from the days since the last review: "3 meetings, 2 went well", "Walk after lunch, 2 of 3 times", "GURU matched 5 of 7 days".

**`src/reading/people.ts`**

```ts
export interface PersonRow extends Face { sub: string; live: string; need: 'meeting' | 'follow-up' | 'birthday' | 'cold' | null; rank: number; lens: 'work' | 'personal' }
export interface FollowRow { id: string; text: string; due: string | null; late: boolean }                       // "Was due on Tuesday", "Due on Sunday"
export interface MeetingRow { id: string; title: string; when: string; with: string | null; faces: Face[]; start: Date; end: Date; state: State }      // "Today, 3 to 3:30 pm", "Minh and Priya"
export interface TraitRow { id: string; title: string; text: string; term?: string }                            // "Asking for something", "Give Dana the number first and the reason second."
export interface FactRow { id: string; title: string; sub: string; tier: Tier; tag: 'Confirmed' | 'Best guess' | 'Not known' }
export interface PersonReading extends Face {
  lens: 'work' | 'personal'; numeral: number | null; sub: string; born: string | null        // "Your boss, Head of Product", "Born 8 January 1979"
  countdown: string                                     // a birthday within 30 days ("Birthday tomorrow"), else the last contact ("You talked 6 days ago"), else "No contact noted yet"
  next: (MeetingRow & { until: string | null; hour: HourRead | null }) | null
  open: FollowRow[]; today: string                      // one voice line for today with them
  now: { kind: HourKind; text: string } | null          // `hourNow`
  shared: { start: Date; end: Date; key: DayKey; numeral: number; when: string; level: number }[]                // up to three in the next eight days, in time order
  rows: TraitRow[]; more: TraitRow[]                    // the first three, the rest behind "Go deeper"
  pair: { easy: TraitRow[]; hard: TraitRow[] }          // "What comes easily", "What needs care": at most two each, empty without both birthdays
  signs: { sun: string | null; moon: string | null; rising: string | null; missing: string | null }
  facts: FactRow[]; notes: { id: string; text: string; when: string }[]
  keep: string | null                                   // "Dana is your boss, so GURU keeps this to work."
}
export interface PrepBlock { face: Face | null; openers: string[]; do: [string, string]; skip: [string, string]; note: { text: string; when: string } | null; open: FollowRow[] }
export interface Prep { id: string; title: string; day: string; when: string; until: string | null; state: State; hour: HourRead | null; goal: string | null; blocks: PrepBlock[] }      // most senior first, never empty
export interface Reach extends Face { sub: string; reason: 'birthday' | 'follow-up' | 'cold' | null; line: string; note: string | null; messages: [string, string, string] }
export function peopleRows(data: AppData, now: Date): PersonRow[]
export function searchPeople(data: AppData, q: string): Set<string>                                              // ids; names, notes, org and title, accent-insensitive
export function personReading(data: AppData, personId: string, now: Date): PersonReading | null
export function meetingRows(data: AppData, date: string, now: Date): MeetingRow[]
export function nextUp(data: AppData, now: Date): Prep | null                                                    // the first meeting of today or tomorrow that is not over
export function prepFor(data: AppData, meetingId: string, now: Date): Prep | null
export function toDebrief(data: AppData, now: Date): MeetingRow | null                                           // the latest one that ended in the last 24 hours without an answer
export function someoneToReach(data: AppData, now: Date): Reach | null
export function reachFor(data: AppData, personId: string, now: Date): Reach | null                               // the same sheet, opened from a person's page
```

- Work people (`boss`, `coworker`, `co-founder`, `client`, `investor`) never get romance wording, a closeness score or a couple view.
- `peopleRows`: a meeting today, an overdue or due follow-up, a birthday within 14 days, a meeting later, a follow-up later, going cold, then the rest; inside a group by date, then by name. `live` is one short fact: "One to one with Dana, 3 pm today",
  "Send the revised dates, was due on Tuesday", "Birthday in 9 days", "35 days since you talked", "You talked yesterday", and for someone with nothing but a name "Add a birthday to see how to work with them".
- What the user wrote beats what a chart says: a `manual` line comes first in `rows` ("You wrote"), follow-ups and the last note come before any trait in prep.
- `rows` by role. Work: asking, giving bad news, when they go quiet; then what they care about, disagreeing, thanking. Personal: asking, disagreeing, what they care about; then when they go quiet, thanking, bad news.
- `signs` and `facts` say only what is certain. No birthday: no sign lines at all. Day and month only: the Sun sign only when it is the same in every year for that date. No birth time: no Rising, and the Moon only when it kept its sign all day.
  `missing` is one sentence: what is not known and what adding it gives.
- **A person with only a day and month** keeps birthday reminders, notes, follow-ups and contact, and a blank leaf with the day number. No year, weekday, Moon, Rising, pair reading or shared times.
- `shared`: work people in work hours on workdays; others on workday evenings (18 to 21) and days off (9 to 21), asked separately and put together. Never in the past, never at night where they live.
- `prepFor`: three to five openers that can be said out loud, the first one fits the title (a review, a budget, an interview, a coffee, a contract), the element of their Sun picks the rest, a neutral mix when it is not known. With several people one block each, the most
  senior first; with nobody known one block with `face: null` from the user's own day. The time of the meeting is fixed, so no text says to move it. `goal` is what the user wrote.
- `someoneToReach`: one person. A birthday today, then an overdue follow-up, then someone going cold (21, 30 or 90 days by circle). Never someone with a meeting today, someone already written to today, or someone put aside (`quietUntil`).
  `line`: "35 days since you talked." Three messages in the right register, the `birthday` ones only on the day itself.

**`src/reading/self.ts`** and **`src/reading/charts.ts`** (the second one is loaded only when a chart is opened; it brings `eastern.ts`)

```ts
export interface SelfReading { key: DayKey; numeral: number; born: string; rows: { id: 'sun' | 'moon' | 'rising'; title: string; text: string; source: string }[]; missing: string | null }
export function selfReading(data: AppData): SelfReading | null                                                   // "What drives you" / … / "Sun in Pisces"; null without a birthday

export interface WesternView { points: { id: string; lon: number; sign: SignName; mine: boolean }[]; rising: number | null; top: number | null; houses: number[] | null; links: { a: string; b: string; side: 'easy' | 'hard' }[]; rows: { id: string; title: string; sub: string; text: string; house: string | null }[] }
export interface TuviView { palaces: { branch: number; title: string; name: string; stars: string[]; own: boolean; later: boolean }[]; animal: string; year: string; when: string; rows: { id: string; title: string; sub: string; text: string }[] }
export interface BaziView { pillars: { id: 'year' | 'month' | 'day' | 'hour'; title: string; stem: string; element: string; branch: string; animal: string; mine: boolean }[]; units: { element: string; count: number }[]; text: string; missing: string | null }
export interface PlaceView { id: string; place: string; text: string; source: string }
export function westernView(data: AppData): WesternView | null
export function tuviView(data: AppData): TuviView | null                                                         // null without a birth time
export function baziView(data: AppData): BaziView | null                                                         // three pillars without one
export function placeViews(data: AppData, extra?: Place): PlaceView[]                                            // the birth city, where they are now, one they try
```

- `selfReading`: the lines of `SIGN`. Without a birth time no Rising row, the Moon row only when it is certain, and `missing` says "Add your birth time to see how people meet you."
- Western rows: title "Sun in Pisces", sub "What drives you", house "11th house", text the sign in plain words and then the house: "… You show it most with friends and groups." Tử Vi: `title` is the short plain name of the square (You, Parents, Inner peace, Home, Career, Friends, Travel,
  Health, Money, Children, Partner, Siblings), `name` the Vietnamese one, `stars` the main ones by name, and a row's text says what they mean there.

## 6. Screens

General: no birthday, no place, no birth time, no meetings, no people, offline and first-day states all have a designed look and one clear next step.
Never show an empty box, "null", or a disabled feature without a reason. Every screen has one job that can be done in under a minute.

### 6.1 Shell

Routes: `#/today`, `#/today/2027-01-08`, `#/plan/week|month|year|life`, `#/people`, `#/people/<id>`, `#/ask` (old `#/chat` still works), `#/me`,
`#/welcome` (old `#/signin` still works), and `?sheet=` inside the hash for sheets that can be linked (`prep:<meetingId>`, `add-person`, `add-meeting`, `find-day`).
Scroll position is kept per tab. An error boundary shows "Something broke on this screen", a "Reload" button and a "Save a backup" button.

**The clock.** One shared clock (`useNow()`): it reads the real time on the minute while the page is visible, and at once on `focus`, `pageshow` and when the page becomes visible.
Never a timer shorter than a minute, never a stored clock that is counted up. `#/today` follows midnight; a dated route keeps its date. Countdowns are whole minutes.
Before anything time-sensitive happens (adding a window, saving a check-in) the time is read again.

**Sheets.** `useSheet()` puts the sheet in the hash. There is one way to close, and calling it twice is harmless: Esc, the close button, dragging down, tapping outside and Android back
all end there. If the app opened the sheet it goes back one step; if the page was opened with the sheet in the link it replaces the address, so closing never leaves the app.
A sheet with typed text keeps the draft (section 7.3) and says so when it is opened again.

**Updates.** A new version waits for "Reload". Before it activates, every open tab saves its drafts; a tab in the middle of saving finishes first. No tab reloads by itself.
After an update, a tab still on the old version that opens a lazy screen gets that screen or a "Reload to continue" note, never a white page.

**Install.** The browser prompt is offered only when its event has fired; otherwise the steps for that phone are shown.

### 6.2 Today (`today.png`, `desk.png`)

Leaf: "Today" (or the weekday when viewing another day), previous and next arrows on desktop, share. Numeral, weekday, month and year. Then the kind of day ("Strong day") and, with the
lunar setting on, the lunar date ("29 tháng 11"). In `astro` mode "Jupiter's day" joins them. Headline. The curve with its windows, your meetings and now. Bottom line: the next good window
with what it is for and a calendar button; after the last one: "Tomorrow is a good one. Best 10 to 11:30 am".

Below, in this order. Sections with nothing to say are not rendered. A meeting that starts within the hour always moves to the top.

1. **How did it go?** For the latest meeting that ended in the last 24 hours without an answer: Well, Mixed, Hard; then a note and a follow-up with a date. Saves to each person in one step.
2. **Did today match?** After 5 pm if today is not rated, or before noon if yesterday is not rated ("Did yesterday match?"). Three buttons, then an optional
   one-line note. After rating: "GURU matched 9 of your last 12 days." Needs a birthday.
3. **Next up.** Countdown, title, time and names, the hour in words ("Good hour"), one voice line, "Open prep". Other meetings today as rows. None today: one quiet row "Add a meeting".
4. **Do / Skip.**
5. **Hours left today.** The windows that are running or still ahead, in time order, each with the word Best, Good or Careful. The first good one is the same as on the leaf. "Why these" opens the why sheet.
6. **Someone to reach.** One person: birthday within 7 days, then an overdue follow-up, then someone going cold. The button says what it does ("Write to Linh") and opens a sheet with a ready message
   (edit, copy, share, text, email). Only "I sent it" marks them as contacted. "Not now" hides them for a week.
7. **Goals this week**, only when there are some: one-tap checks, and "3 times" goals with dots.
8. **Dates**: a birthday or a date to remember within 14 days that is not already shown above, lunar ones with both dates.
9. **Lunar day** (setting on): day name and lucky hours still to come.

Why sheet: how the day compares with the 60 days around it, the biggest reasons with signed bars, then the hour reasons, then the sentence
"This is a timing tradition, not a forecast of events. Your check-ins change how much each part counts."

First day: the note "Touch the curve to read any hour" once. No list of past notes. The old inbox becomes these sections; keep the data field.

Without a birthday: the leaf with the date, the general reading and "Add your birthday to make this yours".
Without a place, or when the phone's time zone no longer fits the saved city: windows still show, plus one row "Where are you now? Your hours get sharper."

Share makes a 1080 × 1350 PNG of the leaf (canvas, fonts loaded first) with headline, date, curve and the GURU wordmark, no meetings, no personal data. `navigator.share` with a file, else download.

### 6.3 Plan (`plan.png`, Life in `me.png`)

- **Week:** one line that counts the days ("2 strong days this week, Friday first."), then the next 7 days with previous and next week. A day cell filled to its level, weekday, kind, one line, best window.
  Meetings, birthdays and dates that day in one small line. Tap opens that day's leaf. Then goals for this week, then the Sunday review (three short fields; open on Sunday and Monday, folded otherwise;
  last answers shown when writing the new one).
- **Month:** level grid, today marked with a dot, the chosen day with a ring, a legend. The card under the grid is always the chosen day; the first one chosen is today. With the lunar setting on each cell also has the
  small lunar day. Then turning points (new and full moon, the weeks to double-check things, eclipses, your own exact peaks, dates to remember, lunar holidays) and goals.
- **Year:** one generated sentence, the year curve by week, running and coming cycles as swells. Month names on top, faint quarter lines through all rows, a line labelled "Today", and a legend: solid "Opening", hatched "Testing".
  No title or text twice. Eclipses that touch the chart, goals.
- **Life:** "You are 38", the chapter in one or two sentences, dated milestones with plain names, goals for this chapter.
- **Find a day** (sheet): what for (9 chips), with whom (optional), how soon (2 weeks, a month, 3 months). Three results: day cell, window, reasons, "Add to calendar", "Plan the meeting".
- Goals: up to 3 active per span; add in place; optional "times a week" (1-7) with dots, counted per calendar week; archive with undo; done goals fold under "Done".
- **Dates to remember** (from Month and from Me): anniversaries, memorial days and holidays the user adds, by the Western or the Vietnamese lunar calendar, optionally tied to a person. Lunar dates are worked out again every year
  (leap months handled) and go into the calendar file. This is what a family with giỗ dates needs and phone calendars do not do.

### 6.4 People (`people.png`)

List: search (names, notes, org; accent-insensitive), chips All / Work / Personal / No birthday, sorted by who needs you first (meeting today, overdue follow-up, birthday within 14 days, going cold, then by name).
Row: person mark in their birth ink, name, role and org, one live line. Empty: "Add the first person you deal with this week", plus "Show me with sample people" and the import buttons.

Add: name, role, birthday (day and month are enough), optional time, city, pronoun, org, how you know the birthday. The rule check in `verify.ts` stays, shown as one line under the birthday
("Confirmed: they told you"). Import contacts from a `.vcf` file, or the phone's contact picker where the browser has one (it gives names, phones and emails, never birthdays, so ask for those later):
a checklist with roles, nothing saved until "Add 4 people".

Person page. People open it on the way into a room, so what is urgent comes first:

1. A small header: their birth leaf as a 64px portrait, name, role and org, "Born 12 March 1985. Birthday in 64 days." Edit.
2. **Next**: the next meeting with "Open prep", and open follow-ups (checkbox, due date). Nothing planned: "Plan a meeting" with the best shared time this week.
3. **Today with Minh**: one voice line, this hour in words ("An ordinary hour until 3:30 pm"), the best shared time.
4. **How to work with Minh** or **You and Linh**: three trait rows, "Go deeper" opens the rest, incl. the pair reading, and astrology terms in `astro` mode.
5. **Notes** newest first, add in place.
6. **What GURU knows**: facts with tier tags in neutral grey, tap to fix; "Their chart" for Sun, Moon and Rising.
7. "Ask GURU about Minh", "I talked to Minh today", "Delete".

Partner and dating keep the couple view. Work roles show one line: "Minh is your boss, so GURU keeps this to work."
Writing a note or copying a message never marks someone as contacted. A meeting that took place, "I sent it" and "I talked to Minh today" do.

### 6.5 Meetings and prep (`me.png`, third phone)

Add a meeting by typing one line: "Budget review with Minh tomorrow 2:30pm for 30 min". `chrono-node` reads the date (lazy-loaded); names match people. The parsed fields appear below, editable.
While choosing a time the sheet shows the curve of that day with the chosen slot marked and says what kind of hour it is.

Import a calendar file: pick the file, see the next 30 days as a checklist in four groups (new, changed, conflicts, skipped with the reason), "Add 12 meetings". Rules in 7.6.

Prep sheet, readable in ten seconds from the top:

1. Title, time and length, countdown. The hour: "Good hour" and one line on how to use it. The time is fixed, so it never says to move the meeting.
2. People as chips. With several people the chips switch whose advice is shown; the most senior comes first.
3. **Your goal**: one optional line, "What do you want from this?", saved with the meeting and shown big once filled.
4. **Open with**: one sentence you can say out loud, "Try another". Then Do and Skip.
5. **Last time with Minh**: open follow-ups first ("Q1 plan, due 15 January"), then the last note.
6. "Remind me 30 minutes before".

While it runs: a "Quick note" field at the top. After it ends: "How did it go?" at the top. Never before the start, never with an answer already picked.

### 6.6 Ask (`people.png`, third phone)

GURU's text in the voice face straight on the canvas; the user's in ink bubbles. Under the title one honest line: "Works offline. Ask about days, hours and people, or tell me what to write down."
(with an AI key: "Answers come from Gemini. Your notes go with the question."). It is a guide with clear abilities, never a pretend chatbot.

Starters come from context (next meeting, evening, the last person viewed) and always include one of each: find a time, get ready, look someone up, write something down. After an answer the likely next questions are chips,
so nobody has to guess what works. Working offline coach with intents: today, tomorrow or a named day; best time; is this time good; find a date; prep; person; reach out; birthday; add a note / follow-up / meeting / goal / date from one sentence
("Note on Linh: moving in January"); this week, month, year; a running cycle; goals and review; what GURU knows; what has worked; lunar conversion; Tử Vi and BaZi; help.
Every answer ends in something to tap that works: cards are day, window, dates, person, prep, cycle, goals, lunar, facts, draft (confirm before saving). Cards store ids and dates (section 7.1), so they still work after a reload.
Unknown question: say so in one sentence and offer three things it can do. Never repeat the menu twice in a row.
"Prep me for my next meeting with X" must find X's meeting, not someone else's. "Add the first one to my calendar" must add it.
With an AI key set (Me), the answer text comes from the provider and the cards still come from the coach. Keep `guardText`. Show "Writing…" and allow stop.

### 6.7 Welcome (`people.png` 4 and 5, `me.png` 4)

The gate: today's leaf without anything personal, "GURU is in closed beta", the invite field, "Open". Links with `?invite=` skip it. Then the steps, with a progress bar and Back. Every step but the first can be skipped.
The step and everything typed survive a reload (a draft, 7.3). An empty app also offers "Restore a backup" here.

1. **Name and birthday.** The leaf is blank grey; as the date becomes valid it turns into that weekday's ink with the numeral: "Wednesday, 20 July 1988. Nice to meet you, Sam."
   Links: "I use the lunar calendar" (converter that fills the date), "My papers show a different date" (keep both, use the real one).
2. **Time and place.** "I know it" / "Roughly" (morning, midday, afternoon, evening, night) / "No idea". Birth city. For births in Vietnam 1960-1975 the clock note, plainly. Roughly and No idea offer **Find my chart** (6.8) or "Use my birthday only".
   Find my chart needs the birth date and place; without a place it asks for that first.
3. **What GURU sees.** Payoff: one say-line and three short rows, each with its own source in small text ("What drives you", "What calms you", "How people meet you"), today's headline and next good time.
4. **Where you are now and your hours.** Current city: suggestions from the phone's time zone, never filled in by itself. Waking hours, workdays.
5. **First person.** Name, role, birthday. Or "Show me with sample people" or "Later".
6. **A note every morning?** What works on this device, best first: a daily note from the installed app (7.9), "Put 30 mornings in my calendar", or "No thanks".

Then Today with the tear. After the second visit, once, offer to install (iPhone: the Share steps; Android and desktop: the browser prompt).
Ask the browser to keep the data (persistent storage) from the button of step 5 or 6, and remember the answer.

### 6.8 Find my chart (`src/engine/discovery.ts`, `src/content/discovery.ts`)

```ts
export interface Candidate { id: string; from: string; to: string; mid: string; rising: SignName | null; moon: SignName; score: number; share: number }
export function candidates(birth: { date; place?; utcOffset?; zone? }, window?: { from: string; to: string }): Candidate[]   // sweep every 4 min, one per run of the same Rising and Moon sign
export function nextQuestion(state: DiscoveryState): Question | null       // only about things that differ between the leaders
export function answer(state, questionId, optionId | 'both'): DiscoveryState
export function applyMilestones(state, years: { year: number; kind: 'home'|'work'|'partner'|'child'|'loss'|'health' }[]): DiscoveryState
export function result(state): { ranked: Candidate[]; confidence: 'clear'|'leaning'|'open' }
```

Blind forced choice: options are short descriptions with no sign names and no hint which is "better", in shuffled order, plus "Both, or not sure" (counts nothing). At most 7 questions.
A chosen option adds 2 to its sign and takes .5 from the others shown. Milestone years are optional and weak: a Saturn, Uranus, Neptune, Pluto or Jupiter pass within 1.5° of a candidate's angles in that year is a hit (home: IC/MC, work: MC/ASC, partner: DSC/ASC);
many hits are chance, so all of them together add at most 2 points: `2 · hits / years`. They can settle a tie, never overrule answers.
Confidence: `clear` needs a lead of 3, three answers for the leader and none against it; `leaning` needs a lead of 1.5 and two answers for the leader; else `open`.
With no birth place, `zone` (7.5) sets the clock, never the device. After each answer the step shows what is left so far ("Most likely in the morning now").
Result: "Most likely between 6:40 and 8:50 am", the runner-up, how sure. Two buttons: "Use this window" (saves the middle time as Best guess with the window) or "Stay with my birthday only". It can be opened again from Me.
Content: 12 signs × 3 Rising questions (first impression, how you enter a room, what people get wrong about you), 12 × 2 Moon questions.

### 6.9 Me (`me.png`)

1. A small header: own birth leaf as a portrait, name, "Born 20 July 1988, 7:15 am, Hồ Chí Minh City", Edit.
2. **Is GURU right about you?** The last 14 days as cells with weekday initials and a legend (Spot on, Partly, Not really, Not rated), the count, what changed in the weights. Tap a day to fix it.
   Under it **What has worked**: the recap lines (5.10). Under 5 cases one sentence says what is still missing.
3. **Your chart.** Plain mode: three rows (What drives you, What calms you, How people meet you) and "Show the chart". `astro` mode: the wheel first.
   The wheel's text is never smaller than 12.5px on the screen, planets that sit close are spread and joined to their place with a thin line, tense links are dashed and easy ones solid, with a legend.
   "Read it" opens the full table with houses, aspects, plain meanings, and tabs for Western, Tử Vi, BaZi, and "Places": the relocated chart.
4. **Mornings and calendar**: the daily note on this device (7.9), "Put 30 days in my calendar" (morning brief at wake time, best window, prep before meetings, birthdays and dates; each a switch), which calendar "Add" uses, import a calendar; live-server alerts and feed when a server is connected (`LiveServerCards` logic, restyled).
5. **Settings**: appearance (match phone, light, dark), clock (match phone, 12, 24), waking hours, workdays and hours, lunar calendar, explain things in (plain English, astrology terms), where you are now.
   A row that opens something has a chevron; a yes/no row has a switch.
6. **Your data**: "Everything stays on this device. Clearing the browser deletes it, so keep a backup." Backup (last one, changes since then), restore, whether the browser promised to keep the data, how full it is, sample people on/off, "Delete everything".
7. **Advanced** (folded): AI key, GURU server and email code sign-in. **About**: version, what GURU is and is not, privacy in three sentences, credits (fonts, GeoNames, celestine).

Editing own birth data uses the same steps as Welcome.

## 7. Data

Everything a person enters lives only on their device. Losing or corrupting it is the worst thing this app can do; saying "Saved" when it is not is the second worst.

### 7.1 Types (`src/types.ts`, `AppData.version: 2`)

Clock spans are hours after midnight, quarters allowed (`7.5` is 7:30), at most 24. Dates are `YYYY-MM-DD` calendar days. Moments are ISO strings.

```ts
AppData += version: 2; rev: number            // rev goes up by one with every saved change
           dates: KeepDate[]
Settings += clock: 'auto'|'12'|'24'; waking: [number, number]; workdays: number[]; workHours: [number, number]; lunar: boolean
            calendarApp: 'ask'|'google'|'file'; remindBefore: number; morning: { on: boolean; kinds: MorningKind[] }
            backup?: { at: string; rev: number }; seen: Record<string, string>        // one-time hints and prompts -> when
type MorningKind = 'brief'|'window'|'prep'|'birthday'|'follow-up'|'date'
// defaults: clock 'auto', waking [7, 22], workdays [1,2,3,4,5] (0 = Sunday), workHours [9, 17], calendarApp 'ask', remindBefore 30, morning off with all kinds
Profile += paperBirthDate?: string; discovery?: { at: string; confidence: string }
BirthData += zone?: string                    // time zone used when the birth place is not known. Saved once, never read from the device again
Person += phone?: string; email?: string; followUps: FollowUp[]; quietUntil?: string      // "Not now" in someone to reach
FollowUp { id; text; due?: string; createdAt: string; doneAt?: string; meetingId?: string }
Note += meetingId?: string; kind?: 'note'|'debrief'
Meeting += goal?: string; place?: string; outcome?: 'well'|'mixed'|'hard'; debriefAt?: string; said?: 'best'|'good'|'even'|'careful'; cancelled?: boolean
           source?: { calendar: string; uid: string; occurrence?: string; stamp?: string; seen: { title: string; start: string; minutes: number; place?: string } }   // 7.6; seen = what the calendar said last time
Pulse += said?: 'strong'|'steady'|'slow'      // what GURU said that day, stored when the day is rated
Goal += perWeek?: number; ticks?: string[]    // dates
KeepDate { id; title: string; personId?: string; calendar: 'solar'|'lunar'; month: number; day: number; leap?: boolean; createdAt: string }
Goal, Pulse, KeepDate += sample?: boolean     // sample goals, check-ins and dates exist only while the birthday is the sample one, and go when a real one is entered
```

Chat cards hold ids, dates and plain values, never functions or finished rows, so a card still works after a reload:

```ts
type ChatCard =
  | { type: 'day'; date: string }                         | { type: 'window'; date: string; start: string; end: string }
  | { type: 'dates'; purpose: Purpose; personId?: string; picks: { date: string; start?: string; end?: string }[] }
  | { type: 'someone'; personId: string }                 | { type: 'prep'; meetingId: string }
  | { type: 'cycle'; cycleId: string; year: number }      | { type: 'goal-list'; horizon: Horizon }
  | { type: 'moon-date'; date: string }                   | { type: 'known'; personId?: string }
  | { type: 'draft'; draft: Draft; state: 'open'|'saved'|'dropped'; savedId?: string }
  | { type: 'verify'|'pick-date'|'brief'|'lunar'|'person'|'facts'; data: unknown }      // version 1 cards, read by the old chat screen only
type Draft =
  | { kind: 'note'; personId: string; text: string }      | { kind: 'follow-up'; personId: string; text: string; due?: string }
  | { kind: 'meeting'; title: string; start: string; minutes: number; personIds: string[]; names: string[] }
  | { kind: 'goal'; horizon: Horizon; title: string }     | { kind: 'date'; title: string; calendar: 'solar'|'lunar'; month: number; day: number; personId?: string }
```

`lunar` defaults on when the birth place is in Vietnam. Keep every field and export the old screens read; they stay until package K.

### 7.2 Store (`src/state/store.ts`)

**Reading.** Version 2 lives under a new key, `guru.data.v2`. The store tells apart: nothing saved, fine, not readable, and saved by a newer version. Not readable or newer: nothing is written, and the app shows a recovery screen ("Save the raw file", "Restore a backup", "Start fresh", which first moves the old text to its own key). `normalise` repairs field by field and never throws; if it had to drop a record, the original text is copied to its own key before the first write.

**Moving from version 1.** Read `guru.data.v1`, build version 2, write it, read it back and compare, and only then treat it as done. The version 1 text is never changed, cut or deleted (chat is not shortened either). Remember a hash of it: if an old tab changes it later, offer "An older GURU tab saved changes. Look at them" (the restore preview), never merge silently. An interrupted move starts again next time.

**Writing.** One function, `commit(change)`, in one synchronous step: read the newest saved text; if another tab changed it, use that as the base; apply the change; write; read back. One person cannot make two edits in the same millisecond, so this is enough and no lock is needed. The `storage` event only updates what is shown and never writes. Actions take an id and the fields that changed, not whole records, so edits from two tabs both survive; if the record is gone the answer is `gone`.

```ts
export type Saved<T = undefined> =
  | { ok: true; value: T; undo?: () => Saved }
  | { ok: false; why: 'full'|'blocked'|'gone'|'limit'|'invalid'; message: string }        // message: one finished sentence for the user
export interface StorageHealth { write: 'ok'|'full'|'blocked'; read: 'ok'|'unreadable'|'newer'; kept: 'yes'|'no'|'unknown'; bytes: number; olderCopy: boolean }
export function useStorage(): StorageHealth
export function keepStorage(): Promise<'yes'|'no'|'unknown'>       // navigator.storage.persist(), called from a button
```

When a write fails, memory stays at the last saved state, the form stays open with what was typed, and a banner says "GURU can't save right now" with "Save a backup" (which includes the open drafts). The screen says "Saved" only after `ok: true`.

**Undo** reverses its own change on the newest data, including references (a deleted person goes back into their meetings), and touches nothing else.

### 7.3 Drafts

`useDraft<T>(key, initial): [T, (next: T) => void, () => void]` keeps an unfinished form in this browser (`guru.draft.<key>`), so a reload, an update or a failed save loses nothing. Used by Welcome, the add and edit sheets, debrief and the review. `openDrafts()` lists them for the update prompt and the backup.

### 7.4 Actions (`src/state/actions.ts`)

Small, tested, each returns `Saved`. People: add, update, delete, markContacted, hideUntil. Notes and follow-ups: add, edit, delete, tick. Meetings: add, update, delete, `saveDebrief({ meetingId, outcome, said?, note?, personIds, followUp? })` in one step for the meeting and every chosen person, marking them contacted. `saveCheckIn({ date, rating, said?, note? })`, one per date, editable. Goals: add (3 active per span), update, `tickGoal(id, date, on)`, done, archive, restore. Reviews, dates, settings, profile. `applyPeople(plan)` and `applyCalendar(plan)` for the previews of 7.6 and 7.7. `restoreBackup(preview)` keeps the current data under its own key first and can be undone. `deleteEverything()` removes every `guru.*` key, the saved mornings and the push subscription, and keeps only the fact that the invite was accepted. Every delete and archive has `undo`. Adding a note does not mark contact.

### 7.5 Where and when

- **Birth** uses the offset set by hand if there is one, else the birth place's zone on that date, else `birth.zone`. Never the device's zone at reading time: a chart must not change because its owner travels.
- **Today** uses the device's clock and zone, because that is what the person sees on their phone. All printed times are in it.
- **Here** (`herePlace(profile)`) is the saved current city, but only while its clock agrees with the device right now. Otherwise it is unknown, hour windows are drawn without a place, and Today asks "Where are you now?". Never fall back to the birth place.
- The device zone may suggest cities. It never names one by itself.
- Lunar dates follow Vietnamese rules at UTC+7 for the plain calendar date, whatever zone the person is in. Leap months keep their mark, and a typed lunar date is checked by converting it back.
- Build local times from calendar fields, never by adding milliseconds across a day. Test days with 23 and 25 hours.
- `src/engine/keep.ts`: `nextKeep(d: KeepDate, from: Date): string | null` and `keepBetween(dates, from, to): { id; date }[]`. A lunar date is worked out for each lunar year. Day 30 in a month
  of 29 days falls on the 29th; a date in a leap month falls in the ordinary month of the same number in years without that leap month. 29 February falls on 28 February in other years. Same rule for birthdays.

### 7.6 Calendar files in (`src/services/importIcs.ts`, `ical.js`, lazy)

Returns a preview and changes nothing. `applyCalendar(picks)` saves the chosen ones in one step.

```ts
export interface CalendarEntry { title: string; start: string; minutes: number; place?: string; source: { calendar: string; uid: string; occurrence?: string; stamp?: string }; people: { name: string; email?: string }[] }
type MeetingField = 'title'|'start'|'minutes'|'place'
export interface CalendarPlan {
  file: string; range: { from: string; to: string }
  added: CalendarEntry[]
  changed: { id: string; entry: CalendarEntry; fields: MeetingField[] }[]
  conflicts: { id: string; entry: CalendarEntry; fields: MeetingField[] }[]     // both the user and the calendar changed it: current value differs from source.seen
  cancelled: { id: string; title: string; start: string }[]
  checkTime: { entry: CalendarEntry; zone: string }[]                           // a zone nobody knows
  birthdays: { name: string; month: number; day: number; year?: number }[]
  skipped: { title: string; when: string; why: string }[]
}
export async function readCalendar(text: string, opts: { file: string; from: Date; to: Date; zone: string; meetings: Meeting[] }): Promise<CalendarPlan>
// src/state/actions.ts
export function applyCalendar(picks: { entry: CalendarEntry; id?: string; attendeeIds?: string[]; take?: MeetingField[] }[], cancelled: string[]): Saved<{ added: number; changed: number }>
```

- An event is recognised by calendar + `UID` + its original start (`RECURRENCE-ID`), so every meeting of a series is its own meeting and a moved one stays the same meeting.
- On a second import, title, time and place are updated by the newer `SEQUENCE`/`LAST-MODIFIED`; the user's people, goal, notes and debrief stay. A meeting the user changed by hand is a conflict to choose. Cancelled ones are marked, not deleted.
- Repeats are expanded only inside the asked range, at most 400 events; files over 10 MB are refused with a sentence.
- Zones: `VTIMEZONE` in the file, else a name the browser knows, else a small table of Windows names. Still unknown: listed under "Check the time", never guessed. Times without a zone are the person's own local time.
- All-day events are skipped with that reason, except birthdays, which are offered as a birthday or a date to remember.

### 7.7 Contacts in (`importVcf.ts`, `contacts.ts`)

vCard 2.1, 3.0, 4.0 through `ical.js` or a small reader where it falls short; birthdays with and without a year. The phone's contact picker asks only for name, phone and email, which is all it can give. A saved birthday is never replaced or emptied by an import; a different one is a question. The same person is found by email, then phone (last nine digits), then a full name that only one person has.

```ts
export interface PersonDraft { name: string; org?: string; title?: string; phone?: string; email?: string; birthDate?: string; monthDay?: string }
export interface PeoplePlan {
  added: PersonDraft[]
  changed: { id: string; draft: PersonDraft; adds: string[] }[]                       // "phone", "birthday"
  questions: { id: string; draft: PersonDraft; mine: string; theirs: string }[]       // two different birthdays
  same: number; skipped: { name: string; why: string }[]
}
export async function readContacts(text: string, people: Person[]): Promise<PeoplePlan>
export function canPickContacts(): boolean
export async function pickContacts(people: Person[]): Promise<PeoplePlan | null>        // null when the user closes it
// src/state/actions.ts
export function applyPeople(picks: { draft: PersonDraft; id?: string; role?: Role; birthday?: 'keep'|'replace' }[]): Saved<{ added: number; changed: number }>
```

### 7.8 Calendar out

`src/engine/ics.ts`: `VALARM`, `UID`s that stay the same, `LAST-MODIFIED`, escaping and folding by bytes, calendar name "GURU". `src/engine/calendarPlan.ts` builds the 30-day file from plain input. `src/services/calendarOut.ts`:

```ts
export interface CalendarItem { uid: string; title: string; start: Date; end: Date; note?: string; place?: string; alarms?: number[]; allDay?: boolean }
export function googleLink(item: CalendarItem): string                                     // one event, opens Google Calendar filled in
export async function calendarFile(items: CalendarItem[], name: string): Promise<'shared'|'downloaded'|'cancelled'|'failed'>
// src/engine/calendarPlan.ts: plain input, so it depends on no other package
export interface PlanInput {
  days: { date: string; kind: string; say: string; best?: { start: Date; end: Date; what: string } }[]; wake: number
  meetings: { id: string; title: string; start: Date; minutes: number; place?: string; line?: string }[]
  dates: { id: string; title: string; date: string; kind: 'birthday'|'follow-up'|'date' }[]
  kinds: MorningKind[]; remindBefore: number; link: string
}
export function calendarItems(input: PlanInput): CalendarItem[]
```

The first "Add to calendar" asks once: "Google Calendar" or "Apple, Outlook or another". A file or a link is not proof, so never say "Added". Say "Google Calendar is open. Save the event there." or "Calendar file ready. Open it to add the event."
The 30-day file is a picture of today's plan, not a live link: say so, with import steps for iPhone, Android and computer, and offer it again when 25 days have passed.

### 7.9 A morning note without a server (`public/push-sw.js`, `src/pwa/mornings.ts`)

Each time GURU opens it saves the next 14 mornings (kind of day, headline, best window) to the Cache API. On an installed app in Chrome or Edge with notifications allowed, a periodic background sync shows the note for that date, once a day.
The browser picks the moment, so the text also fits at noon. iPhone browsers do not have this: there GURU offers the calendar file, or real push when a server is connected. The switch says exactly what will happen on this device.
The app badge shows follow-ups due today where the browser supports it.

### 7.10 Cities (`scripts/make-cities.mjs`, `public/data/cities.json`, `src/engine/places.ts`)

From GeoNames `cities15000` (CC BY 4.0, credited in About): every city over 40,000 people plus all Vietnamese entries in that list. One object: `{ version: 1, zones: string[], rows: [name, admin, country, lat, lon, zoneIndex, population, aliases][] }`. Loaded on the first use of the field, checked before use, cached by one runtime rule for `/data/`.
Search ignores accents, knows old and local names (Sài Gòn, Saigon, Bombay), ranks exact, start, word, then population, under 10 ms per keystroke. Vietnam north of 17° N keeps `Asia/Bangkok` (its clock history), the rest `Asia/Ho_Chi_Minh`.
The 60 built-in cities answer at once and offline. A place that is not listed can always be typed in with its position. A missing or damaged file leaves all of that working.

```ts
export interface PlaceHit { place: Place; sub: string }                    // "Đà Nẵng" / "Vietnam"
export function searchPlaces(q: string, limit?: number): PlaceHit[]        // at once, from what is loaded
export function loadCities(): Promise<'ready'|'offline'>                    // call on focus of the field
export function placesInZone(zone: string, limit?: number): PlaceHit[]     // suggestions for "Where are you now?"
```

### 7.11 Formats (`src/lib/format.ts`)

`formatOf(settings)` gives one object with `time`, `range`, `day`, `relative`, `countdown` and `weekStart` (5.10). No screen formats a date or a time in any other way.

## 8. Quality bar

- `npm run typecheck`, `npm test`, `npm run build`, `npm run test:e2e` all pass. No skipped or weakened checks.
- First load under 190 kB gzip JS; Ask, imports, Eastern charts, Find my chart and the year engine are lazy.
- Today renders from cold cache in under 100 ms of script on a laptop, and a day change under 50 ms.
- No timer shorter than a minute anywhere.
- Works offline after the first visit, including fonts and cities once loaded. Update prompt stays (never auto-reload).
- Keyboard: everything reachable, visible focus ring (2px, offset 2, `--accent`, white on a leaf), sheets trap focus and give it back.
- Screen reader: one `h1` per screen, landmarks, charts have words, live regions only for toasts and chat.
- Contrast at least 4.5 for text of any size used here, 3 for control outlines and for every shape that carries meaning (level water, windows on the curve, bars). No text faded with opacity.
- Text at 200% cuts nothing off and never scrolls sideways: controls have a minimum height, never a fixed one; labels wrap.
- Touch targets 44 by 44. In the month grid at 320px a cell may be 41 wide if it is 48 high.
- Forced colours and reduced motion are respected.

## 9. The browser check (`scripts/e2e-check.mjs`)

Rewritten for the new screens and made stricter, never looser: the gate leaks nothing; full Welcome including Find my chart and a reload in the middle; every tab and span; day navigation; add a meeting by sentence; prep; debrief lands on the person; check-in changes the record; goal limit; add, edit, delete and undo a person; `.ics` import twice with a series, a moved and a cancelled meeting; `.vcf` import; version 1 data moves over; full and blocked storage show the banner and lose nothing; two tabs editing at once; backup and restore; boss page has no romance words; Ask answers and its cards work after a reload; offline reload; an update between two builds with two tabs open.

Audits on every route at 320, 390, 768 and 1440 wide in light and dark: sideways overflow (also at 200% text), 44px targets, contrast, jargon (`undefined`, `NaN`, `null`, `not_public`, `sample-`), duplicate sentences on a screen, banned words from 4.1, axe-core violations, console errors, failed requests. The clock is fixed at a morning, an afternoon and an evening time, across midnight and on a clock-change day, so results do not depend on when it runs.

What a desktop browser cannot prove (iPhone Safari and Home Screen, Android install, keyboards over sheets, calendar apps opening the file) is a written checklist in `docs/leaf/PHONE-CHECK.md`, marked as not tested until someone has done it on a phone.

## 10. Keep

Everything the old app could do must still be reachable: sample people, lunar converter, Tử Vi, BaZi, relocated chart, plain or astro wording, AI key, server sign-in, calendar feed, push alerts, export, import, install help, update prompt, offline.

## 11. Out of scope now

Vietnamese interface language, accounts and sync in the public app, payments, native apps, sound.

## 12. Packages and ownership

Branch from `origin/leaf`, open a PR **into `leaf`**, never into `main`. Touch only your files; if you need a change elsewhere, make the smallest one and say so in the PR.

| Package | Owns |
|---|---|
| **A1 Parts** | `src/styles/{tokens,base,ui,leaf}.css`, `public/fonts`, `src/components/ui/**`, `src/components/leaf/**`, `src/components/Icons.tsx`, `kit.html`, `src/kit/**`, `scripts/{kit-check,shot}.mjs` |
| **A2 Shell** | `index.html`, `vite.config.ts`, `src/main.tsx`, `src/App.tsx`, `src/router.ts`, `src/components/shell/**`, `src/lib/{now,theme,sheet,transition}.ts`, `src/pwa/**`, manifest, app icons, `scripts/make-icons.mjs`, the shell and theme checks inside `scripts/e2e-check.mjs`, the theme block of `src/state/store.ts` |
| **B Engine** | `src/engine/{sky,day,tide,cycles,milestones,together,finddate,almanac,track}.ts` and their tests |
| **C Words** | `src/content/**` except discovery, `src/content/pick.ts`, content tests |
| **D1 Data** | `src/types.ts`, `src/state/**` (without the theme block), `src/engine/{goals,people,profile,sample,keep}.ts`, the zone lines of `astro.ts` |
| **D2 In and out** | `src/engine/{ics,calendarPlan,places}.ts`, `src/services/{importIcs,importVcf,contacts,calendarOut}.ts`, `scripts/make-cities.mjs`, `public/data`, `package.json` and its lockfile |
| **E Find my chart** | `src/engine/discovery.ts`, `src/content/discovery.ts`, tests |
| **R1 Readings: days** | `src/lib/format.ts`, `src/reading/{shared,day,plan,recap}.ts` |
| **R2 Readings: people** | `src/reading/{people,self,charts}.ts`, `src/engine/{synastry,verify}.ts` |
| **F Today** | `src/screens/Today*`, `src/screens/today/**`, `src/styles/screens/today.css` |
| **G Plan** | `src/screens/Plan*`, `src/screens/plan/**`, its style file |
| **H People + meetings** | `src/screens/{People,Person}*`, `src/screens/people/**`, `src/screens/meetings/**`, their style files |
| **I1 Welcome** | `src/screens/Welcome*`, `src/screens/welcome/**`, its style file |
| **I2 Me** | `src/screens/Me*`, `src/screens/me/**`, `src/pwa/mornings.ts`, `public/push-sw.js`, its style file |
| **J Ask** | `src/screens/Ask*`, `src/screens/ask/**`, `src/ask/**` (the coach and the chat state, taken out of `guruCoach.ts` and `actions.ts`), `src/services/aiProvider.ts` |
| **K Finish** | the old screens, `folio.css`, Newsreader, Tailwind; what still imports `timing.ts` (`apiAdapter.ts`, `inbox.ts`), then `timing.ts` itself, once nothing uses it; `scripts/e2e-check.mjs`; `README.md`; `docs/architecture/**` |

A1, A2, B, C, D1, D2 and E run at the same time. R1 and R2 start when B, C and D1 are in. F to I2 start when A1, A2 and R1 are in (H and I2 also need R2, I1 also needs E). J needs all readings. K is last. E does not hold up any other package: if it is late, Welcome ships with "Use my birthday only" and gets the link afterwards.

`src/App.tsx` loads each screen from one line in one map, so a later package switches its screen over by changing its own line. Until K, old screens keep working on `folio.css`; new styles use new class names and must not change old ones.

New styles are plain CSS on the tokens. A1 owns the shared ones; each screen package owns one file in `src/styles/screens/`, imported by that screen so it loads with it. No Tailwind utilities in new code; K removes Tailwind. Only D2 changes `package.json` while A to E run. Every package adds its own test files and never edits another package's tests. The PC is shared: run vitest with at most 2 workers and leave no server or browser running when you finish.
