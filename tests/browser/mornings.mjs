import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ICAL from 'ical.js'
import { open } from './harness.mjs'
const sample = JSON.parse(readFileSync(new URL('../../docs/leaf/prototype/user.json', import.meta.url), 'utf8'))
const at = '#/today?sheet=calendar-out', welcome = { at: '#/welcome/6', beta: { unlocked: true, onboarded: false }, locale: 'en-IN' }
const phone = 'Mozilla/5.0 (Linux; Android 16; Pixel 10) AppleWebKit/537.36 Chrome/143.0.0.0 Mobile Safari/537.36'
const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 Version/26.0 Mobile/15E148 Safari/604.1'
const tap = (t, name) => t.page.getByRole('button', { name, exact: true }).click()
const text = t => t.page.getByRole('dialog').innerText()
async function using(o, f) { const t = await open({ userAgent: phone, locale: 'en-IN', ...o }); try { await f(t) } finally { await t.close() } }
async function download(t, name = 'Make the file') {
  const pending = t.page.waitForEvent('download'); await tap(t, name); const file = await pending
  assert.equal(file.suggestedFilename(), 'guru-30-days.ics')
  return new ICAL.Component(ICAL.parse(readFileSync(await file.path(), 'utf8'))).getAllSubcomponents('vevent')
}
async function installed(t, answer = 'granted') {
  await t.page.addInitScript(answer => {
    Object.defineProperty(navigator, 'standalone', { configurable: true, get: () => true })
    window.__permission = 'default'; window.__sync = []
    Object.defineProperty(Notification, 'permission', { configurable: true, get: () => window.__permission })
    Notification.requestPermission = async () => { window.__permission = answer; return answer }
    const query = navigator.permissions.query.bind(navigator.permissions)
    navigator.permissions.query = async descriptor => ['periodic-background-sync', 'notifications'].includes(descriptor.name) ? { state: descriptor.name === 'notifications' ? window.__permission : 'granted', onchange: null } : query(descriptor)
    Object.defineProperty(ServiceWorkerRegistration.prototype, 'periodicSync', { configurable: true, get: () => ({ getTags: async () => window.__sync, register: async tag => { window.__sync = [tag] }, unregister: async () => { window.__sync = [] } }) })
  }, answer)
  await t.page.reload()
}
export const checks = {
  async downloadAndSwitches() {
    await using({ at }, async t => {
      const d = t.page.getByRole('dialog')
      await d.getByText('Choose what goes in', { exact: true }).click()
      assert.match(await text(t), /30 mornings, 2 meetings, 2 birthdays, 1 reminder and 1 date to remember, from 8 January to 6 February/)
      await d.getByRole('switch', { name: 'Your best time of the day' }).click()
      assert.match(await text(t), /30 mornings, 30 best times, 2 meetings/)
      await d.getByRole('switch', { name: 'A note every morning' }).click()
      assert.equal(await d.locator('.g-bell').count(), 0)
      assert.equal((await t.stored()).settings.morning.kinds.includes('window'), false)
      const events = await download(t)
      assert.equal(events.length, 36)
      assert.ok(events.some(c => String(c.getFirstPropertyValue('summary')).startsWith('Best time for ')))
      assert.ok(events.every(c => c.getFirstPropertyValue('class') === 'PRIVATE'))
      assert.equal((await t.stored()).settings.seen['thirty-days'], '2027-01-08')
      assert.equal((await t.stored()).settings.morning.on, false)
      assert.equal((await t.stored()).settings.morning.kinds.includes('window'), true)
      await d.getByText('The file is ready. Now bring it into your calendar.', { exact: true }).waitFor()
      assert.equal(await d.locator('p.g-voice').evaluate(p => p === document.activeElement), true)
      await tap(t, 'Make the file again')
      assert.equal(await d.getByText('When should it start?', { exact: true }).count(), 0)
      await t.audit('calendar choices and retry')
    })
  },
  async ownRemindersInTheFile() {
    const data = structuredClone(sample)
    data.reminders.push({ id: 'bank', text: 'Call the bank', due: '2027-01-10', at: '10:00', createdAt: '2027-01-06T08:00:00.000Z' }, { id: 'rice', text: 'Buy rice paper', due: '2027-01-12', createdAt: '2027-01-06T09:00:00.000Z' })
    await using({ at, data }, async t => {
      await t.page.getByRole('dialog').getByText('Choose what goes in', { exact: true }).click()
      assert.match(await text(t), /3 reminders/)
      const events = await download(t)
      const named = title => events.find(c => c.getFirstPropertyValue('summary') === title)
      const bank = named('Call the bank'), rice = named('Buy rice paper')
      assert.ok(bank && rice, 'both stand in the file by their words')
      assert.equal(bank.getFirstProperty('dtstart').type, 'date-time')
      assert.equal(bank.getFirstPropertyValue('dtend').subtractDate(bank.getFirstPropertyValue('dtstart')).toSeconds(), 15 * 60, 'a quarter of an hour')
      assert.equal(bank.getFirstPropertyValue('uid').startsWith('follow-up-bank-2027-01-10'), true)
      assert.equal(bank.getAllSubcomponents('valarm').length, 1, 'it rings at its start')
      assert.equal(rice.getFirstProperty('dtstart').type, 'date', 'without an hour it is a whole day')
    })
  },
  async earlierEmptyAndBirthday() {
    const data = structuredClone(sample); data.settings.seen['thirty-days'] = '2026-12-11'
    await using({ at, data }, async t => {
      assert.equal(await t.page.getByRole('button', { name: '10 January', exact: true }).getAttribute('aria-pressed'), 'true')
      await tap(t, 'Tomorrow'); assert.match(await text(t), /Delete its events first, or they stand there twice/)
      await t.page.getByText('Choose what goes in', { exact: true }).click()
      for (const sw of await t.page.getByRole('switch').all()) if (await sw.getAttribute('aria-checked') === 'true') await sw.click()
      await tap(t, 'Make the file')
      await t.page.getByText('There is nothing to add. Choose at least one kind.', { exact: true }).waitFor()
      assert.equal(await t.page.locator('details').getAttribute('open'), '')
      assert.equal(await t.page.getByRole('button', { name: 'Make the file', exact: true }).isEnabled(), true)
      assert.match(await text(t), /Nothing is in it yet/)
    })
    // Choices left from another day: the start they hold is no longer offered
    await using({ at: '#/me' }, async t => {
      await t.page.evaluate(() => localStorage.setItem('guru.draft.calendar-out', JSON.stringify({ kinds: ['brief'], minutes: 30, from: '2026-12-20' })))
      await t.call('openSheet', 'calendar-out')
      const events = await download(t); assert.equal(events.length, 30)
      assert.equal((await t.stored()).settings.seen['thirty-days'], '2027-01-08')
    })
    const noBirth = structuredClone(sample); delete noBirth.profile.birth
    await using({ at, data: noBirth }, async t => {
      await t.page.getByText('Choose what goes in', { exact: true }).click()
      assert.equal(await t.page.getByRole('switch').count(), 4)
      assert.equal(await t.page.locator('.g-bell').count(), 0)
      assert.equal(await t.page.getByRole('dialog').getByRole('link', { name: 'Add your birthday', exact: true }).count(), 1)
      const events = await download(t); assert.equal(events.length, 6)
    })
    await using({ ...welcome, data: noBirth }, async t => {
      assert.equal(await t.page.locator('.g-bell').count(), 0)
      assert.equal(await t.page.getByRole('button', { name: 'Put them in my calendar', exact: true }).count(), 0)
      assert.equal(await t.page.getByRole('button', { name: 'Skip', exact: true }).count(), 0)
      await t.audit('welcome without birthday')
    })
  },
  async deviceStepsAndShare() {
    for (const device of ['ios', 'phone', 'google', 'computer']) {
      const data = structuredClone(sample); data.settings.calendarApp = device === 'google' ? 'google' : 'file'
      const userAgent = device === 'ios' ? iphone : device === 'phone' ? phone : 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/143 Safari/537.36'
      await using({ at, data, userAgent, ios: device === 'ios' ? 'iphone' : undefined, standalone: device === 'ios' }, async t => {
        const d = t.page.getByRole('dialog'), before = await d.locator('.g-steps li').count()
        if (device === 'ios') {
          assert.match(await text(t), /Then choose “Save to Files”/)
          const prior = await t.stored()
          for (const result of ['cancelled', 'failed', 'shared']) {
            await t.page.evaluate(result => {
              navigator.canShare = () => result !== 'failed'
              navigator.share = async ({ files }) => { if (result === 'cancelled') throw new DOMException('Closed', 'AbortError'); window.__calendar = await files[0].text() }
            }, result)
            await tap(t, 'Make the file')
            if (result === 'cancelled') { assert.deepEqual(await t.stored(), prior); assert.equal(await d.getByText('The file is ready. Now bring it into your calendar.', { exact: true }).count(), 0) }
            else if (result === 'failed') await d.getByText('GURU could not make the calendar file. Try again.', { exact: true }).waitFor()
            else await d.getByText('The file is ready. Now bring it into your calendar.', { exact: true }).waitFor()
          }
          assert.equal(new ICAL.Component(ICAL.parse(await t.page.evaluate(() => window.__calendar))).getAllSubcomponents('vevent').length, 36)
        } else await download(t)
        assert.equal(await d.locator('.g-steps li').count(), before - (device === 'ios' || device === 'google' ? 1 : 0))
        if (device === 'google') {
          await t.page.evaluate(() => { window.open = (...args) => { window.__opened = args; return null } })
          await tap(t, 'Open Google Calendar')
          assert.deepEqual(await t.page.evaluate(() => window.__opened), ['https://calendar.google.com/calendar/u/0/r/settings/export', '_blank', 'noopener'])
        }
        await t.audit('calendar on ' + device)
      })
    }
  },
  async welcomeFileAndReload() {
    await using(welcome, async t => {
      assert.match(await t.page.locator('.g-bell b').innerText(), /Steady day, best/)
      assert.match(await t.page.locator('.g-step-b').innerText(), /Also in it:/)
      const time = t.page.getByLabel('What time?', { exact: true }), missing = t.page.getByText('Choose the time for your morning note.', { exact: true })
      await time.fill(''); await tap(t, 'Put them in my calendar'); await missing.waitFor()
      assert.equal(await missing.count(), 1); assert.equal(await time.evaluate(el => el === document.activeElement), true)
      await time.fill('05:30'); assert.equal(await missing.count(), 0)
      const events = await download(t, 'Put them in my calendar'); assert.equal(events.length, 36)
      assert.equal((await t.stored()).settings.waking[0], 5.5)
      await t.page.getByRole('heading', { name: 'Your mornings are in one file.' }).waitFor()
      await t.page.reload(); await t.page.getByRole('heading', { name: 'Your mornings are in one file.' }).waitFor()
      await tap(t, 'Make the file again'); assert.equal(await t.page.getByLabel('What time?', { exact: true }).inputValue(), '05:30')
      await download(t, 'Put them in my calendar'); await tap(t, 'Done')
      await t.page.getByRole('navigation', { name: 'Main' }).waitFor()
    })
  },
  async installedBrowserAndDenied() {
    for (const answer of ['granted', 'denied', 'default']) await using(welcome, async t => {
      await installed(t, answer)
      await t.page.getByRole('button', { name: 'Yes, every morning', exact: true }).waitFor()
      assert.equal(await t.page.getByLabel('What time?', { exact: true }).count(), 0)
      assert.equal(await t.page.locator('.g-bell > span:not(.g-mini)').count(), 0)
      if (answer === 'granted') { await t.shot('w6-browser-light-390'); await t.call('setTheme', 'dark'); await t.shot('w6-browser-dark-390'); await t.call('setTheme', 'light') }
      await tap(t, 'Yes, every morning')
      if (answer === 'denied') {
        await t.page.getByRole('button', { name: 'Put them in my calendar', exact: true }).waitFor()
        assert.match(await t.page.locator('.g-step-f').innerText(), /Mornings are not allowed/)
        assert.equal(await t.page.getByLabel('What time?', { exact: true }).count(), 1)
      } else if (answer === 'default') await t.page.getByText('GURU could not turn mornings on. You can try again later in Me.', { exact: true }).waitFor()
      else {
        await t.page.getByRole('navigation', { name: 'Main' }).waitFor()
        assert.equal((await t.stored()).settings.morning.on, true)
        const saved = await t.page.evaluate(async () => { const c = await caches.open('guru-mornings'); return (await c.match(new URL('mornings', location.href)))?.json() })
        assert.equal(saved.days.length, 14)
        // The file switches never control this browser note.
        await t.go(at); await t.page.getByText('Choose what goes in', { exact: true }).click(); await t.page.getByRole('switch', { name: 'A note every morning' }).click()
        assert.equal((await t.stored()).settings.morning.on, true)
        await t.page.evaluate(() => { const d = JSON.parse(localStorage.getItem('guru.data.v2')); d.settings.morning.on = false; localStorage.setItem('guru.data.v2', JSON.stringify(d)) })
        await t.page.reload()
        await t.page.waitForFunction(async () => !await caches.has('guru-mornings'))
      }
    })
  },
  async serverNoteAndFallback() {
    const data = structuredClone(sample); data.settings.serverUrl = 'https://server.example'; data.settings.serverToken = 'test-token'
    await using({ ...welcome, data }, async t => {
      await t.page.route('https://server.example/**', route => route.fulfill({ json: { ok: false, error: { message: 'The server is offline for this check.' } } }))
      await t.page.getByRole('button', { name: 'Yes, every morning', exact: true }).waitFor()
      assert.match(await t.page.locator('.g-step-b').innerText(), /from your GURU server/)
      await t.shot('w6-push-light-390')
      assert.equal(await t.page.getByLabel('What time?', { exact: true }).count(), 0)
      await t.page.evaluate(() => { Object.defineProperty(Notification, 'permission', { configurable: true, get: () => 'granted' }); Notification.requestPermission = async () => 'granted' })
      await tap(t, 'Yes, every morning')
      await t.page.getByText('The server is offline for this check.', { exact: true }).waitFor()
      await t.page.getByRole('button', { name: /^Put it in my calendar instead/ }).click()
      assert.equal(await t.page.locator('h1').evaluate(h => h === document.activeElement), true)
      assert.equal(await t.page.getByLabel('What time?', { exact: true }).count(), 1)
      await download(t, 'Put them in my calendar')
    })
  },
  async realPeriodicNote() {
    await using(welcome, async t => {
      await installed(t)
      await t.page.context().grantPermissions(['notifications'])
      await tap(t, 'Yes, every morning')
      await t.page.getByRole('navigation', { name: 'Main' }).waitFor()
      await t.page.evaluate(async () => { await navigator.serviceWorker.ready })
      const client = await t.page.context().newCDPSession(t.page)
      const updated = new Promise((resolve, reject) => { const timer = setTimeout(() => reject(new Error('No worker registration from DevTools')), 5000); client.once('ServiceWorker.workerRegistrationUpdated', event => { clearTimeout(timer); resolve(event) }) })
      await client.send('ServiceWorker.enable')
      const registration = (await updated).registrations.find(r => r.scopeURL === t.page.url().split('#')[0])
      assert.ok(registration, 'DevTools exposes the app worker registration')
      const worker = t.page.context().serviceWorkers()[0]
      const today = await worker.evaluate(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` })
      // Exercise the real handler at noon, regardless of the clock on the shared PC.
      await worker.evaluate(today => { const RealDate = Date; self.Date = class extends RealDate { constructor(...args) { super(...(args.length ? args : [today + 'T12:00:00'])) } }; }, today)
      const other = await t.page.context().newPage(); await other.goto('about:blank'); await other.bringToFront()
      await t.page.evaluate(async today => {
        const c = await caches.open('guru-mornings'), scope = (await navigator.serviceWorker.ready).scope
        await c.put(new URL('mornings', scope), new Response(JSON.stringify({ wake: 7, days: [{ date: today, title: 'Steady day', late: 'Steady day', until: null, body: 'Finish the draft.', badge: 0 }] })))
        await c.delete(new URL('last-shown', scope))
      }, today)
      await worker.evaluate(() => { self.__morningEvent = new Promise(resolve => self.addEventListener('periodicsync', event => { const done = (async () => { await morningWork; resolve() })(); event.waitUntil(done) }, { once: true })) })
      await client.send('ServiceWorker.dispatchPeriodicSyncEvent', { origin: new URL(t.page.url()).origin, registrationId: registration.registrationId, tag: 'guru-mornings' })
      await worker.evaluate(() => self.__morningEvent)
      const notes = await worker.evaluate(async () => (await self.registration.getNotifications({ tag: 'guru-morning' })).map(n => { const title = n.title; n.close(); return title }))
      const state = await worker.evaluate(async () => ({ time: String(new Date()), clients: (await self.clients.matchAll({ type: 'window' })).map(c => ({ url: c.url, visible: c.visibilityState })), last: await (await (await caches.open('guru-mornings')).match(new URL('last-shown', self.registration.scope)))?.text() }))
      assert.deepEqual(notes, ['Steady day'], JSON.stringify(state))
      await other.close(); await client.detach()
    })
  },
  async keyboardAndLargeText() {
    for (const width of [320, 768, 1280]) await using({ at, width, theme: 'dark' }, async t => {
      await t.page.keyboard.press('Tab')
      const fold = t.page.getByText('Choose what goes in', { exact: true }); await fold.focus(); await t.page.keyboard.press('Enter')
      assert.equal(await t.page.getByRole('switch').count(), 6)
      await t.page.getByRole('switch', { name: 'Before meetings' }).focus(); await t.page.keyboard.press('Space')
      assert.equal(await t.page.getByRole('switch', { name: 'Before meetings' }).getAttribute('aria-checked'), 'false')
      await t.audit('morning keyboard and large text ' + width)
    })
    const many = structuredClone(sample); many.people = Array.from({ length: 30 }, (_, i) => ({ ...many.people[0], id: 'person-' + i, name: 'Nguyễn' + 'a'.repeat(90) })); many.meetings = Array.from({ length: 12 }, (_, i) => ({ ...many.meetings[1], id: 'meeting-' + i, title: 'a'.repeat(90) }));
    for (const data of [many, null]) await using({ at: '#/me?sheet=calendar-out', width: 320, data, beta: { unlocked: true, onboarded: true } }, async t => { await t.shot(data ? 'morning-many' : 'morning-empty'); const fold = t.page.getByText('Choose what goes in', { exact: true }); await fold.focus(); await fold.press('Enter'); await t.audit('calendar with many or no records') })
  },
}
