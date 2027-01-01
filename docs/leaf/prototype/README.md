# The drawings

Every screen and every state of GURU as a plain page: real stylesheets, real words, real numbers, no app behind it.
The stylesheets are the app's own (`src/styles/`), so a change there shows here and in the app at once.

**Look at one.** Open `index.html?s=week` in a browser (from the file system, no server). More in the address:

| | |
|---|---|
| `s=` | the screen. The names stand in `SPEC.md` section 6, in brackets; `s=kit` has every part in every state |
| `t=dark` | the dark theme |
| `v=open` | a variant: `week:open`, `gatehome:code`, `w1:blank`, `w6:browser`, `w6:push`, `w6:done`, `calout:again`, `me:safari`, `me:push` |
| `kb=310` | the phone's keyboard is open and covers 310 pixels |
| `whole` | nothing sticks to an edge, for pictures of a whole page |

**Take pictures.** `node docs/leaf/prototype/shot.mjs out/ week person:dark me:light:1280:900`. Each is `screen:theme:width:height:variant:full`, and everything after the
screen may be left out. `all:light:390:844` takes all of them in about 20 seconds. It also reports sideways scrolling, small targets, tiny text and script errors.
`frames.mjs` stops one movement at several moments, for the page that turns.

**Compare with what is built.** `npm run build && node docs/leaf/prototype/pair.mjs out/ week person:dark prep::768` opens the app itself with Sam's data, at the same minute, and lays it beside the drawing.
First comes the first screen as a whole, then every piece that differs: how much, its size, its words, the room above it, and what stands on both sides at the places that differ. The picture shows only those pieces: drawn, built, and the differing pixels in pink.
`states.mjs` says at which address each drawing stands and what somebody does to get there. `kit` and `kit:dark:1280` compare the parts from `kit.html` and need no build. `ONLY=Notes` looks at one piece.

**Where things are**

- `lib.js`: the parts as functions that return markup. `src/parts/**` gives the same markup from React.
- `screens/*.js`: one file for each package, `S.<name>` for each screen.
- `page.js`: what moves: the curve and its reading line, the page that turns, the keyboard.
- `data.js`: what the screens say, made with the app's own code from one made-up user, Sam, on Thursday 7 January 2027 at 2:08 pm in Los Angeles.
  `node docs/leaf/prototype/run.mjs make-data.mjs` makes it again. Never edit it by hand.
- `user.json`: what GURU has saved for Sam on that day, made by `run.mjs make-user.mjs`. The checks in a real browser start from it.
- `states.mjs`: where each drawing stands in the app, for `pair.mjs`.
- `tokens.mjs`: makes `src/styles/tokens.css` and checks the contrast of every pair. Change a colour here.
- `icon/icon.mjs`: makes the app icons.

Everybody in the drawings is made up.
