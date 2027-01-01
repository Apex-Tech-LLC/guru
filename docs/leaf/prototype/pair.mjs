// A built screen beside its drawing, piece by piece, and where the two differ.
//   node docs/leaf/prototype/pair.mjs out/ kit kit:dark:1280        screen[:theme[:width[:height[:variant]]]]
// Prints every piece that differs: how much, its size, its words, and what stands at the places that differ.
// The picture shows only those pieces: drawn, built, and the differing pixels in pink. Nothing differs, no picture.
// ONLY=Fields compares only the pieces whose name starts like that
import { createServer } from 'node:http'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, extname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { launch, page as drawing } from './browser.mjs'

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json', '.woff2': 'font/woff2', '.png': 'image/png' }

/** Serves a folder from a free port of this computer */
async function serve(folder) {
  const server = createServer((q, r) => {
    const file = resolve(folder, '.' + decodeURIComponent(new URL(q.url, 'http://x').pathname))
    if (!file.startsWith(folder + sep)) return r.writeHead(403).end()
    try { const body = readFileSync(file); r.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(body) } catch { r.writeHead(404).end() }
  })
  await new Promise(ok => server.listen(0, '127.0.0.1', ok))
  return { url: `http://127.0.0.1:${server.address().port}/`, stop: () => server.close() }
}

/** kit.html is not part of the app's build, so it gets a small one of its own */
async function buildKit() {
  const [{ build }, { default: react }] = await Promise.all([import('vite'), import('@vitejs/plugin-react')])
  const outDir = mkdtempSync(join(tmpdir(), 'guru-kit-'))
  await build({ root: repo, configFile: false, base: './', logLevel: 'error', plugins: [react()], build: { outDir, emptyOutDir: true, minify: false, rollupOptions: { input: join(repo, 'kit.html') } } })
  return outDir
}

/* ---- in the page ---- */
const pieces = selector => [...document.querySelectorAll(selector)].filter(e => !e.parentElement.closest(selector) && e.getClientRects().length).map((e, i, all) => {
  const r = e.getBoundingClientRect(), base = e.ariaLabel || e.querySelector('h1,h2,h3,summary,.g-lab')?.textContent || e.className || e.tagName.toLowerCase()
  const name = o => o.ariaLabel || o.querySelector('h1,h2,h3,summary,.g-lab')?.textContent || o.className || o.tagName.toLowerCase(), before = all.slice(0, i).filter(o => name(o) === base).length
  const items = [...e.querySelectorAll('*')].map(c => { const b = c.getBoundingClientRect(); return { x: b.x - r.x, y: b.y - r.y, w: b.width, h: b.height, what: c.tagName.toLowerCase() + (c.getAttribute('class') ? '.' + c.getAttribute('class').trim().split(/\s+/).join('.') : ''), text: (c.ariaLabel || c.textContent || c.value || '').trim().replace(/\s+/g, ' ').slice(0, 40) } }).filter(c => c.w && c.h)
  return { name: before ? `${base} ${before + 1}` : base, box: { x: r.x + scrollX, y: r.y + scrollY, width: r.width, height: r.height }, words: e.innerText.split('\n').map(t => t.trim()).filter(Boolean), items }
})
const compare = async ([a, b, scale, name]) => {
  const load = async s => createImageBitmap(await (await fetch('data:image/png;base64,' + s)).blob()), A = await load(a), B = await load(b)
  const W = Math.max(A.width, B.width), H = Math.max(A.height, B.height), sheet = () => { const c = new OffscreenCanvas(W, H); return [c, c.getContext('2d', { willReadFrequently: true })] }
  const [ca, xa] = sheet(), [cb, xb] = sheet(), [cd, xd] = sheet(); xa.drawImage(A, 0, 0); xb.drawImage(B, 0, 0)
  const pa = xa.getImageData(0, 0, W, H).data, pb = xb.getImageData(0, 0, W, H).data, out = xd.createImageData(W, H), size = 12 * scale, cols = Math.ceil(W / size), cells = new Set()
  let n = 0
  for (let i = 0, p = 0; i < pa.length; i += 4, p++) {
    const off = Math.max(Math.abs(pa[i] - pb[i]), Math.abs(pa[i + 1] - pb[i + 1]), Math.abs(pa[i + 2] - pb[i + 2]), Math.abs(pa[i + 3] - pb[i + 3])) > 24
    if (off) { n++; cells.add(Math.floor(p / W / size) * cols + Math.floor(p % W / size)) }
    const grey = 255 - (255 - (pa[i] + pa[i + 1] + pa[i + 2]) / 3) * .25
    out.data.set(off ? [230, 0, 120, 255] : [grey, grey, grey, 255], i)
  }
  xd.putImageData(out, 0, 0)
  // Neighbouring cells are one place
  const places = []
  while (cells.size) {
    const first = cells.values().next().value, todo = [first], box = [cols, 1e9, 0, 0]; let count = 0; cells.delete(first)
    while (todo.length) { const c = todo.pop(), x = c % cols, y = (c - x) / cols; count++; box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y); box[2] = Math.max(box[2], x + 1); box[3] = Math.max(box[3], y + 1)
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) { const m = (y + dy) * cols + x + dx; if (x + dx >= 0 && x + dx < cols && cells.delete(m)) todo.push(m) } }
    places.push({ x: box[0] * 12, y: box[1] * 12, w: (box[2] - box[0]) * 12, h: (box[3] - box[1]) * 12, count })
  }
  if (n) (globalThis.kept ??= []).push({ name, canvases: [ca, cb, cd], W, H })
  return { share: n / (W * H) * 100, places: places.sort((p, q) => q.count - p.count).slice(0, 5) }
}
const paste = async scale => {
  const all = globalThis.kept ?? [], gap = 16 * scale, head = 28 * scale; if (!all.length) return null
  const W = Math.max(...all.map(r => r.W)), H = all.reduce((s, r) => s + r.H + head + gap, 0), k = Math.min(1, 16000 / H), c = new OffscreenCanvas(Math.ceil((W * 3 + gap * 4) * k), Math.ceil(H * k)), x = c.getContext('2d')
  x.scale(k, k); x.fillStyle = '#7d838c'; x.fillRect(0, 0, W * 3 + gap * 4, H); x.fillStyle = '#fff'; x.font = `600 ${14 * scale}px system-ui`; let y = 0
  for (const r of all) { ['drawn', 'built', 'differs'].forEach((t, i) => { x.fillText(`${r.name}: ${t}`, gap + i * (W + gap), y + head * .7); x.drawImage(r.canvases[i], gap + i * (W + gap), y + head) }); y += r.H + head + gap }
  const bytes = new Uint8Array(await (await c.convertToBlob()).arrayBuffer()); let s = ''; for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768)); return btoa(s)
}

/** What stands at a place: the smallest thing that covers its middle */
const at = (items, p) => { const x = p.x + p.w / 2, y = p.y + p.h / 2, hit = items.filter(c => x >= c.x - 6 && x <= c.x + c.w + 6 && y >= c.y - 6 && y <= c.y + c.h + 6).sort((a, b) => a.w * a.h - b.w * b.h)[0]
  return hit ? `${hit.what} "${hit.text}" ${Math.round(hit.w)}x${Math.round(hit.h)} at ${Math.round(hit.x)},${Math.round(hit.y)}` : 'nothing' }

// The drawings write 7 January, count twelve hours and begin the week on Sunday. India is the region that does all three.
async function pair(browser, out, job, built) {
  const [s, t = 'light', w = '390', h = '844', v = ''] = job.split(':'), phone = +w < 700, scale = phone ? 2 : 1, said = []
  const open = async (url, ready) => {
    const ctx = await browser.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: scale, reducedMotion: 'reduce', isMobile: phone, hasTouch: phone, locale: 'en-IN', timezoneId: 'America/Los_Angeles', colorScheme: t })
    const p = await ctx.newPage(); p.on('pageerror', e => said.push('  script error: ' + e.message.split('\n')[0])); await p.goto(url)
    await p.waitForSelector(ready, { timeout: 20000, state: 'attached' }); await p.evaluate(t => { Object.assign(document.documentElement.dataset, { theme: t, day: 'thu' }); return document.fonts.ready }, t); await p.waitForTimeout(150); return p
  }
  const [a, b] = await Promise.all([open(`${drawing}?s=${s}&t=${t}${v ? '&v=' + v : ''}`, 'html[data-ready]'), open(`${built}kit.html`, '.g-kit .g-part')])
  const only = process.env.ONLY, take = async p => (await p.evaluate(pieces, '.g-part')).filter(x => !only || x.name.startsWith(only)), [da, db] = [await take(a), await take(b)]
  const desk = await browser.newPage(); let same = 0
  for (const d of da) {
    const e = db.find(x => x.name === d.name); if (!e) { said.push(`  ${d.name}: only in the drawing`); continue }
    const shot = async (p, { box }) => (await p.screenshot({ clip: { x: Math.floor(box.x), y: Math.floor(box.y), width: Math.ceil(box.width), height: Math.ceil(box.height) }, fullPage: true })).toString('base64')
    const r = await desk.evaluate(compare, [await shot(a, d), await shot(b, e), scale, d.name]), line = []
    const gone = d.words.filter(x => !e.words.includes(x)), come = e.words.filter(x => !d.words.includes(x))
    if (r.share < .005 && !gone.length && !come.length) { same++; continue }
    line.push(`  ${d.name}: ${r.share.toFixed(2)}% differs${Math.abs(d.box.height - e.box.height) > .5 ? `, ${Math.round(d.box.height)} high drawn, ${Math.round(e.box.height)} built` : ''}`)
    if (gone.length || come.length) line.push(`    words: drawn ${JSON.stringify(gone.slice(0, 4))}, built ${JSON.stringify(come.slice(0, 4))}`)
    for (const p of r.places) line.push(`    at ${p.x},${p.y}: drawn ${at(d.items, p)}`, `      built ${at(e.items, p)}`)
    said.push(...line)
  }
  for (const e of db) if (!da.some(x => x.name === e.name)) said.push(`  ${e.name}: only built`)
  const picture = await desk.evaluate(paste, scale), file = `${out}pair-${s}-${t}-${w}${v ? '-' + v : ''}.png`
  if (picture) writeFileSync(file, Buffer.from(picture, 'base64'))
  console.log([`${job}: ${same} of ${da.length} pieces are the same${picture ? ', see ' + file : ''}`, ...said].join('\n'))
  await Promise.all([a.context().close(), b.context().close(), desk.close()])
}

const [out, ...jobs] = process.argv.slice(2)
if (!out || !jobs.length) { console.log('node docs/leaf/prototype/pair.mjs out/ kit kit:dark:1280'); process.exit(1) }
mkdirSync(out.endsWith('/') ? out : dirname(out), { recursive: true })
const folder = await buildKit(), web = await serve(folder), browser = await launch()
try { const queue = [...jobs]; await Promise.all([0, 1].map(async () => { for (let job; (job = queue.shift());) await pair(browser, out, job, web.url) })) } finally { await browser.close(); web.stop(); rmSync(folder, { recursive: true, force: true }) }
