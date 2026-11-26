// Draws GURU's app icons from one SVG mark with headless Chromium, then
// packs a favicon.ico. Run with `npm run icons`; the PNGs are committed.
import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'public')
const INK = '#111111'
const PAPER = '#f1f1ee'

// The mark: an ink tile, a paper ring (the day), a horizon line and the
// sun at its height.
// `pad` shrinks the drawing for maskable icons, whose edges may be cut.
function mark(pad = 0, rounded = true) {
  const s = 512
  const c = s / 2
  const k = 1 - pad
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${s} ${s}" width="${s}" height="${s}">
  <rect width="${s}" height="${s}" rx="${rounded ? 96 : 0}" fill="${INK}"/>
  <g transform="translate(${c} ${c}) scale(${k})">
    <circle r="150" fill="none" stroke="${PAPER}" stroke-width="30"/>
    <rect x="-210" y="40" width="420" height="22" fill="${PAPER}"/>
    <circle cx="0" cy="-150" r="44" fill="${PAPER}" stroke="${INK}" stroke-width="18"/>
  </g>
</svg>`
}

const targets = [
  { file: 'pwa-64x64.png', size: 64, svg: mark() },
  { file: 'pwa-192x192.png', size: 192, svg: mark() },
  { file: 'pwa-512x512.png', size: 512, svg: mark() },
  { file: 'maskable-icon-512x512.png', size: 512, svg: mark(0.3, false) },
  { file: 'apple-touch-icon.png', size: 180, svg: mark(0.12, false) },
  { file: 'favicon-32.png', size: 32, svg: mark(), keep: false },
  { file: 'favicon-48.png', size: 48, svg: mark(), keep: false },
]

// Use Playwright's own Chromium, or the system Edge or Chrome if it is not downloaded.
async function launch() {
  for (const opts of [{}, { channel: 'msedge' }, { channel: 'chrome' }]) {
    try {
      return await chromium.launch(opts)
    } catch {
      /* try the next one */
    }
  }
  throw new Error('No Chromium found. Run: npx playwright install chromium')
}
const browser = await launch()
const page = await browser.newPage()
const pngs = {}
for (const t of targets) {
  await page.setViewportSize({ width: t.size, height: t.size })
  await page.setContent(
    `<html><body style="margin:0;background:transparent">${t.svg.replace('width="512" height="512"', `width="${t.size}" height="${t.size}"`)}</body></html>`,
  )
  const buf = await page.screenshot({ omitBackground: true, clip: { x: 0, y: 0, width: t.size, height: t.size } })
  pngs[t.file] = buf
  if (t.keep !== false) writeFileSync(join(out, t.file), buf)
}
await browser.close()

// favicon.ico holding PNG images (allowed since Windows Vista).
function ico(images) {
  const head = Buffer.alloc(6 + 16 * images.length)
  head.writeUInt16LE(0, 0)
  head.writeUInt16LE(1, 2)
  head.writeUInt16LE(images.length, 4)
  let offset = head.length
  images.forEach(({ size, buf }, i) => {
    const o = 6 + i * 16
    head.writeUInt8(size >= 256 ? 0 : size, o)
    head.writeUInt8(size >= 256 ? 0 : size, o + 1)
    head.writeUInt8(0, o + 2)
    head.writeUInt8(0, o + 3)
    head.writeUInt16LE(1, o + 4)
    head.writeUInt16LE(32, o + 6)
    head.writeUInt32LE(buf.length, o + 8)
    head.writeUInt32LE(offset, o + 12)
    offset += buf.length
  })
  return Buffer.concat([head, ...images.map((x) => x.buf)])
}
writeFileSync(
  join(out, 'favicon.ico'),
  ico([
    { size: 32, buf: pngs['favicon-32.png'] },
    { size: 48, buf: pngs['favicon-48.png'] },
  ]),
)
writeFileSync(join(out, 'favicon.svg'), mark())
console.log('Icons written to public/')
