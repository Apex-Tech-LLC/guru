// Seven day inks plus "blank", light and dark. OKLCH in, hex out, every pair that carries text or meaning checked.
// node docs/leaf/prototype/tokens.mjs            writes src/styles/tokens.css and prints the lowest contrast of every pair
// node docs/leaf/prototype/tokens.mjs --all      prints every pair of every day
import { writeFileSync } from 'node:fs'
const rgb = (L, C, h) => {
  const a = C * Math.cos(h * Math.PI / 180), b = C * Math.sin(h * Math.PI / 180)
  const l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3
  return [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s]
}
const ok = v => v.every(x => x >= -.0008 && x <= 1.0008), g = x => { x = Math.min(1, Math.max(0, x)); return x <= .0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - .055 }
export const hex = (L, C, h) => { let c = C; while (!ok(rgb(L, c, h)) && c > 0) c -= .002; return '#' + rgb(L, c, h).map(x => Math.round(g(x) * 255).toString(16).padStart(2, '0')).join('') }
const lum = H => { const v = [1, 3, 5].map(i => parseInt(H.slice(i, i + 2), 16) / 255).map(x => x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2] }
export const cr = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05) }

//                     ink L  C     h        weekday, planet
export const DAYS = [
  ['sun', .47, .160, 22],   // red, as Sundays are printed on Vietnamese tear-off calendars
  ['mon', .45, .055, 245],  // slate, the Moon
  ['tue', .49, .120, 48],   // rust, Mars and iron
  ['wed', .46, .085, 190],  // teal, Mercury
  ['thu', .44, .155, 266],  // blue, Jupiter
  ['fri', .45, .095, 150],  // green, Venus
  ['sat', .38, .075, 325],  // plum, Saturn
  ['blank', .42, .012, 250],
]
const T = {}
for (const [k, L, C, h] of DAYS) {
  const t = k === 'blank' ? .4 : 1
  const ink = hex(L, C, h), dink = hex(L - .035, C * .95, h)
  T[k] = {
    light: {
      ink, 'ink-deep': hex(L - .07, C * .95, h), fill: ink, accent: ink,
      wash: hex(.945, .022 * t, h), canvas: hex(.976, .005 * t, h), paper: '#ffffff',
      line: hex(.892, .009 * t, h), edge: hex(.60, .020 * t, h), lvl: hex(.82, C * .40, h),
      text: hex(.225, .016 * t, h), 'text-2': hex(.465, .018 * t, h),
    },
    dark: {
      ink: dink, 'ink-deep': hex(L - .10, C * .9, h), fill: hex(k === 'sun' || k === 'tue' || k === 'sat' ? .553 : .54, Math.min(C, .135) * .95, h), accent: hex(.81, Math.min(C, .105), h),
      wash: hex(.325, .034 * t, h), canvas: hex(.182, .012 * t, h), paper: hex(.256, .015 * t, h),
      line: hex(.375, .018 * t, h), edge: hex(.58, .022 * t, h), lvl: hex(.46, C * .55, h),
      text: hex(.958, .005 * t, h), 'text-2': hex(.785, .014 * t, h),
    },
  }
}
// pair, the least it needs
const NEED = [
  ['#ffffff', 'ink', 5], ['#ffffff', 'fill', 4.7], ['accent', 'canvas', 4.5], ['accent', 'paper', 4.5], ['accent', 'wash', 4.5],
  ['text', 'canvas', 7], ['text', 'paper', 7], ['text', 'wash', 7], ['text', 'lvl', 4.5], ['text-2', 'canvas', 4.5], ['text-2', 'paper', 4.5], ['text-2', 'wash', 4.5],
  ['edge', 'canvas', 3], ['edge', 'paper', 3], ['fill', 'canvas', 3], ['fill', 'paper', 3], ['fill', 'wash', 2.2], ['paper', 'canvas', 1.05],
]
let css = '/* Made by docs/leaf/prototype/tokens.mjs. Do not edit by hand. */\n', bad = 0
const low = new Map()
for (const k in T) for (const m of ['light', 'dark']) {
  const v = T[k][m], sel = m === 'light' ? `[data-day="${k}"]` : `[data-theme="dark"] [data-day="${k}"],[data-theme="dark"][data-day="${k}"]`
  css += `${sel}{${Object.entries(v).map(([n, x]) => `--${n}:${x}`).join(';')}}\n`
  for (const [a, b, min] of NEED) {
    const c = cr(v[a] ?? a, v[b] ?? b), key = `${m.padEnd(5)} ${a} on ${b}`
    if (c < min) { bad++; console.log('TOO LOW', k, key, c.toFixed(2), '<', min) }
    if (!low.has(key) || low.get(key)[0] > c) low.set(key, [c, k, min])
    if (process.argv.includes('--all')) console.log(k, key, c.toFixed(2))
  }
}
writeFileSync(new URL('../../../src/styles/tokens.css', import.meta.url), css)
for (const [key, [c, k, min]] of low) console.log(key.padEnd(30), c.toFixed(2).padStart(6), `(${k}, needs ${min})`)
console.log(bad ? `${bad} pairs too low` : 'all pairs fine')
