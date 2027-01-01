import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { open } from './harness.mjs'

const sample = JSON.parse(readFileSync(new URL('../../docs/leaf/prototype/user.json', import.meta.url), 'utf8'))
const start = { data: null, beta: { unlocked: true, onboarded: false }, at: '#/welcome/1' }
const tap = (t, name) => t.page.getByRole('button', { name, exact: true }).click()
const step = (t, n) => t.page.waitForFunction(n => location.hash === '#/welcome/' + n && !!document.querySelector('.g-step h1'), n)
async function heading(t, words) {
  try { await t.page.getByRole('heading', { name: words, exact: true }).waitFor() }
  catch (error) { throw new Error(error.message + ' at ' + t.page.url() + ' ' + (await t.page.locator('body').innerText()).slice(0, 700)) }
}
async function using(options, check) { const t = await open(options); try { await check(t) } finally { await t.close() } }
async function date(root, day = '14', month = '3', year = '1990') {
  await root.getByLabel('Day', { exact: true }).fill(day)
  await root.getByLabel('Month', { exact: true }).selectOption(month)
  await root.getByLabel('Year', { exact: true }).fill(year)
}
async function freshBirthday(t) {
  await date(t.page)
  await tap(t, 'Next')
  await step(t, 2)
}
async function chooseCity(t, query = 'Ho Chi Minh') {
  await t.page.getByRole('combobox', { name: 'City', exact: true }).fill(query)
  await t.page.getByRole('option').first().click()
}
async function reload(t) { await t.page.reload(); await t.page.locator('.g-step h1').waitFor() }
async function findToEnd(t, both = false) {
  for (let i = 0; i < 7; i++) {
    const button = t.page.locator('.g-picks .g-pick1').first()
    if (!await button.count()) break
    const before = await t.page.locator('.g-bind-t').innerText()
    if (both) await tap(t, 'Both, or not sure'); else await button.click()
    await t.page.waitForFunction(before => !document.querySelector('.g-picks') || document.querySelector('.g-bind-t')?.textContent !== before, before)
  }
  await heading(t, 'How sure is this?')
}

export const checks = {
  async smallPrivateDrafts() {
    const data = structuredClone(sample)
    data.settings.ai = { ...data.settings.ai, key: 'SECRET-KEY' }
    data.settings.serverToken = 'SECRET-TOKEN'
    data.people = Array.from({ length: 30 }, (_, i) => ({ ...data.people[0], id: 'person-' + i }))
    await using({ data, beta: start.beta, at: '#/welcome/1' }, async t => {
      // A draft written by the earlier build loses its opening snapshot on reopening.
      await t.page.evaluate(() => {
        localStorage.setItem('guru.draft.welcome-here', JSON.stringify({ place: null, wake: '07:00', bed: '22:00', days: ['1'], start: '09:00', end: '17:00', opened: { settings: { ai: { key: 'SECRET-KEY' }, serverToken: 'SECRET-TOKEN' } } }))
        localStorage.setItem('guru.draft.welcome-morning', JSON.stringify({ time: '07:00', settings: { ai: { key: 'SECRET-KEY' }, serverToken: 'SECRET-TOKEN' } }))
      })
      for (const n of [1, 2, 4, 6]) {
        if (n !== 1) { await t.go('#/welcome/' + n); await step(t, n) }
        if (n === 1) await t.page.getByLabel('What should GURU call you?').fill('An')
        if (n === 2) { await t.page.getByRole('tab', { name: 'Yes', exact: true }).click(); await t.page.getByLabel('Time of birth').fill('08:13') }
        if (n === 4) await t.page.getByLabel('You get up').fill('06:40')
        if (n === 6) await t.page.getByLabel('What time?', { exact: true }).fill('06:50')
        const key = 'guru.draft.' + ({ 1: 'welcome-birth', 2: 'welcome-time/' + data.profile.birth.date, 4: 'welcome-here', 6: 'welcome-morning' })[n]
        await t.page.waitForFunction(({ key, value }) => localStorage.getItem(key)?.includes(value), { key, value: ({ 1: 'An', 2: '08:13', 4: '06:40', 6: '06:50' })[n] })
      }
      const drafts = await t.page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('guru.draft.')).map(k => [k, localStorage.getItem(k)]))
      assert.equal(drafts.length, 4)
      for (const [key, text] of drafts) {
        assert.ok(!/SECRET-KEY|SECRET-TOKEN/.test(text), key + ' contains only this form’s fields')
        assert.ok(Buffer.byteLength(text) < 4096, key + ' stays below 4 kB')
        assert.ok(!/"opened"|"settings"/.test(text), key + ' has no opening snapshot')
      }
    })
  },
  async nextStepWarmsBeforeTap() {
    await using({ data: null }, async t => {
      const context = await t.context.browser().newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } })
      let release
      const held = new Promise(resolve => { release = resolve })
      let requested
      const asked = new Promise(resolve => { requested = resolve })
      try {
        await context.addInitScript(() => {
          localStorage.setItem('guru.beta', JSON.stringify({ unlocked: true, onboarded: false }))
        })
        await context.route(/StepTime-[^/]+\.js$/, async route => { requested(); await held; await route.continue() })
        const page = await context.newPage(), url = new URL(t.page.url()); url.hash = '/welcome/1'
        await page.goto(url.href)
        await page.getByRole('heading', { name: 'Hello. Which day is yours?' }).waitFor()
        await Promise.race([asked, new Promise((_, reject) => setTimeout(() => reject(Error('Step 2 was not requested before Next')), 5000))])
        assert.equal(new URL(page.url()).hash, '#/welcome/1')
        await date(page)
        const loaded = page.waitForEvent('requestfinished', request => /StepTime-[^/]+\.js$/.test(request.url()))
        release(); await loaded
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
        await page.evaluate(() => {
          window.__welcomeFlashed = false
          new MutationObserver(() => { if (document.querySelector('.g-loading')) window.__welcomeFlashed = true }).observe(document.querySelector('.g-app'), { subtree: true, childList: true })
        })
        const findRequested = page.waitForRequest(/StepFind-[^/]+\.js$/)
        await page.getByRole('button', { name: 'Next', exact: true }).click()
        await page.getByRole('heading', { name: 'What time were you born?' }).waitFor()
        await findRequested
        assert.equal(await page.evaluate(() => window.__welcomeFlashed), false)
      } finally { release(); await context.close() }
    })
  },
  async invitation() {
    await using({ data: null }, async t => {
      await t.page.getByLabel('Invite code').fill('wrong')
      await tap(t, 'Open GURU')
      await t.page.getByText('That code did not work. Check your invitation.').waitFor()
      assert.equal(await t.page.getByLabel('Invite code').inputValue(), 'wrong')
      assert.equal(await t.page.getByLabel('Invite code').evaluate(el => el === document.activeElement), true)
      await t.page.getByLabel('Invite code').fill('  lotus-7  ')
      await t.page.getByLabel('Invite code').press('Enter')
      await step(t, 1)
      assert.equal(await t.page.getByLabel('Day', { exact: true }).inputValue(), '')
    })
    await using({ data: null, invite: 'LOTUS-7' }, async t => { await step(t, 1); assert.ok(!t.page.url().includes('invite=')) })
    for (const token of ['', 'CriOS', 'EdgiOS', 'FxiOS']) await using({ data: null, ios: 'iphone', invite: 'LOTUS-7', userAgent: `Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 ${token || 'Version/18.0'} Mobile/15E148 Safari/604.1` }, async t => {
      await heading(t, 'Put GURU on your home screen first.')
      assert.equal(await t.page.getByLabel('Invite code', { exact: true }).count(), 0)
      assert.ok((await t.page.locator('.g-note').innerText()).includes('LOTUS-7'))
      // Neither the clipboard nor the older way takes the code
      await t.page.evaluate(() => { Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async () => { throw Error('denied') } } }); document.execCommand = () => false })
      await tap(t, 'Copy')
      assert.equal(await t.page.evaluate(() => getSelection().toString()), 'LOTUS-7')
      await t.page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async () => {} } }))
      await tap(t, 'Copy'); await t.page.getByRole('button', { name: 'Copied.', exact: true }).waitFor()
      await tap(t, 'Go on in ' + (token ? 'this browser' : 'Safari')); await step(t, 1)
    })
  },
  async firstTwoMinutes() {
    await using(start, async t => {
      await tap(t, 'Next'); await t.page.getByText('Enter your day, month and year of birth.').waitFor()
      await t.page.getByLabel('What should GURU call you?').fill('Sam')
      await t.page.getByLabel('Day', { exact: true }).fill('14')
      await t.page.getByLabel('Month', { exact: true }).selectOption('3')
      await reload(t)
      assert.equal(await t.page.getByLabel('Day', { exact: true }).inputValue(), '14')
      assert.equal(await t.page.getByLabel('Month', { exact: true }).inputValue(), '3')
      await t.page.getByLabel('Year', { exact: true }).fill('1990')
      assert.equal(await t.page.locator('html').getAttribute('data-day'), 'wed')
      await tap(t, 'Next'); await step(t, 2)
      assert.equal((await t.stored()).profile.birth.date, '1990-03-14')
      await t.page.getByRole('tab', { name: 'Yes', exact: true }).click()
      await tap(t, 'Next')
      assert.equal(await t.page.getByLabel('Time of birth').getAttribute('aria-invalid'), 'true')
      await t.page.getByLabel('Time of birth').fill('08:30')
      await chooseCity(t)
      await reload(t)
      assert.equal(await t.page.getByLabel('Time of birth').inputValue(), '08:30')
      await tap(t, 'Next'); await step(t, 3)
      assert.equal((await t.stored()).profile.birth.timeTier, 'verified')
      await t.page.getByText('How people meet you', { exact: true }).waitFor()
      assert.equal(await t.page.locator('h1').evaluate(el => el === document.activeElement), true)
      await t.page.goBack(); await step(t, 2)
      await t.page.goForward(); await step(t, 3)
      await tap(t, 'Next'); await step(t, 4)
      assert.equal(await t.page.locator('.g-place').count(), 0)
      await chooseCity(t, 'Los Angeles')
      await t.page.getByLabel('You go to bed').fill('01:00')
      for (const name of ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']) await tap(t, name)
      assert.equal(await t.page.getByLabel('Work starts', { exact: true }).count(), 0)
      await tap(t, 'Next'); await step(t, 5)
      assert.deepEqual((await t.stored()).settings.waking, [7, 1])
      await t.page.getByLabel('Name', { exact: true }).fill('Nguyễn Thị An')
      await tap(t, 'Coworker')
      await date(t.page, '4', '5', '')
      await tap(t, 'Add and go on'); await step(t, 6)
      assert.equal((await t.stored()).people[0].birth.monthDay, '05-04')
      await t.page.getByLabel('What time?', { exact: true }).fill('07:15')
      await tap(t, 'Put them in my calendar')
      await t.page.getByText('GURU could not make the calendar file. You can try again later in Me.').waitFor()
      assert.deepEqual((await t.stored()).settings.waking, [7.25, 1])
      await tap(t, 'No thanks')
      await t.page.getByRole('navigation', { name: 'Main' }).waitFor()
      assert.equal(await t.page.evaluate(() => JSON.parse(localStorage.getItem('guru.beta')).onboarded), true)
      await t.page.goBack()
      await t.page.waitForFunction(() => location.hash === '#/today')
      assert.equal(await t.page.locator('.g-step').count(), 0)
    })
  },
  async birthdayOnlyAndEdit() {
    await using(start, async t => {
      await freshBirthday(t)
      for (const n of [3, 4, 5, 6]) { await tap(t, 'Skip'); await step(t, n) }
      await tap(t, 'No thanks')
      await t.page.getByRole('navigation', { name: 'Main' }).waitFor()
      const saved = await t.stored()
      assert.equal(saved.profile.birth.time, undefined); assert.equal(saved.profile.birth.place, undefined)
      assert.equal(saved.profile.currentPlace, undefined); assert.equal(saved.people.length, 0)
      await t.go('#/welcome/1?edit')
      await heading(t, 'Hello. Which day is yours?')
      assert.equal(await t.page.getByLabel('Year', { exact: true }).inputValue(), '1990')
      assert.equal(await t.page.getByRole('progressbar').count(), 0)
      assert.equal(await t.page.getByRole('button', { name: 'Skip', exact: true }).count(), 0)
      await t.page.getByLabel('What should GURU call you?').fill('Sam')
      await tap(t, 'Save'); await heading(t, 'Sam')
      assert.equal((await t.stored()).profile.name, 'Sam')
      await t.go('#/welcome/2?edit')
      await heading(t, 'What time were you born?')
      assert.equal(await t.page.getByRole('progressbar').count(), 0)
      await tap(t, 'Back'); await heading(t, 'Sam')
    })
    await using(start, async t => {
      await tap(t, 'Look around first'); await t.page.getByRole('navigation', { name: 'Main' }).waitFor()
      assert.equal((await t.stored()).profile.birth, undefined)
      await t.go('#/welcome/1?edit'); await date(t.page); await tap(t, 'Save'); await heading(t, 'Me')
      assert.equal((await t.stored()).profile.birth.date, '1990-03-14')
    })
  },
  async lunarAndPaperBirthdays() {
    await using(start, async t => {
      await tap(t, 'I only know the lunar date')
      let sheet = t.page.getByRole('dialog')
      await sheet.getByRole('button', { name: 'Use this date' }).click()
      assert.equal(await sheet.getByLabel('Day', { exact: true }).getAttribute('aria-invalid'), 'true')
      await sheet.getByLabel('Day', { exact: true }).fill('18')
      await sheet.getByLabel('Lunar month', { exact: true }).selectOption('2')
      await sheet.getByLabel('Lunar year', { exact: true }).selectOption('1990')
      await sheet.getByText('This is the same day in the Western calendar.').waitFor()
      await sheet.getByRole('button', { name: 'Use this date' }).click()
      await t.page.waitForFunction(() => !document.querySelector('[role="dialog"]'))
      assert.equal(await t.page.getByLabel('Year', { exact: true }).inputValue(), '1990')
      await tap(t, 'My papers show another date')
      sheet = t.page.getByRole('dialog')
      await sheet.waitFor()
      assert.equal(await t.page.locator('html').getAttribute('data-day'), 'wed')
      await date(sheet.getByRole('group', { name: 'The date on your papers', exact: true }), '1', '1', '1990')
      await sheet.getByRole('button', { name: 'Save both' }).click()
      await t.page.waitForFunction(() => !document.querySelector('[role="dialog"]'))
      assert.equal(await t.page.getByLabel('Day', { exact: true }).inputValue(), '14')
      await tap(t, 'Next'); await step(t, 2)
      assert.equal((await t.stored()).profile.paperBirthDate, '1990-01-01')
    })
    await using({}, async t => {
      for (const id of ['', ':gone']) {
        await t.go('#/today?sheet=lunar-birthday' + id)
        const sheet = t.page.getByRole('dialog')
        await sheet.getByLabel('Lunar year', { exact: true }).selectOption('2023')
        await sheet.getByLabel('Lunar month', { exact: true }).selectOption('2')
        await sheet.getByLabel('Day', { exact: true }).fill('1')
        await sheet.getByRole('checkbox', { name: 'Leap month' }).click()
        await sheet.getByRole('button', { name: 'Use this date' }).click()
        await t.page.waitForFunction(() => !document.querySelector('[role="dialog"]'))
        assert.equal((await t.stored()).profile.birth.date, '2023-03-22')
        await t.go('#/today?sheet=two-birthdays' + id)
        const papers = t.page.getByRole('dialog').getByRole('group', { name: 'The date on your papers', exact: true })
        await papers.getByLabel('Year', { exact: true }).fill('')
        await t.page.getByRole('dialog').getByRole('button', { name: 'Save both' }).click()
        await t.page.getByText('Enter both dates before saving.').waitFor()
        await date(papers, '22', '3', '2023')
        await t.page.getByRole('dialog').getByRole('button', { name: 'Save both' }).click()
        await t.page.waitForFunction(() => !document.querySelector('[role="dialog"]'))
        assert.equal((await t.stored()).profile.paperBirthDate, '2023-03-22')
      }
    })
  },
  async discovery() {
    const data = structuredClone(sample)
    delete data.profile.birth.time; delete data.profile.birth.timeWindow; data.profile.birth.timeTier = 'not_public'
    let foundData
    await using({ data, beta: start.beta, at: '#/welcome/2' }, async t => {
      await tap(t, 'Find my time')
      await t.page.locator('.g-picks').waitFor()
      const first = await t.page.locator('.g-bind-t').innerText()
      await t.page.locator('.g-picks .g-pick1').first().click()
      await t.page.waitForFunction(first => document.querySelector('.g-bind-t')?.textContent !== first, first)
      const second = await t.page.locator('.g-bind-t').innerText()
      await reload(t)
      assert.equal(await t.page.locator('.g-bind-t').innerText(), second)
      await tap(t, 'Back'); assert.equal(await t.page.locator('.g-bind-t').innerText(), first)
      await findToEnd(t)
      await t.page.getByText('Add years that changed something', { exact: true }).click()
      await t.page.getByRole('group', { name: 'First change', exact: true }).getByLabel('Year', { exact: true }).fill('2015')
      await t.page.getByRole('group', { name: 'First change', exact: true }).getByLabel('What changed', { exact: true }).selectOption('work')
      await tap(t, 'Update the guess'); await heading(t, 'How sure is this?')
      await tap(t, 'Use this time'); await step(t, 3)
      const saved = (await t.stored()).profile
      assert.equal(saved.birth.timeTier, 'estimated'); assert.ok(saved.birth.timeWindow); assert.ok(saved.discovery)
      foundData = await t.stored()
      await t.go('#/welcome/2'); await heading(t, 'What time were you born?')
      await t.page.getByText(/^Most likely /).waitFor()
      await t.page.getByRole('tab', { name: 'Yes', exact: true }).click()
      assert.equal(await t.page.getByLabel('Time of birth').inputValue(), '')
      await tap(t, 'Next')
      await t.page.getByText('Enter the time, or choose Roughly or No idea.').waitFor()
      assert.equal((await t.stored()).profile.birth.timeTier, 'estimated')
      await t.go('#/welcome/1')
      await date(t.page, '15', '3', '1990'); await tap(t, 'Next'); await step(t, 2)
      assert.equal((await t.stored()).profile.birth.time, undefined)
    })
    for (const clock of ['12', '24']) {
      const saved = structuredClone(foundData); saved.settings.clock = clock
      await using({ data: saved, at: '#/me' }, async t => {
        await heading(t, 'Sam')
        await t.go('#/welcome/2?edit'); await heading(t, 'What time were you born?')
        const digits = time => {
          const [h, m] = time.split(':').map(Number)
          return clock === '24' ? time : String(h % 12 || 12) + (m ? ':' + String(m).padStart(2, '0') : '')
        }
        const { from, to } = saved.profile.birth.timeWindow
        const period = time => Number(time.slice(0, 2)) < 12 ? 'am' : 'pm'
        const span = clock === '24' ? digits(from) + ' to ' + digits(to) : digits(from) + (period(from) === period(to) ? '' : ' ' + period(from)) + ' to ' + digits(to) + ' ' + period(to)
        assert.equal((await t.page.locator('.g-offer .g-strong').innerText()).replace(/\s/g, ' '), 'Most likely ' + span)
        await t.page.getByText('GURU worked this out from your answers. You can answer again, or choose a part of the day.', { exact: true }).waitFor()
        if (clock === '24') {
          await tap(t, 'Answer again'); await t.page.locator('.g-picks').waitFor()
          assert.deepEqual((await t.stored()).profile.birth, saved.profile.birth, 'the earlier guess stays until there is a new one')
          await tap(t, 'Back'); await t.page.getByText(/^Most likely /).waitFor()
        } else {
          await tap(t, 'Morning'); await tap(t, 'Save'); await heading(t, 'Sam')
          assert.equal((await t.stored()).profile.birth.time, undefined)
          assert.equal((await t.stored()).profile.discovery, undefined)
        }
      })
    }
    await using({ data, beta: start.beta, at: '#/welcome/find' }, async t => {
      await t.page.locator('.g-picks').waitFor(); await findToEnd(t, true)
      await t.page.getByText('Your answers did not settle it.', { exact: true }).waitFor()
      assert.ok((await t.page.locator('.g-step-f .g-btn').innerText()).includes('Use my birthday only'))
      await tap(t, 'Back'); await t.page.locator('.g-picks').waitFor()
      await tap(t, 'Stop here, use my birthday only'); await step(t, 3)
      assert.equal((await t.stored()).profile.birth.time, undefined)
      assert.equal(await t.page.getByText('How people meet you', { exact: true }).count(), 0)
    })
    const noPlace = structuredClone(data); delete noPlace.profile.birth.place
    await using({ data: noPlace, beta: start.beta, at: '#/welcome/2' }, async t => {
      await tap(t, 'Find my time')
      await t.page.getByText('Choose the city where you were born first.').waitFor()
      await chooseCity(t)
      await t.page.locator('.g-picks').waitFor()
      await tap(t, 'Back'); await step(t, 2)
    })
  },
  async offlineAndCityRetry() {
    await using({ ...start, offline: true }, async t => {
      await freshBirthday(t)
      await t.page.getByRole('tab', { name: 'Roughly', exact: true }).click(); await tap(t, 'Morning')
      await chooseCity(t)
      await tap(t, 'Next'); await step(t, 3)
      await tap(t, 'Next'); await step(t, 4)
      await tap(t, 'Skip'); await step(t, 5)
      await tap(t, 'Show me with sample people'); await step(t, 6)
      assert.ok((await t.stored()).people.length)
      await tap(t, 'No thanks'); await t.page.getByRole('navigation', { name: 'Main' }).waitFor()
    })
    await using({ ...start, at: '#/welcome/4', block: '**/data/cities.json' }, async t => {
      const input = t.page.getByRole('combobox', { name: 'City', exact: true })
      await input.fill('zzzznotacity')
      await t.page.getByText('GURU needs the internet once to find smaller towns.').waitFor()
      await t.context.unroute('**/data/cities.json')
      await t.page.locator('h1').click(); await input.focus()
      await t.page.waitForFunction(() => document.querySelector('[data-cities]')?.dataset.cities === 'ready')
      await input.fill('Sapporo'); await t.page.getByRole('option').first().waitFor()
    })
  },
  async sampleBirthdayAndKeyboard() {
    const data = structuredClone(sample); data.profile.sampleBirth = true
    await using({ data, beta: start.beta, at: '#/welcome/1', width: 375, height: 667 }, async t => {
      assert.equal(await t.page.getByLabel('Day', { exact: true }).inputValue(), '')
      await t.page.getByLabel('What should GURU call you?').focus()
      await t.page.evaluate(() => { document.documentElement.dataset.kb = ''; document.documentElement.style.setProperty('--kb', '310px'); document.documentElement.style.setProperty('--see', '357px') })
      await date(t.page)
      const year = await t.page.getByLabel('Year', { exact: true }).boundingBox(), foot = await t.page.locator('.g-step-f').boundingBox()
      assert.ok(year.y + year.height <= foot.y + 1, 'The birthday field stays above the button and keyboard.')
      await t.page.getByLabel('Year', { exact: true }).press('Enter'); await step(t, 2)
      assert.equal((await t.stored()).profile.sampleBirth, false)
      await t.page.getByRole('tab', { name: 'Yes', exact: true }).click()
      assert.equal(await t.page.getByLabel('Time of birth').inputValue(), '')
    })
    await using({ ...start, width: 320 }, async t => {
      await t.page.locator('h1').focus()
      await t.page.keyboard.press('Tab'); await t.page.keyboard.type('Sam')
      await t.page.keyboard.press('Tab'); await t.page.keyboard.press('Home')
      for (let i = 0; i < 3; i++) await t.page.keyboard.press('ArrowDown')
      await t.page.keyboard.press('Tab'); await t.page.keyboard.type('14')
      await t.page.keyboard.press('Tab'); await t.page.keyboard.type('1990')
      await t.page.keyboard.press('Enter'); await step(t, 2)
      assert.equal((await t.stored()).profile.name, 'Sam')
      assert.equal((await t.stored()).profile.birth.date, '1990-03-14')
    })
    const many = structuredClone(sample)
    many.profile.name = 'Nguyễn' + 'a'.repeat(90)
    many.people = Array.from({ length: 30 }, (_, i) => ({ ...many.people[0], id: 'person-' + i, name: 'Nguyễn Thị An ' + i }))
    many.meetings = Array.from({ length: 12 }, (_, i) => ({ ...many.meetings[0], id: 'meeting-' + i, title: 'a'.repeat(90) }))
    await using({ data: many, beta: start.beta, width: 320, at: '#/welcome/1' }, async t => { await t.audit('welcome-many') })
  },
  async welcomeAudits() {
    for (const width of [320, 390, 768, 1280]) for (const theme of ['light', 'dark']) {
      await using({ ...start, width, theme }, async t => {
        await t.audit(`welcome-${width}-${theme}-blank`)
        await freshBirthday(t)
        for (const n of [2, 3, 4, 5, 6]) {
          await step(t, n)
          await t.audit(`welcome-${width}-${theme}-${n}`)
          if (n < 6) await tap(t, 'Skip')
        }
      })
      await using({ data: sample, beta: start.beta, at: '#/welcome/2', width, theme }, async t => { await t.audit(`welcome-saved-${width}-${theme}`) })
      for (const sheet of ['lunar-birthday', 'two-birthdays']) await using({ width, theme, at: '#/today?sheet=' + sheet }, async t => { await t.page.getByRole('dialog').waitFor(); await t.audit(`${sheet}-${width}-${theme}`) })
      await using({ data: null, width, theme }, async t => { await t.audit(`gate-${width}-${theme}`) })
    }
  },
}
