// One movement, stopped at several moments.
//   node docs/leaf/prototype/frames.mjs out/tear- 390 844 "turn(1,'day')" 0 150 300 450 600        prefix width height "what starts it" ms ms ...
// S=week another screen, T=dark the other theme
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { launch, page } from './browser.mjs'

const [out, w, h, start, ...at] = process.argv.slice(2)
mkdirSync(out.endsWith('/') ? out : dirname(out), { recursive: true })
const browser = await launch(), p = await (await browser.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1 })).newPage()
p.on('pageerror', e => console.log(e.message))
await p.goto(`${page}?s=${process.env.S ?? 'today'}&t=${process.env.T ?? 'light'}`)
await p.waitForSelector('html[data-ready]')
await p.waitForTimeout(900)
await p.evaluate(start + ';for(const a of document.getAnimations())a.pause()')
for (const ms of at) {
  const size = await p.evaluate(ms => { for (const a of document.getAnimations()) a.currentTime = ms; return [document.documentElement.scrollWidth, document.documentElement.scrollHeight] }, +ms)
  await p.screenshot({ path: `${out}${ms.padStart(4, '0')}.png` })
  console.log(ms, size.join(' x '))
}
await browser.close()
