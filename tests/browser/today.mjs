import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { open } from './harness.mjs'

const sample = () => JSON.parse(readFileSync(new URL('../../docs/leaf/prototype/user.json', import.meta.url), 'utf8'))
const dateIs = async (p, date) => { try { await p.locator(`.g-leaf[data-date="${date}"] > .g-page`).waitFor() } catch { throw new Error(`Expected ${date}; at ${p.url()}`) } }
const section = (p, title) => p.locator('.g-main .g-sec').filter({ has: p.getByRole('heading', { name: title, exact: true }) })
const close = async t => { assert.deepEqual(t.errors, []); await t.close() }
const match = async (p, pattern) => p.waitForFunction(pattern => new RegExp(pattern).test(location.hash), pattern)

export const checks = {
  async days() {
    const t = await open(), p = t.page
    try {
      await t.call('goTo', { name: 'plan', span: 'week', at: null }); await t.call('goTo', { name: 'today', date: null })
      await dateIs(p, '2027-01-07')
      await p.evaluate(() => { window.__todayHeading = document.querySelector('.g-leaf h1') })
      await p.getByRole('button', { name: 'The next day', exact: true }).click(); await dateIs(p, '2027-01-08')
      await p.keyboard.press('ArrowRight'); await dateIs(p, '2027-01-09')
      assert.equal(await p.evaluate(() => window.__todayHeading === document.querySelector('.g-leaf h1')), true)
      await p.goBack(); await dateIs(p, '2027-01-07')
      await p.goBack(); await match(p, '^#/plan/week$')
      await p.goForward(); await dateIs(p, '2027-01-07')
      await p.getByRole('button', { name: 'The next day', exact: true }).click(); await dateIs(p, '2027-01-08')
      await p.getByRole('button', { name: 'The day before', exact: true }).click(); await dateIs(p, '2027-01-07')
      await p.goBack(); await match(p, '^#/plan/week$')
      await t.call('goTo', { name: 'today', date: null }); await dateIs(p, '2027-01-07')
      const slider = p.getByRole('slider'); await slider.focus(); await p.keyboard.press('ArrowRight')
      assert.equal(await p.locator('.g-leaf').getAttribute('data-date'), '2027-01-07')
      await p.locator('.g-main').focus(); await p.keyboard.press('Shift+ArrowRight')
      assert.equal(await p.locator('.g-leaf').getAttribute('data-date'), '2027-01-07')
      const cdp = await t.context.newCDPSession(p)
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 300, y: 220 }] })
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 100, y: 225 }] })
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      await dateIs(p, '2027-01-08'); await p.goBack(); await dateIs(p, '2027-01-07')
      await cdp.detach()
    } finally { await close(t) }
  },
  async datesGrow() {
    const data = sample(); data.people = []; data.dates = [9, 10].map(day => ({ id: `day-${day}`, title: `Date ${day}`, calendar: 'solar', month: 1, day, createdAt: '2027-01-01T12:00:00Z' }))
    const t = await open({ data, motion: true }), p = t.page
    try {
      await p.locator('.g-tear').waitFor({ state: 'detached' })
      await p.evaluate(() => {
        document.addEventListener('mousedown', event => event.preventDefault(), true)
        document.startViewTransition = update => {
          window.__grown = document.querySelector('[data-leaf-transition]')?.textContent
          window.__growFocus = document.activeElement?.getAttribute('aria-label')
          const done = Promise.resolve().then(update)
          return { ready: done, updateCallbackDone: done, finished: done }
        }
      })
      await p.getByRole('button', { name: 'The next day', exact: true }).focus()
      await section(p, 'Dates').getByRole('button', { name: /Date 10/ }).tap()
      await dateIs(p, '2027-01-10')
      assert.equal(await p.evaluate(() => window.__grown), '10')
      assert.equal(await p.evaluate(() => window.__growFocus), 'The next day')
      await p.goBack(); await dateIs(p, '2027-01-07')
      await p.getByRole('button', { name: 'The next day', exact: true }).focus()
      await p.getByRole('button', { name: /^Tomorrow/ }).tap()
      await dateIs(p, '2027-01-08')
      assert.equal(await p.evaluate(() => window.__grown), '8')
      // The title of the add row is part of the tap target.
      await section(p, 'That day').getByRole('button', { name: 'Add a meeting', exact: true }).getByText('Add a meeting', { exact: true }).tap()
      await match(p, 'sheet=meeting'); assert.ok(new URLSearchParams(p.url().split('?')[1]).get('at').startsWith('2027-01-08'))
    } finally { await close(t) }
  },
  async tear() {
    const t = await open({ motion: true }), p = t.page
    try {
      await p.locator('.g-tear:not(.is-fast)').waitFor({ state: 'attached' })
      assert.equal(await p.evaluate(() => localStorage.getItem('guru.leaf')), '2027-01-07')
      await p.locator('.g-tear').waitFor({ state: 'detached' })
      // A phone that nobody has touched since it opened the page: a buzz would be refused and leave an error behind
      await p.addInitScript(() => { Object.defineProperty(navigator, 'userActivation', { get: () => ({ hasBeenActive: false, isActive: false }) }); navigator.vibrate = () => { window.__buzzed = true; return false } })
      await p.addInitScript(() => { window.__slowTears = 0; document.addEventListener('animationstart', e => { if (e.animationName === 'g-tear' && e.target.classList.contains('g-tear') && !e.target.classList.contains('is-fast')) window.__slowTears++ }) })
      await p.reload(); await dateIs(p, '2027-01-07'); await p.evaluate(() => new Promise(requestAnimationFrame))
      assert.equal(await p.evaluate(() => window.__slowTears), 0)
      await t.move('2027-01-08T07:00:00-08:00', { sleep: true }); await dateIs(p, '2027-01-08')
      await p.locator('.g-tear:not(.is-fast)').waitFor({ state: 'attached' })
      await p.locator('.g-tear').waitFor({ state: 'detached' })
      assert.equal(await p.evaluate(() => window.__buzzed), undefined)
    } finally { await close(t) }
  },
  async midnight() {
    for (const at of ['#/today', '#/today/2027-01-07']) {
      const t = await open({ at, now: '2027-01-07T23:59:00-08:00' }), p = t.page
      try {
        await t.call('openSheet', 'why', '2027-01-07'); await p.getByRole('dialog').waitFor()
        await t.move('2027-01-08T00:01:00-08:00', { sleep: true })
        assert.equal(await p.locator('.g-leaf').getAttribute('data-date'), '2027-01-07')
        await p.getByRole('button', { name: 'Close', exact: true }).last().click()
        await dateIs(p, at === '#/today' ? '2027-01-08' : '2027-01-07')
      } finally { await close(t) }
    }
    const t = await open({ now: '2027-01-07T23:59:00-08:00' })
    try { await t.move('2027-01-08T00:01:00-08:00'); await dateIs(t.page, '2027-01-08') } finally { await close(t) }
  },
  async checkIn() {
    const t = await open({ now: '2027-01-07T20:12:00-08:00' }), p = t.page
    try {
      const question = section(p, 'Did today match?')
      await question.getByRole('button', { name: 'Spot on', exact: true }).click()
      assert.equal((await t.stored()).pulses.find(x => x.date === '2027-01-07' && !x.meetingId).rating, 'spot_on')
      await question.getByText(/GURU matched/).waitFor()
      await question.getByRole('button', { name: 'Partly', exact: true }).click()
      assert.equal((await t.stored()).pulses.find(x => x.date === '2027-01-07' && !x.meetingId).rating, 'mixed')
      await question.getByRole('button', { name: 'Add a note' }).click()
      await p.getByLabel('Anything to remember?', { exact: true }).fill('The afternoon was useful.')
      await p.getByRole('button', { name: 'Save', exact: true }).click()
      assert.equal((await t.stored()).pulses.find(x => x.date === '2027-01-07' && !x.meetingId).note, 'The afternoon was useful.')
      await p.getByText('Saved.', { exact: true }).waitFor()
      await question.waitFor(); await p.reload(); await dateIs(p, '2027-01-07')
      assert.equal(await section(p, 'Did today match?').count(), 0)
    } finally { await close(t) }
  },
  async actions() {
    const data = sample(), weekly = data.goals.find(g => g.perWeek)
    weekly.perWeek = 2; weekly.ticks = ['2027-01-04', '2027-01-05']
    const t = await open({ data }), p = t.page
    try {
      await section(p, 'How did it go?').getByRole('button', { name: 'Mixed', exact: true }).click()
      await match(p, 'sheet=debrief'); const q = new URLSearchParams(new URL(p.url()).hash.split('?')[1])
      assert.equal(q.get('said'), 'mixed'); assert.equal(q.get('sheet'), 'debrief:yesterday')
      await p.getByRole('button', { name: 'Close', exact: true }).last().click()
      const reach = section(p, 'Someone to reach'); await reach.getByRole('button', { name: 'Not now' }).click()
      assert.equal((await t.stored()).people.find(x => x.id === 'linh').quietUntil, '2027-01-14')
      await p.getByRole('button', { name: 'Undo', exact: true }).click(); await reach.getByText('Linh Pham', { exact: true }).waitFor()
      const habit = p.getByRole('checkbox', { name: 'Walk after lunch', exact: true })
      const before = (await habit.getAttribute('aria-checked')) === 'true'
      assert.equal(before, false)
      await habit.focus(); await p.keyboard.press('Space'); assert.equal(await habit.getAttribute('aria-checked'), String(!before))
      assert.equal((await t.stored()).goals.find(x => x.title === 'Walk after lunch').ticks.includes('2027-01-07'), !before)
      await p.getByText('Counted for today.', { exact: true }).waitFor()
      await habit.click(); assert.equal(await habit.getAttribute('aria-checked'), String(before))
      await p.getByText('Not counted for today.', { exact: true }).waitFor()
      const goal = data.goals.find(g => g.horizon === 'week' && !g.perWeek && g.status === 'active')
      const done = p.getByRole('checkbox', { name: goal.title, exact: true })
      await done.click(); await p.getByText('Goal finished.', { exact: true }).waitFor()
      await done.click(); await p.getByText('Goal brought back.', { exact: true }).waitFor()
      // Keep the drawn day frozen while the tap crosses midnight.
      await p.clock.setFixedTime(new Date('2027-01-08T00:01:00-08:00'))
      await habit.click()
      assert.ok((await t.stored()).goals.find(g => g.id === weekly.id).ticks.includes('2027-01-08'))
      assert.ok(!(await t.stored()).goals.find(g => g.id === weekly.id).ticks.includes('2027-01-07'))
    } finally { await close(t) }
  },
  async firstAndBlank() {
    const data = sample(); delete data.settings.seen.curve; data.settings.seen.opened = '2027-01-08T04:00:00.000Z'
    const t = await open({ data, now: '2027-01-07T20:12:00-08:00' }), p = t.page
    try {
      await p.getByText('Touch the curve to read any hour.', { exact: true }).waitFor()
      await p.getByRole('slider').focus(); await p.keyboard.press('ArrowRight')
      assert.ok((await t.stored()).settings.seen.curve)
      await p.getByText('Touch the curve to read any hour.', { exact: true }).waitFor({ state: 'detached' })
      await t.call('goTo', { name: 'today', date: '2027-01-06' }); await dateIs(p, '2027-01-06')
      assert.equal(await p.locator('.g-main').getByRole('button', { name: /^Add to calendar, / }).count(), 0)
      assert.equal(await section(p, 'Someone to reach').count(), 0)
    } finally { await close(t) }
    const blank = sample(); delete blank.profile.birth; blank.people = []; blank.meetings = []; blank.goals = []; blank.dates = []
    const b = await open({ data: blank, width: 320 })
    try {
      assert.equal(await b.page.getByRole('slider').count(), 0)
      assert.equal((await b.page.locator('.g-main .g-sec-h h2').allTextContents())[0], 'What you can do already')
      await section(b.page, 'Tomorrow').getByRole('button', { name: 'Friday, January 8', exact: true }).waitFor()
      await b.audit('blank')
      await b.call('openSheet', 'why'); await b.page.getByText('With your birthday GURU can say why a day is strong or quiet.', { exact: true }).waitFor()
      await b.page.getByRole('dialog').getByRole('button', { name: 'Add your birthday', exact: true }).click(); await match(b.page, '^#/welcome/1$')
      await b.page.goBack(); await dateIs(b.page, '2027-01-07')
      await b.page.getByRole('button', { name: 'Look around with sample people', exact: false }).click()
      await b.page.getByText('This is the day of a made-up person.', { exact: true }).waitFor()
      await b.page.getByRole('link', { name: 'Use my birthday', exact: true }).click(); await match(b.page, '^#/welcome/1$')
    } finally { await close(b) }
  },
  async share() {
    const t = await open({ at: '#/today?sheet=share' }), p = t.page
    try {
      const picture = p.getByRole('img', { name: /GURU/ })
      // Its buttons come back with the finished picture. Comparing pictures while waiting would keep a slow machine from painting.
      const painted = () => p.getByRole('button', { name: 'Save', exact: true }).waitFor({ timeout: 20000 })
      await painted()
      const image = await picture.evaluate(c => c.toDataURL())
      assert.equal(await picture.evaluate(c => c.getContext('2d').getImageData(100, 100, 1, 1).data[3]), 255)
      assert.equal(await picture.getAttribute('width'), '1080'); assert.equal(await picture.getAttribute('height'), '1350')
      assert.doesNotMatch(await picture.getAttribute('aria-label'), /Dana|Linh|Sam|1990/)
      await p.getByRole('switch', { name: 'Show my good hours' }).click()
      await painted()
      assert.notEqual(await picture.evaluate(c => c.toDataURL()), image)
      assert.doesNotMatch(await picture.getAttribute('aria-label'), /curve/)
      const download = p.waitForEvent('download'); await p.getByRole('button', { name: 'Save', exact: true }).click()
      assert.equal((await download).suggestedFilename(), 'guru-2027-01-07.png')
      await p.getByText('The picture is in your downloads.', { exact: true }).waitFor()
      await p.evaluate(() => {
        window.__shared = null
        navigator.canShare = () => true
        navigator.share = async data => { window.__shared = { name: data.files[0].name, active: navigator.userActivation.isActive } }
      })
      await p.getByRole('switch', { name: 'Show my good hours' }).click()
      await p.getByRole('button', { name: 'Share', exact: true }).waitFor()
      await p.getByRole('button', { name: 'Share', exact: true }).click()
      assert.deepEqual(await p.evaluate(() => window.__shared), { name: 'guru-2027-01-07.png', active: true })
      const direct = p.waitForEvent('download'); await p.getByRole('button', { name: 'Save', exact: true }).click(); await direct
    } finally { await close(t) }
  },
  async sheets() {
    const data = sample(); data.pulses = data.pulses.filter(x => x.date !== '2027-01-05')
    const t = await open({ data, at: '#/today/2027-01-05?sheet=why:2027-01-05', locale: 'en-GB' }), p = t.page
    try {
      await p.getByRole('heading', { name: 'Why this day', exact: true }).waitFor(); await p.getByText('This day', { exact: true }).waitFor()
      await t.call('openSheet', 'rate', '2027-01-05'); await p.getByRole('heading', { name: 'Did 5 January match?', exact: true }).waitFor()
      await p.getByRole('button', { name: 'Save', exact: true }).click(); await p.getByText('Choose one answer.', { exact: true }).waitFor()
      assert.equal(await p.locator(':focus').innerText(), 'Spot on')
      await p.getByRole('button', { name: 'Not really', exact: true }).click()
      await p.getByLabel('Anything to remember?', { exact: true }).fill('Keep this draft.')
      await p.getByRole('button', { name: 'Close', exact: true }).first().click()
      await t.call('openSheet', 'rate', '2027-01-05'); await p.getByText('You started this earlier.', { exact: true }).waitFor()
      assert.equal(await p.getByLabel('Anything to remember?', { exact: true }).inputValue(), 'Keep this draft.')
      await p.getByRole('button', { name: 'Save', exact: true }).click()
      assert.equal((await t.stored()).pulses.find(x => x.date === '2027-01-05' && !x.meetingId).rating, 'off')
      await t.call('openSheet', 'rate', '2027-01-05'); await p.getByRole('button', { name: 'Spot on', exact: true }).click()
      await p.evaluate(() => {
        const raw = localStorage.getItem('guru.data.v2'), data = JSON.parse(raw)
        data.pulses.find(p => p.date === '2027-01-05' && !p.meetingId).note = 'New note from another tab.'
        data.rev++; const text = JSON.stringify(data); localStorage.setItem('guru.data.v2', text)
        dispatchEvent(new StorageEvent('storage', { key: 'guru.data.v2', oldValue: raw, newValue: text }))
      })
      await p.getByRole('button', { name: 'Save', exact: true }).click()
      assert.equal((await t.stored()).pulses.find(x => x.date === '2027-01-05' && !x.meetingId).note, 'New note from another tab.')
      await t.call('openSheet', 'rate', '2027-01-08'); await p.getByText('That day is still ahead.', { exact: true }).waitFor()
    } finally { await close(t) }
  },
  async calendarAndReading() {
    const data = sample(); data.settings.calendarApp = 'ask'
    const t = await open({ data, now: '2027-01-07T20:12:00-08:00' }), p = t.page
    try {
      await p.evaluate(() => { navigator.canShare = () => false })
      await p.locator('.g-leaf>.g-page').getByRole('button', { name: /^Add to calendar, / }).click()
      await p.getByRole('dialog', { name: 'Which calendar app?' }).waitFor()
      const download = p.waitForEvent('download'); await p.getByRole('button', { name: 'Apple, Outlook or another', exact: true }).click()
      const stream = await (await download).createReadStream(), chunks = []
      for await (const chunk of stream) chunks.push(chunk)
      const text = Buffer.concat(chunks).toString('utf8').replace(/\r\n /g, '')
      assert.match(text, /UID:window-2027-01-08@guru/); assert.match(text, /SUMMARY:Best time for /)
      await section(p, 'Tomorrow').getByRole('button', { name: /^Tomorrow/ }).click(); await dateIs(p, '2027-01-08')
      const say = await p.locator('.g-leaf>.g-page>.g-say').innerText()
      assert.ok(text.replaceAll('\\,', ',').includes('DESCRIPTION:' + say))
      const before = await p.locator('.g-leaf>.g-page').evaluate(e => e.getBoundingClientRect().height)
      const curve = p.getByRole('slider'); await curve.focus(); await p.keyboard.press('End')
      assert.equal(await p.locator('.g-leaf>.g-page').evaluate(e => e.getBoundingClientRect().height), before)
      await p.keyboard.press('Home'); assert.equal(await p.locator('.g-leaf>.g-page').evaluate(e => e.getBoundingClientRect().height), before)
      await p.keyboard.press('Escape'); assert.equal(await p.locator('.g-leaf>.g-page').evaluate(e => e.getBoundingClientRect().height), before)
    } finally { await close(t) }
  },
  async audits() {
    for (const width of [320, 390, 768, 1080, 1280]) for (const theme of ['light', 'dark']) {
      const t = await open({ width, theme }), p = t.page
      try {
        await t.audit(`today-${width}-${theme}`)
        for (const name of ['why', 'share', 'rate']) {
          await t.call('openSheet', name, 'gone'); await p.getByRole('dialog').waitFor(); await t.audit(`${name}-${width}-${theme}`)
          await p.getByRole('button', { name: 'Close', exact: true }).first().click(); await p.getByRole('dialog').waitFor({ state: 'detached' })
        }
        await t.call('goTo', { name: 'today', date: '2027-01-08' }); await dateIs(p, '2027-01-08'); await t.audit(`other-${width}-${theme}`)
        const buttons = p.getByRole('button', { name: /^Add to calendar, / })
        for (const label of await buttons.evaluateAll(items => items.map(el => el.ariaLabel))) assert.match(label, /^Add to calendar, \d/)
        if (width >= 1080) {
          await t.call('goTo', { name: 'today', date: null }); await dateIs(p, '2027-01-07')
          const reach = section(p, 'Someone to reach'), left = (await reach.boundingBox()).x
          const first = (await section(p, 'Next up').boundingBox()).x
          assert.ok(left > first + 100)
          await p.evaluate(() => {
            const oldValue = localStorage.getItem('guru.data.v2'), data = JSON.parse(oldValue); data.settings.lunar = false; data.rev++
            const newValue = JSON.stringify(data); localStorage.setItem('guru.data.v2', newValue)
            dispatchEvent(new StorageEvent('storage', { key: 'guru.data.v2', oldValue, newValue }))
          })
          await section(p, 'Lunar day').waitFor({ state: 'detached' })
          assert.equal((await reach.boundingBox()).x, left)
        }
      } finally { await close(t) }
    }
  },
  async tomorrowMeetings() {
    const data = sample(), template = data.meetings[0]
    data.meetings = Array.from({ length: 5 }, (_, n) => ({ ...template, id: `tomorrow-${n}`, title: `Tomorrow meeting ${n + 1}`, start: `2027-01-08T${String(9 + n).padStart(2, '0')}:00:00-08:00` }))
    const t = await open({ data, now: '2027-01-07T20:12:00-08:00' }), p = t.page
    try {
      const tomorrow = section(p, 'Tomorrow')
      assert.equal(await tomorrow.getByRole('button', { name: /Tomorrow meeting/ }).count(), 3)
      await tomorrow.getByRole('button', { name: /Tomorrow meeting 3/ }).click()
      await match(p, 'sheet=prep'); assert.equal(new URLSearchParams(p.url().split('?')[1]).get('sheet'), 'prep:tomorrow-2'); await t.call('closeSheet'); await p.getByRole('dialog').waitFor({ state: 'detached' })
      await tomorrow.getByRole('button', { name: '2 more meetings', exact: false }).click()
      await dateIs(p, '2027-01-08')
      assert.equal(await section(p, 'That day').getByRole('button', { name: /Tomorrow meeting/ }).count(), 5)
    } finally { await close(t) }
  },
  async longAndEvening() {
    const data = sample(), first = data.people[0], meeting = data.meetings[0]
    data.people = Array.from({ length: 30 }, (_, n) => ({ ...structuredClone(first), id: `person-${n}`, name: n % 2 ? 'Nguyễn Thị Hồng Nhung' : 'Đặng Văn Hoàng' }))
    data.meetings = Array.from({ length: 12 }, (_, n) => ({ ...structuredClone(meeting), id: `meeting-${n}`, title: n ? `Meeting ${n}` : 'A'.repeat(90), start: `2027-01-07T${String(15 + Math.floor(n / 2)).padStart(2, '0')}:${n % 2 ? '30' : '00'}:00-08:00`, attendeeIds: [data.people[n].id] }))
    const t = await open({ data, width: 320 })
    try { await t.audit('today-long'); await t.page.getByRole('button', { name: 'Open prep' }).click(); await t.page.getByRole('dialog').waitFor() } finally { await close(t) }
    const e = await open({ now: '2027-01-07T20:12:00-08:00' })
    try {
      const titles = await e.page.locator('.g-main .g-sec-h h2').allTextContents()
      assert.deepEqual(titles, ['Did today match?', 'How did it go?', 'To do today', 'Tomorrow', 'Goals this week', 'Someone to reach'])
      await e.audit('evening')
    } finally { await close(e) }
  },
  async toDoTickedStaysAndComesBack() {
    const data = sample()
    data.reminders.push({ id: 'bank', text: 'Call the bank', due: '2027-01-07', at: '10:00', createdAt: '2027-01-05T08:00:00.000Z' }, { id: 'rice', text: 'Buy rice paper', due: '2027-01-07', createdAt: '2027-01-05T09:00:00.000Z' })
    const t = await open({ data }), p = t.page
    try {
      const todo = section(p, 'To do today')
      assert.match((await todo.getByRole('button', { name: /Call the bank/ }).innerText()).replace(/[\u00a0\u202f]/g, ' '), /Call the bank\s+10 am/)
      await todo.getByRole('checkbox', { name: 'Done: Call the bank' }).click()
      await p.locator('.g-toast').filter({ hasText: 'Done.' }).waitFor()
      assert.ok((await t.stored()).reminders.find(r => r.id === 'bank').doneAt)
      assert.equal(await todo.getByRole('checkbox', { name: 'Done: Call the bank' }).isChecked(), true, 'the ticked row stays, with its check filled')
      await p.reload(); await p.locator('.g-app h1').waitFor()
      assert.equal(await todo.getByRole('checkbox', { name: 'Done: Call the bank' }).isChecked(), true, 'and it is still there after a reload')
      await todo.getByRole('checkbox', { name: 'Done: Call the bank' }).click()
      assert.equal((await t.stored()).reminders.find(r => r.id === 'bank').doneAt, undefined, 'the check takes it back')
      await todo.getByRole('checkbox', { name: 'Done: Buy rice paper' }).click()
      await p.locator('.g-toast').getByRole('button', { name: 'Undo', exact: true }).click()
      assert.equal((await t.stored()).reminders.find(r => r.id === 'rice').doneAt, undefined, 'Undo brings it back')
      await todo.getByRole('button', { name: /Buy rice paper/ }).click()
      const sheet = p.getByRole('dialog'); await sheet.waitFor()
      assert.equal(await sheet.getByLabel('What needs doing?').inputValue(), 'Buy rice paper')
    } finally { await close(t) }
  },
  async toDoAddStartsWithToday() {
    const t = await open(), p = t.page
    try {
      await section(p, 'To do today').getByRole('button', { name: 'Add a reminder', exact: true }).click()
      const sheet = p.getByRole('dialog'); await sheet.waitFor()
      assert.equal(await sheet.getByRole('button', { name: 'Today', exact: true }).getAttribute('aria-pressed'), 'true')
      await sheet.getByLabel('What needs doing?').fill('Water the plants')
      await sheet.getByRole('button', { name: 'Save' }).click(); await sheet.waitFor({ state: 'detached' })
      assert.equal((await t.stored()).reminders.find(r => r.text === 'Water the plants').due, '2027-01-07')
      await section(p, 'To do today').getByRole('checkbox', { name: 'Done: Water the plants' }).waitFor()
    } finally { await close(t) }
  },
  async toDoShowsFiveAndCountsTheRest() {
    const data = sample()
    data.reminders.push(...Array.from({ length: 7 }, (_, n) => ({ id: `r${n}`, text: `Own ${n + 1}`, due: '2027-01-07', createdAt: `2027-01-05T0${n}:00:00.000Z` })))
    data.people.forEach(person => { person.followUps = [] })
    const t = await open({ data }), p = t.page
    try {
      const todo = section(p, 'To do today')
      assert.equal(await todo.getByRole('checkbox').count(), 5)
      await todo.getByRole('button', { name: '2 more', exact: true }).waitFor()
      await todo.getByRole('checkbox').first().click()
      await todo.getByRole('button', { name: '1 more', exact: true }).waitFor()
      assert.equal(await todo.getByRole('checkbox').count(), 6, 'the ticked one stays, and the next comes up')
      await todo.getByRole('button', { name: '1 more', exact: true }).click()
      await p.getByRole('dialog').getByRole('heading', { name: 'Notes and reminders' }).waitFor()
    } finally { await close(t) }
  },
  async thatDayHoldsReminders() {
    const data = sample()
    data.reminders.push({ id: 'pass', text: 'Renew the pass', due: '2027-01-15', at: '09:00', createdAt: '2027-01-05T08:00:00.000Z' })
    const t = await open({ data, at: '#/today/2027-01-15' }), p = t.page
    try {
      await dateIs(p, '2027-01-15')
      await section(p, 'That day').getByRole('checkbox', { name: 'Done: Renew the pass' }).waitFor()
      await t.go('#/plan/month')
      await p.locator('[data-date="2027-01-15"]').click()
      await p.locator('.g-mark-link', { hasText: 'Renew the pass, 9 am' }).click()
      await p.getByRole('dialog').getByLabel('What needs doing?').waitFor()
    } finally { await close(t) }
  },
  async longReminderWords() {
    const data = sample(), long = 'Ask Nguyễn Thị Hồng Nhung about the paint and the keys. '.repeat(6).trim()
    data.reminders.push({ id: 'long', text: long, due: '2027-01-07', createdAt: '2027-01-05T08:00:00.000Z' }, { id: 'word', text: 'W'.repeat(90), due: '2027-01-07', at: '09:00', createdAt: '2027-01-05T09:00:00.000Z' })
    data.notes.push({ id: 'n-long', at: '2027-01-04T19:00:00.000Z', text: long })
    const t = await open({ data, width: 320 })
    try {
      await t.audit('today with long reminders')
      for (const [sheet, id] of [['mine'], ['follow-up', 'long'], ['follow-up', 'word'], ['note', 'n-long']]) {
        await t.call('openSheet', sheet, id ?? null)
        await t.page.getByRole('dialog').waitFor()
        await t.audit(`${sheet} with long words`)
        await t.call('closeSheet'); await t.page.getByRole('dialog').waitFor({ state: 'detached' })
      }
    } finally { await close(t) }
  },
}
