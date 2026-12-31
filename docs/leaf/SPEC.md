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
PlaceField({ label, value, onChange })                     // city search, section 7.4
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

Buttons say what happens: "Add to calendar", then the toast says "Added to your calendar". "Save" then "Saved".
Delete always offers "Undo" in the toast for 8 seconds instead of asking first; only "Delete everything" asks first.

### 4.3 Content files (`src/content/`)

Plain data, typed, no logic. Every line has a stable `id`. The counts are minimums; a pool of good lines beats a longer pool.

```ts
type When = 'any' | 'work' | 'home'
interface Line { id: string; text: string; when?: When }        // default 'any'
type Target = 'Sun'|'Moon'|'Mercury'|'Venus'|'Mars'|'Jupiter'|'Saturn'|'Ascendant'|'Midheaven'

day.ts        OPENERS: Record<'strong'|'steady'|'slow', Line[]>        // 18 each, 2-5 words + full stop
              MOVES:   Record<Target, { lean: Line[]; ease: Line[] }>  // lean 12 (>=5 work, >=5 home), ease 10. Max 52 chars
              SKIPS:   Record<Target, Line[]>                          // 10 each, start with a noun or -ing verb, max 52
              TOMORROW: Record<'strong'|'steady'|'slow', Line[]>       // 10 each
windows.ts    GOOD_FOR: Record<Ruler, { work: string[]; evening: string[]; home: string[] }>   // 3 each, max 36: "requests and first meetings"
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
export function hourRuler(t: Date, place: LatLon): Ruler | null    // planetary hours: day and night each split in 12, Chaldean order
export function moonPhase(t: Date): { key: MoonPhaseKey; lit: number; waxing: boolean }
```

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
Test that the bands hold (strong 60-120, slow 70-140, longest run <= 9) on at least 8 charts.

### 5.3 `src/engine/tide.ts` (the hours)

```ts
export interface TideWindow { start: Date; end: Date; peak: Date; level: number; kind: 'good'|'careful'; slot: 'work'|'evening'|'home'; ruler: Ruler; parts: HourPart[] }
export interface Tide { date: string; from: number; to: number; points: { m: number; level: number }[]; mean: number; good: TideWindow[]; careful: TideWindow[]; sun: {rise: Date; set: Date}|null; sharp: boolean }
export function dayTide(chart: NatalChart, day: Date, place: LatLon | undefined, opts?: { from?: number; to?: number; workHours?: [number, number]; workdays?: number[]; tune?: Tuning }): Tide
export function nextGood(t: Tide, now: Date): TideWindow | null
export function levelAt(t: Tide, when: Date): number
export function partsAt(t: Tide, when: Date): HourPart[]
```

Every 10 minutes from `from` to `to` (default 7:00 to 22:00, the user's waking hours):

- `base = 50 + (dayScore - 50) * .35`
- Moon to natal targets: `13 · eff · closeness`, orb scale .9.
- With a place: natal planets on the Rising point (×1), the Peak (×1) and the Setting point (×.65): `NATURE[p] · 11 · w · exp(-.5 (sep/9°)²)`.
- With a place: the planetary hour's ruler, `{Sun:.5, Moon:.15, Mercury:.35, Venus:1, Mars:-.7, Jupiter:1, Saturn:-.9} × 9`, blended over ±3 steps with a Gaussian (sigma 1.6 steps).
- `level = 50 + 46 · tanh((base - 50 + sum) / 46)`.

Windows: start at each local high (or low), grow while the level stays within `max(3, 40% of its distance to the day's mean)`,
30 to 120 minutes. Keep up to 3 good (peak at least mean + 3) and 2 careful (at most mean - 3), at least 30 minutes apart.
`good` is sorted best first. `slot` is `work` when it starts inside work hours on a workday, `evening` after work hours, else `home`.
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
Drop a cycle whose peak never gets above .35. Expected for the sample chart in 2027: `docs/leaf/prototype/cycles.js` (17 cycles).
The Year screen shows at most 7, by weight.

### 5.5 `src/engine/milestones.ts`

```ts
export type MilestoneKind = 'jupiter-return'|'saturn-square'|'saturn-opposition'|'saturn-return'|'uranus-square'|'uranus-opposition'|'uranus-return'|'neptune-square'|'pluto-square'|'node-return'
export interface Milestone { id: string; kind: MilestoneKind; nth: number; age: number; start: Date; peak: Date; end: Date; state: 'past'|'now'|'ahead' }
export function milestones(chart: NatalChart, birthDate: string, now: Date): Milestone[]    // birth to age 90, dated by real exact passes
```

Life shows the last two, any running one, and the next four. Lazy and cached; under 400 ms on a laptop.

### 5.6 `src/engine/together.ts`

```ts
export interface SharedWindow { start: Date; end: Date; level: number; mine: number; theirs: number }
export function sharedTimes(me: {chart, place}, them: {chart, place?}, from: Date, days: number, opts: { hours: [number, number]; weekdays: number[] }): SharedWindow[]   // best 3, on different days when possible
```

Level is `.6 · min + .4 · mean` of both curves. Work people: work hours on workdays. Others: evenings and days off. Never offer a past time.

### 5.7 `src/engine/finddate.ts`

```ts
export type Purpose = 'ask'|'hard-talk'|'first-meeting'|'sign'|'launch'|'travel'|'together'|'start'|'finish'
export interface DatePick { date: string; index: DayIndex; window: TideWindow | null; fit: number; reasons: string[]; caution?: string }
export function findDates(input: { chart, place, purpose, from: Date, days: number, weekdays?: number[], person?: { chart, place? }, tune?, count?: number }): DatePick[]
```

`fit` starts from the day score, then adds what matters for that purpose: helpful parts on the purpose's planets
(ask: Jupiter, Venus, Sun; hard-talk: Mercury, Saturn; first-meeting: Venus, Ascendant; sign: Mercury, Saturn, Jupiter; launch: Sun, Midheaven, Jupiter;
travel: Mercury, Jupiter; together: Venus, Moon; start: waxing Moon, Mars, Sun; finish: waning Moon, Saturn), minus Mercury retrograde for sign,
launch and travel, plus the other person's day when given. Picks are at least 2 days apart. `reasons` are the two or three biggest real
contributions, in plain words, so three picks never carry the same reasons.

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
export function tuning(chart: NatalChart, pulses: Pulse[]): Tuning                      // {} until 5 days are rated
export function learned(t: Tuning): { up: string[]; down: string[] }
```

For each rated day take the untuned `parts` worth at least 15% of the day; credit their transit body +1 for spot on, 0 for partly, -1 for not
really, weighted by share. `tune = clamp(.6, 1.4, 1 + .5 · credit / (n + 6))`. The tuned weights are used by `dayIndex` and `dayTide`.
Me says in words what changed ("Moon days count for more with you now.").

### 5.10 `src/engine/reading.ts` (engine + words = what screens show)

```ts
export interface DayReading { date: string; index: DayIndex; tide: Tide; say: string; do: string[]; skip: string[]; tomorrow?: string; why: WhyRow[]; windows: WindowRow[] }
export function dayReading(data: AppData, day: Date, now: Date): DayReading
export function generalReading(day: Date): { say: string; do: string[]; skip: string[] }      // no birthday yet: from the Moon phase and weekday
export function personReading(data: AppData, p: Person, now: Date): PersonReading
export function prepFor(data: AppData, m: Meeting, now: Date): Prep
export function yearLine(cycles: Cycle[], now: Date): string
```

`say` = opener for the day kind + a move from the biggest helpful part (`lean`), or on slow days from the biggest unhelpful part (`ease`).
`do` = 2 moves from the next helpful parts; `skip` = 2 from the most unhelpful parts. When a careful window lies ahead, one `skip` line may name it.
`why` rows: the plain meaning, a signed bar, and in `astro` mode the aspect and exact time.
Everything a screen shows is generated from this file, not inside components.

## 6. Screens

General: no birthday, no place, no birth time, no meetings, no people, offline and first-day states all have a designed look and one clear next step.
Never show an empty box, "null", or a disabled feature without a reason.

### 6.1 Shell

Routes: `#/today`, `#/today/2027-01-08`, `#/plan/week|month|year|life`, `#/people`, `#/people/<id>`, `#/ask` (old `#/chat` still works), `#/me`,
`#/welcome` (old `#/signin` still works), and `?sheet=` for sheets that can be linked (`prep:<meetingId>`, `add-person`, `add-meeting`, `find-day`).
Android back closes a sheet first. Scroll position is kept per tab. An error boundary shows "Something broke on this screen", a "Reload"
button and a "Save a backup" button. App re-reads the clock every 30 s while visible and on focus, so the now-dot, countdowns and the date are never stale.

### 6.2 Today (`today.png`, `desk.png`)

Leaf: "Today" (or the weekday when viewing another day), previous and next arrows on desktop, share. Numeral, weekday, month and year, planet's day,
and the lunar date when the lunar setting is on ("29 tháng 11"). Headline. Tide. Bottom line: the next good window with what it is for and an "Add" button;
after the last one: "Tomorrow, a strong day. Best 10 to 11:30 am".

Below, in this order. Sections with nothing to say are not rendered.

1. **Did today match?** After 5 pm if today is not rated, or before noon if yesterday is not rated ("Did yesterday match?"). Three buttons, then an optional
   one-line note. After rating: "GURU matched 9 of your last 12 days." Needs a birthday.
2. **How did it go?** For the latest meeting that ended in the last 24 hours without a debrief: Well, Mixed, Hard; then a note and a follow-up with a date. Saves to each person.
3. **Next up.** Countdown, title, time and names, one voice line, "Open prep". Other meetings today as rows. None today: one quiet row "Add a meeting".
4. **Do / Skip.**
5. **Today's hours.** All windows in time order; past ones dimmed and without a button. "Why these" opens the why sheet.
6. **This week's goals** with one-tap checks, and "3 times" goals with dots.
7. **Someone to reach.** One person: birthday within 7 days, then an overdue follow-up, then someone going cold. Opens a sheet with a ready message
   (edit, copy, share, text, email).
8. **Lunar day** (setting on): lunar date, day name, lucky hours still to come.

Why sheet: how the day compares with the 60 days around it, the biggest reasons with signed bars, then the hour reasons, then the sentence
"This is a timing tradition, not a forecast of events. Your check-ins change how much each part counts."

First day: the note "Tap a time on the curve" once; no notification-style list of past notes. The old inbox becomes these sections; keep the data field.

Without a birthday: the leaf with the date, the general reading and "Add your birthday to make this yours".
Without a place: windows still show, plus one row "Add your city for sharper hours".

Share makes a 1080 × 1350 PNG of the leaf (canvas, fonts loaded first) with headline, date, curve and the GURU wordmark, no personal data. `navigator.share` with a file, else download.

### 6.3 Plan (`plan.png`, Life in `me.png`)

- **Week:** the next 7 days with previous and next week. Mini leaf, weekday, kind, one line, best window. Meetings and birthdays that day in one small line. Tap grows the leaf into Today for that date.
  Then goals for this week, then the Sunday review (three short fields; open on Sunday and Monday, folded otherwise; last answers shown when writing the new one).
- **Month:** level grid, today ringed, past days faded, legend. Tap a day: the paper card under the grid updates. Then turning points (new and full moon, sign changes in plain words, Mercury retrograde start and end, eclipses, your own exact peaks) and goals.
- **Year:** one generated sentence, the year curve by week, running and coming cycles as swells with peaks and end dates, eclipses that touch the chart, goals.
- **Life:** "You are 38", the chapter in one or two sentences, dated milestones, goals for this chapter.
- **Find a day** (sheet): what for (9 chips), with whom (optional), how soon (2 weeks, a month, 3 months). Three results: mini leaf, window, reasons, "Add to calendar", "Plan the meeting".
- Goals: up to 3 active per span; add in place; optional "times a week" (1-7) with dots; archive with undo; done goals fold under "Done".

### 6.4 People (`people.png`)

List: search (names, notes, org; accent-insensitive), chips All / Work / Personal / No birthday, sorted by who needs you first (meeting today, overdue follow-up, birthday within 14 days, going cold, then by name).
Row: person mark in their birth ink, name, role and org, one live line. Empty: "Add the first person you deal with this week", plus "Show me with sample people" and the import buttons.

Add: name, role, birthday (day and month are enough), optional time, city, pronoun, org, how you know the birthday. The rule check in `verify.ts` stays, shown as one line under the birthday
("Confirmed: they told you"). Import contacts from a `.vcf` file, or the phone's contact picker where the browser has one: a checklist with roles, nothing saved until "Add 4 people".

Person page: their leaf (numeral, month and year, "Born on Mars's day", birthday countdown), name, role, Sun / Moon / Rising. Then:
**Today with Minh** (voice line, best shared time this week, "Plan a meeting then"); **How to work with Minh** or **You and Linh** (three trait rows, "Go deeper" opens the rest, incl. the pair reading, and astrology terms in `astro` mode);
**Follow-ups** (checkbox, due date); **Notes** newest first with add in place; **What GURU knows** (facts with tier tags, tap to fix); then "Ask GURU about Minh", "Edit", "Delete".
Partner and dating keep the couple view. Work roles show one line: "Minh is your boss, so GURU keeps this to work."

### 6.5 Meetings and prep (`me.png`, third phone)

Add a meeting by typing one line: "Budget review with Minh tomorrow 2:30pm for 30 min". `chrono-node` reads the date (lazy-loaded); names match people. The parsed fields appear below, editable. Import `.ics`: pick the file, see the next 30 days as a checklist, "Add 12 meetings"; importing again updates by UID.
While choosing a time show the tide of that day with the chosen slot marked.

Prep sheet: title, time, names; one opener you can say out loud with "Try another"; Do and Skip; "Last time with Minh" (last note, open follow-ups); "Remind me 30 minutes before" (calendar file with an alarm); and, once the meeting has started, "How did it go?".

### 6.6 Ask (`people.png`, third phone)

GURU's text in the voice face straight on the canvas; the user's in ink bubbles. Chips above the box come from context (next meeting, evening, the last person viewed). Working offline coach with intents: today, tomorrow or a named day; best time; find a date; prep; person; reach out; birthday; add a note / follow-up / meeting / goal from one sentence ("Note on Linh: moving in January"); this week, month, year; a running cycle; goals and review; what GURU knows; lunar conversion; Tử Vi and BaZi; help.
Every answer ends in something to tap that works: cards are day, window, dates, person, prep, cycle, goals, lunar, facts, draft (confirm before saving).
Unknown question: say so in one sentence and offer three things it can do. Never repeat the menu twice in a row.
"Prep me for my next meeting with X" must find X's meeting, not someone else's. "Add the first one to my calendar" must add it.
With an AI key set (Me), the answer text comes from the provider and the cards still come from the coach. Keep `guardText`. Show "Writing…" and allow stop.

### 6.7 Welcome (`people.png` 4 and 5, `me.png` 4)

The gate: today's leaf without anything personal, "GURU is in closed beta", the invite field, "Open". Links with `?invite=` skip it. Then five steps with a progress bar and Back. Every step but the first can be skipped. Progress survives a reload.

1. **Name and birthday.** The leaf is blank grey; as the date becomes valid it turns into that weekday's ink with the numeral: "Sam, you were born on Mercury's day." Links: "I use the lunar calendar" (converter that fills the date), "My papers show a different date" (keep both, use the real one).
2. **Time and place.** "I know it" / "Roughly" (morning, midday, afternoon, evening, night) / "No idea". Birth city. For births in Vietnam 1960-1975 the clock note, plainly. Roughly and No idea offer **Find my chart** (6.8) or "Use my birthday only".
3. **What GURU sees.** Payoff: one say-line, Sun / Moon / Rising, three short rows, today's headline and next good time.
4. **Where you are now and your hours.** Current city (from the device's time zone, one tap to accept), waking hours, workdays.
5. **First person.** Name, role, birthday. Or "Show me with sample people" or "Later".

Then Today with the tear. After the second visit, once, offer to install (iPhone: the Share steps; Android and desktop: the browser prompt).
Ask for persistent storage after step 5.

### 6.8 Find my chart (`src/engine/discovery.ts`, `src/content/discovery.ts`)

```ts
export interface Candidate { id: string; from: string; to: string; mid: string; rising: SignName; moon: SignName; score: number; share: number }
export function candidates(birth: { date; place; utcOffset? }, window: { from: string; to: string }): Candidate[]   // sweep every 4 min, group by Rising sign, 2-12
export function nextQuestion(state: DiscoveryState): Question | null       // only about things that differ between the leaders
export function answer(state, questionId, optionId | 'both'): DiscoveryState
export function applyMilestones(state, years: { year: number; kind: 'home'|'work'|'partner'|'child'|'loss'|'health' }[]): DiscoveryState
export function result(state): { ranked: Candidate[]; confidence: 'clear'|'leaning'|'open' }
```

Blind forced choice: options are short descriptions with no sign names and no hint which is "better", in shuffled order, plus "Both, or not sure" (counts nothing). At most 7 questions.
A chosen option adds 2 to its sign and takes .5 from the others shown. Milestone years are optional: for each candidate, a Saturn, Uranus, Neptune, Pluto or Jupiter pass within 1.5° of its angles in that year adds up to 1.5 (home: IC/MC, work: MC/ASC, partner: DSC/ASC).
Result: "Most likely between 6:40 and 8:50 am", the runner-up, how sure. Two buttons: "Use this window" (saves the middle time as Best guess with the window) or "Stay with my birthday only". It can be opened again from Me.
Content: 12 signs × 3 Rising questions (first impression, how you enter a room, what people get wrong about you), 12 × 2 Moon questions.

### 6.9 Me (`me.png`)

Own leaf. **Is GURU right about you?** (last 14 days as level cells, the count, what changed in the weights). **Your chart** (wheel, "Read it" opens the full table with houses, aspects, plain meanings, and tabs for Western, Tử Vi, BaZi, and "Places": the relocated chart).
**Alerts and calendar**: "Send 30 days to my calendar" (brief at wake time, best window, prep before meetings, birthdays; each a switch; real alarms, so it works without a server); import a calendar; live-server alerts and feed when a server is connected (`LiveServerCards` logic, restyled).
**Settings**: appearance (match phone, light, dark), clock (match phone, 12, 24), waking hours, workdays and hours, lunar calendar, explain things in (plain English, astrology terms), where you are now.
**Your data**: backup (save file, last saved date), restore, sample people on/off, storage health, "Delete everything".
**Advanced** (folded): AI key, GURU server and email code sign-in. **About**: version, what GURU is and is not, privacy in three sentences, credits (fonts, GeoNames, celestine).
Editing own birth data uses the same steps as Welcome.

## 7. Data

### 7.1 Types (`src/types.ts`, `AppData.version: 2`)

```ts
Settings += clock: 'auto'|'12'|'24'; waking: [number, number]; workdays: number[]; workHours: [number, number]; lunar: boolean; lastBackupAt?: string; installAskedAt?: string; seen: Record<string, string>
Theme = 'system'|'light'|'dark'        // own key guru.theme, default 'system'
Profile += paperBirthDate?: string; discovery?: { at: string; confidence: string }
Person += phone?: string; email?: string; followUps: FollowUp[]     FollowUp { id; text; due?: string; doneAt?: string; meetingId? }
Note += meetingId?: string; kind?: 'note'|'debrief'
Meeting += uid?: string; source?: 'manual'|'ics'; place?: string; outcome?: 'well'|'mixed'|'hard'; debriefAt?: string
Goal += perWeek?: number; ticks?: string[]
ChatCard.type += 'day'|'window'|'dates'|'prep'|'cycle'|'goals'|'draft'
```

`normalise` migrates version 1 without losing anything and is safe on damaged input. `lunar` defaults on when the birth place is in Vietnam. Old backups import.

### 7.2 Store

Failed writes are no longer silent: `useStorage(): 'ok'|'full'|'blocked'`, shown as a banner with "Save a backup". Other tabs update through the `storage` event. `snapshot()` / `restore()` for Undo.

### 7.3 Import and export

`src/services/importIcs.ts`, `importVcf.ts` use `ical.js` (lazy chunk): repeats, exceptions, time zones, all-day events skipped. `src/engine/ics.ts` gains `VALARM`, `UID` stability and `LAST-MODIFIED`; `src/engine/calendarPlan.ts` builds the 30-day file.

### 7.4 Cities

`scripts/make-cities.mjs` builds `public/data/cities.json` from GeoNames `cities15000` (CC BY 4.0, credited in About): every city over 40,000 people plus all of Vietnam. Compact rows `[name, admin, country, lat, lon, tzIndex, alt?]`.
Loaded on first use of the field and cached by the service worker. Search ignores accents, matches old names (Sài Gòn, Saigon), ranks by exact, prefix, population. Vietnam north of 17° N keeps `Asia/Bangkok` (its clock history), the rest `Asia/Ho_Chi_Minh`.
The built-in 60 cities stay as the instant and offline fallback.

### 7.5 Formats (`src/lib/format.ts`)

`fmtTime`, `fmtRange` ("2:20 to 3:30 pm", "11:20 am to 12:40 pm", "14:20 to 15:30"), `fmtDay` ("January 7" in US English, "7 January" elsewhere), `fmtRelative`, `fmtCountdown`, `weekStartsOn`. English words always; order and clock by region and setting.

## 8. Quality bar

- `npm run typecheck`, `npm test`, `npm run build`, `npm run test:e2e` all pass. No skipped or weakened checks.
- First load under 190 kB gzip JS; Ask, imports, Eastern charts, Find my chart and the year engine are lazy.
- Today renders from cold cache in under 100 ms of script on a laptop, and a day change under 50 ms.
- Works offline after the first visit, including fonts and cities once loaded. Update prompt stays (never auto-reload).
- Keyboard: everything reachable, visible focus ring (2px, offset 2, `--accent`, white on a leaf), sheets trap focus and give it back.
- Screen reader: one `h1` per screen, landmarks, charts have words, live regions only for toasts and chat.
- Contrast at least 4.5 for text, 3 for large text and control outlines. Text zoom to 200% does not cut anything off.
- Forced colours and reduced motion are respected.

## 9. The browser check (`scripts/e2e-check.mjs`)

Rewritten for the new screens and made stricter, never looser: the gate leaks nothing; full Welcome including Find my chart; every tab and span; day navigation; add a meeting by sentence; prep; debrief lands on the person; check-in changes the record; goal limit; add, edit, delete and undo a person; `.ics` and `.vcf` import from fixtures; backup and restore; boss page has no romance words; Ask answers and its cards work; offline reload.
Audits on every route at 320, 390, 768, 1440 in light and dark: sideways overflow, 44px targets, contrast, jargon (`undefined`, `NaN`, `null`, `not_public`, `sample-`), duplicate sentences on a screen, banned words from 4.1, axe-core violations, console errors, failed requests. Fixed clock (`page.clock`) at a morning, an afternoon and an evening time so results do not depend on when it runs.

## 10. Keep

Everything the old app could do must still be reachable: sample people, lunar converter, Tử Vi, BaZi, relocated chart, plain or astro wording, AI key, server sign-in, calendar feed, push alerts, export, import, install help, update prompt, offline.

## 11. Out of scope now

Vietnamese interface language, accounts and sync in the public app, payments, native apps, sound.

## 12. Packages and ownership

Branch from `origin/leaf`, open a PR **into `leaf`**, never into `main`. Touch only your files; if you need a change elsewhere, make the smallest one and say so in the PR.

| Package | Owns |
|---|---|
| **A Foundation** | `index.html`, `vite.config.ts`, `src/main.tsx`, `src/App.tsx`, `src/router.ts`, `src/styles/*`, `public/fonts`, icons, `scripts/make-icons.mjs`, `src/components/ui/**`, `src/components/leaf/**`, `src/components/Icons.tsx`, `src/lib/{format,now,theme,transition}.ts`, PWA manifest and `src/pwa/**` |
| **B Engine** | `src/engine/{sky,day,tide,cycles,milestones,together,finddate,almanac,track}.ts` and their tests |
| **C Words** | `src/content/**` except discovery, `src/content/pick.ts`, content tests |
| **D Data** | `src/types.ts`, `src/state/**`, `src/engine/{ics,calendarPlan,places,goals,people}.ts`, `src/services/{importIcs,importVcf,contacts}.ts`, `scripts/make-cities.mjs`, `public/data` |
| **E Discovery** | `src/engine/discovery.ts`, `src/content/discovery.ts`, tests |
| **F Today + readings** | `src/engine/reading.ts`, `src/screens/Today*`, `src/screens/today/**` |
| **G Plan** | `src/screens/Plan*`, `src/screens/plan/**` |
| **H People + meetings** | `src/screens/People*`, `src/screens/Person*`, `src/screens/people/**`, `src/screens/meetings/**`, `src/engine/{synastry,verify}.ts` |
| **I Welcome + Me** | `src/screens/Welcome*`, `src/screens/welcome/**`, `src/screens/Me*`, `src/screens/me/**` |
| **J Ask** | `src/screens/Ask*`, `src/screens/ask/**`, `src/engine/guruCoach.ts`, `src/services/aiProvider.ts` |
| **K Finish** | removes the old screens, `folio.css`, `timing.ts`, Newsreader; `scripts/e2e-check.mjs`; `README.md`; `docs/architecture/**` |

A to E run at the same time. F to J start when A to E are merged into `leaf`. K is last.
Until K, old screens keep working on `folio.css`; new styles use new class names and must not change old ones.
New styles are plain CSS on the tokens: `src/styles/ui.css` and `src/styles/leaf.css` (package A), and one file per screen in
`src/styles/screens/`, imported by that screen so it loads with it. No Tailwind utilities in new code; K removes Tailwind.
Only package D changes `package.json` during A to E. Every package adds its own test files and never edits another package's tests.
The PC is shared: run vitest with at most 2 workers and leave no server or browser running when you finish.
