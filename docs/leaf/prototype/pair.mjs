// A built screen beside its drawing, piece by piece, and where the two differ.
//   npm run build && node docs/leaf/prototype/pair.mjs out/ week person:dark prep::768        screen[:theme[:width[:height[:variant]]]]
//   node docs/leaf/prototype/pair.mjs out/ kit kit:dark:1280                                  the parts, from kit.html, without a build
// states.mjs says where a screen stands in the app and what has to be so before it looks like its drawing.
// Prints the first screen as a whole, then every piece that differs: how much, its size, its words, its place, and what stands where it differs.
// The picture shows only those pieces: drawn, built, and the differing pixels in pink. Nothing differs, no picture.
// ONLY=Notes compares only the pieces whose name starts like that
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { configure, open as openApp } from '../../../tests/browser/harness.mjs'
import { serve, serveApp } from '../../../tests/browser/server.mjs'
import { launch, page as drawing } from './browser.mjs'
import { STATES } from './states.mjs'

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')

/** kit.html is not part of the app's build, so it gets a small one of its own */
async function buildKit() {
  const [{ build }, { default: react }] = await Promise.all([import('vite'), import('@vitejs/plugin-react')])
  const outDir = mkdtempSync(join(tmpdir(), 'guru-kit-'))
  await build({ root: repo, configFile: false, base: './', logLevel: 'error', plugins: [react()], build: { outDir, emptyOutDir: true, minify: false, rollupOptions: { input: join(repo, 'kit.html') } } })
  return outDir
}

/* ---- in the page ---- */
const pieces = ([selector, root]) => [...document.querySelectorAll(selector)].filter(e => e.closest(root) && !e.parentElement.closest(selector) && e.getClientRects().length).map((e, i, all) => {
  const r = e.getBoundingClientRect(), name = o => (o.ariaLabel || o.querySelector('h1,h2,h3,summary,.g-lab,label')?.textContent || [...o.classList].join('.') || o.localName).trim(), base = name(e), before = all.slice(0, i).filter(o => name(o) === base).length
  const items = [...e.querySelectorAll('*')].map(c => { const b = c.getBoundingClientRect(); return { x: b.x - r.x, y: b.y - r.y, w: b.width, h: b.height, what: [c.localName, ...c.classList].join('.'), text: (c.ariaLabel || c.textContent || c.value || '').trim().replace(/\s+/g, ' ').slice(0, 40) } }).filter(c => c.w && c.h)
  return { name: before ? `${base} ${before + 1}` : base, kind: e.classList[0], box: { x: r.x + scrollX, y: r.y + scrollY, width: r.width, height: r.height }, words: e.innerText.split('\n').map(t => t.trim()).filter(t => t && ![...e.querySelectorAll('option')].some(o => o.text.trim() === t)), items }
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
/** The room between a piece and whatever stands above it */
const above = (all, d) => d.box.y - Math.max(0, ...all.filter(e => e.box.y + e.box.height <= d.box.y + 1 && e.box.x < d.box.x + d.box.width && d.box.x < e.box.x + e.box.width).map(e => e.box.y + e.box.height))
/** Pieces belong together by name, and what is left by its class and its order */
function couples(drawn, built) {
  const free = new Set(built), found = new Map(), take = (d, test) => { const e = !found.has(d) && [...free].find(test); if (e) { found.set(d, e); free.delete(e) } }
  for (const d of drawn) take(d, e => e.name === d.name)
  for (const d of drawn) take(d, e => e.kind === d.kind && !drawn.some(x => x.name === e.name))
  return { found, alone: [...free] }
}

/* What the pages are made of. Wrappers are left out on purpose, so a form around the fields changes nothing */
const BLOCKS = '.g-tabs,.g-bar,.g-leaf,.g-ds,.g-sec,.g-id,.g-seg,.g-range,.g-lede,.g-week,.g-month,.g-legend,.g-pick,.g-year,.g-find,.g-filter,.g-rows,.g-btns,.g-last,.g-keep,.g-empty,.g-note,.g-field,.g-two,.g-card,.g-hour,.g-aim,.g-quote,.g-gots,.g-slot,.g-who,.g-sends,.g-choose,.g-facts3,.g-counts,.g-steps,.g-more,.g-strip60,.g-bell,.g-picks,.g-left24,.g-talk>*,.g-compose,.g-banner,.g-toast,.g-step-h,.g-step-links,.g-step-f,.g-ask-h,.g-sub,.g-voice,.g-link,.g-sheet-h,.g-sheet-f,.g-pic-in'
/* Bars that stick to an edge would lie over other pieces in a picture of a whole page */
const LOOSE = '@media(max-width:699px){.g-tabs,.g-step-f,.g-compose{position:static!important}.g-tabs{order:2}.g-compose{order:1}.g-ask{padding-bottom:0!important}.g-main{padding-bottom:2rem!important}}'
/* Without "phone" in it the app would say "this computer" where the drawings say "this phone" */
const PHONE = 'Mozilla/5.0 (Linux; Android 16; Pixel 10) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36', IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1'
const sam = JSON.parse(readFileSync(new URL('./user.json', import.meta.url), 'utf8'))

/** The app in the state of one drawing */
let nextVersion
async function built(state, { t, w, h, scale }, said) {
  let data = state.user === null ? null : typeof state.user === 'string' ? state.user : structuredClone(sam)
  if (typeof state.user === 'function') state.user(data)
  // The drawings write 7 January, count twelve hours and begin the week on Sunday. India is the region that does all three.
  const { page: p, errors } = await openApp({ width: w, height: h, scale, theme: t, choice: state.system ? undefined : t, data, storage:state.storage, beta: state.beta, ios: state.ios, invite: state.invite, installPrompt: state.installPrompt, broken: state.broken, now: state.now, at: state.at, locale: 'en-IN', userAgent: state.userAgent ?? (state.ios ? IPHONE : PHONE) })
  if (state.update) {
    await p.evaluate(async () => { await navigator.serviceWorker.ready })
    await p.reload(); await p.waitForFunction(() => !!navigator.serviceWorker.controller)
    nextVersion()
    await p.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); await r.update() })
    await p.getByText('A new version is ready.', {exact:true}).waitFor({timeout:15000})
  }
  if (state.at.includes('sheet=')) await p.waitForSelector('.g-sheet')
  for (const [what, name, value] of state.act ?? []) {
    const root = p.locator(await p.locator('.g-sheet').count() ? '.g-sheet' : '.g-app'), words = new RegExp(`^\\s*${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`), field = root.getByLabel(name, { exact: true }).and(root.locator('input,textarea,select')).first()
    try {
      if (what === 'type') await field.fill(value, { timeout: 2000 })
      else if (what === 'choose') await root.getByRole('option', { name, exact: true }).click({ timeout: 2000 })
      else if (what === 'pick') await field.selectOption({ label: value }, { timeout: 2000 })
      else if (what === 'file') await p.locator('input[type=file]').first().setInputFiles({ name, mimeType: 'text/calendar', buffer: value })
      else await root.locator(`button:visible,a:visible,summary:visible`).filter({ hasText: words }).or(root.locator(`[aria-label="${name}"]`)).first().click({ timeout: 2000 })
      await p.waitForTimeout(120)
    } catch { said.push(`  could not ${what} "${name}"`) }
  }
  said.push(...new Set(errors.map(e => '  ' + e.split('\n')[0])))
  return p
}

async function pair(browser, desk, out, job, kit) {
  const [s, theme, width, height, v] = job.split(':'), t = theme || 'light', w = +(width || 390), h = +(height || 844), phone = w < 700, scale = phone ? 2 : 1, said = [], name = s + (v ? ':' + v : ''), state = STATES[name]
  if (s !== 'kit' && !state) return console.log(`${job}: states.mjs does not know "${name}"`)
  const plain = async (url, ready) => {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: scale, reducedMotion: 'reduce', isMobile: phone, hasTouch: phone, locale: 'en-IN', timezoneId: 'America/Los_Angeles', colorScheme: t })
    const p = await ctx.newPage(); p.on('pageerror', e => said.push('  script error: ' + e.message.split('\n')[0])); await p.goto(url); await p.waitForSelector(ready, { timeout: 20000, state: 'attached' }); return p
  }
  const sides = await Promise.all([plain(`${drawing}?s=${s}&t=${t}${v ? '&v=' + v : ''}`, 'html[data-ready]'), s === 'kit' ? plain(`${kit}kit.html`, '.g-kit .g-part') : built(state, { t, w, h, scale }, said)]), [a, b] = sides
  if (s === 'kit') await Promise.all(sides.map(p => p.evaluate(t => Object.assign(document.documentElement.dataset, { theme: t, day: 'thu' }), t)))
  const rest = p => p.evaluate(async () => { document.activeElement?.blur(); await document.fonts.ready; await new Promise(ok => setTimeout(ok, 200)) })
  await Promise.all(sides.map(rest))
  const shot = async (p, clip) => (await p.screenshot(clip ? { clip, fullPage: true } : {})).toString('base64'), shots = clips => Promise.all(sides.map((p, i) => shot(p, clips?.[i])))
  const places = (r, d, e) => r.places.flatMap(p => [`    at ${p.x},${p.y}: drawn ${at(d.items, p)}`, `      built ${at(e.items, p)}`])
  const only = process.env.ONLY, sheet = s !== 'kit' && await a.locator('.g-sheet').count() > 0; let first = ''
  if (s !== 'kit' && !only) {
    const whole = await Promise.all(sides.map(p => p.evaluate(pieces, ['body', 'html'])))
    for (const [x] of whole) for (const c of x.items) c.y += x.box.y
    const r = await desk.evaluate(compare, [...await shots(), scale, 'The first screen'])
    first = `, the first screen differs by ${r.share.toFixed(2)}%`
    if (r.share >= .005) said.push('  The first screen', ...places(r, whole[0][0], whole[1][0]))
    if (sheet) await Promise.all(sides.map(p => p.setViewportSize({ width: w, height: 2600 }))); else await Promise.all(sides.map(p => p.addStyleTag({ content: LOOSE })))
    await Promise.all(sides.map(rest))
  }
  const root = sheet ? '.g-sheet' : 'body', [da, db] = (await Promise.all(sides.map(p => p.evaluate(pieces, [s === 'kit' ? '.g-part' : BLOCKS, root])))).map(l => only ? l.filter(x => x.name.startsWith(only)) : l)
  const { found, alone } = couples(da, db); let same = 0
  for (const d of da) {
    const e = found.get(d); if (!e) { said.push(`  ${d.name}: only in the drawing`); continue }
    const clip = ({ box }) => ({ x: Math.floor(box.x), y: Math.floor(box.y), width: Math.ceil(box.width), height: Math.ceil(box.height) })
    const r = await desk.evaluate(compare, [...await shots([clip(d), clip(e)]), scale, d.name]), line = []
    const gone = d.words.filter(x => !e.words.includes(x)), come = e.words.filter(x => !d.words.includes(x)), moved = d.name === 'Main' ? 0 : Math.round(above(db, e) - above(da, d))
    if (r.share < .005 && !gone.length && !come.length && !moved) { same++; continue }
    line.push(`  ${d.name}: ${r.share.toFixed(2)}% differs${Math.abs(d.box.height - e.box.height) > .5 ? `, ${Math.round(d.box.height)} high drawn, ${Math.round(e.box.height)} built` : ''}${moved ? `, ${Math.abs(moved)} px too ${moved > 0 ? 'much' : 'little'} room above it` : ''}`)
    if (gone.length || come.length) line.push(`    words: drawn ${JSON.stringify(gone.slice(0, 4))}, built ${JSON.stringify(come.slice(0, 4))}`)
    said.push(...line, ...places(r, d, e))
  }
  for (const e of alone) if (!state?.extra?.includes(e.name)) said.push(`  ${e.name}: only built`)
  const order = l => l.filter(x => found.has(x) || [...found.values()].includes(x)).sort((x, y) => x.box.y - y.box.y || x.box.x - y.box.x), drawnOrder = order(da), builtOrder = order(db), turned = drawnOrder.findIndex((d, i) => found.get(d) !== builtOrder[i])
  if (turned >= 0) said.push(`  the order: "${drawnOrder[turned].name}" is drawn where "${builtOrder[turned].name}" is built`)
  const picture = await desk.evaluate(paste, scale), file = `${out}pair-${s}-${t}-${w}${v ? '-' + v : ''}.png`
  if (picture) writeFileSync(file, Buffer.from(picture, 'base64'))
  console.log([`${job}: ${same} of ${da.length} pieces are the same${first}${picture ? ', see ' + file : ''}`, ...said].join('\n'))
  await Promise.all(sides.map(p => p.context().close()))
}

const [out, ...jobs] = process.argv.slice(2)
if (!out || !jobs.length) { console.log('npm run build && node docs/leaf/prototype/pair.mjs out/ week person:dark prep::768'); process.exit(1) }
mkdirSync(out.endsWith('/') ? out : dirname(out), { recursive: true })
const parts = jobs.some(j => j.startsWith('kit')), screens = jobs.some(j => !j.startsWith('kit')), stop = [], browser = await launch()
try {
  let kit
  if (parts) { const folder = await buildKit(), web = await serve(folder); kit = web.url; stop.push(web.stop, () => rmSync(folder, { recursive: true, force: true })) }
  if (screens) {
    const index = join(repo, 'dist/index.html'), newest = folder => Math.max(...readdirSync(folder, { recursive: true, withFileTypes: true }).filter(f => f.isFile()).map(f => statSync(join(f.parentPath, f.name)).mtimeMs))
    if (!existsSync(index)) throw new Error('There is no build yet. Run: npm run build')
    if (statSync(index).mtimeMs < newest(join(repo, 'src'))) console.log('The build is older than src/. Run npm run build to see the newest.')
    const web = await serveApp({versioned:true}); nextVersion=web.advance; configure(web.url, browser); stop.push(web.stop)
  }
  const queue = [...jobs]
  await Promise.all([0, 1].map(async () => { for (let job; (job = queue.shift());) { const desk = await browser.newPage(); await pair(browser, desk, out, job, kit).catch(e => console.log(`${job}: ${e.message.split('\n')[0]}`)); await desk.close() } }))
} finally { await browser.close(); for (const end of stop) await end() }
