# The day leaf: GURU redesign and gap-fill

Read this file fully before you touch code. Work packages and file ownership are in section 12.
`docs/leaf/prototype/` is the target. `index.html?s=<screen>&t=<light|dark>` shows one screen, and `node docs/leaf/prototype/shot.mjs out/ all:light:390:844` takes pictures of all of them.
Its stylesheets are the app's own and its markup is the contract (section 3). Where the prototype and this text differ, this text wins; say so in the PR.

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
2. Workplace people (`boss`, `coworker`, `report`, `co-founder`, `client`, `investor`) never get romance wording, a closeness
   score or a couple view. Everything GURU says about a person goes through `guardText` / `guardSections`. What the user
   wrote is always shown as typed, by no filter changed or hidden.
3. Pronouns are never guessed. `they` until told.
4. Nothing found by lookup or import is saved before the user confirms it.
5. Calm and practical. Never fatalistic, never threatening, never "bad luck".
6. The invite code is never in the bundle, only its hash. No private addresses, keys or emails in the repo.
7. Everything works offline with no server, no account and no AI key.

## 2. The idea

The Vietnamese *lịch bloc*: a thick tear-off calendar on the wall, one leaf per day, a huge number, a line to
think about. Today **is** that leaf. Every morning GURU tears off yesterday.

- **A leaf belongs to a weekday, and each weekday has its planet's ink.** Sunday Sun, Monday Moon, Tuesday Mars,
  Wednesday Mercury, Thursday Jupiter, Friday Venus, Saturday Saturn. The ink of the day is the only
  accent colour of the whole app. Ink never means good or bad.
- **People are leaves too.** Everybody has a small leaf: the day they were born, in that weekday's ink, with the day's
  number. It stands at the top of their page, and yours at the top of Me. Someone without a birthday has a grey one.
- **One picture for time: the tide.** Your day is a curve. High water is a good time, low water is a careful time.
  Weeks, months, years and long cycles all use the same level picture.
- **Two voices.** Serif (Faustina) is GURU talking. Sans (Commissioner) is facts and controls. Never mix them:
  if it is an interpretation it is serif or plain body text in GURU's words; if it is a time, a name, a label or a
  button it is sans. Phudu is only for date numerals, initials in person marks, years in Life, and the wordmark.

Everything below the leaf is quiet. The leaf is the one bold thing. Do not add gradients, glows, glass, emoji,
decorative icons, shadows other than the ones in the stylesheets, all-caps labels, eyebrow labels, middle dots between facts, or arrows after link text.

## 3. Design system

The prototype is the design, not a picture of it. `src/styles/**` holds the app's real stylesheets, and the prototype links to the same files. `docs/leaf/prototype/lib.js` and
`screens/*.js` return the markup the React parts and screens must produce: the same class names, nesting, roles and labels. A screen is right when its picture and the prototype's picture
cannot be told apart at 390, 768 and 1280 wide, light and dark.

- `docs/leaf/prototype/README.md` says how to open a screen and how to take pictures. `index.html?s=kit` shows every part in every state. A part that is not there does not exist yet.
- Values that the stylesheets already hold are not repeated here. Do not write a second stylesheet for something they do, and no inline styles except for sizes that are data.
- All class names start with `g-` and everything stands inside `.g-app`.
- Each screen package owns one file in `src/styles/screens/`. A change to a shared file (`tokens, base, ui, leaf, shell`) changes every screen: keep it small, look at `?s=kit` and two other screens after it, and name it in the PR.
- All screens are loaded ahead, so all their style files stand on the same page in the end. Every selector in a screen's file therefore names at least one class that only this file styles, and a screen uses no
  class that only another screen's file styles. What two screens need stands in `ui.css`, `leaf.css` or `shell.css`. `tests/unit/shell/styles.test.ts` checks both.

### 3.1 Colour

`data-day` (`sun`…`sat`, `blank`) and `data-theme` (`light`, `dark`) both stand on `<html>`. The shell sets them. An element that shows another day (a small leaf, a person's mark, the torn rest of yesterday,
the pages underneath) carries its own `data-day`.

- **Which day colours the screen.** Today: the day on the leaf. Welcome: grey until the birthday is valid, then that weekday's ink. Every other screen, a person's page and Me too: today's ink.
- Ink never means good or bad. Danger is never only red, because Sunday is red and Tuesday is rust: a trash icon and the word say it.
- `tokens.css` is made by `docs/leaf/prototype/tokens.mjs`, which checks the contrast of every pair. Change a colour there, never in the file.

| Token | Use |
|---|---|
| `--ink`, `--ink-deep` | the leaf / its binding strip and pressed buttons. White text on both |
| `--fill` | small filled things: buttons, chosen chips, switches, marks, full day cells. White on it. Lighter than the ink in dark mode |
| `--accent` | links, icons and the curve, on canvas or paper |
| `--wash` | quiet buttons, the empty part of a level, tracks, notes |
| `--lvl` | the water in a day cell |
| `--canvas`, `--paper` | the page / raised surfaces: sheets, cards, tabs, fields |
| `--line`, `--edge` | hairlines between rows, nothing else / the outline of a control |
| `--text`, `--text-2` | text / second line. There is no third grey, and no text is faded with opacity |

`<meta name="theme-color">` is the computed `--ink-deep` when a binding strip stands at the top of the screen (Today, the gate, Welcome, the recovery pages), else `--canvas`. Read it again after every change of
route, day or theme. Android and computers colour their bar with it. Safari on an iPhone ignores it since version 26 and takes the colour of the page behind the app ([WebKit bug 301756](https://bugs.webkit.org/show_bug.cgi?id=301756)). So
`<html data-top="ink">` stands whenever the colour is `--ink-deep`, else `data-top="paper"`, and `base.css` gives `body` that colour; `.g-app` covers the page with the canvas. The script in `index.html` sets both before the first paint. The space for the phone's own bars is `--top` and `--foot` on `.g-app`; a banner at the top takes `--top` for itself. Sheets, toasts and banners are rendered inside `.g-app`.

### 3.2 Type

Three self-hosted variable fonts, Latin and Vietnamese, `font-display: swap`. Only the three Latin files are preloaded.

| Role | Class | Look |
|---|---|---|
| Day number | `.g-num` | Phudu 700, 6 to 10.25rem by the width of the leaf |
| Headline | `.g-say` | Faustina 500, 1.625 to 2rem, balanced. Over 84 characters `is-long`, a step smaller |
| GURU's voice | `.g-voice` | Faustina 450, 1.3125rem. `is-s` 1.1875rem |
| Screen and sheet title | `.g-title` | Commissioner 600, 1.625rem, in a sheet 1.375rem |
| Section heading | `.g-h` | Commissioner 600, 1.1875rem |
| Text | body | Commissioner 400, 1rem. Strong is 600 |
| Second line | `.g-sub` | Commissioner 400, .9375rem, `--text-2` |
| Tabs, axis, tags | | .8125rem. Nothing in the app is under .75rem |

Everything is in rem, so the reader's own text size works. Tabular figures where numbers stand under each other. Sentence case. A time never breaks between the number and am or pm.

### 3.3 Space and touch

Side margin 1.25rem, 1rem under 360px, 1.75rem from 700px. Between sections 2.25rem. Rows are at least 4rem high with hairlines between them. A card is only for the one thing that matters most in a section.
Everything that can be tapped is at least 44 by 44. Only the seven-column grids may be 36 wide below 360px, and even there 44 high. Nothing scrolls sideways from 320px up, also not with text at 200%.

### 3.4 Layout

| Width | Frame |
|---|---|
| under 700 | One column. The leaf runs edge to edge under the phone's status bar. Tabs at the bottom. The document scrolls, not a box inside it |
| from 700 | A rail of 5.5rem on the left. The leaf is a pad with round corners. One column: Today 38rem, the others 42.5rem. Sheets stand in the middle |
| from 1080 | Today: the pad (28.5rem) stays in view with Do and Skip under it, beside it two columns of sections. Plan and Me: two columns. People: the list (26rem) beside the open person; with nobody chosen the first person of the list is open there and the address stays the same. Ask: one column |

The week starts where the reader's region says. The drawings start on Sunday.

### 3.5 Motion

**The tear** is the one big moment. When Today first opens on a new date, yesterday's page lies on top: its lower edge comes towards you, the right side gives way first, it swings, falls and fades. Then the curve
draws itself. A step forward with the arrows is the same, twice as fast. A step back: the earlier page flies up and lands.

- It is built as in `leaf.css` and `page.js`: a copy of the old page in a `.g-tear` wrapper, `aria-hidden` and `inert`, directly before the new `.g-page`. The new page is there and usable from the first frame. The copy goes
  on `animationend` of the element that moves, or on any tap.
- The curve draws itself only when Today opens and after the tear of a new day, never when stepping and never on a resize.
- Tapping a small leaf grows it into that day's leaf (`growLeaf(from, change)` in `src/lib/transition.ts`, a view transition named `leaf`; a plain change where there is none).
- A sheet comes up in .24 s. When it goes, by whatever way, a copy of it fades in its place in .15 s, like the torn page. Not when another sheet takes its place.
- Nothing else moves by itself except the small wave while something is on its way. With reduced motion everything changes at once.
- `navigator.vibrate?.(8)` on a tear, a finished goal and a saved check-in.

### 3.6 Parts (`src/parts/**`, all exported from `src/parts/index.ts`)

Built once, used everywhere. The names and props are the contract; what each one looks like, its roles and its labels are in `lib.js` and `?s=kit`.

```ts
Icon({ name, small? })                       // the set in lib.js, 24 grid
Button({ kind?: 'ink'|'quiet'|'white'|'line', size?: 's'|'m'|'l', wide?, icon?, busy?, ...button })       // busy: the wave and aria-busy, and it cannot be pressed twice
IconButton({ icon, label, kind?: 'plain'|'wash', ...button })          LinkButton({ icon?, href?, ...button })
Chip({ on?, icon?, ...button })              Chips({ label, value, onChange, options, multi? })
Segmented({ label, value, onChange, options })                          // tablist, arrow keys
DayToggles({ label, value, onChange, items: { value, short, full }[], single? })                          // seven round toggles: weekdays, times a week
Answers({ label, value, onChange, options: { value, label, shape: HourKind | 0|1|2|3 }[] })               // three answers with a shape: a kind of hour, or a fuller and emptier circle
Form  Field({ label, hint?, error?, children })  Group({ label, hint?, children })  TextInput  TextArea({ voice?, rows? })  Select  SearchInput
DateField({ label, value, onChange, yearOptional?, error?, hint?, birthday? })     // day, month and year boxes in the reader's order, real validation, value YYYY-MM-DD or --MM-DD, null while it is unfinished or wrong; onChange(value, wrong). Only the wrong box is marked. birthday: true: not ahead, not before 1900. 'own': the browser may fill it in too
  // "There is no 31 April. That month has 30 days." / "2023 has no 29 February." / "That day is still ahead." / "GURU knows birthdays from 1900 on." (both birthday) / "Type the year with four numbers."
TimeField({ label, value, onChange, hint? })                            PlaceField({ label, value, onChange, zone? })     // 7.10; loadCities() on focus, and again on the next focus when that failed. zone: three cities of that time zone as chips
PickPeople({ label, people: Face[], value: string[], onChange, multi?, onAdd?(name) })          // the first three as chips, "Someone else" opens a search that ignores accents and leaves out whoever is chosen; a second tap on a chosen chip takes it back. onAdd: "Add Kim" for a name nobody has
Check  Switch  Ring({ value })  Dots({ done, of })  Progress({ step, of })  Steps  Counts  Wave  Legend({ items })  Tag  KindTag({ kind })
Section({ title?, end?, order?, first?, children })  Rows  Row({ lead?, title, sub?, end?, action?, href?, onClick?, top? })  CheckRow  SwitchRow  OpenRow
Card  Note({ lead?, title, action?, href?, children })  Trait({ title, source?, children })  Fact  Empty({ title, text, children })  Fold({ title, open?, children })
IdHeader({ leaf, title, lines, end? })       // the small leaf with a name: a person, a meeting, me
Bar({ title, back?: { label, onClick }, end? })  Tabs({ current, number, hrefs })  StepPage({ day, top, foot, children })  StepBar({ step, of?, onBack?, skip? })
Sheet({ title, onClose, foot?, children })   // focus goes in and comes back, Esc, drag down by its head, tap outside. All end in onClose, which is safe to call twice
toast(text, { action?, onAction?, stay? })   ToastHost                  // one at a time; one that stays waits behind a short one and comes back after it
Banner({ title, text, action })                                         DraftNote({ onStartOver })          // on top of a form that was left half finished
Leaf  Bind  Torn  Page  Under  DateBlock     Tide  Swatch({ kind })  Cell({ level, size? })  MiniLeaf({ day, number, size })  PersonMark({ face, size? })  Moon({ lit, waxing })  DoSkip({ do, skip })
```

```ts
export interface LeafPage { date: string; day: DayKey | 'blank'; number: number | null; weekday: string; month: string
  lunar?: { text: string; moon: { lit: number; waxing: boolean } } | null; kind?: { text: string; level: Level } | null; say: string; children?: ReactNode }
Leaf({ page: LeafPage, title: string, onPrev?, onNext?, onShare?, tear?: { page: LeafPage; dir: 'on' | 'back'; pace: 'day' | 'step'; onDone(): void } })
Tide({ tide: Tide, windows: WindowRow[], meetings?, now?: Date | null, slot?: { start: Date; end: Date } | null, height?: number | 'fill', labels?: boolean, paper?: boolean, draws?: boolean,
       clock?: Settings['clock'], onRead?(at: { time: Date; window: WindowRow | null } | null): void })       // every screen passes the user's own clock; minutes count from the date of the curve
```

**Rows.** `end` is a picture or a word. `action` is a control of its own; then the text is the link or the button and the control stands beside it, never a control inside another one.

**Fields that search** (that part of `?s=kit`) are a combobox with a listbox under it: arrow keys, Enter, Esc, `aria-activedescendant`. The results stand in the page and push the rest down, nothing floats over the keyboard. The first one is chosen already, so Enter takes it. A city that is not in the list can be typed in with its name and its position. Each of the two boxes takes what a map app copies: both numbers at once, decimal commas, degree signs, N S E W. Then it says "Near Los Angeles, California, United States." and fills in that city's time zone, which can be changed to any zone the browser knows. While the list loads nothing is said; without internet "GURU needs the internet once to find smaller towns."

**The curve.** The best window is solid, good ones are lighter with a thick line on top, careful ones are hatched. Hours every three hours. The words Best, Careful and Good are placed in this order, and a word that would
touch another one or the now-dot is left out. What is behind you is paler, never the words. A dot and "Now" mark the moment; meetings are short bars under the line; `slot` outlines a chosen time. It is drawn for its
real width, and with `'fill'` for the height of its box. A finger, the mouse or the arrow keys move a reading line in ten-minute steps, and the line under the curve says that time and what it is good for. Swiping up
and down on it still scrolls the page. It is `role="slider"` with `aria-valuetext`, plus one hidden sentence that says all windows in words.

**The same shapes everywhere.** Swatches are cut out of the curve. A day cell is nearly empty on a slow day, half full on a steady one, full on a strong one. Check-ins use a full, half and empty circle, and a point for
"not rated". Good is solid and careful is hatched, always with the word. Never red and green, never colour alone.

`kit.html` (development only, not in the build) shows every part with the made-up data of the drawings and must look like `?s=kit`. A new shared part goes into both.

### 3.7 Icons

One stroke set, in `lib.js`. Today's tab is not an icon but a tiny leaf with the date on it. The app icon is the teal Wednesday leaf in `docs/leaf/prototype/icon/icon.mjs`: `full(0)` for iPhone, `full(112)` for the
others, `maskable()`, `small()` for the favicon and everything up to 32px, `badge()` for Android notifications. `scripts/make-icons.mjs` turns them into the files in `public/`.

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
              GOOD_FOR: Record<Ruler, Record<Slot, string[]>>          // 3 each, Venus and Jupiter 6 to 10 because they come often. Max 36: "requests and first meetings"
              CAREFUL:  Record<Ruler, Line[]>                          // 6 each, Mars 12, Saturn 18: what to do instead, makes sense on its own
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
/** Walks a seeded shuffle of the lines that fit, by day number: the same day gives the same line, and a line comes back only when the pool is used up.
 *  Never throws because of the data: when no line fits `when` the whole pool counts, when every line is used the next one comes again. Only an empty pool is an error. */
export function pick(pool: Line[], seed: string, dayNumber: number, opts?: { when?: When; used?: Set<string>; skip?: number }): Line
```

`used` is shared by one screen so nothing repeats on it. When a filter leaves few lines, the rotation is over those lines.

**First words.** No first word appears more than twice in a pool. Pools that show one line at a time are free of this: OPENERS, OPENERS_FOR,
TOMORROW and the milestone titles.

## 5. Engine: the day, the hours, the long cycles

Built, tested and merged; this section is the contract. Pure functions, no DOM, no storage. Times are local device time.
`src/engine/timing.ts` is the old engine: nothing new imports it, and the last package deletes it.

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

`tests/fixtures/leaf/days.json` holds the scores expected for the sample chart.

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
`tests/fixtures/leaf/days.json` has 42 days of the expected output (`date, score, curve [minute, level], good, bad`). Match scores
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
150 days, so 2027 and 2028 return the same object (id, start, end, peaks, curve) for a cycle that runs through both. Expected for the sample chart in 2027: `tests/fixtures/leaf/cycles.json` (17 cycles).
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

This layer is built and tested. Where a type below and the code in `src/reading/` differ, the code is right. The drawings are made with it (`docs/leaf/prototype/make-data.mjs`).

**Rules for the whole layer**

- **Who writes what.** Section titles, buttons, labels and help sentences that never change belong to the screens. Everything that depends on data (a day, a person, a count, a date,
  a time) comes from here as finished text, in the user's own clock and date order.
- Plain mode never contains an astrology word. The only exceptions are the small source lines of "your chart" and "their chart" (`source`, `signs`, everything in `charts.ts`).
  In `astro` mode the same row also carries `term` ("Moon trine your natal Venus"); in plain mode `term` is missing.
- The seed is the profile's birth date plus the pool's name, so a line stays the same all day, in every tab and after a reload. One `used` set per call: no line or title twice in one result.
- Every sentence GURU makes about a person goes through `guardText` with that person's framing. What the user wrote (notes, follow-ups, "You wrote", titles, goals, job, company, city) is passed on exactly as typed:
  never replaced, never left out as a repeat.
- Names and pronouns: `firstName` and `possessive` from `src/engine/names.ts`, `withPronouns` from `src/engine/framing.ts` for the slots `{they}`, `{them}`, `{their}`, `{they want}`.
- `basis` says what a reading stands on. `date`: no Rising, no houses, softer hours, and nothing said about it here (the screen offers the birth time once). `none`: see `day.ts`.
- Nothing returns `undefined`, `NaN`, an empty string or a raw id in a text field. What is not known is `null`, and the screen has a designed state for it.
- Dates count by calendar day, never by 24 hours, so a clock change moves nothing. Never "in 1 days", never "1 days since".
- A time with am or pm, a range and "2 of 3" never break over two lines. The spaces that hold them together are put in here and in `format.ts`; a screen adds none.
- Cache by everything the result depends on (chart, date, place, device zone, hours, workdays, tuning, reading style, formats), never by the whole data object. Keep caches small.
- Cold, on a laptop: a day 30 ms, a week 150, a month 120, a year 250, life 450, a person 60, prep 40, a list of 200 people 40.
  The tests print the times and fail only at ten times these numbers, because a shared build machine is slow.

**`src/lib/format.ts`** (English words always; order and clock by region and setting)

```ts
export interface Format {
  hour12: boolean; dayFirst: boolean; weekStart: 0 | 1 | 6
  time(d: Date): string                                                  // "3:50 pm", "3 pm", "15:50"
  range(a: Date, b: Date): string                                        // "3 to 3:50 pm", "11:20 am to 12:40 pm", "14:20 to 15:30". No space in it breaks
  day(d: Date, o?: { weekday?: boolean; year?: boolean }): string        // "17 January", "17 January 2027" ("January 17", "January 17, 2027" in US English), "Thursday, 14 January"
  relative(d: Date, now: Date): string                                   // "today", "tomorrow", "yesterday", "on Monday" (the next six days), "on 17 January"
  countdown(d: Date, now: Date): string | null                           // "in 52 min", "in 1 h 20 min", whole minutes; null from 24 hours on, and once it has started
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
  lunar: string | null                                  // "30 tháng 11", only with the lunar setting on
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
- **A day's words never change while it runs**: not on a reload, in another tab, after adding a person or after rating a day. Only window states, `next`, `foot` and countdowns move. So
  `tuneFor(day)` counts only check-ins that were saved before the day before it began: what "Tomorrow" says in the evening is what the leaf says in the morning.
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
  "An ordinary hour until 3 pm", "An ordinary day from here", "An ordinary evening from here"; null outside the waking hours.
- **`tomorrowOf`**: `sub` "Steady day. Best 10:20 to 10:50 am"; `line` is one of the `TOMORROW` lines.
- **`whyDay`**: `compared` "Stronger than 48 of the 60 days around it" or "Quieter than 41 of the 60 days around it"; `place` 0 to 100 on that strip; `around` the 61 days it was compared with, level 0 to 100;
  `day` up to three helpful and two unhelpful points, each with one sentence, biggest first; `hours` one reason per window.
- **`lunarDay`** (setting on, else null): "30 tháng 11, ngày Bính Tuất" and the almanac's good hours, today only those still to come ("3 to 5 pm", "giờ Thân").
- **No birthday** (`basis: 'none'`): `OPENERS.steady` plus a `lean` move of the weekday's ruler; `do` and `skip` from the Moon's phase and the weekday; no score, kind, curve or windows, and no pretence.

**`src/reading/plan.ts`**

```ts
export interface Mark { id: string; kind: 'meeting' | 'birthday' | 'follow-up' | 'date'; text: string; personId: string | null }      // "One to one with Dana, 3 pm", "Dana's birthday". A meeting mark's id is the meeting's. Readings carry ids, the screens know the addresses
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
  lunar holidays with the lunar setting on (`HOLIDAYS`, never the plain 1st and 15th), a change of season only in `astro` mode. An eclipse replaces the new or full moon of that day; faint ones (penumbral) are left out, here and in the year. `sky` is the small everyday name ("Full moon").
  The second moon of the same kind, or eclipse, in one month has its date in the title. The user's own dates are never left out as repeats.
- **Year**: `line` from `YEAR`, with the month names of the strongest opening cycle that ends this year and the strongest testing one that starts after it. At most seven cycles by weight, no title twice, running ones by end, coming ones by start; a
  cycle that is over is left out, and `line` never names one that is not among the rows. `eclipses` are turning points. `when`: "Until 14 March, strongest around 2 February", "From May, strongest around 9 June" (with the year when it is another one). `weeks`: the mean of seven days, smoothed over five weeks.
- **Life**: seven-year chapters by age from `CHAPTERS`; the last two milestones behind, any that is running, the next four, one row ahead for each kind; a kind that comes a second time ends in ", again". `when`: "2020, when you were 29", "Until March 2028", "2031, when you are 41".
- **`datePicks`**: always three different days when the range has room, strongest first. Title "Thursday, 14 January", sub "Strong day, best 3 to 4 pm", text at most two reasons from `WHY_DAY` and `WHY_DATE` joined with a full stop, or with
  ", though" when the second one speaks against it. No two picks with the same text; when two days have the very same reasons, the later one says its date and its kind of day. With a person whose birthday is not known, or a personId that no longer exists, the picks stand on the user alone and never mention them.
- **`datesAhead`**: birthdays and dates to remember, nearest first. `sub`: "Tomorrow", "On Monday", "17 January, 10 tháng 12" for lunar dates.

**`src/reading/recap.ts`** (what really happened: here GURU proves itself or admits that it does not)

```ts
export function record(data: AppData, now: Date): { days: { date: string; numeral: number; weekday: string; rating: PulseRating | null; label: string }[]; rated: number; line: string; learned: string | null }
export interface RecapLine { id: string; text: string; kind: HourKind | null; personId: string | null; holds: boolean }
export function recap(data: AppData, now: Date): { lines: RecapLine[]; need: string | null }
export function askCheckIn(data: AppData, now: Date): { date: string; when: 'today' | 'yesterday'; said: Quality } | null
export function reviewState(data: AppData, now: Date): { open: boolean; from: string; last: { text: string; when: string } | null; facts: { id: 'meetings' | 'goal' | 'days'; text: string }[] }
```

- `record`: the last 14 days before today. `line`: "GURU matched 9 of your last 12 days." with Spot on 1 and Partly half, rounded down; under five rated days "Rate 3 more days and GURU starts to adjust to you." (one: "Rate 1 more day …"); those five count over all time.
  Nothing rated in the 14 days: "No ratings in the last two weeks. Rate today and GURU keeps learning." One day rated: "GURU matched the one day you rated in the last two weeks." ("partly matched", "missed").
  `learned`: "Your answers taught GURU that friendly days count more for you, and serious ones less." from `learned()` and the `LEARNED` words; null until the weights have moved.
- `recap` counts only what GURU said at the time (`Pulse.said`, `Meeting.said`), never a value worked out afterwards, over the last 60 days. Lines: meetings that went well by kind of hour, days that matched by kind of day, the person your
  meetings go best with (work and private apart). Each needs at least five cases, gives the counts ("4 of your 5 good meetings were in a best or good hour."), never a percentage under 20 cases, never a claim of cause. "Meetings with Dana mostly go well. 4 of 5 did." only when more than half did.
  When the hour made no difference it says so: "Careful hours went as well as the others for you. You don't need to plan around them." (`holds: false`). Under five cases `need`: "After 5 meetings with an answer, GURU can show what works for you. 3 to go."
- `askCheckIn`: today after 5 pm when it is not rated, yesterday before noon when it is not; null without a birthday. `said` is what the leaf said and is saved with the answer.
- `reviewState`: `open` on the last day of the week and the first one of the next, until a weekly review is saved. On the first day of a week it still talks about the week before. `from` is the first day of the week it talks about, and
  `last` is what they wrote for this week, or the first thing they did write when that is empty. `facts`, at most three, come from that week only: "3 meetings, 2 went well" (only "3 meetings" when none has a good answer), "Walk after lunch, 2 of 3 times", "GURU matched 5 of 7 days".

**`src/reading/people.ts`**

```ts
export interface PersonRow extends Face { sub: string; live: string; need: 'meeting' | 'follow-up' | 'birthday' | 'cold' | null; rank: number; lens: 'work' | 'personal' }
export interface FollowRow { id: string; text: string; due: string | null; late: boolean }                       // "Was due on Tuesday", "Due on Sunday"
export interface MeetingRow { id: string; title: string; when: string; time: string; with: string | null; faces: Face[]; start: Date; end: Date; state: State }      // "Today, 3 to 3:30 pm", "3 to 3:30 pm" under a heading that names the day, "Minh and Priya"
export interface TraitRow { id: string; title: string; text: string; term?: string }                            // "Asking for something", "Give Dana the number first and the reason second."
export interface FactRow { id: string; title: string; sub: string; tier: Tier; tag: 'Confirmed' | 'Best guess' | 'Not known' }
export interface PersonReading extends Face {
  lens: 'work' | 'personal'; numeral: number | null; sub: string; born: string | null        // "Your boss, Head of Product at Northwind", "Born 8 January 1979"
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
export function nextUp(data: AppData, now: Date): Prep | null                                                    // the first meeting of today or tomorrow that is not over and has no answer yet
export function prepFor(data: AppData, meetingId: string, now: Date): Prep | null
export function toDebrief(data: AppData, now: Date): MeetingRow | null                                           // the latest one that ended in the last 24 hours without an answer
export function someoneToReach(data: AppData, now: Date): Reach | null
export function reachFor(data: AppData, personId: string, now: Date): Reach | null                               // the same sheet, opened from a person's page
// src/reading/todo.ts: a thing to do in the same words in every list
export interface ToDoRow { id: string; personId: string | null; text: string; sub: string | null; done: boolean; late: boolean }      // "Dana, since 5 January", "Tomorrow at 10 am", "No day", "Done today"
export function toDo(data: AppData, now: Date): { rows: ToDoRow[]; more: number }        // Today: the first five open ones and every one ticked today, each in its place
export function dueOn(data: AppData, date: string, now: Date): ToDoRow[]                 // the page of another day
export function mine(data: AppData, now: Date)                                           // the sheet `mine`: open ones, the last 20 done ones
export function toDoRow(item: FollowUp, person: Person | null, now: Date, f: Format, o?: { onToday?: boolean }): ToDoRow              // onToday: no word "today", and a ticked row keeps its words
```

- Work people (`boss`, `coworker`, `report`, `co-founder`, `client`, `investor`) never get romance wording, a closeness score or a couple view.
- `peopleRows`: a meeting today, an overdue or due follow-up, a birthday within 14 days, a meeting later, a follow-up later, going cold, then the rest; inside a group by date, then by name. `live` is one short fact: "One to one with Dana, 3 pm today",
  "Send the revised dates, was due on Tuesday", "Birthday in 9 days", "35 days since you talked", "You talked yesterday", and for someone with nothing but a name "Add a birthday to see how to work with them".
- What the user wrote beats what a chart says: a `manual` line comes first in `rows` ("You wrote"), follow-ups and the last note come before any trait in prep.
- `rows` by role. Work: asking, giving bad news, when they go quiet; then what they care about, disagreeing, thanking. Personal: asking, disagreeing, what they care about; then when they go quiet, thanking, bad news.
- `signs` and `facts` say only what is certain. No birthday: no sign lines at all. Day and month only: the Sun sign only when it is the same for that date in every year from 1900 to 2100. No birth time: no Rising, and the Moon only when it kept its sign all day.
  `missing` is one sentence: what is not known and what adding it gives.
- **A person with only a day and month** keeps birthday reminders, notes, follow-ups and contact, and a blank leaf with the day number. No year, weekday, Moon, Rising, pair reading or shared times.
- `shared`: work people in work hours on workdays; others on workday evenings (18 to 21) and days off (9 to 21), asked separately and put together. Without fixed work days Monday to Friday stand in for them with people from work, here and in "Find a good day". Never in the past, never at night where they live: their own clock, hours and weekdays count too.
  The text is in the user's time. More than six days away it has the date: "Thursday, 14 January, 7:20 to 8:20 pm".
- `prepFor`: four or five openers that can be said out loud, the first one fits the title (a review, a budget, an interview, a coffee, a contract), the element of their Sun picks the rest, a neutral mix when it is not known. With several people one block each, the most
  senior first, no line twice in a block; with nobody known one block with `face: null` from the user's own day. The time of the meeting is fixed, so no text says to move it. `goal` is what the user wrote.
- `someoneToReach`: one person. A birthday today, then an overdue follow-up, then someone going cold (21, 30 or 90 days by circle). Never someone with a meeting today, someone already written to today, or someone put aside (`quietUntil`).
  `line`: "35 days since you talked." Three messages in the right register, the `birthday` ones only on the day itself.
  **A message never quotes a private note or a follow-up.** `line` and `note` may, because only the user reads them.
- `pair` says nothing about a first meeting with family, or with somebody the user has met.

**`src/reading/self.ts`** and **`src/reading/charts.ts`** (the second one is loaded only when a chart is opened; it brings `eastern.ts`)

```ts
export interface SelfReading { key: DayKey; numeral: number; born: string; line: string | null; rows: { id: 'sun' | 'moon' | 'rising'; title: string; text: string; source: string }[]; missing: string | null }
export function selfReading(data: AppData): SelfReading | null                                                   // "What drives you" / … / "Sun in Pisces"; null without a birthday

export interface ChartRow { id: string; title: string; text: string; source: string }                           // what it is about, what it says, where that comes from
export interface WesternView { points: { id: string; lon: number; sign: SignName; mine: boolean }[]; rising: number | null; top: number | null; houses: number[] | null; links: { a: string; b: string; side: 'easy' | 'hard' }[]; rows: ChartRow[]; slow: { note: string; rows: ChartRow[] } }
export interface TuviView { palaces: { branch: number; title: string; name: string; stars: string[]; own: boolean; later: boolean }[]; animal: string; year: string; when: string; cuc: string; rows: ChartRow[] }
export interface BaziView { pillars: { id: 'year' | 'month' | 'day' | 'hour'; title: string; stem: string; element: string; branch: string; animal: string; mine: boolean }[]; units: { element: string; count: number }[]; text: string; missing: string | null }
export function westernView(data: AppData): WesternView | null
export function tuviView(data: AppData): TuviView | null                                                         // null without a birth time
export function baziView(data: AppData): BaziView | null                                                         // three pillars without one
export function placeViews(data: AppData, extra?: Place): ChartRow[]                                             // one they try, the birth city, where they are now
```

- `selfReading`: the lines of `SIGN`. `line` is one sentence about the Sun for the first leaf ("You notice moods that others miss."), null while the Sun is not certain. Without a birth time no Rising row, the Moon row only when it is certain, and `missing` says "Add your birth time to see how people meet you."
- **Every row of a chart has one shape** (`ChartRow`). Western: title "What drives you", one line that belongs to this planet in this sign, source "Sun in Pisces, 11th house: friends and groups" (without a birth time only "Sun in Pisces"). `rows` are Sun, Moon, Rising, Mercury, Venus, Mars, Jupiter, Saturn
  and Midheaven in this order; `slow` are Uranus, Neptune and Pluto, which everybody of one age shares, with a `note` that says so. `links` join two planets that stand apart, never two slow ones. Tử Vi: source "Mệnh: Liêm Trinh, Tham Lang", and `title` is the short plain name of the square (You, Parents, Inner peace, Home, Career, Friends, Travel,
  Health, Money, Children, Partner, Siblings), `name` the Vietnamese one, `stars` the main ones by name, and a row's text says what they mean there.

## 6. Screens

The prototype has every screen with its words, its order and its states. A name in brackets is the screen's name there: (`week`) is `index.html?s=week`, (`week:open`) is `?s=week&v=open`. This section says where the
content comes from and what happens. Words that never change come from the drawing, word for word. Everything that depends on data comes finished from `src/reading/*`; a screen never joins, counts or formats such text.

Every screen has one job that can be done in under a minute. No birthday, no place, no birth time, no meeting, no person, the first day and offline all have a designed look and one clear next step.
Never an empty box, "null", or a switched-off feature without a reason.

The user's own words (notes, follow-ups, "You wrote", meeting titles, goals, a job title, a company, a city) are always shown exactly as typed. And a private note or follow-up never goes into a message that will be sent to that person.

### 6.1 Shell

**What is shown, in this order.** Saved data that cannot be read (`unread`) or comes from a newer GURU (`newer`): the recovery page. The invite is not accepted yet: the gate (`gate`), on an iPhone or iPad in the browser
`gatehome` first, and inside another app `gateapp` first. Welcome is not finished and not left with "Look around first": Welcome. Then the screens. An error boundary stands around each screen, each sheet and the whole app (`broke`): "Reload", "Go to Today", "Save a backup", and a
short report to copy. A screen that breaks leaves the tabs standing, because the other screens still work. When a file cannot be loaded after an update, only the part that needs it says "Reload to continue", never a white page. A file that failed in the background is tried again when it is needed.

**The grey pages** (`src/shell/Halt.tsx`: grey paper, the word GURU, one sentence on what happened, one on what is safe, then what to do). `unread`: the file first, then a backup or a fresh start; "Start fresh" asks nothing because the old text stays under its own key. `newer`: mostly an old tab beside an updated one, so "Reload" first fetches the newest version, then reloads; when there is none it says so. `broke` has two forms: a whole page when the gate, Welcome or the app itself broke, and inside the frame, with the tabs, when one screen broke.

**The report** (`src/lib/report.ts`, `reportText(where, error?)`, `copyReport(where, error?)`). Version, screen or sheet, browser, storage, and where in the code it happened. No names, dates, notes or ids: the words of an error are left out unless they have a known, harmless form. The crash page shows it before it is copied; Me offers it under "About GURU".

**Addresses** (`src/router.ts`), all in the hash:

| Address | Screen |
|---|---|
| `#/today`, `#/today/2027-01-08` | Today. Without a date it follows midnight, with one it keeps it |
| `#/plan/week`, `/month`, `/year`, `/life`, with an optional place in time: `#/plan/week/2027-01-14`, `#/plan/month/2027-02`, `#/plan/year/2028` | Plan. Stepping through time replaces the history entry |
| `#/people`, `#/people/<id>` | People |
| `#/ask`, `?about=<personId>` (the old `#/chat` too) | Ask |
| `#/me` | Me |
| `#/welcome/1` to `/6`, `#/welcome/find`, with `?edit` to change one's own birth data (the old `#/signin` too) | Welcome |

An impossible date leads to today, an unknown person to People, an unknown address to Today. `?invite=` opens the gate without typing and is taken out of the address at once.

Plan and People lead back to where you were in them, as long as the app stays open. Today always leads to today. Pressing the tab you are on leads to its start and to the top. A page opened by a link starts at its top; Back, Forward and the tabs bring back the place where you were, and `replace` moves nothing. A screen stays mounted while only its address changes and gets the new `route`.

```ts
type Route = { name: 'today'; date: string | null } | { name: 'plan'; span: 'week'|'month'|'year'|'life'; at: string | null } | { name: 'people'; id: string | null }
           | { name: 'ask'; about: string | null } | { name: 'me' } | { name: 'welcome'; step: 1|2|3|4|5|6|'find'; edit: boolean }
parseHash(hash): Route     hrefOf(route): string     goTo(route, { replace? })     useRoute(): Route
```

**Maps.** `src/shell/screens.ts` and `src/shell/sheets.ts` load every screen and every sheet from one lazy line each. The current screen starts loading before the first render, the others when the browser is idle, so a tap is instant.
The list of sheets with their files and owners is at the end of this section. Every screen gets its own part of the route: `type ScreenProps<N> = { route: Extract<Route, { name: N }> }`. Every sheet gets `SheetProps`: `{ id, values, close }`.

**The clock** (`src/lib/now.ts`). One shared clock: `useNow()` reads the real time on the minute while the page is visible, and at once on `focus`, `pageshow` and when the page becomes visible. Never a stored clock that is counted up.
Countdowns are whole minutes. Before anything time-sensitive happens (adding a window, saving a check-in) the time is read again with `readNow()`. Nothing repeats more often than once a minute; a one-off delay, like hiding a toast, is fine.

**Ink and theme** (`src/lib/theme.ts`). Light, dark or like the device; nothing stored means like the device. `useInk(day, { top: 'ink' | 'paper' })`: the shell sets today's ink, a screen that needs another one calls it, and when that screen goes the
shell's comes back.

**Sheets** (`src/lib/sheet.ts`). `openSheet(name, id?, values?)` puts the sheet into the address (`?sheet=prep:m1&…`), so a reload shows it again. Opening pushes one history entry; opening one sheet from another replaces it. There is one way to close:
Esc, the cross, dragging down, a tap outside and Android's back button all end there, and calling it twice is harmless. If the app opened the sheet it goes back one step; if the page was opened with the sheet in the address it replaces the address, so closing
never leaves the app. Behind an open sheet the shell is `inert`, and the focus comes back to where it was. A form keeps what was typed as a draft (7.3); opened again it says "You started this earlier." with "Start over".

**A second tap** (`src/lib/secondTap.ts`). Many people tap twice. When the first tap takes away what was tapped or puts something over it (a sheet closes or opens, a step changes), a second tap in the same place within 0.4 seconds does nothing. Without this rule a double tap on "Save" would open the tab behind the sheet. A control that is still there, like the arrows that step through days and weeks, takes every tap.

**The keyboard** (`src/lib/keyboard.ts`, from `visualViewport`). While it is open `<html>` carries `data-kb`, `--kb` (how much of the bottom it covers) and `--see` (the height that is left). Sheets, the message field and the button of a step page stand on
it, and the tabs step aside on a phone. No `interactive-widget` in the viewport tag. `&kb=310` shows it in the prototype.

**Saving.** "Saved" appears only after `ok: true`. `tell(result, words)` (`src/lib/tell.ts`) is the one way to say what a change did: the words as a toast, with "Undo" where the result has one, or the sentence why it failed, when the banner does not say it already. It returns `result.ok`. When a write fails, the banner (`nosave`) names the cause ("This phone is out of space." or "Your browser doesn't let GURU save here. A private window does that.") and offers "Save a backup" until a write works again. `saveBackupAndSay()` (`src/lib/backup.ts`) is what every "Save a backup" button calls: it hands out the file and says where it went ("Your backup is in your downloads.", "Nothing was saved."); `changesSince(data)` gives "11 changes since then." `saveFile(name, content, type)` (`src/lib/file.ts`, text or a Blob) is the one way to hand out any other file: the phone's share sheet where it takes files, else a download, also when sharing fails. In GURU on an iPhone's home screen it never downloads, because that opens a page without a way back ([WebKit 290847](https://bugs.webkit.org/show_bug.cgi?id=290847)). Both say `shared`, `downloaded`, `cancelled` or `failed`.

**Space.** GURU keeps what it replaces (`src/state/copies.ts`): the text of an imported file, what stood here before a restore, and a text it had to repair or could not read. When a write fails because the browser is full, the store gives those copies back, imported files first, then the oldest, and tries once more; only then the banner comes. A text that could not be read is given back only after it was saved as a file. Me lists the copies, to save or delete them.

**Choosing a file.** `fileTypes(types)` (`src/lib/file.ts`) is what every file field asks for. Phones go by the type they recorded for a file, not by its name, and grey out the rest, a real backup too ([an iPad app](https://github.com/amaze-labs/IPMaze/commit/db76ca1bed5995c0bdfa159c58bc1c2de748d60c), [an Android app](https://github.com/SimonSchubert/Kai/pull/589)). So an iPhone also gets the type every file has, Android gets no list at all, and a computer gets the plain list. Whoever reads the file says in plain words when it is the wrong one.

**Toasts.** One at a time: 8 seconds with Undo, 4 without, and not while the pointer or the focus is on it. Deleting never asks first and always offers Undo; only "Delete everything" asks.

**Updates.** A new version waits behind a toast (`update`) that stays until it is closed and comes back at the next start. Only the tab where "Reload" was pressed reloads; the others save their drafts and keep their toast. That another tab has switched over is known from `controllerchange`; from then on "Reload" in every other tab is a plain reload. GURU looks for a new version when it starts, and on the shared clock while it is visible when the last look is more than an hour ago, never with a timer of its own.

**The device word** (`src/lib/device.ts`). `deviceWord()` gives phone, tablet or computer for every sentence that says "this phone". `isIos()`, `isStandalone()`. `browserWord()` says "Safari" in Safari and "This browser" in Chrome, Edge and Firefox on an iPhone. `insideApp()` says whether GURU was opened in the small browser of another app (Instagram, Messenger, Zalo …): `'open'` when a link can lead out of it, `'closed'` when none can (Instagram, Threads, Facebook and Messenger on an iPhone), null otherwise and always when GURU was opened from the home screen. `keepNote()` is the warning below with its title, or null where nothing is deleted.

**The home screen.** On an iPhone this decides whether the data survives. Safari deletes what a website saved after seven days of use without a visit to it, and web apps on the home screen are exempt
([WebKit](https://webkit.org/tracking-prevention/)). The two do not share their data: only cookies are copied when somebody adds the app ([Safari 17.2](https://webkit.org/blog/14787/webkit-features-in-safari-17-2/)). Since iOS 26 every site
that is added opens as an app ([Safari 26](https://webkit.org/blog/17333/)). `navigator.storage.persist()` is granted by rules like being opened from the home screen ([WebKit](https://webkit.org/blog/14403/updates-to-storage-policy/)). Safari on a Mac deletes in the same way
([WebKit](https://webkit.org/blog/10218/full-third-party-cookie-blocking-and-more/)); GURU in the Dock is an app of its own with its own data ([Apple](https://support.apple.com/en-us/104996)). So:

- An iPhone or iPad in the browser sees `gatehome` before anything is typed. "Go on in Safari" leads to the normal gate.
- **Inside another app** (an invite is often a link in a chat) GURU cannot go to the home screen, and what is saved there is not found from the real browser. `gateapp` comes first: one button "Open in Safari" / "Open in my browser" where a link can lead out (`x-safari-https://…` on an iPhone, an `intent://` link without a package on Android), with the way over the menu folded below; where no link can, the menu steps and the address with "Copy" ([what works, December 2026](https://dev.to/denis_zaiarnyi_f0b120d959/getting-users-out-of-instagram-telegram-and-viber-in-app-browsers-what-actually-works-in-2026-3140)). The invite stays in the address there, so the other browser gets it. "Go on here" leads to the normal gate; after that `keepNote()` warns there too and "Show me how" shows the same steps.
- Who goes on in the browser, or uses Safari on a Mac, finds the warning (`keepNote()`) on top of "Your data" in Me (`me:safari`), and from the second day on also on Today. "Show me how" opens the `install` sheet: save a backup, add to the home screen or the Dock, open it there, restore.
- GURU on the home screen starts empty. The invite code goes along in a cookie (`src/lib/handover.ts`), because cookies are the one thing that is copied, once, at the moment of adding ([test on an iPhone](https://openpwa.net/lab/behaviour/storage-isolation-and-cookie-copy/)): written while `gatehome` or the `install` sheet stands there, read by a GURU opened from the home screen, then deleted. It is not certain on every device, so the words say "It may ask for your invite code once.", and the code (`beta.code`) still stands there with "Copy". When it is not known: "You need your invite code once. It stands in your invitation." Nothing but the code ever goes into a cookie: cookies travel to the web server.
- Everywhere else the `install` sheet has the steps for that device, or one button where the browser offers its own prompt.
- The manifest locks no orientation: a tablet in its stand and a phone that is held sideways show GURU as they are held.

**Languages.** The page says `translate="no"`, so no browser translates it. A page translator changes the text under React, which then leaves one person's sentences on the next person's page ([React 11538](https://github.com/react/react/issues/11538)), and it sends private notes to its own server. GURU in Vietnamese would be a language of its own, written like the English one.

**The one note on Today** (`src/shell/HomeNote.tsx`, first in the view; which one is decided by a pure function in `src/shell/notes.ts`). Never two at once; the first that applies:

| When | Note | Buttons |
|---|---|---|
| iPhone or iPad in the browser, or Safari on a Mac, from the second day on | `keepNote()`: "Put GURU on your home screen" (Mac: "Put GURU in your Dock") "Safari deletes what is saved here when you stay away for seven days." | "Show me how", "Not now" (two weeks) |
| the 30-day calendar file (7.8) ends within five days | "Your calendar runs out of mornings" "The 30 days you added end on 6 February." | "Add the next 30", "Not now" (until the next file) |
| no backup for 30 days (14 days after the first opening) and at least 10 changes | "Time for a backup" "The last one is from 3 January. 41 changes since then." | "Save a backup", "Not now" (two weeks) |
| the browser can install GURU, from the second day on | `installnote` | "Install", "Not now" (for good; Me keeps the row) |

**Add to calendar** (`src/lib/addTo.ts`, `addTo(item)`). The first time it asks "Google Calendar" or "Apple, Outlook or another" (sheet `calendar-app` with the value `add: '1'`), remembers the answer and goes on. Opened from Me without that value, the sheet only remembers the app. Then the sentences of 7.8, never "Added".

### 6.2 Today (`today, evening, other, blank, lunarday, installnote`)

**The leaf** comes from `dayReading`. The strip says "Today" or the weekday, with arrows and share. Swiping sideways on the leaf and the arrow keys change the day too. The bottom line has "Add to calendar". In `astro` mode the day's name ("Jupiter's day") stands beside the kind of day.

**By day**, in this order:

1. **Next up** (`nextUp`): the countdown, title, people, the kind of hour, one voice line, "Open prep". Further meetings of today as rows. Under a heading that names the day, here and in "Tomorrow" and "That day", a meeting shows only its `time`. Nothing planned: one quiet row "Add a meeting".
2. **How did it go?** (`toDebrief`): three answers. A tap opens the debrief with that answer chosen.
3. **To do today** (`toDo`): open follow-ups and your own reminders that are due today or late, and what was ticked today (it stays, checked, until tomorrow). A row is the check, the text as it was typed, and under it the words of `toDoRow` (`onToday`): the person, the hour, or since when ("Dana, since 5 January"). Today's come first by their hour, then the late ones, the newest first. At most five, then "3 more", which opens `mine`. A tap on the text opens it for editing, "Add a reminder" stands beside the heading.
4. **Do and Skip.**
5. **Hours left today**: windows that run or are still ahead, in time order, then the row "Tomorrow". "Why these" opens the why sheet.
6. **Someone to reach** (`someoneToReach`): one person. "Write to Linh" opens the message sheet, "Not now" puts them aside for a week (`hideUntil`). On Today it never names a person only because a follow-up is late: that stands in To do today.
7. **Goals this week**, 8. **Dates** (`datesAhead`), 9. **Lunar day** (`lunarDay`, only with the setting on).

**In the evening** (no good hour left, and not before 5 pm): "Did today match?" (`askCheckIn`; one tap saves, with `said`; then `record().line` and "Add a note"), How did it go?, To do today, Tomorrow (`tomorrowOf` and the first meeting), Goals, Someone to reach, Do and Skip.

A meeting within the hour is always first. "Did yesterday match?" stands after Next up until noon. Another day says "That day" and "Hours" and has no now: under "That day" stand its meetings, then the reminders that are due on it (`dueOn`). Sections with nothing to say are not there at all. There is no list of past notes: the old inbox became these sections.

- **No birthday** (`blank`): the general leaf, "Add your birthday", and what works already.
- **No place, or a clock that no longer fits the saved city**: one row "Where are you now? Your hours get sharper."
- Once, on the first day: "Touch the curve to read any hour."

**Why** (`why`, from `whyDay`): the sentence that compares, the strip of 61 days, the reasons as bars on one scale ("Helps" solid to the right, "Slows you down" hatched to the left), the reason of each hour, and the sentence "This is a timing tradition, not a
forecast of events. Your check-ins change how much each part counts."

**Share** (`share`, `picture`): a 1080 × 1350 picture, drawn on a canvas in 360 × 450 units after the fonts are loaded. A switch "Show my good hours". No names, no plans, no birthday. `navigator.share` with a file, else a download.

### 6.3 Plan (`week, week:open, month, year, life`)

The title with its arrows comes first in week, month and year, GURU's line below it, so the arrows keep their place while you step.

- **Week** (`weekReading`): the title with its arrows, the line, seven rows; a row opens that day's leaf. In the running week the days that are over shrink into one row of pale cells (`g-was`, a group called "Earlier this week", each cell a link with day, date and kind of day), so today stands first; the line then speaks only of the days that are left, and "See next week" stands under the last row. Every other week, before or after, shows all seven rows. Goals. Then looking back (`reviewState`): while `open`, "Look back on the week" with "Answer now"; on other days a section "You wrote" with the user's own line and when it was (`last`); nothing when there is none.
- **Month** (`monthReading`): the grid, usable with the arrow keys, its legend, and the card of the chosen day (`planDay`; the first chosen one is today) with "Open the day". A mark opens what it stands for: a meeting its prep sheet, the others the person in `personId`. Turning points, "Add a date", goals.
- **Year** (`yearReading`): "Every week of your year. Higher is easier." Solid is Opening, hatched is Testing. Periods that run now are open, coming ones are closed but show their swell. Eclipses when there are any. Goals this year.
- **Life** (`lifeReading`): the ink block with the age and thirteen chapters, the question with "Write an answer" (sheet `chapter`, kept in `profile.chapters` under the chapter's first age), goals for this chapter, the milestones as a road with "You are here".
- **Find a day** (`findday`, from `datePicks`): nine chips, "With whom? You can leave this out.", 2 weeks, a month or 3 months. The best three are there at once; the first one shows "Plan it" (the meeting sheet, filled in) and "Add to calendar", tapping another one opens its buttons.
- **A date to remember** (`adddate`): by the Western or the Vietnamese lunar calendar, with the Western date shown, and whom it belongs to. It comes back every year, lunar ones worked out again each time, leap months handled. Today shows it two weeks before, and it goes into the calendar file. This is what a family with giỗ dates needs and phone calendars do not do.
- **Goals** (`addgoal`): three active per span. One thing to finish, or a habit with 1 to 7 times a week and dots. Archive with Undo. Done ones are folded.
- **Looking back** (`review`): `facts` on top, three short fields, and the third one can become a goal.

### 6.4 People (`people, nobody, person, friend, client, nobirthday`)

- **List** (`peopleRows`): whoever needs you first. Search (`searchPeople`) in names, notes, companies and titles. Chips All, Work, Personal, No birthday. "Import contacts". Empty: `nobody`.
- **Person** (`personReading`), in the drawn order, because people open it on the way into a room: the header with Write, Call and Email (only what exists), Next with the open follow-ups, Today with them, how to work with them (or "You and Linh") with "Go deeper", Notes, What GURU knows, the
  line that says why it stays with work, "I talked to … today", "Ask GURU", Delete. Partner and dating keep the couple view. Without a birthday (`nobirthday`) "How to work with them" shows `signs.missing` and one button, "Add the birthday". A fact that is not known is a row that opens the edit form.
- **Add and edit** (`addperson`): name, role (Boss, Coworker, My team, Client, Investor, Friend, Family, Partner, Dating, Other), birthday (the year may stay empty), and how you know it; the rule check in `verify.ts` stays as one line under the birthday. Under "More": birth time and city, company, title,
  phone, email, pronouns (asked, never guessed), where they live, and "Stay in touch" every 3 weeks, month or 3 months.
- **Import contacts**: from a `.vcf` file, or with the phone's own picker where the browser has one (it gives names, phones and emails, never birthdays). A checklist with roles. Nothing is saved before "Add 4 people".
- **Reach** (`reach`): an editable message in the voice face, "Try another", Copy, Text, Email or another app, and "I sent it".

Only three things count as contact: a meeting that took place, "I sent it", and "I talked to … today". Writing a note or copying a message does not.

### 6.5 Meetings (`prep, prep2, debrief, addmeeting, importcal`)

- **Add and edit** (`addmeeting`): one typed line, "Budget review with Minh tomorrow 2:30pm for 30 min", read by our own small grammar (`src/engine/sentence/`, English and Vietnamese, lazy); names match people. Every typed word ends up in the title, a person, the place or the time, none disappears. Words without an hour get a fitting one ("dinner" is an evening hour). What was understood stands below as rows that can be changed, then the curve of that day with the slot outlined and what kind of hour it is. While the time is still open it may suggest a better one ("Move to 3 pm"), the same one that Ask names beside that hour.
- **Prep** (`prepFor`): the time, the hour and how to use it (the time is fixed, so it never says to move the meeting), people as chips when there are several, "What do you want from this?" (saved with the meeting), "Say this first" with "Try another", Do and Skip, last time with them (follow-ups, then the last note), and "Put it in my calendar".
  A meeting that came from a calendar has no such row. Only with a connected server is it a switch, "Remind me 30 minutes before". While the meeting runs, a quick note on top. After its end, "How did it go?" on top, never before the start, never with an answer already chosen.
- **Debrief** (`debrief`): the answer, a note, one next step with a date from chips. Saved for everyone who was there, in one step.
- **Import a calendar** (`importcal`): New, Changed, You both changed it, Cancelled, Check the time, Left out (with the reason). "Save 3 meetings". Rules in 7.6.

### 6.6 Ask (`asknew, ask, asklost, writing`)

The fastest way to what GURU knows, and to writing something down in your own words. GURU answers in the voice face straight on the canvas, the user's words stand in ink bubbles. It is a guide with clear abilities, never a pretend chatbot. The line on top is honest: "Works offline. Ask about days, hours and people, or tell me what to write down." With an AI key: "Answers come from Gemini. Your notes go with the question."

An answer is there at once: one to three sentences that answer exactly what was asked, a card where it helps, and up to three next questions as chips. "More" beside the title opens `ask-more`, also before the first question.

**How a question becomes an answer** (`src/ask/`, plain functions without the screen; `docs/leaf/ASK.md` holds every rule, `tests/unit/ask/talks/` the exact words):

1. `understand(text, context)` turns the line into an `Understood`: one of the intents in `src/ask/types.ts`, the people, the time, the purpose, the user's own words. Days, hours and people are read by the same grammar as a typed meeting (`readWhen` and `readPeople` in `src/engine/sentence/`). It works with tables of words and shapes, nothing is written for a single question. Danger is looked for before everything else, also inside a note.
2. `answer(understood, data, now, zone)` gives a `Reply`. Every intent has exactly one place, in `src/ask/answers/{days,people,write,memory,talk}.ts`. Answers use the same readings as the screens, so the two never disagree.
3. `src/ask/chat.ts` keeps the conversation and does what a reply asks for (`act`): save the open draft, drop it, or put a new one in its place.

An answer keeps what was understood as its `topic`. So "and Monday?", "why?", "another one", "the second one" and "add it" work after a reload and the next morning too. `topicOf` checks every field, because a restored backup can hold anything.

**Cards** keep what GURU said (a kind of hour, a level, a sentence) as it was said, so a card never contradicts the text beside it. The user's own records are looked up by their id when the card is drawn; a card whose record is gone is left out. Links lead to places of the app, or to `tel:`, `sms:`, `mailto:` and `https:`, nothing else is opened. A sheet that opens from a card gets the card's place in the conversation (`card`, 6.11), never the words.

- **What it answers offline**: a day, a week, a month, the year, this chapter of life; the best time for something, alone or with somebody; whether a time is good; what is planned and when you are free; when Tết, the full moon or a giỗ is, and a date in the other calendar; how a person takes things, how the two of you fit, getting ready for a meeting, what is open with somebody, birthdays, whom to write to; how often you met somebody, what GURU knows, what has worked, goals, the charts; how GURU works.
- **What it writes down**: a note, a reminder, a meeting, a goal, a date or a birthday from one sentence ("Note on Linh: moving in January", "Remind me to call the bank on Friday at 9"). It becomes a card that is saved only with "Save". "Change" opens the sheet with the same words. Once saved, the card is a quiet row that leads to where it stands, and Undo opens the card again. A date inside a note offers the switch "Show it again on 28 January", which saves a reminder for that day together with the note. A note or a reminder that names nobody is the user's own (6.9).
- **Words for a message** ("How do I tell Dana I need more time?"): no, later, being late, sorry, thanks, bad news, asking, congratulations, a hard time, a check-in, a birthday; one version for work and one for friends, each also short or soft. Never a private note inside, and nothing GURU does not know.
- "When should I ask Dana?" with a meeting already planned in a best or good hour names that meeting first. "Prep me for my next meeting with X" finds X's meeting. "Add the first one to my calendar" adds it.
- **From a person's page** (`#/ask?about=<id>`) the four starters are about that person, and "she" or "them" mean that person in the first question. After it the address is `#/ask` again, so Back still leads to the person.
- The first visit has four starters from the user's own day that also work without a birthday and without people. Every starter, chip and example is a question GURU understands; a test proves it.
- A question it does not know: one honest sentence and three chips that work. Never the same menu twice in a row.
- **The conversation** keeps its newest 300 messages and draws the newest 30; "Show earlier messages" adds 30 more. Where a new day begins, a quiet line names it ("Yesterday", "Monday, 4 January"), because an answer means its own day when it says "today". The page opens at the newest question, and a new one goes to the top as far as the page allows.
- **The line you write on** grows with its text up to five lines and takes 1,000 characters. Enter sends, Shift and Enter begin a new line, and what was typed stays there until it was sent, also on another tab or after a reload.
- The chips stand only under the newest answer and are gone once the next question is asked. Cards that are rows stand together in one box, a draft and a wording have one each.
- Somebody to write to: one person gets the button "Write to Linh" under the row, several get a small button each. A wording has "Change or send" (the `reach` sheet with these words; without a person the phone's own share sheet) and "Copy".
- It says plainly what it does not do: the law, taxes, what to buy, luck, the weather, the news, what somebody else thinks or will do, and how to hurt somebody.
- **Danger.** Somebody in danger, or thinking of hurting themselves, gets one calm fixed answer that leads to a person, with buttons that call or write to one nearby: 988 and 911 in the United States and Canada, elsewhere Find A Helpline and the local emergency number. Two more cases have their own answer: somebody else is in danger, and somebody is being hurt at home (with the way to clear this conversation). No chips, no reading, never an AI text. A question about a symptom, an illness or a medicine leads to a doctor or a pharmacist the same way. Both are decided before an AI service is asked.
- With an AI key the text comes from the provider, the cards still come from GURU, and `guardText` stays. "GURU is writing" with "Stop" (`writing`) exists only then. Writing something down, questions about how GURU works, danger and health never go to the provider.
- The names of the AI models stand in one list in `src/services/aiProvider.ts`, best first. When a key is saved in the `ai` sheet, GURU asks them one after the other and keeps the first that answers with this key; when that one is switched off some day, it does so again by itself. With a free Google key the sheet says that Google may use what is sent to improve its products.

### 6.7 Welcome (`gateapp, gateapp:open, gateapp:android, gatehome, gatehome:code, gate, w1, w1:blank, w2, find, found, payoff, w4, w5, w6, w6:browser, w6:push, w6:done, lunarborn, papers`)

As drawn: the gate, then six steps with Back. Safari passes an invite on to the home screen only as a cookie, and not for certain, so `gatehome` also shows the code of an invite link with "Copy" (`gatehome:code`). GURU opened inside another app shows `gateapp` first (6.1). Every step but the first can be skipped. The step and everything typed survive a reload (a draft).

1. **Name and birthday.** The grey leaf takes the ink of that weekday as soon as the date is valid. "I only know the lunar date" opens a converter that fills the date. "My papers show another date" appears with a valid date; that one is kept in `profile.paperBirthDate` and shown in Me, the real one is used. Here also "Restore a backup" and "Look around first", which leads to Today without a birthday.
2. **Time and place.** Yes, Roughly (a part of the day) or No idea. For births in Vietnam from 1960 to 1975 the note about the clock, in plain words. Roughly and No idea offer "Find my time" (6.8) or the birthday alone. Finding needs the date and the place, so without a place it asks for that first.
3. **What GURU sees** (`selfReading`, `dayReading`): the leaf of the day you were born says `line`. Under it today with your next good time, then what drives you, what calms you and how people meet you.
4. **Where you are now, your waking hours and your workdays.** Cities are suggested from the device's time zone, never filled in by themselves.
5. **The first person**, or sample people, or later.
6. **A note every morning**, by what this device can do (7.9): the calendar file, the browser's own note, or a real message from a connected server. Only the calendar file has an hour, so only there the step asks for one. When the calendar file is out the page stays and says how it gets into the calendar (`w6:done`).

The button of step 5 or 6 also asks the browser to keep the data (`keepStorage`). Then Today, with the tear. Me opens the same steps with `?edit`, and "Save" leads back there.

### 6.8 Find my time (`find, found`; `src/engine/discovery.ts`, `src/content/discovery.ts`)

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
Result: "You were most likely born between 7:10 and 8:50 am.", the next best guess, and "How sure is this?" in plain words. Two buttons: "Use this time" (saves the middle time as Best guess together with the span) and "Use my birthday only". It can be opened again from Me.
Every question shows how many there are at most, what is left so far as a strip of 24 hours, and "Stop here, use my birthday only".
Content: 12 signs × 3 Rising questions (first impression, how you enter a room, what people get wrong about you), 12 × 2 Moon questions.

### 6.9 Me (`me, me:push, me:safari, calout` and its versions `open, again, done, ios, doneios, google, donegoogle, computer`)

1. A compact header: the small leaf of the day you were born, your name, date, time and city, Edit. Without a birthday a blank leaf and "Add your birthday", which leads to the first step of Welcome.
2. **Is GURU right about you?** (`record`): the line, the last 14 days as circles under short weekday names with a legend, and what changed because of your answers. A tap on a day opens `rate`. Under it **What has worked** (`recap`), or one sentence that says what is still missing.
3. **Your chart** (`selfReading`): three rows in plain words, each with its source in small text, and "Show the chart". The sheet (`chart`, `tuvi`, `tuvi0`, `bazi`, `places`) has four tabs: Western, Tử Vi, BaZi, Places (the chart as it would look in another city). The three slow planets are folded under "Three you share with people your age". In `astro` mode the wheel stands in the section itself. The wheel is drawn at its real width, from 280 to 448 px, so its letters keep their size: names 13 px, 12 below 320. A tap on a Tử Vi square leads to its text. Where the sheet is narrower than 17rem (large text) the twelve squares become a list and the pillars stand two by two.
4. **Mornings and calendar**: only what this device can do (7.9), the 30-day calendar file (`calout`, 7.8), which calendar "Add to calendar" uses, and importing a calendar.
5. **What you wrote down**: "Your notes and reminders" ("2 to do, 3 notes", "2 to do", "3 notes" or "Nothing here yet"), which opens `mine`, and "Dates to remember".
6. **Settings**: first, while GURU is not installed and nothing warns below, "Put GURU on your home screen" "It opens like an app" (on a computer "Install GURU on this computer"), which opens the `install` sheet; then where you are now, hours you are up, work, light or dark, clock, the Vietnamese lunar calendar, astrology terms.
7. **Your data**: "Save a backup", restore (`restore`), the last backup and the changes since, sample people, "Delete everything" (`delall`). Where the browser deletes (`keepNote()`) the home-screen note comes first. Older data that GURU kept (6.1, Space) has a row each, to save or delete it.
8. Folded: **Advanced** (AI answers, your own server with email sign-in, its morning note and its calendar link) and **About GURU** (version, what GURU is and is not, privacy in three sentences, credits: the fonts, GeoNames, celestine, and a report to copy when something is wrong).

A row that opens something has a chevron, a yes-or-no row has a switch.

### 6.10 Small sheets that are not drawn

Made from the parts, in the style of the drawn ones, with one job each: where you are now, hours you are up, work days and hours, look, clock, which calendar app, AI answers, your own server, all dates to remember, rating a day, a chapter's answer, what else Ask can do.

**Everything that is still to do is called a "reminder" on the screen**, also when it is about a person. `follow-up` is only its name in the code (`FollowUp`, the sheet `follow-up`, the kind of a calendar entry).

**Notes and reminders** (`mine`, drawn): "To do" has every open reminder, your own and people's with the name, by day, then those without a day. What is ticked stays where it is, checked, until the sheet closes. "Notes" has your own, the newest first; notes about people stand on their page, and a line says so. "Done" is folded and holds the last 20, which can be opened again. At the foot "Add a note" and "Add a reminder".
**A reminder** (the sheet `follow-up`, drawn as `reminder`): what needs doing; when (Today, Tomorrow, Monday, In a week, Pick a date, No date); once it has a day, at what time; then who it is for, last, because most need nobody: "Just me" stands first and is chosen unless the sheet was opened for a person.
GURU cannot ring at that hour. The sheet says so, and beside an hour stands the switch "Put it in my calendar too", off: "Save" then saves and opens the calendar in the same tap (`addTo`), which can ring.
**A note** (the sheet `note`, drawn as `ownnote`): the text, then "Keep it with", with "My notes" first in the same way.

### 6.11 Every sheet, its file and its owner

| Names in `openSheet` | Folder | Package |
|---|---|---|
| `why`, `share`, `rate` | `src/screens/today/` | F |
| `find-day`, `date`, `dates`, `goal`, `review`, `chapter` | `src/screens/plan/` | G |
| `person` (add and edit), `contacts`, `reach`, `note`, `follow-up` | `src/screens/people/` | H1 |
| `meeting` (add and edit), `prep`, `debrief`, `calendar-in` | `src/screens/meetings/` | H2 |
| `lunar-birthday`, `two-birthdays` | `src/screens/welcome/` | I1 |
| `where`, `hours`, `work`, `look`, `clock`, `restore`, `delete-all`, `server` | `src/screens/me/` | I2 |
| `ai` | `src/screens/me/` | J3 |
| `mine` | `src/screens/me/` | J5 |
| `chart` | `src/screens/charts/` | I3 |
| `calendar-out` | `src/screens/mornings/` | I4 |
| `ask-more` | `src/screens/ask/` | J3 |
| `calendar-app` | `src/shell/` | A2 |
| `install` | `src/shell/` | A4 |

The file is the name in capitals with `Sheet` behind it, with a default export: `find-day` is `src/screens/plan/FindDaySheet.tsx`, `delete-all` is `src/screens/me/DeleteAllSheet.tsx`. Every sheet gets `{ id, values, close }`. The screens are `src/screens/{today/Today,plan/Plan,people/People,ask/Ask,me/Me,welcome/Welcome,welcome/Gate,welcome/GateHome}.tsx`.

Values that a sheet can be opened with: `meeting`: `at` (a moment), `minutes`, `with` (person ids), `title`. `goal`: `for` (week, month, year, life). `debrief`: `said` (well, mixed, hard). `person`: `name`, `field`. `chart`: `tab`. `date`, `note`, `follow-up`, `find-day`: `with`. `rate`: the date as id.

`meeting`, `goal`, `date`, `person`, `note`, `follow-up` and `reach` also know `card`: the place of an Ask card in the conversation (`src/ask/cards.ts`). The form starts with the words of that card, and saving settles the card. The words themselves never stand in an address, because a browser keeps its history and may share it between devices.

## 7. Data

Everything a person enters lives only on their device. Losing or corrupting it is the worst thing this app can do; saying "Saved" when it is not is the second worst.

### 7.1 Types (`src/types.ts`, `AppData.version: 2`)

Clock spans are hours after midnight, quarters allowed (`7.5` is 7:30), at most 24. Dates are `YYYY-MM-DD` calendar days. Moments are ISO strings.

```ts
AppData += version: 2; rev: number            // rev goes up by one with every saved change
           dates: KeepDate[]; notes: Note[]; reminders: FollowUp[]        // notes and reminders about nobody: the user's own
Settings += clock: 'auto'|'12'|'24'; waking: [number, number]; workdays: number[]; workHours: [number, number]; lunar: boolean
            calendarApp: 'ask'|'google'|'file'; remindBefore: number; morning: { on: boolean; kinds: MorningKind[] }
            backup?: { at: string; rev: number }; seen: Record<string, string>        // one-time hints and prompts -> when.
            // 'opened': the first time GURU was opened, 'curve': the hint on the first leaf, 'home-note', 'home-screen', 'thirty-note', 'backup-note': when "Not now" was said to that note on Today (6.1), 'thirty-days': the last 30-day calendar file
type MorningKind = 'brief'|'window'|'prep'|'birthday'|'follow-up'|'date'
// defaults: clock 'auto', waking [7, 22], workdays [1,2,3,4,5] (0 = Sunday), workHours [9, 17], calendarApp 'ask', remindBefore 30, morning off with every kind but `window`
Profile += paperBirthDate?: string; discovery?: { at: string; confidence: string }
           chapters?: Record<string, string>         // answers to the questions of Life, by the chapter's first age. Package G adds this to the types and to the store's repair step
BirthData += zone?: string                    // time zone used when the birth place is not known. Saved once, never read from the device again
Person += phone?: string; email?: string; followUps: FollowUp[]; quietUntil?: string; lives?: Place      // "Not now" in someone to reach; where they live, for shared times
Role += 'report'                              // "My team"
FollowUp { id; text; due?: string; at?: string; createdAt: string; doneAt?: string; meetingId?: string }      // at: '09:00', only together with due
ChatMessage += topic?: Understood             // what GURU understood when it gave this answer (src/ask/types.ts); read it with topicOf
Note += meetingId?: string; kind?: 'note'|'debrief'
Meeting += goal?: string; place?: string; outcome?: 'well'|'mixed'|'hard'; debriefAt?: string; said?: 'best'|'good'|'even'|'careful'; cancelled?: boolean
           source?: { calendar: string; uid: string; occurrence?: string; stamp?: string; seen: { title: string; start: string; minutes: number; place?: string } }   // 7.6; seen = what the calendar said last time
Pulse += said?: 'strong'|'steady'|'slow'      // what GURU said that day, stored when the day is rated
Goal += perWeek?: number; ticks?: string[]    // dates
// a date to remember always comes back every year
KeepDate { id; title: string; personId?: string; calendar: 'solar'|'lunar'; month: number; day: number; leap?: boolean; createdAt: string }
Goal, Pulse, KeepDate += sample?: boolean     // sample goals, check-ins and dates exist only while the birthday is the sample one, and go when a real one is entered
```

Chat cards hold ids, dates and plain values, never functions. What GURU said is kept as it was said, the user's own records are looked up by id. The exact shapes stand in `src/types.ts`:

```ts
type ChatLink = { href: string } | { sheet: string; id?: string; values?: Record<string, string> } | { act: 'backup' }      // act: does it at once
interface ChatPick { date: string; start?: string; end?: string; kind?: 'best'|'good'|'even'|'careful'; text?: string; meetingId?: string }
type ChatCard =
  | { type: 'day'; date: string; level: 0|1|2|3|4; text: string }
  | { type: 'dates'; purpose?: Purpose; personId?: string; title?: string; picks: ChatPick[] }             // title: the name of the calendar entry
  | { type: 'someone'; personId: string; text?: string }  | { type: 'prep'; meetingId: string }
  | { type: 'goal-list'; horizon: Horizon; goalId?: string }  | { type: 'moon-date'; date: string }
  | { type: 'agenda'; items: { kind: 'meeting'|'birthday'|'date'|'follow-up'; id: string; date: string; personId?: string }[] }      // at most eight, then a link
  | { type: 'notes'; items: { id: string; personId?: string }[] }
  | { type: 'words'; text: string; personId?: string }     // to copy or to send
  | { type: 'rows'; items: { icon?: string; title: string; sub?: string; to?: ChatLink }[] }
  | { type: 'calls'; items: { label: string; href: string }[] }
  | { type: 'draft'; draft: Draft; state: 'open'|'saved'|'dropped'|'changed'; savedId?: string }
  | { type: 'verify'|'pick-date'|'brief'|'lunar'|'person'|'facts'; data: unknown }      // version 1 cards, read in old conversations, never made
type Draft =       // a note or a reminder without a person is the user's own
  | { kind: 'note'; personId?: string; text: string; again?: { date: string; on: boolean } }
  | { kind: 'follow-up'; personId?: string; text: string; due?: string; at?: string }
  | { kind: 'meeting'; title: string; start: string; minutes: number; personIds: string[]; names: string[]; place?: string }
  | { kind: 'goal'; horizon: Horizon; title: string; perWeek?: number }
  | { kind: 'date'; title: string; calendar: 'solar'|'lunar'; month: number; day: number; leap?: boolean; personId?: string }
  | { kind: 'birthday'; personId: string; month: number; day: number; year?: number }      // always the Western day
```

`lunar` defaults on when the birth place is in Vietnam. A time zone nobody knows is dropped when the data is read. What only the old screens read stays until package K takes it out.

### 7.2 Store (`src/state/store.ts`)

**Reading.** Version 2 lives under a new key, `guru.data.v2`. The store tells apart: nothing saved, fine, not readable, and saved by a newer version. Not readable or newer: nothing is written, and the app shows a recovery page (`unread`: "Save the original file", "Restore a backup", "Start fresh", which first moves the old text to its own key; `newer`: "Reload", "Save a backup first"). `normalise` repairs field by field and never throws; if it had to drop a record, the original text is copied to its own key before the first write.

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

When a write fails, memory stays at the last saved state, the form stays open with what was typed, and a banner says "GURU can't save right now.", the reason, and "Save a backup" (which includes the open drafts). The screen says "Saved" only after `ok: true`.

**Undo** reverses its own change on the newest data, including references (a deleted person goes back into their meetings), and touches nothing else. After "Delete everything" it also brings back that Welcome is done.

**A backup** is looked at before it is restored: `previewBackup(text)` gives its data, its drafts and `exported`, the moment it was made, or throws the sentence that says what is wrong with the file. Once it is restored, that file is the last backup and the changes count from there.

### 7.3 Drafts

`useDraft<T>(key, initial): [value, set, clear, left]` keeps an unfinished form in this browser (`guru.draft.<key>`), so a reload, an update or a failed save loses nothing. `left` says that it was started earlier; then `DraftNote` stands on top. Used by Welcome, the add and edit sheets, debrief and the review. `openDrafts()` lists them for the update prompt and the backup.

### 7.4 Actions (`src/state/actions.ts`)

Small, tested, each returns `Saved`. An edit takes the id and only the fields that changed (`formPatch(opened, edited)`), so two tabs never undo each other; a record that is gone answers `gone`. People: add, update, delete, markContacted, hideUntil. Notes and follow-ups: add, edit, delete, tick; each takes the person's id, or `null` for the user's own. `addNote(who, text, again?)` with a day also saves the reminder that brings the note back, in one step with one Undo. Meetings: add, update, delete, `saveDebrief({ meetingId, outcome, said?, note?, personIds, followUp? })` in one step for the meeting and every chosen person, marking them contacted. `saveCheckIn({ date, rating, said?, note? })`, one per date, editable. Goals: add (3 active per span), update, `tickGoal(id, date, on)`, done, archive, restore. Reviews, dates, settings, profile. `applyPeople(plan)` and `applyCalendar(plan)` for the previews of 7.6 and 7.7. `restoreBackup(preview)` keeps the current data under its own key first and can be undone. `deleteEverything()` removes every `guru.*` key, the saved mornings and the push subscription, and keeps only the fact that the invite was accepted. Every delete and archive has `undo`. Adding a note does not mark contact.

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
- All-day events are skipped with that reason, except birthdays, which are offered as a birthday or a date to remember. An all-day value stays a date through every step and never becomes a meeting of 1,440 minutes.
- A calendar with a name keeps its exact name in `source.calendar`; a file without one is stored as an empty text.
- A cancelled series, occurrence or excluded date lists every saved meeting it names from the start of the range on, however far ahead. Earlier ones stay. An older file changes nothing and says "This file is older than the one you imported before."
- When a series could be expanded completely, a saved meeting that the file no longer has at its original start counts as moved if exactly one new occurrence is on the same day (people, goal and notes stay), else as cancelled.
- A place field calls `loadCities()` when it gets the focus and refreshes its list when that resolves (7.10).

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
  dates: { id: string; title: string; date: string; at?: string; kind: 'birthday'|'follow-up'|'date' }[]      // with an hour: an entry of 15 minutes that reminds at its start
  kinds: MorningKind[]; remindBefore: number; link: string
}
export function calendarItems(input: PlanInput): CalendarItem[]
```

The first "Add to calendar" asks once: "Google Calendar" or "Apple, Outlook or another" (`src/lib/addTo.ts`, 6.1). A file or a link is not proof, so never say "Added". Say "Google Calendar is open. Save the event there." or "Calendar file ready. Open it to add the event."; on an iPhone "Saved to Files? Open it there to add the event."
Google's link cannot carry a reminder, so with Google it also says "Google reminds you the way you set it there."
The 30-day file (`calout`) is a picture of today's plan, not a live link: say so, with the steps for this device, and offer it again when 25 days have passed. It holds 30 mornings: from today while the hour the person wakes is still ahead, else from tomorrow, and while an older file still runs from the day after its last one. A calendar keeps what an older file brought, so GURU never says that a new file replaces the old one.
The user's own reminders stand in it with their text, those of people as "Dana: text". What is over, cancelled, overdue or made up (sample people) stays out. The title of a morning names the best hour, because a reminder shows only its title; so the best time as an event of its own starts switched off. Every event is private (`CLASS:PRIVATE`) and takes no time (`TRANSP:TRANSPARENT`): a calendar is often shared at work.

**On an iPhone** the share sheet offers no calendar for a file. What works is "Save to Files", then the file in the Files app, "Add All" and a calendar ([iOS 26 and 18](https://www.text-2-ics.com/blog/add-ics-file-to-iphone-calendar)). The words say this before the share sheet opens, because GURU cannot speak while it is there.

**Reminders.** Every event of the file carries its own, but a calendar app decides what it takes over. People report that Google Calendar drops them on import ([Google's community](https://support.google.com/calendar/thread/46877460/how-to-import-ics-events-with-alarms?hl=en)), and Google says that the settings of a calendar decide how its new events remind you ([Google's help](https://support.google.com/calendar/answer/37242?hl=en&co=GENIE.Platform%3DDesktop)). So the sheet says that the calendar "can" remind you, and for Google the steps name that setting before the import.

### 7.9 A morning note without a server (`public/push-sw.js`, `src/pwa/mornings.ts`)

Three ways, the best one this device can do, and the others are not shown at all:

| Way | Where | What the row says |
|---|---|---|
| `push` | a connected server (6.9, Advanced) | "From your GURU server, on this phone" |
| `browser` | GURU installed in Chrome or Edge | "Each morning, at a time your browser picks" |
| `calendar` | everywhere, and the only one on an iPhone without a server | the 30-day file (7.8) |

```ts
// src/pwa/mornings.ts
export type MorningWay = 'push' | 'browser' | 'calendar'
export function useMorningWay(): MorningWay
export function useMorningsOn(): boolean          // notes come to this device by that way: switched on, allowed by the browser and, with a server, this device is known there
export function morningsBlocked(): boolean       // the way is not `calendar` and the browser forbids notes: only the person can allow them again
export function turnOnMornings(): Promise<{ ok: true } | { ok: false; why: 'denied' | 'failed'; message?: string }>      // from a button. message: the server's own sentence, shown instead of GURU's
export function turnOffMornings(): Promise<void>
export function saveMornings(data: AppData, now: Date): Promise<void>                                    // the next 14 mornings, for the service worker
export function startMornings(): void             // once at the start: keeps them fresh while mornings are on, and the badge
export function forgetMornings(): Promise<void>   // part of "Delete everything"
// src/services/thirtyDays.ts
export function thirtyDays(data: AppData, now: Date, o: { kinds: MorningKind[]; remindBefore: number; from?: string }): Promise<{ result: 'shared' | 'downloaded' | 'cancelled' | 'failed'; count: number }>
```

Each time GURU opens it saves the next 14 mornings (kind of day, headline, best window) to the Cache API. On an installed app in Chrome or Edge with notifications allowed, a periodic background sync shows the note for that date, once a day.
The browser picks the moment, so the text also fits at noon. It is asked for every 12 hours, not every 24: with 24, one event at night would make it miss every morning after it. The note for a date comes once, between midnight and 6 pm of that day. Before the hour the person wakes it is silent and lies there when they get up. On a day when GURU was already opened there is none.
The server sends its own note at its own hour and knows nothing of the meetings on this phone, so GURU promises neither an hour nor a note before a meeting there.
When the way changes while mornings are on and the browser already allows notes (a server was connected, or left), GURU moves to the new way by itself and ends the old one.
The app badge shows how many follow-ups and reminders are due today where the browser supports it.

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
- Every screen was laid beside its drawing at 390, 768 and 1280 wide, light and dark (section 9), and nothing differs that is not named in the PR.
- First load under 190 kB gzip JS. Every screen and every sheet is its own file; imports, Eastern charts, Find my time and the year engine load only when they are needed.
- Today renders from a cold cache in under 100 ms of script on a laptop, and a day change in under 50 ms.
- Nothing repeats more often than once a minute, anywhere. A one-off delay is fine.
- Works offline after the first visit, including fonts, and cities once loaded. The app never reloads by itself.
- Keyboard: everything can be reached, a visible focus ring (3px), sheets keep the focus and give it back.
- Screen reader: one `h1` per screen, landmarks, charts have words, live regions only for toasts and chat.
- Contrast at least 4.5 for text of any size used here, 3 for the outline of controls and for every shape that carries meaning. No text faded with opacity.
- Text at 200% cuts nothing off and never scrolls sideways: controls have a minimum height, never a fixed one; labels wrap.
- Touch targets 44 by 44. Below 360px the seven-column grids may be 36 wide, never under 44 high.
- Forced colours and reduced motion are respected.

## 9. Checks in a real browser (`tests/browser/`)

`node tests/browser/run.mjs [name …]` serves `dist/` under `/guru/` from a free port (`server.mjs`), opens it in Chromium, Edge or Chrome, and runs `tests/browser/<name>.mjs`, all of them without a name. `npm run test:e2e` builds first. Every package writes the check for its own screens
and never edits another package's file. What the harness gives (`tests/browser/harness.mjs`, package A2):

```js
const t = await open({ width, height, theme, data, now, zone, locale, at, offline })     // one context. data: a saved state (docs/leaf/prototype/user.json by default, null = a first visit, a string = exactly this). now: the clock, which stands still
// also: clock: true (a clock that runs and can be moved), choice (the saved look), beta, invite, ios: 'iphone'|'ipad', userAgent, scrollbars: true, motion: true (movements run; without it they are reduced), block / broken (an address pattern: that file never arrives / throws)
t.page   t.go('#/plan/week')   t.stored()          // the page, a change of address, what is saved now
t.call('openSheet', 'why')                         // the shell's own functions: goTo, readRoute, openSheet, closeSheet, setTheme, readNow, addTo, toast … (only in the build for the checks)
t.move('2027-01-08T00:01:00-08:00', { sleep: true })          // later, as after a night in the pocket
t.errors   t.blocked                               // what went wrong in the page so far; a promise for the moment a blocked file was asked for
await t.audit('week', [{ name, word, reason }])    // the audits below for what is on the screen. An exception has a reason
await t.shot('week')                               // a picture, when SHOTS names a folder
await t.close()
```

`user.json` is what GURU has saved for the made-up user of the drawings, made by `make-user.mjs`. A check that needs another state changes a copy of it. The server gives out the build with the invite hash of `LOTUS-7`, the made-up code of the drawings, so the gate is checked without the real code. A module exports `checks`, one function per thing that is checked; `CHECKS=tear,share` runs only those, `TIMING=1` prints how long each one took. Every screen needs its `h1`, the harness waits for it.

**What is checked by whom.** Shell: nothing personal behind the gate, addresses, scroll per tab, sheets and Android back, focus, midnight, theme, offline reload. Safety net: unreadable, newer, full and blocked storage lose nothing and say so; an update between two builds with two tabs open; two tabs editing at once.
Today: day by day, the tear, a check-in that changes the record, reach. Plan: every span, goal limit, find a day, a lunar date. People: add, edit, delete and undo, `.vcf` import, the boss page has no romance words. Meetings: one typed line, prep, a debrief that lands on the person,
`.ics` twice with a series, a moved and a cancelled meeting. Welcome: all six steps with a reload in the middle, Find my time. Home screen: every install step list, the invite code, GURU inside another app. Me: backup, restore, delete everything. Charts: the four tabs with and without a birth time, no name longer than its arc. Mornings: the calendar file on every device, the last page of Welcome, a browser that wakes up by itself. Ask: answers, and cards that still work after a reload. Finish: version 1 data moves over, and the whole day of a user from Welcome to the evening.

**Audits** on every route at 320, 390, 768 and 1280 wide in light and dark: sideways overflow (also with text at 200%), targets, text size, axe-core (contrast, names, roles), leaked words (`undefined`, `NaN`, `null`, `not_public`, `sample-`), the same sentence twice on one screen, banned words from 4.1,
console errors, failed requests. The clock is fixed at a morning, an afternoon and an evening, across midnight and on a clock-change day, so results do not depend on when it runs. The fields are also looked at with the keyboard open (a visible height of 534 on a 390 × 844 phone). The audit itself is checked too: each kind of fault, put in on purpose, has to be found.

**Beside the drawing.** `node docs/leaf/prototype/pair.mjs out/ week person:dark prep::768` opens the app with the made-up user of the drawings, at the same minute, on the matching address, and compares it with the drawing piece by piece. It prints what differs, where, and what stands there on both sides, and puts only the pieces that differ into a picture. `kit` compares the parts. Where each drawing stands in the app, and what somebody has to do first, is in `docs/leaf/prototype/states.mjs`; the package that builds a screen corrects its own entries there.

What a desktop browser cannot prove (Safari and the home screen on an iPhone, installing on Android, keyboards over sheets, calendar apps opening the file) is a written list in `docs/leaf/PHONE-CHECK.md`, marked as not tested until somebody has done it on a phone.

## 10. Keep

Everything the old app could do must still be reachable: sample people, lunar converter, Tử Vi, BaZi, relocated chart, plain or astro wording, AI key, server sign-in, the server's calendar link and its notes, export, import, install help, update prompt, offline.
The old screens are gone from the branch. To read how one of them did something: `git show aed2b75:src/screens/Me.tsx` (also `Today, Plan, People, PersonDetail, Chat, SignIn, LiveServerCards` there, and `src/components/{AddToCalendar,EmailCodeForm,LunarConverter,MeetingSheet,PlaceField,Wheel}.tsx`).

## 11. Out of scope now

Vietnamese interface language, accounts and sync in the public app, payments, native apps, sound.

## 12. Packages and ownership

Branch from `origin/leaf`, open a PR **into `leaf`**, never into `main`. Touch only your files; if you need a change elsewhere, make the smallest one and say so in the PR.

Done and merged: the engine, the words, the data layer, files in and out, Find my time (`src/engine/discovery.ts`), the readings (`src/reading/**`), the parts (A1) and the shell (A2). Their contracts are in sections 3.6, 4, 5, 6.1 and 7; where this text and that code differ, the code is right.

| Package | Owns |
|---|---|
| **A1 Parts** (merged) | `src/styles/{fonts,tokens,base,ui,leaf}.css`, `src/styles/screens/kit.css`, `src/parts/**`, `kit.html`, `src/kit/**` |
| **A2 Shell** (merged) | `index.html`, `vite.config.ts`, `package.json` and its lockfile, `src/main.tsx`, `src/App.tsx`, `src/router.ts`, `src/shell/**`, `src/styles/shell.css`, `src/lib/{now,theme,sheet,transition,keyboard,device,addTo,tell,file,backup}.ts`, the theme block of `src/state/store.ts`, `tests/browser/{run,harness,server,shell}.mjs`; makes a small stand-in for every screen and sheet; removes the old screens, components and styles |
| **A3 Safety net** | `src/pwa/updates.ts`, `src/lib/report.ts`, the recovery and crash page, the save and update notes in `src/shell/`, `src/state/{store,copies}.ts` (space) |
| **A4 Home screen** | `src/pwa/install.ts`, the `install` sheet, the note on Today (`src/shell/{HomeNote.tsx,notes.ts}`), the manifest block of `vite.config.ts`, `index.html`, the app icons and `scripts/make-icons.mjs` |
| **F Today** | `src/screens/today/**`, `src/styles/screens/today.css`, the share picture |
| **G Plan** | `src/screens/plan/**`, `src/styles/screens/plan.css` |
| **H1 People** | `src/screens/people/**`, `src/styles/screens/people.css` |
| **H2 Meetings** | `src/screens/meetings/**`, `src/styles/screens/meetings.css` |
| **S Sentences** | `src/engine/sentence/**` (one typed line, and the days and hours in a question), `tests/unit/meetings/{sentence,made,when}.test.ts`; takes `chrono-node` out again |
| **I1 Welcome** | `src/screens/welcome/**`, `src/styles/screens/welcome.css` |
| **I2 Me** | `src/screens/me/**` without `AiSheet.tsx`, `src/styles/screens/me.css` |
| **I3 Charts** | `src/screens/charts/**`, `src/styles/screens/charts.css` |
| **I4 Mornings** | `src/screens/mornings/**`, `src/pwa/mornings.ts`, `src/services/{thirtyDays,calendarOut}.ts`, `public/push-sw.js`, step 6 of Welcome (`src/screens/welcome/StepMorning.tsx`) |
| **Ask's contract** (merged) | `src/ask/{types,answer,context,phrase,cards}.ts`, `src/reading/todo.ts`, `src/types.ts`, notes and reminders of one's own in `src/state/{store,actions}.ts`, `tests/unit/ask/{check,contract.test,cards.test}.ts` |
| **J1 Ask: understanding** | `src/ask/understand.ts` and its tables, `tests/unit/ask/understand.test.ts` |
| **J2 Ask: days, hours and people** | `src/ask/answers/{days,people}.ts` |
| **J3 Ask: the screen and the AI** | `src/screens/ask/**`, `src/styles/screens/ask.css`, `src/ask/chat.ts` (the chat state, taken out of `actions.ts`), `src/services/aiProvider.ts`, `src/screens/me/AiSheet.tsx`; removes `guruCoach.ts` |
| **J4 Ask: writing down, memory and talk** | `src/ask/answers/{write,memory,talk}.ts`, `src/ask/starters.ts`, `src/content/say.ts` |
| **J5 Your notes and reminders** | To do today, `src/screens/me/MineSheet.tsx`, the sheets `note` and `follow-up`, reminders in the calendar file and the badge |
| **K Finish** | what nothing uses any more (`timing.ts` once `apiAdapter.ts` and `inbox.ts` are off it, unused exports), parts that two screens built twice, the finish check, `docs/leaf/PHONE-CHECK.md`, `README.md`, `docs/architecture/**` |

Every package from F on also owns `tests/browser/<its name>.mjs` (`today`, `plan`, `people`, `meetings`, `welcome`, `me`, `charts`, `mornings`, `ask`; A3 `safety`, A4 `home`), its own unit tests, and the entries of its own screens in `docs/leaf/prototype/states.mjs`.

A1 and A2 came first. Then F, G, H1, H2 and I1 side by side, then S, A3, A4, I2, I3 and I4, then Ask's contract and J1 to J5 side by side on top of it, and K last. Small duplicates between packages that run at the same time are fine; K puts them together.

`src/shell/screens.ts` and `src/shell/sheets.ts` point to the real files. Each of them holds a stand-in until the package that owns the file replaces it, so nobody edits the maps.

New styles are plain CSS on the tokens. Each screen imports its own style file, so it loads with the screen. A2 added `axe-core` (for the checks) to `package.json`; nobody adds anything else. The app's version stands there too (`__APP_VERSION__`, "2.0"). The computer is shared: run vitest with at most 2 workers and leave no server or browser running when you finish.
