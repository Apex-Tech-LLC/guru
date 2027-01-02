import { readFileSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from 'playwright'
import { launch } from '../../docs/leaf/prototype/browser.mjs'

const sample = JSON.parse(readFileSync(new URL('../../docs/leaf/prototype/user.json', import.meta.url), 'utf8'))
const axe = readFileSync(new URL('../../node_modules/axe-core/axe.min.js', import.meta.url), 'utf8')
let launching, scrolling, base = process.env.GURU_URL
/** A browser that is already open can be handed over; whoever opened it closes it */
export function configure(url, browser) { base = url; if (browser) launching = browser }
export async function shutdown() {
  for (const pending of [launching, scrolling]) if (pending) await (await pending).close()
  launching = undefined; scrolling = undefined
}
async function withScrollbars() {
  for (const how of [{}, { channel: 'msedge' }, { channel: 'chrome' }]) {
    try { return await chromium.launch({ headless: true, ignoreDefaultArgs: ['--hide-scrollbars'], ...how }) } catch { /* Use the installed browser. */ }
  }
  throw new Error('No browser with visible scrollbars is available.')
}
const textValues = value => typeof value === 'string' ? [value] : value && typeof value === 'object' ? Object.values(value).flatMap(textValues) : []

export async function open(o = {}) {
  if (!base) throw new Error('Run browser checks through tests/browser/run.mjs.')
  const url = o.url ?? base
  const browser = await (o.scrollbars ? scrolling ??= withScrollbars() : launching ??= launch())
  const width = o.width ?? 390, data = o.data === undefined ? structuredClone(sample) : o.data
  const ctx = await browser.newContext({
    viewport: { width, height: o.height ?? 844 }, deviceScaleFactor: o.scale ?? 1,
    isMobile: width < 700, hasTouch: width < 700, colorScheme: o.theme ?? 'light',
    locale: o.locale ?? 'en-US', timezoneId: o.zone ?? 'America/Los_Angeles',
    reducedMotion: o.motion ? 'no-preference' : 'reduce', ...(o.userAgent ? { userAgent: o.userAgent } : {}),
  })
  await ctx.addInitScript(({ data, beta, choice, ios, platform, storage, session, standalone }) => {
    // A reload must keep changes made by the app.
    if (!localStorage.getItem('__guru_check_seed')) {
      if (data !== null) localStorage.setItem('guru.data.v2', typeof data === 'string' ? data : JSON.stringify(data))
      localStorage.setItem('guru.beta', JSON.stringify(beta ?? { unlocked: data !== null, onboarded: data !== null }))
      if (choice) localStorage.setItem('guru.theme', JSON.stringify(choice))
      localStorage.setItem('__guru_check_seed', '1')
    }
    for (const [key, value] of Object.entries(session ?? {})) if (sessionStorage.getItem(key) === null) sessionStorage.setItem(key, value)
    if (storage) {
      window.__guruStorageMode = storage
      const set = Storage.prototype.setItem, get = Storage.prototype.getItem
      window.__guruStorageLimit = Object.values(localStorage).reduce((sum,text) => sum + text.length, 0)
      Storage.prototype.setItem = function(key, value) {
        if (this === localStorage && window.__guruStorageMode === 'capacity') {
          const size = Object.entries(localStorage).reduce((sum,[k,v]) => sum + (k === key ? 0 : v.length), String(value).length)
          if (size > window.__guruStorageLimit) throw new DOMException('Storage full', 'QuotaExceededError')
        } else if (this === localStorage && window.__guruStorageMode !== 'ok') throw new DOMException('Storage unavailable', window.__guruStorageMode === 'full' ? 'QuotaExceededError' : 'SecurityError')
        return set.call(this, key, value)
      }
      Storage.prototype.getItem = function(key) {
        if (this === localStorage && window.__guruStorageMode === 'blocked') throw new DOMException('Storage unavailable', 'SecurityError')
        return get.call(this, key)
      }
    }
    // A Mac has no touch screen, whatever the computer that runs the check has
    if (platform) { Object.defineProperty(navigator, 'platform', { get: () => platform }); Object.defineProperty(navigator, 'maxTouchPoints', { get: () => 0 }) }
    // GURU opened from the home screen
    if (standalone) Object.defineProperty(navigator, 'standalone', { get: () => true })
    if (ios) {
      Object.defineProperty(navigator, 'platform', { get: () => ios === 'ipad' ? 'MacIntel' : 'iPhone' })
      Object.defineProperty(navigator, 'maxTouchPoints', { get: () => 5 })
    }
  }, { data, beta: o.beta, choice: o.choice, ios: o.ios, platform: o.platform, storage:o.storage, session:o.session, standalone: o.standalone })
  // Cookies the browser left before, as name/value pairs of the page's own address
  if (o.cookies) await ctx.addCookies(o.cookies.map(cookie => ({ url, secure: true, sameSite: 'Lax', ...cookie })))
  let blocked, blockedRequests = 0
  const failure = new Promise(resolve => { blocked = resolve })
  if (o.block) await ctx.route(o.block, async route => { if (!route.request().serviceWorker()) blockedRequests++; await route.abort('failed'); blocked() })
  if (o.broken) await ctx.route(o.broken, route => route.fulfill({ contentType: 'text/javascript', body: 'export default function Broken(){throw new Error("A test page failed")}' }))
  const page = await ctx.newPage(), errors = []
  page.setDefaultTimeout(5000)
  page.on('pageerror', error => errors.push('script: ' + error.message))
  page.on('console', message => { if (message.type() === 'error') errors.push('console: ' + message.text()) })
  page.on('requestfailed', request => { if (!request.failure()?.errorText.includes('ERR_ABORTED')) errors.push('request: ' + request.url()) })
  page.on('response', response => { if (response.status() >= 400) errors.push('HTTP ' + response.status() + ': ' + response.url()) })
  const now = new Date(o.now ?? '2027-01-07T14:08:00-08:00')
  if (o.clock) await page.clock.install({ time: now })
  else await page.clock.setFixedTime(now)
  const at = o.at ?? '#/today'
  await page.goto(url + (o.invite ? '?invite=' + encodeURIComponent(o.invite) : '') + at)
  await page.locator('.g-app h1').waitFor({ timeout: 8000 }).catch(async error => { const details = errors.join(' | ') + ' DOM: ' + (await page.locator('body').innerText()).slice(0, 500); await ctx.close(); throw new Error(error.message + ' ' + details) })
  if (o.offline) {
    await page.evaluate(async () => { await navigator.serviceWorker.ready })
    await page.reload()
    await page.waitForFunction(() => !!navigator.serviceWorker.controller)
    await ctx.setOffline(true)
  }
  /** The browser's own "install this?", made up: it comes after the app has started, and answering it takes `outcome` ('accepted' or 'dismissed'). `window.__guruPrompts` counts how often it was asked */
  const installPrompt = outcome => page.evaluate(outcome => {
    const event = new Event('beforeinstallprompt', { cancelable: true })
    let answer
    event.userChoice = new Promise(ok => { answer = ok })
    event.prompt = async () => { window.__guruPrompts = (window.__guruPrompts ?? 0) + 1; setTimeout(() => answer({ outcome, platform: 'web' })) }
    window.dispatchEvent(event)
  }, outcome)
  if (o.installPrompt) await installPrompt(o.installPrompt)
  const t = {
    page, context: ctx, installPrompt, errors, blocked: failure, get blockedRequests() { return blockedRequests },
    async tab(at = '#/today') {
      const next = await ctx.newPage(), errors = []
      next.setDefaultTimeout(8000)
      next.on('pageerror', error => errors.push('script: ' + error.message))
      next.on('console', message => { if (message.type() === 'error') errors.push('console: ' + message.text()) })
      next.on('requestfailed', request => { if (!request.failure()?.errorText.includes('ERR_ABORTED')) errors.push('request: ' + request.url()) })
      await next.clock.setFixedTime(now)
      await next.goto(url + at)
      await next.locator('.g-app h1').waitFor()
      return { page:next, errors, close:() => next.close() }
    },
    async go(hash) {
      await page.evaluate(hash => new Promise(resolve => {
        if (location.hash === hash) { resolve(); return }
        addEventListener('hashchange', resolve, { once: true }); location.hash = hash
      }), hash)
      await page.locator('.g-app h1').waitFor()
    },
    async call(name, ...args) {
      // A page that has just loaded again may not have run its first script yet.
      await page.waitForFunction(() => window.__guruShell)
      return page.evaluate(({ name, args }) => window.__guruShell[name](...args), { name, args })
    },
    async stored() { return page.evaluate(() => { const raw = localStorage.getItem('guru.data.v2'); try { return JSON.parse(raw ?? 'null') } catch { return raw } }) },
    async move(time, { sleep = false } = {}) {
      if (sleep) {
        await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')) })
        if (o.clock) await page.clock.setSystemTime(new Date(time))
        else await page.clock.setFixedTime(new Date(time))
        await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' }); document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('pageshow')); window.dispatchEvent(new Event('focus')) })
      } else if (o.clock) await page.clock.fastForward(new Date(time).getTime() - await page.evaluate(() => Date.now()))
      else { await page.clock.setFixedTime(new Date(time)); await page.evaluate(() => window.dispatchEvent(new Event('focus'))) }
    },
    async audit(name, exceptions = []) {
      for (const exception of exceptions) if (!exception.name || !exception.reason) throw new Error('Every audit exception needs a name and a reason.')
      const saved = await t.stored()
      const words = [...textValues(saved), ...textValues(data)]
      const found = await page.evaluate(({ words, exceptions }) => {
        const visible = el => el.getClientRects().length && !el.closest('[inert],[aria-hidden="true"]') && getComputedStyle(el).visibility !== 'hidden'
        const findings = [], W = document.documentElement.clientWidth
        const wide = () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1
        if (wide()) findings.push('sideways overflow')
        const prior = document.documentElement.style.fontSize
        document.documentElement.style.fontSize = '200%'
        if (wide()) findings.push('sideways overflow at 200% text')
        for (const el of document.querySelectorAll('button,a,input,select,textarea,summary,[role="slider"]')) {
          if (!visible(el)) continue
          const r = el.getBoundingClientRect()
          if (r.right > document.documentElement.clientWidth + 1 || r.left < -1) findings.push('cut off at 200%: ' + (el.ariaLabel ?? el.textContent).trim().slice(0, 40))
        }
        document.documentElement.style.fontSize = prior
        for (const el of document.querySelectorAll('button,a,input,select,textarea,summary,[role="slider"]')) {
          if (!visible(el)) continue
          const r = el.getBoundingClientRect(), pseudo = getComputedStyle(el, '::before')
          const extra = pseudo.content !== 'none' && pseudo.position === 'absolute' ? 12 : 0
          const min = W < 360 && el.closest('.g-month,.g-record,.g-week7') ? 36 : 43.5
          if (r.width < min || r.height + extra < 43.5) findings.push('small target: ' + (el.ariaLabel ?? el.textContent).trim().slice(0, 40))
        }
        const walker = document.createTreeWalker(document.querySelector('.g-app'), NodeFilter.SHOW_TEXT), pieces = []
        while (walker.nextNode()) {
          const node = walker.currentNode, el = node.parentElement, text = node.textContent.trim()
          if (!text || !visible(el)) continue
          if (parseFloat(getComputedStyle(el).fontSize) < 12) findings.push('small text: ' + text.slice(0, 40))
          // Saved words belong to the reader and are never edited by this audit.
          if (!words.some(own => own === text || own.includes(text))) pieces.push(text)
        }
        const text = pieces.join('\n')
        const leaks = /\b(?:undefined|NaN|null|not_public)\b|sample-/g
        for (const match of text.matchAll(leaks)) findings.push('leaked word: ' + match[0])
        const banned = /\b(?:energ(?:y|ies)|vibes?|universe|cosmic|align|journey|embrace|navigate|unlock|harness|manifest|elevate|empower|tapestry|delve|destiny|fate|doom|curse|consider)\b|lean into|hold space|show up as|remember that|perfect time to|now is the time|trust the process|bad luck|bring receipts|big swing|low.hanging|circle back|touch base|move the needle|on the same page|ballpark|bandwidth|double down|bite the bullet|piece of cake|get a grip|!|\u2014/gi
        for (const match of text.matchAll(banned)) if (!exceptions.some(x => x.word === match[0])) findings.push('banned words: ' + match[0])
        const seen = new Set()
        for (const raw of text.match(/[^.!?\n]+[.!?]+/g) ?? []) {
          const sentence = raw.trim().toLowerCase()
          if (sentence.length > 14 && seen.has(sentence) && !exceptions.some(x => x.sentence?.trim().toLowerCase() === sentence)) findings.push('same sentence twice: ' + raw.trim())
          seen.add(sentence)
        }
        return [...new Set(findings)]
      }, { words, exceptions })
      if (!await page.evaluate(() => !!window.axe)) await page.addScriptTag({ content: axe })
      const accessibility = await page.evaluate(async () => {
        const result = await window.axe.run(document.querySelector('.g-app'), { preload: false, iframes: false, resultTypes: ['violations'], runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa'] } })
        return result.violations.map(v => v.id + ': ' + v.nodes.map(n => n.target.join(' ')).join(', '))
      })
      const all = [...found, ...accessibility, ...errors.splice(0)]
      if (all.length) throw new Error(name + ': ' + all.join(' | '))
    },
    async shot(name) {
      if (!process.env.SHOTS) return
      mkdirSync(process.env.SHOTS, { recursive: true })
      await page.screenshot({ path: resolve(process.env.SHOTS, name + '.png'), fullPage: true })
    },
    async close() { await ctx.close() },
  }
  return t
}
