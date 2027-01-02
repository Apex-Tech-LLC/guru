import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { open } from './harness.mjs'

const sample = JSON.parse(readFileSync(new URL('../../docs/leaf/prototype/user.json', import.meta.url), 'utf8'))
const byId = id => sample.people.find(p => p.id === id)
const ROMANCE = /romanc|romantic|\blove\b|date night|chemistry|attract|compatib|soulmate|crush|intimate|partner score/i

async function withApp(options, check) { const t = await open(options); try { await check(t) } finally { await t.close() } }
const saved = async (t, id) => (await t.stored()).people.find(p => p.id === id)
const sheet = t => t.page.getByRole('dialog')
const waitRoute = (t, id) => t.page.waitForFunction(id => { const r = window.__guruShell.readRoute(); return r.name === 'people' && r.id === id }, id)
const toast = (t, words) => t.page.locator('.g-toast').filter({ hasText: words }).waitFor()
const undo = t => t.page.locator('.g-toast').getByRole('button', { name: 'Undo', exact: true }).click()
const names = t => t.page.locator('.g-rows .g-person .g-row-t').allInnerTexts()
const card = (name, lines) => ['BEGIN:VCARD', 'VERSION:3.0', `FN:${name}`, ...lines, 'END:VCARD'].join('\r\n')

export const checks = {
  async searchAndReturn() {
    await withApp({}, async t => {
      await t.go('#/people')
      const all = await names(t)
      assert.equal(all.length, sample.people.length)
      await t.page.getByLabel('Search people').fill('l')
      const found = await names(t)
      assert.ok(found.length > 0 && found.length < all.length, 'the list narrows from the first letter')
      assert.deepEqual(found, all.filter(n => found.includes(n)), 'the order stays the list order')
      await t.page.getByLabel('Search people').fill('')
      await t.page.getByRole('button', { name: 'Work', exact: true }).click()
      const work = await names(t)
      assert.ok(work.length < all.length && work.length > 0)
      await t.page.getByLabel('Search people').fill('zzzz')
      await t.page.getByText('Nobody matches “zzzz”.').waitFor()
      await t.page.getByRole('button', { name: 'Add zzzz' }).click()
      assert.equal(await sheet(t).getByLabel('Name').inputValue(), 'zzzz')
      await t.page.keyboard.press('Escape')
      await t.page.getByLabel('Search people').fill('')
      await t.page.getByRole('link', { name: /Dana Whitfield/ }).click()
      await waitRoute(t, 'dana')
      assert.equal(await t.page.locator('.g-main h1').innerText(), 'Dana Whitfield')
      await t.page.getByRole('button', { name: 'Back to people' }).click()
      await waitRoute(t, null)
      assert.deepEqual(await names(t), work)
      assert.equal(await t.page.getByRole('button', { name: 'Work', exact: true }).getAttribute('aria-pressed'), 'true')
    })
  },

  async addThenFill() {
    await withApp({}, async t => {
      await t.go('#/people?sheet=person')
      const add = sheet(t).getByRole('button', { name: /^Add/ })
      assert.equal(await add.innerText(), 'Add')
      await add.click()
      assert.equal(await sheet(t).getByLabel('Name').getAttribute('aria-invalid'), 'true', 'the missing name is marked')
      assert.equal(await t.page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.id), await sheet(t).getByLabel('Name').evaluate(n => n.id || n.getAttribute('aria-label')))
      await sheet(t).getByLabel('Name').fill('Kim Ngo')
      assert.equal(await add.innerText(), 'Add Kim')
      await add.click()
      assert.ok(await sheet(t).getByText('Choose who this is to you.', { exact: false }).count() + await sheet(t).locator('[aria-invalid="true"]').count() > 0, 'the missing role is marked')
      await sheet(t).getByRole('button', { name: 'Coworker', exact: true }).click()
      await add.click()
      await t.page.locator('.g-main').getByRole('heading', { name: 'Kim Ngo' }).waitFor()
      const kim = (await t.stored()).people.find(p => p.name === 'Kim Ngo')
      assert.equal(kim.role, 'coworker')
      assert.ok(!kim.birth?.date && !kim.birth?.monthDay, 'no birthday was made up')
      await t.page.getByRole('button', { name: 'Edit Kim' }).click()
      await sheet(t).getByRole('textbox', { name: 'Day' }).fill('4')
      await sheet(t).getByRole('combobox', { name: 'Month' }).selectOption({ label: 'May' })
      await sheet(t).getByRole('button', { name: 'Save' }).click()
      await sheet(t).waitFor({ state: 'detached' })
      const after = (await t.stored()).people.find(p => p.name === 'Kim Ngo')
      assert.equal(after.birth.monthDay, '05-04')
      assert.equal(after.role, 'coworker')
      await t.page.locator('.g-main').getByText(/May 4|4 May/).first().waitFor()
    })
  },

  async editChangesOnlyWhatWasTouched() {
    await withApp({}, async t => {
      await t.go('#/people/priya?sheet=person:priya')
      if (!await sheet(t).getByLabel('Phone').isVisible()) await sheet(t).getByText(/^More/).click()
      assert.equal(await sheet(t).getByLabel('Phone').inputValue(), '')
      await sheet(t).getByLabel('Phone').fill('(312) 555 0100')
      await sheet(t).getByRole('button', { name: 'Save' }).click()
      await sheet(t).waitFor({ state: 'detached' })
      const was = byId('priya'), now = await saved(t, 'priya')
      assert.equal(now.phone, '(312) 555 0100')
      assert.deepEqual(now.birth, was.birth, 'birthday, time, city and how sure GURU is stay as they were')
      assert.equal(now.birthSource, was.birthSource)
      assert.deepEqual({ ...now, phone: undefined, updatedAt: undefined }, { ...was, phone: undefined, updatedAt: undefined })
    })
  },

  async deleteAndUndo() {
    await withApp({}, async t => {
      await t.go('#/people/alex')
      await t.page.getByRole('button', { name: 'Delete Alex' }).click()
      await waitRoute(t, null)
      await toast(t, 'Alex is removed.')
      assert.ok(!(await saved(t, 'alex')))
      await undo(t)
      assert.deepEqual((await saved(t, 'alex')).notes, byId('alex').notes)
      await t.page.getByRole('link', { name: /Alex Romero/ }).waitFor()
    })
    await withApp({ width: 1280 }, async t => {
      await t.go('#/people/dana')
      assert.equal(await t.page.locator('.g-main h1').innerText(), 'People', 'wide: the screen is the h1')
      assert.equal(await t.page.locator('.g-main h2.g-name, .g-main h2').filter({ hasText: 'Dana Whitfield' }).count(), 1)
      await t.page.getByRole('button', { name: 'Delete Dana' }).click()
      await toast(t, 'Dana is removed.')
      const next = await t.page.evaluate(() => window.__guruShell.readRoute().id)
      assert.ok(next && next !== 'dana', 'the next person opens')
    })
  },

  async contactsFile() {
    await withApp({}, async t => {
      const file = [
        card('Tuan Le', ['ORG:Acme', 'TEL:+1 (415) 555-0133', 'EMAIL:tuan@example.com']),
        card('Minh Tran', ['EMAIL:minh.new@example.com']),
        card('Dana Whitfield', ['BDAY:1979-01-09']),
      ].join('\r\n')
      await t.go('#/people?sheet=contacts')
      await sheet(t).getByRole('button', { name: 'Choose a file' }).waitFor()
      await sheet(t).getByLabel('Contacts file').setInputFiles({ name: 'people.vcf', mimeType: 'text/vcard', buffer: Buffer.from(file) })
      await sheet(t).getByText('Tuan Le').first().waitFor()
      const text = await sheet(t).innerText()
      assert.ok(/Adds an email address/.test(text), 'a known person shows what is added')
      assert.ok(/Keep January 8, 1979/.test(text) && /Use January 9, 1979/.test(text), 'two birthdays become a question')
      const add = sheet(t).getByRole('button', { name: /^Add|^Save/ }).last()
      await add.click()
      assert.equal(await sheet(t).getByRole('combobox', { name: /Who is Tuan Le to you/ }).getAttribute('aria-invalid'), 'true', 'a missing role is marked by the button')
      await sheet(t).getByRole('combobox', { name: /Who is Tuan Le to you/ }).selectOption({ label: 'Client' })
      await sheet(t).getByRole('button', { name: 'Use January 9, 1979' }).click()
      await add.click()
      await sheet(t).waitFor({ state: 'detached' })
      const data = await t.stored()
      const tuan = data.people.find(p => p.name === 'Tuan Le')
      assert.equal(tuan.role, 'client'); assert.equal(tuan.email, 'tuan@example.com'); assert.equal(tuan.org, 'Acme')
      assert.equal(data.people.find(p => p.id === 'minh').email, 'minh.new@example.com')
      assert.equal(data.people.find(p => p.id === 'dana').birth.date, '1979-01-09')
      await undo(t)
      const back = await t.stored()
      assert.ok(!back.people.find(p => p.name === 'Tuan Le'))
      assert.equal(back.people.find(p => p.id === 'dana').birth.date, '1979-01-08')
      assert.equal(back.people.find(p => p.id === 'minh').email, 'minh@example.com')
    })
  },

  async noRomanceAtWork() {
    await withApp({}, async t => {
      await t.go('#/people/dana')
      assert.ok(!ROMANCE.test(await t.page.locator('.g-main').innerText()))
      await t.page.getByRole('button', { name: 'Write', exact: true }).click()
      await sheet(t).getByLabel('Message').waitFor()
      assert.ok(!ROMANCE.test(await sheet(t).innerText() + await sheet(t).getByLabel('Message').inputValue()))
      for (let i = 0; i < 3; i++) {
        await sheet(t).getByRole('button', { name: 'Try another' }).click()
        assert.ok(!ROMANCE.test(await sheet(t).getByLabel('Message').inputValue()))
      }
    })
  },

  async reachKeepsNoteOut() {
    await withApp({}, async t => {
      await t.go('#/today?sheet=reach:linh')
      const note = byId('linh').notes[0].text
      assert.ok((await sheet(t).innerText()).includes(note), 'the note is there for their eyes')
      assert.ok(!(await sheet(t).getByLabel('Message').inputValue()).includes('flats'))
      const links = await sheet(t).locator('a[href]').evaluateAll(a => a.map(x => x.getAttribute('href')))
      assert.ok(links.length > 0 && links.every(h => !/flats|Moving/i.test(decodeURIComponent(h))))
      assert.ok(links.some(h => /^sms:\+?\d+\?&body=/.test(h)), 'a text link with the number cleaned of spaces and brackets')
      assert.equal(await sheet(t).getByRole('link', { name: 'Email' }).count(), 0, 'Linh has no email address')
      const first = await sheet(t).getByLabel('Message').inputValue()
      await sheet(t).getByLabel('Message').fill(first + ' Bring coffee & a hat #1')
      await sheet(t).getByRole('button', { name: 'Try another' }).click()
      assert.notEqual(await sheet(t).getByLabel('Message').inputValue(), first + ' Bring coffee & a hat #1')
      for (let i = 0; i < 2; i++) await sheet(t).getByRole('button', { name: 'Try another' }).click()
      assert.equal(await sheet(t).getByLabel('Message').inputValue(), first + ' Bring coffee & a hat #1', 'changed text comes back when going round')
      assert.ok((await sheet(t).getByRole('link', { name: 'Text' }).getAttribute('href')).includes('%26'))
    })
  },

  async sentAndUndo() {
    await withApp({}, async t => {
      await t.go('#/people/linh?sheet=reach:linh')
      await sheet(t).getByRole('button', { name: 'I sent it' }).click()
      await sheet(t).waitFor({ state: 'detached' })
      await toast(t, 'GURU counts from today again.')
      assert.ok((await saved(t, 'linh')).lastContact.startsWith('2027-01-07'))
      await undo(t)
      assert.equal((await saved(t, 'linh')).lastContact, byId('linh').lastContact)
    })
  },

  async noteWithTwoLines() {
    await withApp({}, async t => {
      await t.go('#/people/linh?sheet=note&with=linh')
      const area = sheet(t).locator('textarea')
      await area.fill('First line')
      await area.press('Enter')
      await area.pressSequentially('Second line')
      await sheet(t).getByRole('button', { name: 'Save' }).click()
      await sheet(t).waitFor({ state: 'detached' })
      const linh = await saved(t, 'linh')
      assert.ok(linh.notes.some(n => n.text === 'First line\nSecond line'))
      const shown = t.page.locator('.g-note-text').filter({ hasText: 'Second line' })
      assert.equal(await shown.evaluate(n => getComputedStyle(n).whiteSpace), 'pre-wrap')
      await t.page.locator('.g-note-text').filter({ hasText: 'Second line' }).click()
      await sheet(t).getByRole('button', { name: 'Delete' }).click()
      await toast(t, 'Note deleted.')
      await undo(t)
      assert.ok((await saved(t, 'linh')).notes.some(n => n.text === 'First line\nSecond line'))
    })
    await withApp({}, async t => {
      await t.go('#/people/linh')
      await t.page.getByLabel('New note').fill('Quick one')
      await t.page.getByLabel('New note').press('Enter')
      await toast(t, 'Note saved.')
      assert.ok((await saved(t, 'linh')).notes.some(n => n.text === 'Quick one'))
    })
  },

  async followUpTickedAndBack() {
    await withApp({}, async t => {
      await t.go('#/people/dana')
      await t.page.getByRole('checkbox', { name: 'Done: Send the revised dates' }).click()
      await toast(t, 'Done.')
      assert.ok((await saved(t, 'dana')).followUps[0].doneAt)
      await undo(t)
      assert.ok(!(await saved(t, 'dana')).followUps[0].doneAt)
      await t.page.getByRole('button', { name: 'Send the revised dates' }).click()
      assert.equal(await sheet(t).locator('input').first().inputValue(), 'Send the revised dates')
    })
  },

  async reminderWordsAndPersonsReminder() {
    await withApp({}, async t => {
      await t.go('#/people/dana')
      assert.equal(await t.page.locator('.g-main').getByText(/follow-?up/i).count(), 0, 'the page says reminder, never follow-up')
      await t.page.getByRole('button', { name: 'Add a reminder' }).click()
      assert.ok(await sheet(t).getByRole('heading', { name: 'A reminder' }).isVisible())
      assert.equal(await sheet(t).getByRole('button', { name: 'Dana', exact: true }).getAttribute('aria-pressed'), 'true', 'it is for the person whose page it was opened on')
      await sheet(t).getByRole('button', { name: 'Save' }).click()
      assert.ok(await sheet(t).getByText('Write what needs doing.').isVisible(), 'a blank one says what is missing')
      await sheet(t).getByLabel('What needs doing?').fill('Send the deck')
      await sheet(t).getByRole('button', { name: 'Save' }).click()
      await toast(t, 'Reminder saved.')
      assert.ok((await saved(t, 'dana')).followUps.some(f => f.text === 'Send the deck'))
      await t.page.getByRole('checkbox', { name: 'Done: Send the deck' }).waitFor()
      await t.page.getByRole('button', { name: 'Send the deck' }).click()
      await sheet(t).getByRole('button', { name: 'Delete' }).click()
      await toast(t, 'Reminder deleted.')
      assert.ok(!(await saved(t, 'dana')).followUps.some(f => f.text === 'Send the deck'))
      await undo(t)
      assert.ok((await saved(t, 'dana')).followUps.some(f => f.text === 'Send the deck'))
    })
  },

  async reminderForSomeoneElseKeepsTheText() {
    await withApp({ at: '#/today?sheet=follow-up' }, async t => {
      await sheet(t).getByLabel('What needs doing?').fill('Ask about the keys')
      await sheet(t).getByRole('button', { name: 'Someone else' }).click()
      await sheet(t).getByLabel('Name', { exact: true }).fill('Bao')
      await sheet(t).getByText('Nobody called “Bao” yet.').waitFor()
      await sheet(t).getByRole('button', { name: 'Add Bao' }).click()
      await sheet(t).getByLabel('Name', { exact: true }).waitFor()
      await t.page.keyboard.press('Escape')
      await sheet(t).waitFor({ state: 'detached' })
      await t.go('#/today?sheet=follow-up')
      assert.equal(await sheet(t).getByLabel('What needs doing?').inputValue(), 'Ask about the keys', 'what was typed is still there')
      await sheet(t).getByRole('button', { name: 'Someone else' }).click()
      await sheet(t).getByLabel('Name', { exact: true }).fill('Linh')
      await sheet(t).getByRole('option', { name: /Linh/ }).click()
      assert.equal(await sheet(t).getByRole('button', { name: 'Linh', exact: true }).getAttribute('aria-pressed'), 'true')
      await sheet(t).getByRole('button', { name: 'Save' }).click()
      await toast(t, 'Reminder saved.')
      assert.ok((await saved(t, 'linh')).followUps.some(f => f.text === 'Ask about the keys'))
    })
  },

  async cardsOpenTheSheetWithTheirWords() {
    const chat = (...cards) => ({ chat: [{ id: 'asked-0', at: '2027-01-07T22:00:00.000Z', from: 'user', text: 'Please' }, { id: 'said-0', at: '2027-01-07T22:00:00.000Z', from: 'guru', text: 'Here.', cards, replies: [], source: 'offline' }] })
    const reminder = { type: 'draft', state: 'open', draft: { kind: 'follow-up', text: 'Call the bank', due: '2027-01-08', at: '10:00' } }
    const data = Object.assign(structuredClone(sample), chat(reminder))
    await withApp({ data, at: '#/ask?sheet=follow-up&card=said-0.0' }, async t => {
      assert.ok(!decodeURIComponent(t.page.url()).includes('Call the bank'), 'the words of a card never stand in the address')
      assert.equal(await sheet(t).getByLabel('What needs doing?').inputValue(), 'Call the bank')
      assert.equal(await sheet(t).getByLabel('At what time?').inputValue(), '10:00')
      await sheet(t).getByRole('button', { name: 'Save' }).click()
      await toast(t, 'Reminder saved.')
      const made = (await t.stored()).reminders.find(r => r.text === 'Call the bank')
      assert.deepEqual([made.due, made.at], ['2027-01-08', '10:00'])
      const card = (await t.stored()).chat[1].cards[0]
      assert.deepEqual([card.state, card.savedId], ['saved', made.id], 'the card says it is saved')
      await undo(t)
      assert.equal((await t.stored()).reminders.length, 0)
      await t.go('#/ask?sheet=follow-up&card=said-0.0')
      assert.equal(await sheet(t).getByLabel('What needs doing?').inputValue(), 'Call the bank', 'after Undo the card opens again')
    })
    const note = { type: 'draft', state: 'open', draft: { kind: 'note', personId: 'linh', text: 'Keys on the 28th', again: { date: '2027-01-28', on: true } } }
    for (const on of [true, false]) await withApp({ data: Object.assign(structuredClone(sample), chat(note)), at: '#/ask?sheet=note&card=said-0.0' }, async t => {
      assert.equal(await sheet(t).getByLabel('Note').inputValue(), 'Keys on the 28th')
      const again = sheet(t).getByRole('switch', { name: /^Show it again on / })
      assert.equal(await again.getAttribute('aria-checked'), 'true')
      if (!on) await again.click()
      await sheet(t).getByRole('button', { name: 'Save' }).click()
      await toast(t, 'Note saved.')
      const linh = await saved(t, 'linh')
      assert.ok(linh.notes.some(n => n.text === 'Keys on the 28th'))
      assert.equal(linh.followUps.some(f => f.text === 'Keys on the 28th' && f.due === '2027-01-28'), on, on ? 'it comes back on that day' : 'it does not come back')
    })
    await withApp({ at: '#/ask?sheet=follow-up&card=said-9.0' }, async t => {
      await sheet(t).waitFor()
      assert.equal(await sheet(t).getByLabel('What needs doing?').inputValue(), '', 'a card that is gone leaves an empty sheet')
      assert.equal(await sheet(t).getByRole('switch').count(), 0)
    })
  },

  async reminderInTheCalendarToo() {
    const reminder = async t => {
      await sheet(t).getByLabel('What needs doing?').fill('Call the bank')
      await sheet(t).getByRole('button', { name: 'Tomorrow', exact: true }).click()
      assert.equal(await sheet(t).getByRole('switch', { name: 'Put it in my calendar too' }).count(), 0, 'no switch before an hour is set')
      await sheet(t).getByLabel('At what time?').fill('10:00')
      const calendar = sheet(t).getByRole('switch', { name: 'Put it in my calendar too' })
      assert.equal(await calendar.getAttribute('aria-checked'), 'false', 'off at first')
      await calendar.click()
      await sheet(t).getByRole('button', { name: 'Save' }).click()
    }
    const data = app => { const d = structuredClone(sample); d.settings.calendarApp = app; return d }
    await withApp({ data: data('ask'), at: '#/today?sheet=follow-up' }, async t => {
      await reminder(t)
      await sheet(t).getByRole('heading', { name: 'Where do you keep your calendar?' }).waitFor().catch(async () => { await sheet(t).waitFor() })
      await t.page.waitForTimeout(400)
      assert.ok(decodeURIComponent(t.page.url()).includes('sheet=calendar-app'), 'the question of which calendar stays open: ' + t.page.url())
      assert.ok((await t.stored()).reminders.some(r => r.text === 'Call the bank'))
    })
    await withApp({ data: data('google'), width: 1280, at: '#/today?sheet=follow-up' }, async t => {
      await t.page.evaluate(() => { window.__opened = []; window.open = (...args) => { window.__opened.push(args); return null } })
      await reminder(t)
      await toast(t, 'Google Calendar is open.')
      const [opened] = await t.page.evaluate(() => window.__opened)
      const link = new URL(opened[0])
      assert.equal(link.hostname, 'calendar.google.com')
      assert.equal(link.searchParams.get('text'), 'Call the bank')
      assert.ok(/^20270108T\d{6}/.test(link.searchParams.get('dates')))
    })
    await withApp({ data: data('file'), width: 1280, at: '#/today?sheet=follow-up' }, async t => {
      const [file] = await Promise.all([t.page.waitForEvent('download'), reminder(t)])
      const ics = readFileSync(await file.path(), 'utf8')
      assert.match(ics, /SUMMARY:Call the bank/)
      assert.match(ics, /UID:follow-up-[^\r\n]*-2027-01-08/)
      assert.match(ics, /BEGIN:VALARM/)
      const [from, to] = ['DTSTART', 'DTEND'].map(key => ics.match(new RegExp(key + '[^:\\r\\n]*:(\\d{8}T\\d{4})'))[1])
      assert.equal(Number(to.slice(-4)) - Number(from.slice(-4)), 15, 'a quarter of an hour')
    })
  },

  async enterSavesOneLineOnly() {
    await withApp({ at: '#/today?sheet=follow-up' }, async t => {
      await sheet(t).getByLabel('What needs doing?').fill('Pay the rent')
      await sheet(t).getByLabel('What needs doing?').press('Enter')
      await toast(t, 'Reminder saved.')
      assert.ok((await t.stored()).reminders.some(r => r.text === 'Pay the rent'))
    })
    await withApp({ at: '#/today?sheet=note' }, async t => {
      await sheet(t).getByLabel('Note').fill('First line')
      await sheet(t).getByLabel('Note').press('Enter')
      await sheet(t).getByLabel('Note').pressSequentially('second line')
      assert.equal(await sheet(t).getByLabel('Note').inputValue(), 'First line\nsecond line')
      assert.equal((await t.stored()).notes.length, 0, 'Enter in a note only breaks the line')
    })
  },

  async sheetsWithoutAnId() {
    await withApp({}, async t => {
      for (const name of ['person:gone', 'reach:gone', 'note:gone', 'follow-up:gone', 'note', 'follow-up', 'reach']) {
        await t.go('#/people?sheet=' + name)
        await sheet(t).waitFor()
        assert.equal(t.errors.length, 0, name + ' ' + t.errors.join(' | '))
        await t.page.keyboard.press('Escape')
        await sheet(t).waitFor({ state: 'detached' })
      }
    })
  },

  async draftsPerName() {
    await withApp({}, async t => {
      await t.go('#/people?sheet=person')
      await sheet(t).getByLabel('Name').fill('Kim')
      await sheet(t).getByRole('button', { name: 'Coworker', exact: true }).click()
      await sheet(t).getByText(/^More/).click()
      await sheet(t).getByLabel('Phone').fill('0901 111 222')
      await t.page.keyboard.press('Escape')
      await sheet(t).waitFor({ state: 'detached' })
      await t.go('#/people?sheet=person&name=Tom')
      assert.equal(await sheet(t).getByLabel('Name').inputValue(), 'Tom')
      assert.equal(await sheet(t).getByRole('button', { name: 'Coworker', exact: true }).getAttribute('aria-pressed'), 'false', 'Kim’s role is not Tom’s')
      await sheet(t).getByText(/^More/).click()
      assert.equal(await sheet(t).getByLabel('Phone').inputValue(), '')
      await t.page.keyboard.press('Escape')
      await sheet(t).waitFor({ state: 'detached' })
      await t.go('#/people?sheet=person')
      assert.equal(await sheet(t).getByLabel('Name').inputValue(), 'Kim')
      assert.equal(await sheet(t).getByRole('button', { name: 'Coworker', exact: true }).getAttribute('aria-pressed'), 'true')
      assert.equal(await sheet(t).getByLabel('Phone').inputValue(), '0901 111 222')
    })
  },

  async noteSaveButton() {
    await withApp({}, async t => {
      await t.go('#/people/linh')
      const main = t.page.locator('.g-main'), line = t.page.getByLabel('New note')
      assert.equal(await line.getAttribute('enterkeyhint'), 'done')
      assert.equal(await main.getByRole('button', { name: 'Save', exact: true }).count(), 0)
      const gap = async () => (await line.boundingBox()).y - (await main.locator('h1').boundingBox()).y, before = await gap()
      await line.fill('Bring the tea')
      await main.getByRole('button', { name: 'Save', exact: true }).waitFor()
      assert.equal(await gap(), before, 'nothing above the field moves')
      await main.getByRole('button', { name: 'Save', exact: true }).click()
      await toast(t, 'Note saved.')
      assert.ok((await saved(t, 'linh')).notes.some(n => n.text === 'Bring the tea'))
      assert.equal(await line.inputValue(), '')
      assert.equal(await main.getByRole('button', { name: 'Save', exact: true }).count(), 0)
    })
  },

  async contactsTicks() {
    const file = n => Array.from({ length: n }, (_, i) => card('Newcomer ' + String.fromCharCode(65 + i), ['EMAIL:n' + i + '@example.com'])).concat(card('Minh Tran', ['EMAIL:minh.new@example.com'])).join('\r\n')
    for (const [n, ticked] of [[5, 5], [6, 0]]) await withApp({}, async t => {
      await t.go('#/people?sheet=contacts')
      await sheet(t).getByLabel('Contacts file').setInputFiles({ name: 'people.vcf', mimeType: 'text/vcard', buffer: Buffer.from(file(n)) })
      await sheet(t).getByText('Newcomer A').first().waitFor()
      assert.equal(await sheet(t).getByRole('checkbox', { name: /^Add Newcomer/ }).evaluateAll(all => all.filter(c => c.checked || c.getAttribute('aria-checked') === 'true').length), ticked)
      assert.ok(await sheet(t).getByRole('checkbox', { name: 'Update Minh Tran' }).isChecked(), 'a known person who only gets something new stays ticked')
      await sheet(t).getByRole('combobox', { name: 'Who is Newcomer B to you?' }).selectOption({ label: 'Friend' })
      assert.ok(await sheet(t).getByRole('checkbox', { name: 'Add Newcomer B' }).isChecked(), 'choosing a role ticks the person')
    })
  },

  async contactsPicker() {
    await withApp({}, async t => {
      await t.page.evaluate(() => Object.defineProperty(navigator, 'contacts', { configurable: true, value: { select: async () => [{ name: ['Bao Le'], tel: ['0901 555 666'], email: [] }] } }))
      await t.go('#/people?sheet=contacts')
      const buttons = await sheet(t).getByRole('button').allInnerTexts()
      assert.equal(buttons.find(b => /Choose/.test(b)), 'Choose from this phone', 'the phone’s picker comes first')
      assert.ok(/birthdays come only with a file/i.test(await sheet(t).innerText()))
      assert.equal(await sheet(t).getByRole('button', { name: 'Choose a file' }).isVisible(), false, 'the file way waits in a fold')
      await sheet(t).getByText('From a file instead').click()
      await sheet(t).getByRole('button', { name: 'Choose a file' }).waitFor({ state: 'visible' })
      await sheet(t).getByRole('button', { name: 'Choose from this phone' }).click()
      await sheet(t).getByText('Bao Le').first().waitFor()
    })
  },

  async followUpQuickDayIsWorkedOutAtSave() {
    await withApp({}, async t => {
      await t.go('#/people/dana?sheet=follow-up&with=dana')
      await sheet(t).getByLabel('What needs doing?').fill('Send the deck')
      await sheet(t).getByRole('button', { name: 'Tomorrow', exact: true }).click()
      await t.move('2027-01-08T10:00:00-08:00')
      await sheet(t).getByRole('button', { name: 'Save' }).click()
      await sheet(t).waitFor({ state: 'detached' })
      assert.equal((await saved(t, 'dana')).followUps.find(f => f.text === 'Send the deck').due, '2027-01-09', 'tomorrow means the day after the day it was saved')
    })
  },

  async pagesWithoutFullBirthdays() {
    const data = structuredClone(sample)
    data.people.push({ id: 'kim', name: 'Kim Ngo', role: 'coworker', circle: 'active', manual: [], notes: [], followUps: [], createdAt: '2027-01-07T22:08:00.000Z' })
    for (const width of [390, 1280]) await withApp({ width, data }, async t => {
      for (const [id, why] of [['kim', 'no birthday'], ['minh', 'day and month only']]) {
        await t.go('#/people/' + id)
        await t.page.locator('.g-main').getByText(id === 'kim' ? 'Kim Ngo' : 'Minh Tran').first().waitFor()
        await t.audit(`${width} ${why}`)
      }
    })
  },

  async wideWithKeyboard() {
    await withApp({ width: 1280 }, async t => {
      await t.go('#/people')
      await t.page.locator('.g-main h2').first().waitFor()
      assert.equal(await t.page.evaluate(() => location.hash), '#/people', 'the first person opens without changing the address')
      const first = (await names(t))[0]
      assert.ok((await t.page.locator('.g-main h2').first().innerText()).includes(first.split(' ')[0]))
      const second = t.page.locator('.g-rows .g-person').nth(1)
      await second.focus()
      await t.page.keyboard.press('Enter')
      await t.page.waitForFunction(() => window.__guruShell.readRoute().id)
      assert.equal(await t.page.locator('.g-main h1').innerText(), 'People')
      assert.equal(await t.page.locator('.g-rows .g-person[aria-current]').count(), 1)
      await t.page.getByLabel('Search people').focus()
      await t.page.keyboard.type('mom')
      assert.deepEqual((await names(t)).map(n => n.split('\n')[0]), ['Mom'])
    })
  },
}
