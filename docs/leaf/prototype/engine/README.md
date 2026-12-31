Reference code for the numbers in SPEC.md section 5. Not part of the app and not type-checked.

`tide.mjs` has the day index and the window finder, `tide2.mjs` sunrise, planetary hours and the hour curve, `cycles.mjs` the long
cycles, `data.mjs` writes `../data.js`. They import `./eng.mjs`, a bundle of the engine at commit 266d894 made with esbuild from:

    export * as astro from '../../../../src/engine/astro'
    export * from '../../../../src/engine/dates'
    export { monthKey } from '../../../../src/engine/timing'

`data.js` and `cycles.js` were made with the device clock on America/Los_Angeles.
`tide()` in `tide.mjs` is an older hour curve. Use `tide2()`.
