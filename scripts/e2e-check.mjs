// End-to-end check of the built app, the way a beta tester meets it.
// Starts `vite preview` (hidden), drives Chromium through the gate, the five
// tabs and every Plan span, then checks phone and desktop sizes in light and
// dark: console errors, failed requests, sideways overflow, tap sizes,
// contrast, the manifest and the service worker. Prints a JSON summary and
// exits non-zero if anything failed.
//
//   npm run build && npm run test:e2e
//   SHOTS=some/folder npm run test:e2e   (also saves screenshots)
import { spawn, execSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright'

const PORT = 4173
const BASE = `http://localhost:${PORT}/guru/`
const SHOTS = process.env.SHOTS || ''
const INVITE = process.env.GURU_INVITE || ''
if (!INVITE) {
  console.error('Set GURU_INVITE to the beta invite code.')
  process.exit(2)
}
if (SHOTS) mkdirSync(SHOTS, { recursive: true })

const failures = []
const fail = (what) => failures.push(what)
const counts = { consoleErrors: 0, failedRequests: 0, overflow: 0, smallTaps: 0, lowContrast: 0, jargon: 0 }

// ---------- preview server ----------
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(PORT), '--strictPort'], {
  stdio: ['ignore', 'pipe', 'pipe'],
  windowsHide: true,
})
function stopServer() {
  try {
    if (process.platform === 'win32') execSync(`taskkill /PID ${server.pid} /T /F`, { stdio: 'ignore', windowsHide: true })
    else server.kill('SIGTERM')
  } catch {
    /* already gone */
  }
}
process.on('exit', stopServer)
await new Promise((resolve, reject) => {
  const t = setTimeout(() => reject(new Error('Preview server did not start')), 30000)
  server.stdout.on('data', (d) => {
    if (String(d).includes(String(PORT))) {
      clearTimeout(t)
      resolve()
    }
  })
  server.on('exit', (c) => reject(new Error(`Preview server exited (${c})`)))
})

// ---------- browser ----------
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

function watch(page, label) {
  page.on('console', (m) => {
    if (m.type() === 'error') {
      counts.consoleErrors++
      fail(`${label}: console error: ${m.text()}`)
    }
  })
  page.on('pageerror', (e) => {
    counts.consoleErrors++
    fail(`${label}: page error: ${e.message}`)
  })
  page.on('requestfailed', (r) => {
    // Downloads (calendar files) are blob: URLs and count as aborted; ignore.
    if (r.url().startsWith('blob:') || r.url().startsWith('data:')) return
    counts.failedRequests++
    fail(`${label}: request failed: ${r.url()} ${r.failure()?.errorText}`)
  })
  page.on('response', (r) => {
    if (r.status() >= 400) {
      counts.failedRequests++
      fail(`${label}: HTTP ${r.status()} ${r.url()}`)
    }
  })
}

const text = (page) => page.evaluate(() => document.body.innerText)
const go = async (page, hash) => {
  await page.evaluate((h) => (location.hash = h), hash)
  await page.waitForTimeout(250)
}

// ---------- 1. the gate comes first and shows nothing personal ----------
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } })
const page = await ctx.newPage()
watch(page, 'gate')
await page.goto(BASE)
await page.waitForSelector('#invite')
if (!(await page.evaluate(() => location.hash)).startsWith('#/signin')) fail('Gate: did not open on #/signin')
if (await page.$('.tabbar')) fail('Gate: tab bar visible before unlock')
{
  const t = await text(page)
  for (const leak of ['Dana', 'Priya', 'Notes GURU kept', 'This morning', 'Inner Circle']) if (t.includes(leak)) fail(`Gate: leaked "${leak}"`)
  const stored = await page.evaluate(() => localStorage.getItem('guru.data.v1'))
  if (stored && stored.includes('"people":[{')) fail('Gate: data stored before unlock')
}
await page.fill('#invite', 'WRONG-CODE')
await page.click('button[type=submit]')
await page.waitForSelector('[role=alert]')
// Unlock straight from an invite link, in small letters.
await page.goto(`${BASE}?invite=${encodeURIComponent(INVITE.toLowerCase())}`)
await page.waitForSelector('text=You’re in')
if ((await page.url()).includes('invite=')) fail('Gate: invite code left in the address')

// Onboarding with the tester's own birthday.
await page.fill('#name', 'Sam')
await page.fill('#bdate', '1988-07-20')
await page.fill('#btime', '07:15')
await page.fill('input[placeholder="Start typing a city"]', 'Ho Chi Minh')
await page.click('[role=option] >> nth=0')
await page.click('text=Start using GURU')
await page.waitForSelector('text=Notes GURU kept for you')

// Sample circle, for the people checks.
await go(page, '#/people')
await page.click('text=Use the sample circle')
await page.waitForSelector('text=Inner Circle')

// ---------- 2. every tab and every Plan span ----------
const found = {}
await go(page, '#/today')
found.today = (await text(page)).includes('This morning')
found.prep = (await text(page)).includes('Prep: ')
await go(page, '#/plan')
for (const span of ['Week', 'Month', 'Year', '7-Yr Life']) {
  await page.click(`[role=tab]:has-text("${span}")`)
  await page.waitForTimeout(200)
  const t = await text(page)
  const ok = { Week: 'Sunday Reset', Month: 'Turning points', Year: 'Strongest months', '7-Yr Life': '7-year chapters' }[span]
  found[`plan:${span}`] = t.includes(ok)
}
await go(page, '#/people')
found.people = (await text(page)).includes('Active Orbit')
// The boss gets work advice only.
await page.click('a.item:has-text("Dana")')
await page.waitForSelector('text=How you work together')
{
  const t = await text(page)
  found.bossWorkOnly = t.includes('work advice only') && !/\b(romance|romantic|love|couple|chemistry|soulmate)\b/i.test(t) && !t.includes('Fit\n')
  found.bossTheir = !/\b(he|she|his|her)\b/i.test(t.replace(/Ask GURU about Dana/, ''))
}
await go(page, '#/chat')
await page.click('text=How do I work with my boss?')
await page.waitForSelector('.msg-bot')
found.chat = (await page.$$('.msg-bot')).length > 0
await go(page, '#/me')
{
  const t = await text(page)
  found.ownChart = t.includes('Your chart') && t.includes('Planet')
  found.lunar = t.includes('Lunar ↔ Western')
}
await page.click('[role=tab]:has-text("Tử Vi")')
found.tuvi = (await text(page)).includes('Mệnh')
await page.click('[role=tab]:has-text("BaZi")')
found.bazi = (await text(page)).includes('Day master')
for (const [k, v] of Object.entries(found)) if (!v) fail(`Flow: ${k} not found`)

// Manifest and service worker.
const manifest = await page.evaluate(async () => (await fetch('manifest.webmanifest')).json())
if (manifest.display !== 'standalone' || !manifest.icons?.length || manifest.start_url !== './') fail('Manifest: missing fields')
for (const i of manifest.icons ?? []) {
  const s = await page.evaluate(async (src) => (await fetch(src)).status, i.src)
  if (s !== 200) fail(`Manifest icon ${i.src}: HTTP ${s}`)
}
const sw = await page.evaluate(async () => {
  const r = await Promise.race([navigator.serviceWorker.ready, new Promise((res) => setTimeout(() => res(null), 15000))])
  return Boolean(r && r.active)
})
if (!sw) fail('Service worker: not active')
const state = await ctx.storageState()
await ctx.close()

// ---------- 3. sizes and themes ----------
const ROUTES = ['#/today', '#/plan', '#/people', '#/people/sample-dana', '#/chat', '#/me']
const VIEWS = [
  { w: 390, h: 844 },
  { w: 1440, h: 900 },
]

async function audit(p) {
  return p.evaluate(() => {
    const out = { overflow: [], taps: [], contrast: [], jargon: [] }
    const W = document.documentElement.clientWidth
    if (document.documentElement.scrollWidth > W + 1) out.overflow.push(`page ${document.documentElement.scrollWidth} > ${W}`)
    for (const el of document.querySelectorAll('body *')) {
      const r = el.getBoundingClientRect()
      if (!r.width || !r.height) continue
      const cs = getComputedStyle(el)
      if (cs.visibility === 'hidden' || cs.display === 'none') continue
      if (r.right > W + 1 && !el.closest('.tbl-wrap, .sr, [aria-hidden=true]')) out.overflow.push(`${el.tagName.toLowerCase()}.${el.className} right=${Math.round(r.right)}`)
    }
    const targets = document.querySelectorAll('a[href], button, input:not([type=hidden]):not([type=file]), select, textarea, [role=tab], [role=switch], [role=radio]')
    for (const el of targets) {
      if (el.closest('.sr') || el.classList.contains('sr')) continue
      const r = el.getBoundingClientRect()
      if (!r.width || !r.height) continue
      if (el.matches('input[type=checkbox]')) {
        const l = el.closest('label')
        if (l && l.getBoundingClientRect().height >= 44) continue
      }
      if (r.height < 43.5 || r.width < 43.5) out.taps.push(`${el.tagName.toLowerCase()} "${(el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 30)}" ${Math.round(r.width)}x${Math.round(r.height)}`)
    }
    const parse = (c) => {
      const m = c.match(/rgba?\(([^)]+)\)/)
      if (!m) return null
      const [r, g, b, a = 1] = m[1].split(/[ ,/]+/).filter(Boolean).map(Number)
      return { r, g, b, a }
    }
    const lum = ({ r, g, b }) => {
      const f = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
    }
    const bgOf = (el) => {
      for (let e = el; e; e = e.parentElement) {
        const c = parse(getComputedStyle(e).backgroundColor)
        if (c && c.a > 0.5) return c
      }
      return parse(getComputedStyle(document.body).backgroundColor)
    }
    for (const el of document.querySelectorAll('body *')) {
      const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())
      if (!own || el.closest('svg, .sr, [aria-hidden=true]')) continue
      const r = el.getBoundingClientRect()
      if (!r.width || !r.height) continue
      const cs = getComputedStyle(el)
      if (cs.visibility === 'hidden' || Number(cs.opacity) < 0.5) continue
      if (el.matches(':disabled') || el.closest(':disabled')) continue
      const fg = parse(cs.color)
      const bg = bgOf(el)
      if (!fg || !bg) continue
      const [a, b] = [lum(fg) + 0.05, lum(bg) + 0.05]
      const ratio = Math.max(a, b) / Math.min(a, b)
      const size = parseFloat(cs.fontSize)
      const large = size >= 24 || (size >= 18.66 && Number(cs.fontWeight) >= 700)
      if (ratio < (large ? 3 : 4.5)) out.contrast.push(`"${el.textContent.trim().slice(0, 30)}" ${ratio.toFixed(2)}`)
    }
    const t = document.body.innerText
    for (const bad of ['undefined', 'NaN', '[object', 'not_public', 'null', 'sample-', 'localStorage', 'Infinity']) if (t.includes(bad)) out.jargon.push(bad)
    return out
  })
}

const matrix = []
for (const v of VIEWS) {
  for (const theme of ['light', 'dark']) {
    const c = await browser.newContext({ viewport: { width: v.w, height: v.h }, storageState: state })
    await c.addInitScript((t) => localStorage.setItem('guru.theme', JSON.stringify(t)), theme)
    const p = await c.newPage()
    const label = `${v.w}x${v.h} ${theme}`
    watch(p, label)
    await p.goto(`${BASE}#/today`)
    await p.waitForSelector('.tabbar .tab, .rail .navitem', { state: 'attached' })
    await p.waitForTimeout(300)
    const cell = { view: label, routes: {} }
    for (const r of ROUTES) {
      await go(p, r)
      await p.waitForTimeout(150)
      const a = await audit(p)
      counts.overflow += a.overflow.length
      counts.smallTaps += a.taps.length
      counts.lowContrast += a.contrast.length
      counts.jargon += a.jargon.length
      for (const k of ['overflow', 'taps', 'contrast', 'jargon']) for (const x of a[k].slice(0, 5)) fail(`${label} ${r} ${k}: ${x}`)
      cell.routes[r] = { overflow: a.overflow.length, taps: a.taps.length, contrast: a.contrast.length, jargon: a.jargon.length }
      if (SHOTS) await p.screenshot({ path: join(SHOTS, `${v.w}-${theme}-${r.replace(/[#/]+/g, '_')}.png`), fullPage: false })
    }
    const themed = await p.evaluate(() => [document.documentElement.dataset.theme, document.querySelector('meta[name=theme-color]').content])
    if (themed[0] !== theme) fail(`${label}: theme not applied`)
    if (themed[1] !== (theme === 'dark' ? '#0b0b0b' : '#f1f1ee')) fail(`${label}: theme-color meta is ${themed[1]}`)
    matrix.push(cell)
    await c.close()
  }
}

await browser.close()
stopServer()

const summary = { ok: failures.length === 0, found, manifest: { name: manifest.name, icons: manifest.icons?.length }, serviceWorker: sw, counts, failures: failures.slice(0, 60) }
console.log(JSON.stringify(summary, null, 2))
process.exit(failures.length ? 1 : 0)
