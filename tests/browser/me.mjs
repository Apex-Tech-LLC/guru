import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { open } from './harness.mjs'

const sample = JSON.parse(readFileSync(new URL('../../docs/leaf/prototype/user.json', import.meta.url), 'utf8'))
const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Mobile/15E148 Safari/604.1'
const windows = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36'
const android = 'Mozilla/5.0 (Linux; Android 16; Pixel 10) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36'

async function withApp(options, check) { const t = await open({ at: '#/me', userAgent: options.width > 700 ? windows : android, ...options }); try { await check(t) } finally { await t.close() } }
const changed = (fn, ...more) => { const data = structuredClone(sample); fn(data); return data }
const nobody = data => { data.profile.name = ''; delete data.profile.birth; Object.assign(data, { people: [], meetings: [], goals: [], dates: [], pulses: [], reviews: [] }) }

const dialog = t => t.page.getByRole('dialog')
const toast = (t, words) => t.page.locator('.g-toast').filter({ hasText: words }).waitFor()
const undo = t => t.page.locator('.g-toast').getByRole('button', { name: 'Undo', exact: true }).click()
const words = text => text.replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim()
const open_ = (t, title) => t.page.locator('.g-row', { has: t.page.locator('.g-row-t > b', { hasText: new RegExp('^' + title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$') }) }).first()
const sub = async (t, title) => words(await open_(t, title).locator('.g-row-t > span').innerText())
const press = (root, name) => root.getByRole('button', { name, exact: true }).click()
const hash = t => t.page.evaluate(() => decodeURIComponent(location.hash))
const sheetGone = t => dialog(t).waitFor({ state: 'detached' })
const sheetOf = async (t, title) => { await open_(t, title).click(); const d = dialog(t); await d.waitFor(); return d }
const settings = async t => (await t.stored()).settings
const download = async (t, act) => {
  const [file] = await Promise.all([t.page.waitForEvent('download'), act()])
  const path = await file.path()
  return { name: file.suggestedFilename(), text: readFileSync(path, 'utf8') }
}
/** What a backup that GURU saved looks like, with as many of the counts as are asked for */
const backupText = (over = {}, exported = '2027-01-04T05:12:00.000Z') => {
  const data = structuredClone(sample)
  Object.assign(data, over)
  return JSON.stringify({ app: 'guru', exported, data, drafts: [] })
}
/** Reaches Me from Today, so that Back has somewhere to go */
const viaToday = async t => { await t.go('#/today'); await t.page.getByRole('link', { name: 'Me', exact: true }).click(); await t.page.waitForFunction(() => location.hash === '#/me') }
/** A Safari tab on an iPhone knows neither of the two that notes need; only the app on its home screen does */
async function withoutNotes(t) {
  await t.page.addInitScript(() => { delete window.PushManager; delete window.Notification })
  await t.page.reload(); await t.page.locator('.g-app h1').waitFor()
}
/** A browser that can take notes from a server, without asking a real push service. `answer` is what the person says when the browser asks */
async function withNotes(t, answer = 'granted') {
  await t.page.addInitScript(answer => {
    let permission = 'default', taken = null
    Object.defineProperty(Notification, 'permission', { configurable: true, get: () => permission })
    Notification.requestPermission = async () => permission = answer
    PushManager.prototype.getSubscription = async () => taken
    PushManager.prototype.subscribe = async () => taken = {
      endpoint: 'https://push.example.com/this-device', unsubscribe: async () => { taken = null; return true },
      toJSON: () => ({ endpoint: 'https://push.example.com/this-device', keys: { p256dh: 'p', auth: 'a' } }),
    }
  }, answer)
  await t.page.reload(); await t.page.locator('.g-app h1').waitFor()
}
const sentence = (d, words) => d.getByText(words, { exact: true }).waitFor()
/** The made-up server answers 400 and 401 on purpose. The browser reports those, and nothing else may be reported. */
const answeredOnPurpose = t => { const found = t.errors.splice(0); assert.ok(found.every(text => /HTTP 40[01]|Failed to load resource/.test(text)), found.join(' | ')) }
const HOST = 'https://guru.example.com'
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }
const answer = (route, data, status = 200) => route.fulfill({ status, headers: cors, contentType: 'application/json', body: JSON.stringify(data) })
/** A made-up GURU server. `state` says what it does, and `calls` keeps what it was asked. */
async function madeUpServer(t, state = {}) {
  const calls = []
  await t.context.route(HOST + '/**', async route => {
    const request = route.request(), path = new URL(request.url()).pathname, body = request.postData() ? JSON.parse(request.postData()) : null
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors })
    calls.push({ path, body, auth: request.headers().authorization })
    if (state.down) return route.abort('failed')
    if (path === '/app/me' && request.method() === 'GET') return state.expired ? answer(route, null, 401) : answer(route, { ok: true, data: {} })
    if (path === '/app/me') {
      if (state.expired) return answer(route, null, 401)
      return answer(route, { ok: true, data: { enabled: body.enable, shown_once: true, feed_url: body.enable ? `/feed/${body.rotate ? 'NEWSECRET' : 'SECRETLINK'}.ics` : null } })
    }
    if (path.endsWith('/request-otp')) return state.noEmail ? answer(route, {}, 400) : answer(route, { otpId: 'otp-1' })
    if (path.endsWith('/auth-with-otp')) return body.password === '123456' ? answer(route, { token: 'TOKEN-1', record: { email: 'sam@example.com' } }) : answer(route, {}, 400)
    if (path === '/app/push' && request.method() === 'GET') return state.expired ? answer(route, null, 401) : answer(route, { ok: true, data: { vapid_public_key: 'key', subscribed: true, devices: state.devices ?? 2 } })
    if (path === '/app/push' && body.action !== 'test') { state.devices = (state.devices ?? 2) + (body.action === 'subscribe' ? 1 : -1); return answer(route, { ok: true, data: { subscribed: body.action === 'subscribe', devices: state.devices } }) }
    if (path === '/app/push') return state.expired ? answer(route, null, 401) : answer(route, { ok: true, data: { sent: state.sent ?? 2, failed: state.failed ?? 1 } })
    return answer(route, null, 404)
  })
  return { calls, state }
}
const signedIn = (extra = {}) => changed(data => { data.settings.serverUrl = HOST; data.settings.serverToken = 'TOKEN-1'; Object.assign(data.settings, extra) })
const serverSheet = async t => { await t.page.getByText('Advanced', { exact: true }).click(); return sheetOf(t, 'Your own GURU server') }
const choose = (t, name, text) => t.page.locator('input[type=file]').setInputFiles({ name, mimeType: 'application/json', buffer: Buffer.from(text) })

export const checks = {
  async samPage() {
    for (const [width, theme] of [[390, 'light'], [1280, 'dark']]) await withApp({ width, theme }, async t => {
      assert.equal(words(await t.page.locator('h1').innerText()), 'Sam')
      assert.match(words(await t.page.locator('.g-id .g-sub').first().innerText()), /^Born March 14, 1990, about 8:30 am, in Hồ Chí Minh City$/)
      await t.page.getByRole('button', { name: 'Edit your birth details' }).waitFor()
      const days = t.page.locator('.g-rate')
      assert.equal(await days.count(), 14)
      assert.equal((await t.page.locator('.g-record > span').allInnerTexts()).length, 7)
      const rings = await days.evaluateAll(all => all.map(b => Number(b.querySelector('.g-ring').dataset.v)))
      assert.equal(rings.filter(v => v > 0).length, 12, 'twelve rated days show a ring')
      assert.ok(rings.every(v => v >= 0 && v <= 3))
      for (const name of ['Spot on', 'Partly', 'Not really', 'Not rated']) await t.page.locator('.g-legend').getByText(name, { exact: true }).waitFor()
      await t.page.getByRole('heading', { name: 'What has worked' }).waitFor()
      await t.page.getByRole('heading', { name: 'Your chart' }).waitFor()
      assert.equal(await sub(t, 'Where you are now'), 'Los Angeles')
      assert.equal(await sub(t, 'Hours you are up'), '7 am to 10 pm')
      assert.equal(await sub(t, 'Work'), 'Monday to Friday, 9 am to 5 pm')
      assert.equal(await sub(t, 'Dates to remember'), '3 dates, 1 of them lunar')
      const mine = `Like my ${width < 700 ? 'phone' : 'computer'}`
      assert.equal(await sub(t, 'Light or dark'), mine)
      assert.equal(await sub(t, 'Clock'), mine)
      await t.page.getByText('Advanced', { exact: true }).click()
      assert.equal(await sub(t, 'AI answers'), 'Off. Ask works without it')
      assert.equal(await sub(t, 'Your own GURU server'), 'Not connected')
      await t.audit('Sam on Me at ' + width)
    })
  },
  async rateADay() {
    await withApp({}, async t => {
      const before = (await t.stored()).pulses.length
      const day = t.page.locator('.g-rate').filter({ has: t.page.locator('.g-ring[data-v="0"]') }).first()
      const date = await day.getAttribute('data-date')
      await day.click()
      await dialog(t).waitFor()
      assert.equal(await hash(t), '#/me?sheet=rate:' + date, 'the date is the id of the sheet')
      await press(dialog(t), 'Save')
      await dialog(t).getByText('Choose one answer.').waitFor()
      await dialog(t).getByRole('radio', { name: 'Partly' }).click().catch(() => dialog(t).getByText('Partly', { exact: true }).click())
      await press(dialog(t), 'Save'); await sheetGone(t)
      await toast(t, 'Saved.')
      assert.equal((await t.stored()).pulses.length, before + 1)
      assert.equal(await t.page.locator(`.g-rate[data-date="${date}"] .g-ring`).getAttribute('data-v'), '2')
      await t.page.waitForFunction(date => document.activeElement?.getAttribute('data-date') === date, date)
      await t.audit('after rating a day')
    })
  },
  async noBirthdayAndNoName() {
    const nothing = changed(nobody)
    for (const width of [390, 1280]) await withApp({ width, data: nothing }, async t => {
      assert.equal(words(await t.page.locator('h1').innerText()), 'Me')
      await t.page.getByText('GURU does not know your birthday yet.', { exact: true }).waitFor()
      assert.equal(await t.page.locator('.g-id [data-day="blank"]').count(), 1, 'a blank leaf stands for the birthday')
      assert.equal(await t.page.getByRole('button', { name: 'Edit your birth details' }).count(), 0)
      assert.equal(await t.page.getByRole('heading', { name: 'Is GURU right about you?' }).count(), 0)
      assert.equal(await t.page.getByRole('heading', { name: 'What has worked' }).count(), 0)
      await t.page.getByText('Your chart and your good hours start with your birthday.', { exact: true }).waitFor()
      await t.audit('no birthday at ' + width)
      await press(t.page, 'Add your birthday')
      await t.page.waitForFunction(() => location.hash === '#/welcome/1')
    })
    await withApp({ data: changed(data => { data.profile.name = ''; }) }, async t => {
      assert.equal(words(await t.page.locator('h1').innerText()), 'Me', 'no name is Me')
    })
  },
  async madeUpBirthday() {
    const made = changed(data => { data.profile.sampleBirth = true })
    await withApp({ data: made }, async t => {
      await t.page.getByText('This is a made-up birthday.', { exact: true }).waitFor()
      assert.equal(await t.page.getByRole('button', { name: 'Edit your birth details' }).count(), 0, 'no pen for a birthday GURU made up')
      await t.page.getByRole('link', { name: 'Use my birthday' }).click().catch(() => t.page.getByRole('button', { name: 'Use my birthday' }).click())
      await t.page.waitForFunction(() => location.hash === '#/welcome/1')
    })
    await withApp({ data: made, width: 1280 }, async t => { await t.audit('made-up birthday') })
  },
  async guessedTime() {
    const guessed = changed(data => { data.profile.discovery = { at: '2027-01-01T00:00:00.000Z', answers: {} } })
    await withApp({ data: guessed }, async t => {
      await t.page.getByText('The time is GURU’s guess from your answers.', { exact: true }).waitFor()
      await t.page.getByRole('button', { name: 'Edit your birth details' }).click()
      await t.page.waitForFunction(() => location.hash === '#/welcome/1?edit')
    })
  },
  async whereSheet() {
    await withApp({}, async t => {
      const d = await sheetOf(t, 'Where you are now'); assert.equal(words(await d.getByRole('heading').first().innerText()), 'Where are you now?')
      await d.getByText('Los Angeles', { exact: true }).waitFor()
      await d.getByRole('button', { name: 'Change the city' }).click()
      await press(d, 'Save')
      await d.getByText('Choose a city from the list.', { exact: true }).waitFor()
      assert.equal(await d.getByRole('combobox', { name: 'City' }).evaluate(el => document.activeElement === el), true, 'the cursor goes into the field')
      assert.equal(await d.locator('[role=alert]').count() + await d.locator('.g-error').count() > 0, true)
      await d.getByRole('combobox', { name: 'City' }).fill('Ho Chi Minh')
      await d.getByRole('option').first().click()
      await d.getByText('The time in Hồ Chí Minh City is not the time on this phone. GURU uses this city when the two match.', { exact: true }).waitFor()
      await t.audit('where sheet with a city that disagrees')
      await press(d, 'Save'); await sheetGone(t); await toast(t, 'Your city is saved.')
      assert.match((await t.stored()).profile.currentPlace.name, /^Hồ Chí Minh City/)
      assert.equal(await sub(t, 'Where you are now'), 'Hồ Chí Minh City, but this phone shows another time zone')
      const d2 = await sheetOf(t, 'Where you are now')
      await d2.getByRole('button', { name: 'Change the city' }).click()
      await d2.getByRole('combobox', { name: 'City' }).fill('Los Angeles'); await d2.getByRole('option').first().click()
      assert.equal(await d2.getByText(/is not the time on this phone/).count(), 0, 'a city that agrees needs no warning')
      await press(d2, 'Save'); await sheetGone(t)
      assert.equal(await sub(t, 'Where you are now'), 'Los Angeles')
    })
  },
  async hoursSheet() {
    await withApp({}, async t => {
      let d = await sheetOf(t, 'Hours you are up')
      await d.getByText('GURU only shows good hours while you are up.', { exact: true }).waitFor()
      assert.equal(await d.getByLabel('You get up').inputValue(), '07:00')
      await d.getByLabel('You get up').fill('06:30'); await d.getByLabel('You go to bed').fill('06:30')
      await press(d, 'Save')
      await d.getByText('Choose different start and end times.', { exact: true }).waitFor()
      assert.equal(await d.getByLabel('You go to bed').getAttribute('aria-invalid'), 'true')
      assert.equal(await d.getByLabel('You get up').evaluate(el => el === document.activeElement), false)
      await d.getByLabel('You go to bed').fill('')
      await press(d, 'Save')
      await d.getByText('Enter a time.', { exact: true }).waitFor()
      assert.equal(await d.getByLabel('You go to bed').evaluate(el => el === document.activeElement), true, 'the cursor goes to the field that is missing')
      await d.getByLabel('You go to bed').fill('00:30')
      await press(d, 'Save').catch(() => {}); await sheetGone(t); await toast(t, 'Your hours are saved.')
      assert.deepEqual((await settings(t)).waking, [6.5, 0.5])
      assert.equal(await sub(t, 'Hours you are up'), '6:30 to 12:30 am')
    })
    await withApp({}, async t => {
      let d = await sheetOf(t, 'Hours you are up')
      await d.getByLabel('You get up').fill('05:00')
      await t.page.keyboard.press('Escape'); await sheetGone(t)
      assert.deepEqual((await settings(t)).waking, [7, 22], 'leaving halfway changes nothing')
      d = await sheetOf(t, 'Hours you are up')
      await d.getByText('You started this earlier.', { exact: true }).waitFor()
      assert.equal(await d.getByLabel('You get up').inputValue(), '05:00')
      const drafts = await t.page.evaluate(() => Object.entries(localStorage).filter(([k]) => k.startsWith('guru.draft.')).map(([k, v]) => k + v).join('\n'))
      assert.ok(!/waking|serverToken|"ai"|calendarApp/.test(drafts), 'a draft holds only what the form shows')
      await press(d, 'Start over'); assert.equal(await d.getByLabel('You get up').inputValue(), '07:00')
      await d.getByLabel('You get up').fill('08:00'); await d.getByLabel('You get up').press('Enter'); await sheetGone(t)
      assert.deepEqual((await settings(t)).waking, [8, 22], 'Enter in a field saves')
      assert.equal(await t.page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('guru.draft.')).length), 0, 'the draft is gone after saving')
    })
  },
  async workSheet() {
    await withApp({}, async t => {
      let d = await sheetOf(t, 'Work')
      assert.equal(await d.getByRole('button', { name: 'Monday' }).getAttribute('aria-pressed'), 'true')
      assert.equal(await d.getByRole('button', { name: 'Saturday' }).getAttribute('aria-pressed'), 'false')
      await d.getByRole('button', { name: 'Saturday' }).click(); await d.getByRole('button', { name: 'Friday' }).click(); await d.getByRole('button', { name: 'Thursday' }).click()
      await d.getByLabel('Work ends').fill('09:00')
      await press(d, 'Save')
      await d.getByText('Choose different start and end times.', { exact: true }).waitFor()
      await d.getByLabel('Work ends').fill('18:30')
      await press(d, 'Save'); await sheetGone(t); await toast(t, 'Your work days are saved.')
      assert.deepEqual((await settings(t)).workdays, [1, 2, 3, 6])
      assert.equal(await sub(t, 'Work'), 'Monday to Wednesday and Saturday, 9 am to 6:30 pm'.replace('Wednesday and Saturday', 'Wednesday and Saturday'))
      d = await sheetOf(t, 'Work')
      for (const day of ['Monday', 'Tuesday', 'Wednesday', 'Saturday']) await d.getByRole('button', { name: day }).click()
      assert.equal(await d.getByLabel('Work starts').count(), 0, 'with no day the hours are not asked')
      await press(d, 'Save'); await sheetGone(t)
      const kept = await settings(t)
      assert.deepEqual(kept.workdays, []); assert.deepEqual(kept.workHours, [9, 18.5], 'no day is fine and the hours stay')
      assert.equal(await sub(t, 'Work'), 'No fixed days')
      await t.audit('after work days')
    })
    await withApp({ data: changed(data => { data.settings.workdays = [5, 6, 0, 1]; data.settings.clock = '24' }) }, async t => {
      assert.equal(await sub(t, 'Work'), 'Friday to Monday, 09:00 to 17:00')
      assert.equal(await sub(t, 'Hours you are up'), '07:00 to 22:00')
    })
  },
  async lookAndClock() {
    await withApp({}, async t => {
      let d = await sheetOf(t, 'Light or dark')
      await press(d, 'Dark')
      await t.page.waitForFunction(() => document.documentElement.dataset.theme === 'dark')
      assert.equal(await t.page.evaluate(() => JSON.parse(localStorage.getItem('guru.theme'))), 'dark')
      assert.equal(await d.count(), 1, 'the sheet stays while the choice works')
      await press(d, 'Like my phone')
      await t.page.waitForFunction(() => document.documentElement.dataset.theme !== 'dark')
      await press(d, 'Done'); await sheetGone(t)
      assert.equal(await t.page.locator('.g-toast').count(), 0, 'a choice that works at once needs no toast')
      assert.equal(await sub(t, 'Light or dark'), 'Like my phone')
      d = await sheetOf(t, 'Clock')
      await d.getByText('It is 2:08 pm now.', { exact: true }).waitFor()
      await press(d, '24 hours')
      await d.getByText('It is 14:08 now.', { exact: true }).waitFor()
      assert.equal((await settings(t)).clock, '24')
      await press(d, '12 hours'); await d.getByText('It is 2:08 pm now.', { exact: true }).waitFor()
      await press(d, 'Done'); await sheetGone(t)
      assert.equal(await sub(t, 'Clock'), '12 hours')
      assert.equal(await sub(t, 'Hours you are up'), '7 am to 10 pm')
    })
  },
  async switches() {
    await withApp({}, async t => {
      const lunar = t.page.getByRole('switch', { name: 'Vietnamese lunar calendar' }), astro = t.page.getByRole('switch', { name: 'Show astrology terms' })
      assert.equal(await lunar.getAttribute('aria-checked'), 'true'); assert.equal(await astro.getAttribute('aria-checked'), 'false')
      await lunar.click(); await astro.click()
      assert.equal(await lunar.getAttribute('aria-checked'), 'false'); assert.equal(await astro.getAttribute('aria-checked'), 'true')
      const saved = await settings(t)
      assert.equal(saved.lunar, false); assert.equal(saved.readingStyle, 'astro')
      assert.equal(await t.page.locator('.g-toast').count(), 0, 'a switch needs no toast')
      await t.page.locator('.g-me-wheel svg').waitFor()
      await t.audit('astrology terms on')
    })
  },
  async wheelThatDoesNotLoad() {
    await withApp({ block: /\/Wheel-[^/]*\.js/, data: changed(data => { data.settings.readingStyle = 'astro' }) }, async t => {
      await t.blocked; await t.page.getByRole('button', { name: 'Show the chart', exact: true }).waitFor()
      await t.page.locator('.g-me-wheel').waitFor({ state: 'detached' })
      assert.equal(words(await t.page.locator('h1').innerText()), 'Sam', 'the rest of Me stays')
      await t.page.getByRole('heading', { name: 'Your data' }).waitFor()
      const found = t.errors.splice(0); assert.ok(found.every(text => /Wheel|Failed to (load resource|fetch)|did not load/.test(text)), found.join(' | '))
    })
  },
  async backupAndKeptCopies() {
    const secret = changed(data => { data.settings.ai = { kind: 'gemini', key: 'SECRET-KEY' }; data.settings.serverToken = 'SECRET-TOKEN'; data.settings.backup.at = '2027-01-06T20:00:00-08:00'; data.rev = data.settings.backup.rev + 3 })
    await withApp({ data: secret }, async t => {
      await t.page.getByText('Last backup yesterday. 3 changes since then.', { exact: true }).waitFor()
      assert.equal(await t.page.getByText('An older file is kept on this phone').count(), 0)
      const file = await download(t, () => press(t.page, 'Save a backup'))
      assert.match(file.name, /^guru-backup-2027-01-07\.json$/)
      assert.ok(!/SECRET/.test(file.text), 'neither the AI key nor the server token goes into a backup')
      await toast(t, 'Your backup is in your downloads.')
      await t.page.getByText('Last backup today. Nothing changed since then.', { exact: true }).waitFor()
      // Two older files, as a restore or a repair leaves them
      const older = JSON.stringify({ version: 2, settings: { ai: { kind: 'gemini', key: 'SECRET-KEY' }, serverToken: 'SECRET-TOKEN' }, profile: { name: 'Old' }, people: [] })
      await t.page.evaluate(text => { localStorage.setItem('guru.backup.1798000000000.1', text); localStorage.setItem('guru.recovery.1797000000000.1', text) }, older)
      await t.page.reload(); await t.page.locator('h1').waitFor()
      assert.equal(await t.page.getByText('An older file is kept on this phone').count(), 2)
      await t.audit('with older files')
      const first = t.page.locator('.g-kept').first()
      const saved = await download(t, () => press(first, 'Save it'))
      assert.match(saved.name, /^guru-older-\d{4}-\d{2}-\d{2}\.json$/)
      assert.ok(!/SECRET/.test(saved.text), 'no key in an older file either')
      assert.equal(JSON.parse(saved.text).profile.name, 'Old')
      await toast(t, 'The file is in your downloads.')
      await press(first, 'Delete it')
      await toast(t, 'The older file is deleted.')
      assert.equal(await t.page.locator('.g-kept').count(), 1, 'the list is read again at once')
      await undo(t)
      await t.page.waitForFunction(() => document.querySelectorAll('.g-kept').length === 2)
      assert.ok(await t.page.evaluate(() => localStorage.getItem('guru.backup.1798000000000.1') !== null), 'Undo puts the same file back')
      await press(t.page.locator('.g-kept').first(), 'Delete it'); await press(t.page.locator('.g-kept').first(), 'Delete it')
      await t.page.waitForFunction(() => document.querySelectorAll('.g-kept').length === 0)
    })
  },
  async backupCancelledOrLost() {
    await withApp({}, async t => {
      await t.page.evaluate(() => { navigator.share = async () => { throw new DOMException('no', 'AbortError') }; navigator.canShare = () => true })
      await press(t.page, 'Save a backup'); await toast(t, 'Nothing was saved.')
      assert.equal((await settings(t)).backup.rev, sample.settings.backup.rev, 'a backup that was not saved is not written down')
      await t.page.evaluate(() => { navigator.share = undefined; URL.createObjectURL = () => { throw new Error('no') } })
      await press(t.page, 'Save a backup'); await toast(t, 'Your backup could not be saved. Try again.')
      assert.equal((await settings(t)).backup.rev, sample.settings.backup.rev)
    })
  },
  async samplePeople() {
    await withApp({ data: changed(nobody) }, async t => {
      const sw = t.page.getByRole('switch', { name: /^Sample people/ })
      assert.equal(await sw.getAttribute('aria-checked'), 'false')
      await sw.click(); await toast(t, 'Sample people are here.')
      assert.equal(await sw.getAttribute('aria-checked'), 'true')
      assert.equal((await t.stored()).people.length, 6)
      await t.page.getByText('This is a made-up birthday.', { exact: true }).waitFor()
      await t.audit('sample people are here')
      await sw.click(); await toast(t, 'Sample people are removed.')
      assert.equal(await sw.getAttribute('aria-checked'), 'false')
      assert.equal((await t.stored()).people.length, 0)
      assert.equal(await t.page.getByText('This is a made-up birthday.').count(), 0)
      await undo(t)
      await t.page.getByText('This is a made-up birthday.', { exact: true }).waitFor()
    })
  },
  async installRow() {
    const home = 'Put GURU on your home screen'
    await withApp({ installPrompt: 'dismissed' }, async t => {
      assert.equal(await sub(t, home), 'It opens like an app')
      assert.equal(await t.page.locator('.g-row-t > b').filter({ hasText: home }).count(), 1)
      await open_(t, home).click(); await dialog(t).waitFor()
      await t.page.keyboard.press('Escape'); await sheetGone(t)
      await t.page.evaluate(() => window.dispatchEvent(new Event('appinstalled')))
      await t.page.locator('.g-row-t > b').filter({ hasText: home }).waitFor({ state: 'detached' })
    })
    await withApp({ width: 1280, installPrompt: 'dismissed' }, async t => {
      assert.equal(await sub(t, 'Install GURU on this computer'), 'It opens like an app')
      assert.equal(await t.page.getByText('Everything stays on this computer. Clearing the browser deletes it, so keep a backup.', { exact: true }).count(), 1)
    })
    await withApp({ userAgent: iphone, ios: 'iphone' }, async t => {
      assert.equal(await t.page.locator('.g-row-t > b').filter({ hasText: /home screen|Install GURU/ }).count(), 0, 'the note takes the place of the row')
      await t.page.locator('.g-note').getByText('Put GURU on your home screen', { exact: true }).waitFor()
      await t.page.getByText('Everything stays on this phone. Clearing the browser deletes it, so keep a backup.', { exact: true }).waitFor()
      await press(t.page, 'Show me how'); await dialog(t).waitFor()
      await t.audit('the home screen note on an iPhone')
    })
    await withApp({ userAgent: iphone, ios: 'iphone', standalone: true }, async t => {
      await t.page.getByText('Everything stays on this phone. Removing GURU from your home screen deletes it, so keep a backup.', { exact: true }).waitFor()
      assert.equal(await t.page.locator('.g-note.is-do').count(), 0)
      assert.equal(await t.page.locator('.g-row-t > b').filter({ hasText: home }).count(), 0)
    })
  },
  async restoreRefusesWrongFiles() {
    const wrong = [
      ['notes.txt', 'hello, this is not a backup', 'This file cannot be read; choose a GURU backup.'],
      ['empty.json', '', 'This file cannot be read; choose a GURU backup.'],
      ['other.json', '{"name":"another app","items":[1,2,3]}', 'Choose a GURU backup to restore.'],
      ['newer.json', JSON.stringify({ app: 'guru', data: { ...structuredClone(sample), version: 99 } }), 'This backup needs a newer GURU; update the app before restoring it.'],
    ]
    for (const width of [390, 1280]) await withApp({ width }, async t => {
      await press(t.page, 'Restore')
      const d = dialog(t); await d.waitFor()
      await d.getByRole('heading', { name: 'Restore a backup' }).waitFor()
      await d.getByText('Choose the file that GURU saved: its name begins with “guru-backup”.', { exact: true }).waitFor()
      await t.audit('restore before a file at ' + width)
      for (const [name, text, why] of wrong) {
        await choose(t, name, text)
        await d.getByText(why, { exact: true }).waitFor()
        assert.equal(await d.getByRole('button', { name: 'Choose the file' }).count(), 1, 'the button stays')
        assert.equal(await d.getByRole('heading', { name: 'Restore a backup' }).count(), 1)
      }
      await t.audit('restore with a wrong file at ' + width)
      assert.deepEqual(await t.stored(), sample, 'a wrong file changes nothing')
      await d.getByRole('button', { name: 'Choose the file' }).click().catch(() => {})
    })
  },
  async restoreFromMe() {
    const small = { people: sample.people.slice(0, 2), goals: [], meetings: sample.meetings.slice(0, 1), pulses: sample.pulses.slice(0, 1) }
    await withApp({ at: '#/today' }, async t => {
      await viaToday(t)
      await press(t.page, 'Restore'); const d = dialog(t); await d.waitFor()
      await choose(t, 'guru-backup-2027-01-03.json', backupText(small))
      await d.getByRole('heading', { name: 'Restore this backup?' }).waitFor()
      await d.getByText('Saved on January 3, 2027, at 9:12 pm.', { exact: true }).waitFor()
      assert.deepEqual(await d.locator('.g-counts > *').allInnerTexts().then(all => all.map(words)), ['2 people', '1 meeting', '1 rated day'])
      await d.getByText('It replaces what is on this phone now: 6 people, 18 meetings, 8 goals and 12 rated days.', { exact: true }).waitFor()
      assert.equal(await d.getByRole('switch', { name: 'Save what is here first' }).getAttribute('aria-checked'), 'true')
      await t.audit('a right file')
      // The file of what is here is saved first, and a tap twice does it once
      let downloads = 0; t.page.on('download', () => downloads++)
      const file = await download(t, async () => { await d.getByRole('button', { name: 'Restore', exact: true }).dblclick() })
      assert.match(file.name, /^guru-backup-/); assert.equal(JSON.parse(file.text).data.people.length, 6, 'what was here is what the file holds')
      await sheetGone(t); await toast(t, 'Your backup is restored.')
      await t.page.waitForTimeout(400)
      assert.equal(downloads, 1)
      const now = await t.stored()
      assert.equal(now.people.length, 2); assert.equal(now.goals.length, 0)
      assert.equal(now.settings.backup.at, '2027-01-04T05:12:00.000Z', 'after a restore the backup is the file that came back')
      assert.equal(await hash(t), '#/me')
      await t.page.goBack(); await t.page.waitForFunction(() => location.hash === '#/today')
      await t.page.locator('.g-app h1').waitFor()
      await t.page.goForward(); await t.page.waitForFunction(() => location.hash === '#/me')
      assert.equal(await t.page.locator('.g-app h1').innerText(), 'Sam')
    })
    await withApp({}, async t => {
      await press(t.page, 'Restore'); const d = dialog(t); await d.waitFor()
      await choose(t, 'guru-backup.json', backupText(small))
      await d.getByRole('switch', { name: 'Save what is here first' }).click()
      let downloads = 0; t.page.on('download', () => downloads++)
      await d.getByRole('button', { name: 'Restore', exact: true }).click(); await sheetGone(t); await toast(t, 'Your backup is restored.')
      await t.page.waitForTimeout(300); assert.equal(downloads, 0, 'the switch is off, so nothing is saved first')
      assert.equal((await t.stored()).people.length, 2)
      await undo(t)
      await t.page.waitForFunction(() => JSON.parse(localStorage.getItem('guru.data.v2')).people.length === 6)
      assert.deepEqual((await t.stored()).people.map(p => p.id), sample.people.map(p => p.id), 'Undo brings everything back')
      assert.equal((await t.stored()).meetings.length, 18)
    })
  },
  async restoreSaveFirstCancelled() {
    await withApp({}, async t => {
      await press(t.page, 'Restore'); const d = dialog(t); await d.waitFor()
      await choose(t, 'guru-backup.json', backupText({ people: [] }, null))
      await d.getByRole('heading', { name: 'Restore this backup?' }).waitFor()
      assert.equal(await d.getByText(/^Saved on/).count(), 0, 'a file without a date says none')
      await t.page.evaluate(() => { navigator.share = async () => { throw new DOMException('no', 'AbortError') }; navigator.canShare = () => true })
      await d.getByRole('button', { name: 'Restore', exact: true }).click()
      await d.getByText('Your backup was not saved, so nothing was changed.', { exact: true }).waitFor()
      assert.deepEqual(await t.stored(), sample, 'nothing was changed')
      assert.equal(await dialog(t).count(), 1, 'the sheet stays')
      await t.audit('the backup was not saved')
      await d.getByRole('button', { name: 'Cancel' }).click(); await sheetGone(t)
      assert.deepEqual(await t.stored(), sample)
    })
  },
  async restoreWithNothingOrOnlyABirthday() {
    const birthdayOnly = { people: [], meetings: [], goals: [], pulses: [], dates: [], reviews: [] }
    await withApp({}, async t => {
      await press(t.page, 'Restore'); const d = dialog(t); await d.waitFor()
      await choose(t, 'guru-backup.json', backupText(birthdayOnly))
      await d.getByText('It holds your birthday and your settings.', { exact: true }).waitFor()
    })
    await withApp({ data: changed(nobody) }, async t => {
      await press(t.page, 'Restore'); const d = dialog(t); await d.waitFor()
      await choose(t, 'guru-backup.json', backupText())
      await d.getByRole('heading', { name: 'Restore this backup?' }).waitFor()
      assert.equal(await d.getByText(/^It replaces/).count(), 0, 'an empty phone has nothing to replace')
      assert.equal(await d.getByRole('switch').count(), 0, 'and nothing to save first')
      await d.getByRole('button', { name: 'Restore', exact: true }).click(); await sheetGone(t); await toast(t, 'Your backup is restored.')
      assert.equal((await t.stored()).people.length, 6)
    })
  },
  async restoreFromWelcomeAndFromAnUnreadablePage() {
    await withApp({ data: null, beta: { unlocked: true, onboarded: false }, at: '#/welcome/1' }, async t => {
      await press(t.page, 'Restore a backup'); const d = dialog(t); await d.waitFor()
      await choose(t, 'guru-backup.json', backupText())
      await d.getByRole('heading', { name: 'Restore this backup?' }).waitFor()
      assert.equal(await d.getByRole('switch').count(), 0)
      await d.getByRole('button', { name: 'Restore', exact: true }).click()
      await t.page.waitForFunction(() => location.hash === '#/today')
      assert.equal(await dialog(t).count(), 0)
      assert.equal((await t.stored()).people.length, 6, 'Welcome goes on to Today by itself')
      await t.page.goBack(); await t.page.waitForFunction(() => !location.hash.includes('sheet='))
      assert.equal(await dialog(t).count(), 0, 'Back does not lead into the sheet')
    })
    for (const width of [390, 1280]) await withApp({ width, data: '{"version":2,"people":[{"na', at: '' }, async t => {
      await t.page.getByRole('heading', { name: 'GURU could not read what was saved here.' }).waitFor()
      await press(t.page, 'Restore a backup'); const d = dialog(t); await d.waitFor()
      await d.getByText('Choose the file that GURU saved: its name begins with “guru-backup”.', { exact: true }).waitFor()
      await t.audit('restore on the page GURU could not read at ' + width)
      await choose(t, 'guru-backup.json', backupText())
      await d.getByRole('heading', { name: 'Restore this backup?' }).waitFor()
      assert.equal(await d.getByText(/^It replaces/).count(), 0, 'what cannot be read is not counted')
      assert.equal(await d.getByRole('switch').count(), 0)
      await d.getByRole('button', { name: 'Restore', exact: true }).click(); await toast(t, 'Your backup is restored.')
      await t.page.getByRole('heading', { name: 'GURU could not read what was saved here.' }).waitFor({ state: 'detached' })
      assert.equal((await t.stored()).people.length, 6)
    })
  },
  async deleteEverything() {
    for (const width of [390, 1280]) await withApp({ width, at: '#/today' }, async t => {
      const removes = `This removes your birthday, 6 people, 18 meetings, 8 goals and every note from this ${width > 700 ? 'computer' : 'phone'}. After that, only a backup brings them back.`
      await viaToday(t)
      await press(t.page, 'Delete everything').catch(() => t.page.locator('.g-danger').click())
      const d = dialog(t); await d.waitFor()
      await d.getByRole('heading', { name: 'Delete everything?' }).waitFor()
      await d.getByText(removes, { exact: true }).waitFor()
      assert.match(words(await d.locator('.g-row').innerText()), /^Save a backup first The last one is from January 3\. \d+ changes? since then\.$/)
      await t.audit('delete everything at ' + width)
      const file = await download(t, () => d.getByRole('button', { name: 'Save a backup first' }).click())
      assert.match(file.name, /^guru-backup-/)
      await toast(t, 'Your backup is in your downloads.')
      assert.equal(await dialog(t).count(), 1, 'saving stays in the sheet')
      await d.getByText(/^The last one is from today\./).waitFor()
      await press(d, 'Keep everything'); await sheetGone(t)
      assert.equal((await t.stored()).people.length, 6, 'keeping changes nothing')
    })
    await withApp({ at: '#/today' }, async t => {
      await viaToday(t)
      await t.page.locator('.g-danger').click()
      const d = dialog(t); await d.waitFor()
      await press(d, 'Delete everything')
      await t.page.waitForFunction(() => location.hash === '#/welcome/1')
      await toast(t, 'Everything is deleted.')
      await t.page.getByRole('heading', { name: 'Hello. Which day is yours?' }).waitFor()
      assert.equal(await dialog(t).count(), 0, 'the sheet does not stand open on Welcome')
      assert.equal(await t.page.evaluate(() => localStorage.getItem('guru.data.v2')), null)
      await undo(t)
      await t.page.waitForFunction(() => location.hash === '#/me')
      await t.page.getByRole('heading', { name: 'Sam', exact: true }).waitFor()
      assert.equal(await dialog(t).count(), 0, 'Undo leaves no sheet behind')
      assert.equal((await t.stored()).people.length, 6)
      await t.audit('after Undo of delete everything')
      await t.page.goBack(); await t.page.locator('.g-app h1').waitFor()
      assert.ok(!(await hash(t)).includes('sheet='), 'Back after Undo leads into no sheet')
      assert.equal(await dialog(t).count(), 0)
      assert.notEqual(await t.page.locator('.g-app h1').innerText(), 'Me', 'and into no empty Me')
    })
    await withApp({ at: '#/today' }, async t => {
      await viaToday(t)
      await t.page.locator('.g-danger').click(); await press(dialog(t), 'Delete everything')
      await t.page.waitForFunction(() => location.hash === '#/welcome/1')
      await t.page.getByRole('heading', { name: 'Hello. Which day is yours?' }).waitFor()
      await t.page.goBack(); await t.page.locator('.g-app h1').waitFor()
      assert.equal(await dialog(t).count(), 0, 'Back after delete leads into no sheet')
      await t.page.waitForTimeout(300)
      assert.equal(await t.page.getByRole('heading', { name: 'Hello. Which day is yours?' }).count(), 1, 'Back after delete does not show an empty Me')
    })
  },
  async deleteIsRefused() {
    await withApp({ storage: 'ok' }, async t => {
      await t.page.locator('.g-danger').click(); const d = dialog(t); await d.waitFor()
      await t.page.evaluate(() => { window.__guruStorageMode = 'full'; Storage.prototype.removeItem = () => { throw new DOMException('no', 'SecurityError') } })
      await press(d, 'Delete everything')
      await d.locator('.g-error').waitFor()
      assert.ok((await d.locator('.g-error').innerText()).trim().length > 10, 'a refused delete says why')
      assert.equal(await dialog(t).count(), 1, 'the sheet stays')
      assert.equal(await t.page.locator('h1').innerText(), 'Sam')
      assert.equal((await t.stored()).people.length, 6)
      await t.audit('delete was refused')
    })
    await withApp({ data: changed(data => { nobody(data); delete data.settings.backup }) }, async t => {
      await t.page.locator('.g-danger').click(); const d = dialog(t); await d.waitFor()
      await d.getByText('This removes every note from this phone. After that, only a backup brings them back.', { exact: true }).waitFor()
      await d.getByText('There is no backup yet.', { exact: true }).waitFor()
    })
  },
  async serverAddress() {
    for (const width of [390, 1280]) await withApp({ width }, async t => {
      const server = await madeUpServer(t)
      const d = await serverSheet(t)
      await d.getByText(/^Most people do not need this\./).waitFor()
      const field = d.getByLabel('Server address')
      assert.equal(await field.getAttribute('type'), 'url'); assert.equal(await field.getAttribute('inputmode'), 'url')
      await t.audit('server address at ' + width)
      await press(d, 'Connect')
      await d.getByText('The address must start with https://', { exact: true }).waitFor()
      assert.equal(await field.evaluate(el => el === document.activeElement), true, 'the cursor goes to the field')
      await field.fill('http://guru.example.com'); await press(d, 'Connect')
      await d.getByText('The address must start with https://', { exact: true }).waitFor()
      assert.equal(server.calls.length, 0, 'an address that is refused sends nothing')
      server.state.down = true
      await field.fill('guru.example.com/app/me?x=1'); await press(d, 'Connect')
      await d.getByText('Could not reach the GURU server. Check the address and your connection.', { exact: true }).waitFor()
      assert.equal((await settings(t)).serverUrl, undefined, 'an address that answers nothing is not saved')
      server.state.down = false
      await field.press('Enter')
      await d.getByText('Connected to guru.example.com.', { exact: true }).waitFor()
      assert.equal((await settings(t)).serverUrl, HOST, 'only the origin is saved, with https added')
      assert.equal(await d.getByLabel('Your email').evaluate(el => el === document.activeElement), true, 'the cursor goes to the first thing of the next step')
      await press(d, 'Disconnect'); await toast(t, `Your server is disconnected. GURU still works on this ${width > 700 ? 'computer' : 'phone'}.`)
      assert.equal((await settings(t)).serverUrl, undefined)
      await d.getByLabel('Server address').waitFor()
    })
  },
  async serverSignInAndConnected() {
    for (const [width, agent] of [[390, iphone], [1280, windows]]) await withApp({ width, userAgent: agent, ios: width < 700 ? 'iphone' : undefined, data: changed(data => { data.settings.serverUrl = HOST }) }, async t => {
      const server = await madeUpServer(t)
      if (width < 700) await withoutNotes(t); else await withNotes(t)
      assert.equal(await (async () => { await t.page.getByText('Advanced', { exact: true }).click(); return sub(t, 'Your own GURU server') })(), 'Sign in to finish')
      const d = await sheetOf(t, 'Your own GURU server')
      await d.getByText('Connected to guru.example.com.', { exact: true }).waitFor()
      assert.equal(await d.getByRole('button', { name: 'Sign out' }).count(), 0, 'nothing to sign out of yet')
      await press(d, 'Email me a code')
      await d.getByText('Enter the email you use with GURU.', { exact: true }).waitFor()
      await d.getByLabel('Your email').fill('sam@example.com'); await press(d, 'Email me a code')
      await d.getByText('Code sent. Check your email. It is good for 5 minutes.', { exact: true }).waitFor()
      const code = d.getByLabel('Code')
      assert.equal(await code.evaluate(el => el === document.activeElement), true, 'the cursor goes to the code')
      assert.equal(await code.getAttribute('inputmode'), 'numeric'); assert.equal(await code.getAttribute('autocomplete'), 'one-time-code')
      await press(d, 'Sign in')
      await d.getByText('Enter the code from your email. It has 6 to 8 digits.', { exact: true }).waitFor()
      await code.fill('000000'); await press(d, 'Sign in')
      await d.getByText('That code did not match, or it has run out (codes last 5 minutes). Ask for a new one.', { exact: true }).waitFor()
      assert.equal(await d.locator('.g-error').count() > 0, true)
      answeredOnPurpose(t); await t.audit('a wrong code at ' + width)
      await press(d, 'Email me a new code'); await d.getByText('Code sent. Check your email. It is good for 5 minutes.', { exact: true }).waitFor()
      await code.fill('123 456'); assert.equal(await code.inputValue(), '123456', 'only digits stay')
      await press(d, 'Sign in'); await toast(t, 'You are signed in to your GURU server.')
      assert.equal((await settings(t)).serverToken, 'TOKEN-1')
      await d.getByText('Notes go to 2 devices.', { exact: true }).waitFor()
      if (width < 700) {
        await d.getByText('Add GURU to your home screen first. Then your server can send notes to this phone.', { exact: true }).waitFor()
        await press(d, 'Show me how')
        await t.page.waitForFunction(() => location.hash.includes('sheet=install'))
        await t.page.keyboard.press('Escape'); await sheetGone(t)
        await sheetOf(t, 'Your own GURU server')
        assert.equal(await d.getByRole('switch').count(), 0, 'the switch stays away while this browser has no way to show notes')
      } else {
        // The same switch stands on Me and in the sheet. The count of devices follows it
        const note = d.getByRole('switch', { name: 'A note every morning' })
        await sentence(d, 'From your GURU server, on this computer')
        assert.equal(await note.getAttribute('aria-checked'), 'false')
        await note.click(); await toast(t, 'Mornings are on.'); await sentence(d, 'Notes go to 3 devices.')
        assert.equal(await note.getAttribute('aria-checked'), 'true'); assert.equal((await settings(t)).morning.on, true)
        await note.click(); await toast(t, 'Mornings are off.'); await sentence(d, 'Notes go to 2 devices.')
        assert.equal(await note.getAttribute('aria-checked'), 'false'); assert.equal((await settings(t)).morning.on, false)
        assert.deepEqual(server.calls.filter(call => call.body?.endpoint || call.body?.subscription).map(call => call.body.action), ['subscribe', 'unsubscribe'])
      }
      await press(d, 'Send a test note')
      await d.getByText('The test note went out to 2 devices. 1 could not be reached.', { exact: true }).waitFor()
      await t.audit('signed in at ' + width)
      await d.getByText('Your server has a calendar of its own. A private link lets your calendar app follow it. Anyone with the link can see it, so keep it to yourself.', { exact: true }).waitFor()
      await press(d, 'Make a link')
      await d.getByText('Copy it now. GURU does not show it again.').waitFor()
      await d.getByText(HOST + '/feed/SECRETLINK.ics').waitFor()
      await t.audit('a link was made at ' + width)
      const kept = await t.page.evaluate(() => JSON.stringify(Object.entries(localStorage).filter(([key]) => key !== 'guru.data.v2')))
      assert.ok(!kept.includes('SECRETLINK') && !kept.includes('sam@example.com') && !kept.includes('123456') && !kept.includes('TOKEN-1'), 'no address, email, code, token or link in a draft')
      assert.ok(!(await t.page.locator('.g-toast').allInnerTexts()).join().includes('SECRET'))
      await press(d, 'New link'); await d.getByText(HOST + '/feed/NEWSECRET.ics').waitFor()
      await press(d, 'Turn off'); await d.getByText('The calendar link is off. The old link no longer works.', { exact: true }).waitFor()
      assert.equal(await d.getByText('SECRET').count(), 0, 'the link is gone when it is off')
      assert.equal(await d.getByRole('button', { name: 'Make a link' }).count(), 1)
      assert.ok(server.calls.every(call => !call.auth || call.auth === 'Bearer TOKEN-1'))
      await press(d, 'Sign out'); await toast(t, `You are signed out. GURU still works on this ${width < 700 ? 'phone' : 'computer'}.`)
      assert.equal((await settings(t)).serverToken, undefined); assert.equal((await settings(t)).serverUrl, HOST)
      await d.getByLabel('Your email').waitFor()
    })
  },
  async serverNotesBlockedOrNotKnown() {
    await withApp({ data: signedIn() }, async t => {
      await madeUpServer(t); await withNotes(t, 'denied')
      const note = t.page.getByRole('switch', { name: 'A note every morning' })
      await note.click(); await toast(t, 'Mornings stay off.')
      assert.equal(await sub(t, 'A note every morning'), 'Your browser blocks notes from GURU. Allow them in its settings.')
      assert.equal(await note.getAttribute('aria-checked'), 'false'); assert.equal((await settings(t)).morning.on, false)
      await t.audit('notes are blocked')
    })
    await withApp({ width: 1280, data: signedIn() }, async t => {
      await madeUpServer(t); await withoutNotes(t)
      assert.equal(await t.page.getByRole('switch', { name: 'A note every morning' }).count(), 0)
      const d = await serverSheet(t)
      await sentence(d, 'This browser cannot show notes from a server.')
      assert.equal(await d.getByRole('button', { name: 'Show me how' }).count(), 0)
      await t.audit('a browser without notes at 1280')
    })
  },
  async serverLinkShownOnceAndFailures() {
    await withApp({ data: signedIn() }, async t => {
      const server = await madeUpServer(t, { devices: 1 })
      const d = await serverSheet(t)
      await d.getByText('Notes go to 1 device.', { exact: true }).waitFor()
      server.state.sent = 0; server.state.failed = 0
      await press(d, 'Send a test note')
      await d.getByText('No test note went out. Turn on “A note every morning” first.', { exact: true }).waitFor()
      server.state.down = true
      await press(d, 'Make a link')
      await d.getByText('Could not reach the GURU server. Check the address and your connection.', { exact: true }).waitFor()
      assert.equal(await d.getByRole('button', { name: 'Make a link' }).count(), 1, 'a lost connection leaves the button')
    })
    await withApp({ data: signedIn() }, async t => {
      await madeUpServer(t, { devices: 0 })
      const d = await serverSheet(t)
      await d.getByText('Your server has a calendar of its own.').waitFor()
      assert.equal(await d.getByText(/^Notes go to/).count(), 0, 'no devices, no line')
    })
  },
  async serverSignInHasRunOut() {
    for (const width of [390, 1280]) await withApp({ width, data: signedIn() }, async t => {
      await madeUpServer(t, { expired: true })
      const d = await serverSheet(t)
      await d.getByText('Your sign-in has run out. Sign in again.', { exact: true }).waitFor()
      await d.getByLabel('Your email').waitFor()
      assert.equal(await d.getByRole('button', { name: 'Sign out' }).count(), 1); assert.equal(await d.getByRole('button', { name: 'Disconnect' }).count(), 1)
      answeredOnPurpose(t); await t.audit('the sign-in has run out at ' + width)
      await press(d, 'Sign out'); await toast(t, 'You are signed out.')
      assert.equal((await settings(t)).serverToken, undefined)
      await d.getByText('Your sign-in has run out. Sign in again.').waitFor({ state: 'detached' })
    })
  },
  async serverSignOutWithoutAConnection() {
    await withApp({ data: signedIn({ morning: { on: true, kinds: ['brief'] } }) }, async t => {
      await madeUpServer(t, { down: true })
      const d = await serverSheet(t)
      await press(d, 'Sign out'); await toast(t, 'You are signed out.')
      const saved = await settings(t)
      assert.equal(saved.serverToken, undefined, 'the sign-in goes even when the server cannot be reached')
      assert.equal(saved.morning.on, false)
    })
  },
  async calendarRowsAndChart() {
    await withApp({ data: changed(data => { data.settings.seen['thirty-days'] = '2027-01-03' }) }, async t => {
      assert.equal(await t.page.getByRole('switch', { name: 'A note every morning' }).count(), 0, 'no note row where mornings can only come through the calendar')
      assert.equal(await t.page.getByText('Before meetings').count(), 0)
      assert.equal(await sub(t, 'Put the next 30 days in my calendar'), 'Your last file ends on February 1')
      assert.equal(await sub(t, '“Add to calendar” opens'), 'Google Calendar')
      assert.equal(await sub(t, 'Import a calendar'), 'From a file')
      for (const [title, sheet] of [['Put the next 30 days in my calendar', 'calendar-out'], ['“Add to calendar” opens', 'calendar-app'], ['Import a calendar', 'calendar-in']]) {
        await open_(t, title).click(); await dialog(t).waitFor()
        assert.equal(await hash(t), '#/me?sheet=' + sheet)
        await t.page.keyboard.press('Escape'); await sheetGone(t)
      }
    })
    await withApp({ data: changed(data => { data.settings.seen['thirty-days'] = '2026-11-01'; data.settings.calendarApp = 'ask' }) }, async t => {
      assert.equal(await sub(t, 'Put the next 30 days in my calendar'), 'A note every morning, meetings, birthdays')
      assert.equal(await sub(t, '“Add to calendar” opens'), 'Asks you the first time')
    })
    await withApp({ data: changed(data => { delete data.profile.birth.time; delete data.profile.birth.timeWindow; delete data.profile.birth.place; data.profile.birth.timeTier = 'not_public'; data.profile.birth.placeTier = 'not_public' }) }, async t => {
      const link = t.page.locator('a.g-missing'); await link.waitFor()
      assert.equal(await link.getAttribute('href'), '#/welcome/2?edit')
      await press(t.page, 'Show the chart'); await dialog(t).waitFor(); assert.equal(await hash(t), '#/me?sheet=chart')
      await t.page.keyboard.press('Escape'); await sheetGone(t)
      await link.click(); await t.page.waitForFunction(() => location.hash === '#/welcome/2?edit')
    })
  },
  async aboutAndAdvanced() {
    for (const width of [390, 1280]) await withApp({ width }, async t => {
      await t.page.getByText('Advanced', { exact: true }).click(); await t.page.getByText('About GURU', { exact: true }).click()
      assert.equal(await sub(t, 'AI answers'), 'Off. Ask works without it')
      await open_(t, 'AI answers').click(); await dialog(t).waitFor(); assert.equal(await hash(t), '#/me?sheet=ai')
      await t.page.keyboard.press('Escape'); await sheetGone(t)
      const about = t.page.locator('details', { hasText: 'Version' }).first()
      assert.match(words(await about.locator('p').first().innerText()), /^Version \d+\.\d+(\.\d+)?\. GURU uses astrology to plan time and to think about people\. It does not predict events\.$/)
      await about.getByText(/^What you write stays on this (phone|computer)\. GURU has no account, no ads and no tracking\./).waitFor()
      const links = await about.locator('a').evaluateAll(all => all.map(a => ({ href: a.href, target: a.target, rel: a.rel })))
      assert.ok(links.length >= 7)
      for (const link of links) { assert.equal(link.target, '_blank'); assert.match(link.rel, /noopener/); assert.match(link.href, /^https:\/\//) }
      await about.getByText('Something wrong or missing?', { exact: true }).click()
      const report = await about.getByText(/^GURU \d/).innerText()
      assert.match(report, /^GURU 2\.0, build \w+/); assert.ok(/\bMe\b/.test(report), 'the report names the screen')
      assert.ok(!/Sam|1990|priya/i.test(report), 'no names and no birthdays in the report')
      await t.audit('About at ' + width)
    })
  },
  async keyboardAlone() {
    await withApp({}, async t => {
      const tabTo = async test => { for (let i = 0; i < 90; i++) { await t.page.keyboard.press('Tab'); if (await t.page.evaluate(test)) return } throw new Error('the keyboard never arrived') }
      await tabTo(() => document.activeElement?.closest('.g-row')?.textContent.startsWith('Hours you are up'))
      await t.page.keyboard.press('Enter'); await dialog(t).waitFor()
      assert.equal(await t.page.evaluate(() => !!document.activeElement?.closest('[role=dialog]')), true, 'the cursor goes into the sheet')
      await t.page.keyboard.press('Tab'); await t.page.keyboard.press('Tab')
      await t.page.getByLabel('You get up').focus(); await t.page.getByLabel('You get up').fill('06:00'); await t.page.keyboard.press('Enter')
      await sheetGone(t); await toast(t, 'Your hours are saved.')
      assert.equal(await t.page.evaluate(() => document.activeElement?.closest('.g-row')?.textContent.startsWith('Hours you are up')), true, 'the cursor comes back to the row')
      // A day, by keyboard only
      await tabTo(() => document.activeElement?.classList.contains('g-rate'))
      const date = await t.page.evaluate(() => document.activeElement.dataset.date)
      await t.page.keyboard.press('Enter'); await dialog(t).waitFor()
      await tabTo(() => document.activeElement?.closest('[role=dialog]') && /Spot on/.test(document.activeElement.textContent))
      await t.page.keyboard.press('Space')
      await tabTo(() => document.activeElement?.closest('[role=dialog]') && document.activeElement.textContent === 'Save')
      await t.page.keyboard.press('Enter'); await sheetGone(t)
      await t.page.waitForFunction(date => document.activeElement?.dataset.date === date, date)
      assert.equal(await t.page.locator(`.g-rate[data-date="${date}"] .g-ring`).getAttribute('data-v'), '3')
      // A switch, and Escape from a sheet
      await tabTo(() => document.activeElement?.getAttribute('role') === 'switch')
      await t.page.keyboard.press('Space')
      await t.page.waitForFunction(() => document.activeElement?.getAttribute('aria-checked') !== null)
      await tabTo(() => document.activeElement?.closest('.g-row')?.textContent.startsWith('Restore') || document.activeElement?.textContent === 'Restore')
      await t.page.keyboard.press('Enter'); await dialog(t).waitFor()
      await t.page.keyboard.press('Escape'); await sheetGone(t)
      assert.equal(await t.page.evaluate(() => document.activeElement?.textContent), 'Restore', 'the cursor comes back to the button')
    })
  },
  async muchAndLittle() {
    const crowded = changed(data => {
      data.profile.name = 'A'.repeat(90)
      data.people = Array.from({ length: 30 }, (_, i) => ({ ...structuredClone(sample.people[i % sample.people.length]), id: 'crowded-' + i, name: i % 2 ? 'Nguyễn Thị Bích Ngọc Anh Thư' : 'B'.repeat(90) }))
      data.meetings = Array.from({ length: 12 }, (_, i) => ({ ...structuredClone(sample.meetings[0]), id: 'many-' + i, title: 'C'.repeat(90), personIds: [data.people[i].id] }))
      data.settings.workdays = [0, 1, 3, 4, 5, 6]
    })
    const vietnamese = changed(data => { data.profile.name = 'Nguyễn Thị Minh Khai Phương Anh Thư'; data.profile.currentPlace = { name: 'Thành phố Hồ Chí Minh, Việt Nam', lat: 10.8, lon: 106.6, tz: 'Asia/Ho_Chi_Minh' } })
    for (const [label, data, width] of [['crowded', crowded, 320], ['crowded', crowded, 1280], ['vietnamese', vietnamese, 320], ['little', changed(nobody), 320]]) await withApp({ data, width }, async t => {
      await t.page.getByText('Advanced', { exact: true }).click(); await t.page.getByText('About GURU', { exact: true }).click()
      assert.equal(await t.page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true, label + ' does not run sideways')
      await t.audit(`${label} at ${width}`)
    })
    await withApp({ data: crowded, width: 320, theme: 'dark' }, async t => {
      await press(t.page, 'Show the chart'); await dialog(t).waitFor(); await t.audit('the chart of a long name')
    })
  },
  async everySheetAtEverySize() {
    const sheets = ['where', 'hours', 'work', 'look', 'clock', 'restore', 'delete-all', 'server', 'install', 'calendar-app']
    for (const width of [320, 390, 768, 1280]) for (const theme of ['light', 'dark']) await withApp({ width, theme, at: '#/me' }, async t => {
      for (const sheet of sheets) {
        await t.go('#/me?sheet=' + sheet); await dialog(t).waitFor()
        await t.audit(`${sheet} at ${width} ${theme}`)
        await t.go('#/me'); await sheetGone(t)
      }
    })
    // Sheets that open with an id they do not use, or with a made-up one, do not crash and do not close by themselves
    await withApp({}, async t => {
      for (const sheet of ['where:x', 'hours:%E0', 'work:1', 'look:', 'clock:999', 'restore:7', 'delete-all:7', 'server:7']) {
        await t.go('#/me?sheet=' + sheet); await dialog(t).waitFor()
        await t.page.waitForTimeout(150)
        assert.equal(await dialog(t).count(), 1, sheet + ' stays open')
        await t.go('#/me'); await sheetGone(t)
      }
      assert.deepEqual(t.errors, [])
    })
  },
  async whatYouWroteDown() {
    const written = data => {
      data.reminders.push({ id: 'bank', text: 'Call the bank', due: '2027-01-08', at: '10:00', createdAt: '2027-01-06T08:00:00.000Z' }, { id: 'paper', text: 'Buy rice paper', createdAt: '2027-01-06T19:00:00.000Z' }, { id: 'card', text: 'Buy a birthday card', due: '2027-01-06', createdAt: '2027-01-03T19:00:00.000Z', doneAt: '2027-01-06T19:00:00.000Z' })
      data.notes.push({ id: 'plumber', at: '2027-01-04T19:00:00.000Z', text: 'The plumber said to wait with the paint until the wall is dry.' })
    }
    await withApp({ data: changed(written) }, async t => {
      const sections = await t.page.locator('.g-main .g-sec-h h2').allTextContents()
      assert.deepEqual(sections.slice(sections.indexOf('What you wrote down') - 1, sections.indexOf('What you wrote down') + 2), ['Mornings and calendar', 'What you wrote down', 'Settings'])
      assert.equal(await sub(t, 'Your notes and reminders'), '4 to do, 1 note')
      assert.equal(await sub(t, 'Dates to remember'), '3 dates, 1 of them lunar')
      assert.equal(await t.page.locator('.g-sec', { has: t.page.getByRole('heading', { name: 'Settings', exact: true }) }).getByText('Dates to remember').count(), 0, 'the dates left Settings')
      const d = await sheetOf(t, 'Your notes and reminders')
      const headings = await d.locator('.g-sec-h h2, summary').allInnerTexts()
      assert.deepEqual(headings.map(words), ['To do', 'Notes', 'Done'])
      assert.equal(await d.getByRole('button', { name: /Buy rice paper/ }).count(), 1)
      assert.ok(await d.getByText('Notes about people stand on their page.').isVisible())
      // Ticked here, it stays where it is until the sheet closes, and the check takes it back
      await d.getByRole('checkbox', { name: 'Done: Buy rice paper' }).click(); await toast(t, 'Done.')
      assert.equal(await d.getByRole('checkbox', { name: 'Done: Buy rice paper' }).isChecked(), true)
      await d.getByRole('checkbox', { name: 'Done: Buy rice paper' }).click()
      assert.equal((await t.stored()).reminders.find(r => r.id === 'paper').doneAt, undefined)
      // What is done goes back up to To do the moment its check is tapped
      await d.getByText('Done', { exact: true }).evaluate(el => el.click())
      await d.getByRole('checkbox', { name: 'Done: Buy a birthday card' }).click()
      assert.equal((await t.stored()).reminders.find(r => r.id === 'card').doneAt, undefined)
      await d.getByRole('button', { name: 'Buy a birthday card' }).waitFor()
      await d.getByRole('button', { name: /plumber said/ }).click()
      await d.getByRole('button', { name: 'Save' }).waitFor()
      assert.match(await d.getByLabel('Note').inputValue(), /plumber said/)
    })
    await withApp({ data: changed(d => { written(d); d.reminders = d.reminders.map(r => ({ ...r, doneAt: '2027-01-06T19:00:00.000Z' })); d.notes = []; d.people.forEach(p => { p.followUps = [] }) }) }, async t => {
      const d = await sheetOf(t, 'Your notes and reminders')
      assert.ok(await d.getByText('Nothing is open.').isVisible())
      assert.equal(await sub(t, 'Your notes and reminders'), 'Nothing here yet')
    })
    await withApp({ data: changed(d => { d.people.forEach(p => { p.followUps = [] }) }) }, async t => {
      const d = await sheetOf(t, 'Your notes and reminders')
      assert.ok(await d.getByText('Nothing here yet.').isVisible())
      assert.ok(await d.getByText(/Remind me to call the bank tomorrow/).isVisible())
      assert.equal(await d.getByRole('button', { name: 'Add a note', exact: true }).isVisible(), true)
    })
  },
  async mineOpensSheetsAndComesBack() {
    await withApp({}, async t => {
      await viaToday(t)
      const d = await sheetOf(t, 'Your notes and reminders')
      await press(d, 'Add a reminder')
      await d.getByLabel('What needs doing?').fill('Call the bank')
      await press(d, 'Tomorrow')
      await press(d, 'Save'); await toast(t, 'Reminder saved.')
      await d.getByRole('heading', { name: 'Notes and reminders' }).waitFor()
      await d.getByRole('button', { name: /Call the bank/ }).click()
      await press(d, 'Delete'); await toast(t, 'Reminder deleted.')
      await d.getByRole('heading', { name: 'Notes and reminders' }).waitFor()
      assert.equal(await d.getByRole('button', { name: /Call the bank/ }).count(), 0)
      await press(d, 'Add a note')
      await d.getByLabel('Note').fill('Keys are under the mat')
      await press(d, 'Save'); await toast(t, 'Note saved.')
      await d.getByRole('heading', { name: 'Notes and reminders' }).waitFor()
      assert.ok((await t.stored()).notes.some(n => n.text === 'Keys are under the mat'))
      await d.getByRole('button', { name: /Keys are under the mat/ }).click()
      await d.getByRole('button', { name: 'Close' }).click()
      await d.getByRole('heading', { name: 'Notes and reminders' }).waitFor()
      await d.getByRole('button', { name: 'Close' }).click(); await sheetGone(t)
      assert.equal(await hash(t), '#/me')
      await t.page.goBack(); await t.page.waitForFunction(() => location.hash === '#/today')
    })
    await withApp({}, async t => {
      await viaToday(t)
      const d = await sheetOf(t, 'Your notes and reminders')
      await press(d, 'Add a reminder')
      await d.getByLabel('What needs doing?').waitFor()
      await t.page.goBack(); await sheetGone(t)
      assert.equal(await hash(t), '#/me', 'Back from a sheet opened here leads to the page below')
    })
  },
}
