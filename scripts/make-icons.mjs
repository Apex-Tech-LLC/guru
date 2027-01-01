// Turns the drawn app icons (docs/leaf/prototype/icon/icon.mjs, docs/leaf/prototype/browser.mjs) into the files in public/.
// Run with `npm run icons`; the files are committed, and running it twice gives the same bytes.
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { launch } from '../docs/leaf/prototype/browser.mjs'
import { badge, full, maskable, small } from '../docs/leaf/prototype/icon/icon.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const out = join(root, 'public')
const INK = '#026662'

// The stroke icons of the drawings, read from where they are drawn so there is one set.
const icons = new Function('return ' + readFileSync(join(root, 'docs/leaf/prototype/lib.js'), 'utf8').match(/const ICONS = (\{[\s\S]*?\n\})\n/)[1])()
// Android cuts a circle of 80 percent out of the 96 px tile, so the white drawing stands well inside it.
const shortcut = name => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" fill="${INK}"/><g transform="translate(19.2 19.2) scale(2.4)" fill="none" stroke="#fff" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${icons[name]}</g></svg>`

const targets = [
  { file: 'pwa-64x64.png', size: 64, svg: full(112) },
  { file: 'pwa-192x192.png', size: 192, svg: full(112) },
  { file: 'pwa-512x512.png', size: 512, svg: full(112) },
  { file: 'maskable-icon-512x512.png', size: 512, svg: maskable() },
  { file: 'apple-touch-icon.png', size: 180, svg: full(0) },
  { file: 'badge-96x96.png', size: 96, svg: badge() },
  { file: 'shortcut-meeting.png', size: 96, svg: shortcut('add') },
  { file: 'shortcut-ask.png', size: 96, svg: shortcut('ask') },
  { file: 'shortcut-people.png', size: 96, svg: shortcut('people') },
  { file: 'favicon-32.png', size: 32, svg: small(), keep: false },
  { file: 'favicon-48.png', size: 48, svg: small(), keep: false },
]

// The graphics chip rounds a blur differently from run to run, so the picture is drawn by the processor.
const browser = await launch(['--disable-gpu'])
const page = await browser.newPage()
const pngs = {}
for (const t of targets) {
  await page.setViewportSize({ width: t.size, height: t.size })
  await page.setContent(`<html><body style="margin:0;background:transparent">${t.svg.replace('<svg ', `<svg width="${t.size}" height="${t.size}" `)}</body></html>`)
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
  return Buffer.concat([head, ...images.map(x => x.buf)])
}
writeFileSync(join(out, 'favicon.ico'), ico([{ size: 32, buf: pngs['favicon-32.png'] }, { size: 48, buf: pngs['favicon-48.png'] }]))
writeFileSync(join(out, 'favicon.svg'), small() + '\n')
console.log('Icons written to public/')
