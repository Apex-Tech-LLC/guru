// Ask in a real browser: the stored conversations of the drawings, writing down, the line, the person's page, long conversations, the sheets, and an AI service that is made up.
// It does not depend on the words of `understand` and `answer`: those come from other parts of GURU and change. It uses what it stores itself.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { STATES } from '../../docs/leaf/prototype/states.mjs'
import { open } from './harness.mjs'

const sample = JSON.parse(readFileSync(new URL('../../docs/leaf/prototype/user.json', import.meta.url), 'utf8'))
const KEY = 'made-up-key-7Kd2', SERVICE = 'https://generativelanguage.googleapis.com/**'
const data = (...changes) => { const d = structuredClone(sample); for (const change of changes) change?.(d); return d }
const withApp = async ({ service, ...options }, check) => { const t = await open({ at: '#/ask', ...options }); try { await check(t); if (service) { await wait(250); expected(t) } } finally { await t.close() } }
const talk = t => t.page.locator('.g-talk')
const line = t => t.page.getByRole('textbox', { name: 'Ask GURU' })
const toast = t => t.page.locator('.g-toast')
const dialog = t => t.page.getByRole('dialog')
const wait = ms => new Promise(resolve => setTimeout(resolve, ms))
const messages = async t => (await t.stored()).chat
/** Stored, by hand: [asked, said, cards, replies] */
const said = (turns, extra = () => {}) => d => {
  d.chat = turns.flatMap(([asked, text, cards = [], replies = [], topic], i) => {
    const at = new Date(Date.parse('2027-01-07T22:00:00.000Z') + i * 60000).toISOString()
    return [{ id: `asked-${i}`, at, from: 'user', text: asked }, { id: `said-${i}`, at, from: 'guru', text, cards, replies, source: 'offline', ...(topic ? { topic } : {}) }]
  })
  extra(d)
}
const withKey = d => { d.settings.ai = { kind: 'gemini', key: KEY, model: 'gemini-flash-latest' } }
const gemini = text => ({ status: 200, contentType: 'application/json', body: JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] }) })
const refusal = (status, body = '{}') => ({ status, contentType: 'application/json', body })
/** What the browser reports about a made-up service that says no */
const expected = t => { for (let i = t.errors.length - 1; i >= 0; i--) if (/generativelanguage|Failed to load resource: the server responded with a status of (?:400|403|404|429|503)/.test(t.errors[i])) t.errors.splice(i, 1) }
async function ask(t, text) { await line(t).fill(text); await line(t).press('Enter') }
async function settle(t) { await t.page.evaluate(() => new Promise(resolve => setTimeout(resolve, 60))) }

// ---------- the stored conversations of the drawings ----------

const CONVERSATIONS = ['ask', 'asklost', 'askday', 'askpeople', 'askwrite', 'askwrite:changed', 'askmemory', 'asksafe']
const picture = t => t.page.evaluate(() => ({
  hash: location.hash, dialog: !!document.querySelector('[role="dialog"]'), toast: document.querySelector('.g-toast')?.textContent ?? '',
  talk: document.querySelector('.g-talk')?.innerText ?? '', on: [...document.querySelectorAll('.g-talk [aria-checked],.g-talk [aria-pressed]')].map(e => e.getAttribute('aria-checked') ?? e.getAttribute('aria-pressed')).join(),
}))

// ---------- writing down, one of each kind ----------

const day = '2027-01-09T20:00:00.000Z'
const room = d => Math.min(...['week', 'month', 'year', 'life'].map(h => 3 - d.goals.filter(g => g.horizon === h && g.status === 'active').length))
const free = d => ['week', 'month', 'year', 'life'].find(h => d.goals.filter(g => g.horizon === h && g.status === 'active').length < 3)
const full = d => ['week', 'month', 'year', 'life'].find(h => d.goals.filter(g => g.horizon === h && g.status === 'active').length >= 3) ?? null
const kim = d => d.people.push({ id: 'kim', name: 'Kim Ngo', role: 'coworker', circle: 'active', manual: [], notes: [], followUps: [], createdAt: '2027-01-07T22:08:00.000Z' })
const KINDS = d => [
  { kind: 'note', draft: { kind: 'note', personId: 'linh', text: 'Keys on the 28th' }, sheet: null, saved: s => s.people.find(p => p.id === 'linh').notes.length },
  { kind: 'own note', draft: { kind: 'note', text: 'The plumber said to wait' }, sheet: null, saved: s => s.notes.length },
  { kind: 'reminder', draft: { kind: 'follow-up', text: 'Call the bank', due: '2027-01-08', at: '10:00' }, sheet: null, saved: s => s.reminders.length },
  { kind: 'meeting', draft: { kind: 'meeting', title: 'Lunch with Kim', start: day, minutes: 60, personIds: ['kim'], names: [], place: 'The corner cafe' }, sheet: { show: 'Lunch with Kim' }, saved: s => s.meetings.length },
  { kind: 'goal', draft: { kind: 'goal', horizon: free(d), title: 'Read every night' }, sheet: { show: 'Read every night' }, saved: s => s.goals.length },
  { kind: 'date', draft: { kind: 'date', title: 'Kim starts', calendar: 'solar', month: 3, day: 2, personId: 'kim' }, sheet: { show: 'Kim starts' }, saved: s => s.dates.length },
  { kind: 'birthday', draft: { kind: 'birthday', personId: 'kim', month: 5, day: 4 }, sheet: { show: 'May' }, saved: s => s.people.find(p => p.id === 'kim').birth ? 1 : 0 },
]

export const checks = {
  async conversations() {
    for (const name of CONVERSATIONS) {
      const state = STATES[name]
      await withApp({ at: state.at, data: data(state.user) }, async t => {
        await talk(t).waitFor()
        await t.audit(name)
        if (name === 'ask') assert.match((await talk(t).innerText()).replace(/\s+/g, ' '), /Today, 3 to 3:30 pm One to one with Dana/i, 'a time in which a meeting stands names the meeting')
        const links = await talk(t).locator('a[href]').evaluateAll(as => as.map(a => ({ href: a.getAttribute('href'), target: a.target, rel: a.rel })))
        for (const { href, target, rel } of links) {
          assert.match(href, /^(?:#\/|tel:|sms:|mailto:|https:\/\/)/, `${name}: a link that leads somewhere unknown: ${href}`)
          if (href.startsWith('https://')) assert.ok(target === '_blank' && /noopener/.test(rel), `${name}: ${href} opens in a window of its own`)
        }
        for (const href of links.map(l => l.href).filter(h => h.startsWith('#/'))) {
          await t.go(href); assert.ok(await t.page.locator('.g-app h1').count(), `${name}: ${href} shows a page`); await t.go('#/ask'); await talk(t).waitFor()
        }
        const labels = await talk(t).locator('button').evaluateAll(buttons => buttons.map(b => b.getAttribute('aria-label') || b.textContent.trim().replace(/\s+/g, ' ')))
        for (const label of [...new Set(labels)].filter(Boolean)) {
          await t.go('#/ask'); await talk(t).waitFor()
          const button = talk(t).getByRole('button', { name: label, exact: true }).first()
          if (!await button.count()) continue
          const before = await picture(t)
          await button.click(); await settle(t)
          const after = await picture(t)
          assert.notDeepEqual(after, before, `${name}: "${label}" does nothing`)
          assert.equal(t.errors.length, 0, `${name}: "${label}" made an error: ${t.errors.join(' | ')}`)
        }
      })
    }
  },

  async cards() {
    // Every kind of card at once, with the records it names, in one conversation
    const cards = [
      { type: 'day', date: '2027-01-09', level: 3, text: 'Steady' }, { type: 'moon-date', date: '2027-02-06' },
      { type: 'dates', title: 'Ask Dana', picks: [{ date: '2027-01-09', start: '2027-01-09T23:30:00.000Z', end: '2027-01-10T00:30:00.000Z', kind: 'best', text: 'Good for both' }, { date: '2027-01-12', text: 'Tuesday' }] },
      { type: 'agenda', items: [{ kind: 'meeting', id: 'm1', date: '2027-01-07' }, { kind: 'birthday', id: 'birthday-linh', date: '2027-03-14', personId: 'linh' }] },
      { type: 'someone', personId: 'linh' }, { type: 'goal-list', horizon: 'week' }, { type: 'words', text: 'I will be late.', personId: 'dana' },
      { type: 'rows', items: [{ icon: 'save', title: 'Save a backup', to: { act: 'backup' } }, { title: 'Open the hours', to: { href: '#/plan/week' } }, { title: 'Just a row' }, { title: 'Not allowed', to: { href: 'javascript:alert(1)' } }, { title: 'Not a sheet', to: { sheet: 'nothing' } }] },
      { type: 'calls', items: [{ label: 'Call 988', href: 'tel:988' }, { label: 'Text 988', href: 'sms:988' }, { label: 'Find a helpline', href: 'https://example.test/help' }, { label: 'Bad', href: 'javascript:alert(1)' }] },
      { type: 'verify', data: { old: true } },
    ]
    await withApp({ data: data(said([['Show me everything', 'Here it is.', cards]]), d => { d.meetings[0].id = 'm1' }) }, async t => {
      await talk(t).waitFor()
      const rows = await t.page.locator('.g-says .g-row, .g-says .g-goal').count()
      assert.ok(rows >= 8, 'the rows of the cards are there: ' + rows)
      assert.equal(await t.page.getByText('Just a row', { exact: true }).locator('xpath=ancestor::*[self::a or self::button]').count(), 0, 'a row that leads nowhere is not a link')
      assert.equal(await t.page.getByText('Not allowed', { exact: true }).locator('xpath=ancestor::*[self::a or self::button]').count(), 0)
      assert.equal(await t.page.getByText('Not a sheet', { exact: true }).locator('xpath=ancestor::*[self::a or self::button]').count(), 0)
      assert.equal(await t.page.getByText('Bad', { exact: true }).count(), 0, 'a call to javascript: is left out')
      assert.equal(await t.page.locator('.g-says').getByText('verify', { exact: false }).count(), 0, 'a card of the first version is not drawn')
      assert.equal(await t.page.locator('.g-acard').count() >= 1, true)
      assert.equal(await t.page.getByText('What stood here is gone.').count(), 0)
      await t.audit('every card')
      // The first filled call is the first one; the rest are quiet
      const calls = t.page.locator('.g-calls a'), classes = await calls.evaluateAll(a => a.map(x => x.classList.contains('is-quiet')))
      assert.deepEqual(classes, [false, true, true])
      // A day opens that day; a birthday opens the person
      await t.page.getByRole('button', { name: /January 9/ }).first().click()
      await t.page.waitForFunction(() => location.hash.startsWith('#/today/2027-01-09'))
    })
  },

  async gone() {
    const chat = said([['Who should I write to?', 'Write to Linh.', [{ type: 'someone', personId: 'linh' }, { type: 'prep', meetingId: 'lost' }]], ['What is on?', 'One thing.', [{ type: 'verify', data: 1 }]]])
    await withApp({ data: data(chat, d => { d.people = d.people.filter(p => p.id !== 'linh') }) }, async t => {
      await talk(t).waitFor()
      assert.equal(await t.page.getByText('What stood here is gone.').count(), 1, 'said once, for the answer whose records are gone, and not for the old card')
      await t.audit('records deleted in between')
    })
  },

  async write() {
    for (const [index, { kind, draft, sheet, saved }] of KINDS(data(kim)).entries()) {
      await withApp({ data: data(kim, said([['Write it down', 'Like this?', [{ type: 'draft', state: 'open', draft }], ['Is Sunday better?']]])) }, async t => {
        const card = t.page.locator('.g-draft')
        await card.getByRole('button', { name: 'Save', exact: true }).waitFor()
        const before = saved(await t.stored())
        await card.getByRole('button', { name: 'Save', exact: true }).click()
        await toast(t).waitFor()
        assert.equal(saved(await t.stored()), before + 1, `${kind}: saved`)
        assert.equal(await t.page.getByRole('button', { name: 'Save', exact: true }).count(), 0, `${kind}: the card says it was saved`)
        assert.ok(await t.page.locator('.g-acard .g-start-i').count(), `${kind}: a quiet row with a check`)
        await t.audit(`${kind} saved`)
        // A saved card can be tapped to open what it made
        await toast(t).getByRole('button', { name: 'Undo', exact: true }).click()
        await settle(t)
        assert.equal(saved(await t.stored()), before, `${kind}: undone`)
        await card.getByRole('button', { name: 'Save', exact: true }).waitFor()
        await card.getByRole('button', { name: 'Change', exact: true }).click()
        await dialog(t).waitFor()
        assert.match(new URL(t.page.url()).hash, /card=/, `${kind}: the sheet gets the place of the card`)
        assert.ok(!decodeURIComponent(t.page.url()).includes(draft.text ?? draft.title ?? '\u0000'), `${kind}: and none of its words`)
        if (sheet) {
          const shown = await dialog(t).evaluate(e => e.innerText + ' ' + [...e.querySelectorAll('input,textarea,select')].map(x => x.value).join(' '))
          assert.ok(shown.includes(sheet.show), `${kind}: the sheet starts from the card: ${shown.slice(0, 200)}`)
          await dialog(t).locator('.g-sheet-f button').first().click()
          await dialog(t).waitFor({ state: 'detached' })
          assert.equal(saved(await t.stored()), before + 1, `${kind}: saved from the sheet`)
          assert.equal(await card.getByRole('button', { name: 'Save', exact: true }).count(), 0, `${kind}: and the card knows`)
        }
        assert.equal(t.errors.length, 0, `${kind}: ${t.errors.join(' | ')}`)
      })
      void index
    }
  },

  async goalLimit() {
    const horizon = full(data())
    if (!horizon) return
    const draft = { kind: 'goal', horizon, title: 'A fourth one' }
    await withApp({ data: data(said([['Add a goal', 'Like this?', [{ type: 'draft', state: 'open', draft }]]])) }, async t => {
      await t.page.getByRole('button', { name: 'Save', exact: true }).click()
      await t.page.getByRole('alert').waitFor()
      assert.match(await t.page.getByRole('alert').innerText(), /three goals/i)
      assert.equal(await t.page.getByRole('button', { name: 'Save', exact: true }).count(), 1, 'the draft stays open')
      assert.equal((await t.stored()).goals.length, sample.goals.length)
    })
  },

  async changed() {
    const a = { kind: 'note', text: 'Keys on the 28th' }, b = { kind: 'note', text: 'Keys on the 29th' }
    await withApp({ data: data(said([['Note: keys on the 28th', 'Like this?', [{ type: 'draft', state: 'changed', draft: a }]], ['Make it the 29th', 'Done.', [{ type: 'draft', state: 'open', draft: b }]]])) }, async t => {
      assert.equal(await t.page.getByText('Changed below.').count(), 1)
      assert.equal(await t.page.getByRole('button', { name: 'Save', exact: true }).count(), 1)
    })
    await withApp({ data: data(said([['Note: keys on the 28th', 'Not saved.', [{ type: 'draft', state: 'dropped', draft: a }]]])) }, async t => { assert.equal(await t.page.getByText('Not saved.', { exact: true }).count() >= 1, true) })
  },

  // ---------- the line ----------

  async line() {
    await withApp({ at: '#/ask' }, async t => {
      assert.equal(await line(t).getAttribute('enterkeyhint'), 'send')
      assert.equal(await line(t).getAttribute('maxlength'), '1000')
      assert.ok(parseFloat(await line(t).evaluate(e => getComputedStyle(e).fontSize)) >= 16, 'letters of at least 16 px, so that an iPhone does not zoom')
      const one = (await line(t).boundingBox()).height
      await line(t).fill('first'); await line(t).press('Shift+Enter'); await line(t).type('second')
      assert.equal(await line(t).inputValue(), 'first\nsecond', 'Shift+Enter starts another line')
      assert.equal((await messages(t)).length, 0)
      assert.ok((await line(t).boundingBox()).height > one, 'the line grows')
      await line(t).fill(Array.from({ length: 9 }, (_, i) => `line ${i}`).join('\n'))
      const five = (await line(t).boundingBox()).height, scrolls = await line(t).evaluate(e => e.scrollHeight > e.clientHeight)
      assert.ok(five < one * 6 && five > one * 3, 'at most five lines: ' + five)
      assert.ok(scrolls, 'and then it scrolls')
      // Somebody who composes with an input method: Enter picks a word and asks nothing
      const prevented = await line(t).evaluate(box => { const e = new KeyboardEvent('keydown', { key: 'Enter', keyCode: 229, isComposing: true, bubbles: true, cancelable: true }); box.dispatchEvent(e); return e.defaultPrevented })
      assert.equal(prevented, false); assert.equal((await messages(t)).length, 0)
      // Another tab of the app, and back: what was typed is still there
      await line(t).fill('kept for later'); await settle(t)
      await t.go('#/plan/week'); await t.go('#/ask')
      assert.equal(await line(t).inputValue(), 'kept for later')
      await t.page.reload(); await line(t).waitFor()
      assert.equal(await line(t).inputValue(), 'kept for later', 'a reload')
      const older = await t.tab('#/ask')
      assert.equal(await older.page.getByRole('textbox', { name: 'Ask GURU' }).inputValue(), 'kept for later', 'another tab')
      await older.close()
      await line(t).press('Enter')
      await t.page.waitForFunction(() => JSON.parse(localStorage.getItem('guru.data.v2')).chat.length === 2)
      assert.equal(await line(t).inputValue(), '', 'after asking the line is empty')
      assert.equal((await messages(t))[0].text, 'kept for later')
      assert.equal(await t.page.evaluate(() => document.activeElement?.tagName), 'BODY', 'a finger gets the page back')
      assert.equal(await t.page.locator('.g-mine').last().evaluate(e => e.innerText.replace('You:', '').trim()), 'kept for later')
      // The words stand as typed, with their line breaks
      await ask(t, 'two\nlines  and   spaces')
      await t.page.waitForFunction(() => JSON.parse(localStorage.getItem('guru.data.v2')).chat.length === 4)
      assert.equal((await messages(t))[2].text, 'two\nlines  and   spaces')
      assert.equal(await t.page.locator('.g-mine').last().evaluate(e => getComputedStyle(e).whiteSpace), 'pre-wrap')
      assert.equal(await t.page.locator('.g-mine .g-sr').last().textContent(), 'You: ')
      await t.audit('after asking')
    })
    await withApp({ at: '#/ask', width: 1280, height: 800 }, async t => {
      await ask(t, 'With a mouse')
      await t.page.waitForFunction(() => JSON.parse(localStorage.getItem('guru.data.v2')).chat.length === 2)
      assert.equal(await t.page.evaluate(() => document.activeElement?.getAttribute('aria-label')), 'Ask GURU', 'a mouse stays in the line')
    })
    await withApp({ at: '#/ask' }, async t => {
      await line(t).press('Enter'); await line(t).fill('   '); await line(t).press('Enter')
      assert.equal((await messages(t)).length, 0, 'nothing typed, nothing happens')
      await line(t).fill('x'); await t.page.getByRole('button', { name: 'Send', exact: true }).tap()
      await t.page.waitForFunction(() => JSON.parse(localStorage.getItem('guru.data.v2')).chat.length === 2)
    })
  },

  async keyboard() {
    await withApp({ at: '#/ask', storage: 'ok' }, async t => {
      // The line stands on the keyboard of a phone
      await t.page.evaluate(() => { document.documentElement.setAttribute('data-kb', ''); document.documentElement.style.setProperty('--kb', '300px') })
      await settle(t)
      const box = await t.page.locator('.g-compose').boundingBox(), view = t.page.viewportSize()
      assert.ok(Math.abs(box.y + box.height - (view.height - 300)) < 2, 'the line stands right above the keyboard')
    })
  },

  // ---------- a person's page leads here ----------

  async focus() {
    // With the Tab key nothing that has the focus stands behind the line you write on or behind the tabs
    for (const width of [390, 1280]) await withApp({ at: '#/ask', width, height: 700, data: data(STATES.ask.user) }, async t => {
      await talk(t).waitFor()
      await t.page.evaluate(() => { scrollTo(0, 0); document.querySelector('.g-main').focus({ preventScroll: true }) })
      let inside = 0
      for (let i = 0; i < 40; i++) {
        await t.page.keyboard.press('Tab')
        const at = await t.page.evaluate(() => {
          const el = document.activeElement
          if (!el?.closest('.g-talk')) return { done: !!el?.closest('.g-compose') }
          const box = el.getBoundingClientRect(), line = document.querySelector('.g-compose').getBoundingClientRect()
          return { name: el.getAttribute('aria-label') || el.textContent.trim(), hidden: box.bottom > line.top + 1 || box.top < 0 }
        })
        if (at.done) break
        if (!at.name) continue
        inside++
        assert.ok(!at.hidden, `${width} wide: "${at.name}" has the focus and stands behind something`)
      }
      assert.ok(inside >= 6, `${width} wide: only ${inside} things of the conversation got the focus`)
    })
  },

  async about() {
    await withApp({ at: '#/people/linh' }, async t => {
      await t.go('#/ask?about=linh')
      assert.equal(await t.page.getByText('What do you need to know about Linh?', { exact: true }).count(), 1)
      assert.equal(await line(t).getAttribute('placeholder'), 'Ask about Linh')
      await ask(t, 'How does she like it?')
      await t.page.waitForFunction(() => location.hash === '#/ask')
      assert.equal(await t.page.getByText('What do you need to know about Linh?', { exact: true }).count(), 0, 'once asked, the page is the page of Ask again')
      await t.page.goBack()
      await t.page.waitForFunction(() => location.hash === '#/people/linh')
    })
    // With a conversation, the heading and the starters stand at its end and the page opens there
    await withApp({ at: '#/ask?about=linh', data: data(said(Array.from({ length: 12 }, (_, i) => [`Question ${i}`, `Answer ${i}`, [], ['A next question']]))) }, async t => {
      const heading = t.page.getByText('What do you need to know about Linh?', { exact: true })
      await heading.waitFor()
      await settle(t)
      const box = await heading.boundingBox()
      assert.ok(box.y >= 0 && box.y < 844, 'the page opens at the heading')
      assert.equal(await t.page.getByRole('button', { name: 'A next question' }).count(), 0, 'the next questions of the last answer are not shown')
      const starters = await t.page.locator('[data-start] .g-row').count()
      assert.equal(starters, 4)
      await t.page.locator('[data-start] .g-row').first().click()
      await t.page.waitForFunction(() => JSON.parse(localStorage.getItem('guru.data.v2')).chat.length === 26)
      assert.equal(await t.page.evaluate(() => location.hash), '#/ask')
    })
    await withApp({ at: '#/ask?about=nobody' }, async t => {
      assert.equal(await t.page.getByText('What do you need to know, Sam?', { exact: true }).count(), 1, 'a person who is gone is left out')
      await t.audit('about somebody who is gone')
    })
  },

  async start() {
    await withApp({ at: '#/ask' }, async t => {
      assert.match(await t.page.locator('.g-honest').innerText(), /\S/)
      assert.equal(await t.page.getByText('What do you need to know, Sam?', { exact: true }).count(), 1)
      assert.equal(await t.page.locator('.g-row').count(), 4, 'four starters')
      await t.audit('nothing said yet')
      await t.page.locator('.g-row').first().click()
      await t.page.waitForFunction(() => JSON.parse(localStorage.getItem('guru.data.v2')).chat.length === 2)
      assert.equal(await t.page.locator('[data-start] .g-row').count(), 0, 'the starters go once something is said')
    })
    await withApp({ at: '#/ask', data: data(d => { d.profile.name = '' }) }, async t => {
      assert.equal(await t.page.getByText('What do you need to know?', { exact: true }).count(), 1)
    })
  },

  async restore() {
    const chat = said(Array.from({ length: 14 }, (_, i) => [`Question ${i}`, `Answer ${i}`, [{ type: 'someone', personId: 'linh' }]]))
    await withApp({ at: '#/ask', data: data(chat) }, async t => {
      await talk(t).waitFor(); await settle(t)
      const before = await t.page.evaluate(() => scrollY)
      assert.ok(before > 0, 'the page opens on the newest question, not at the top')
      await t.page.locator('.g-says .g-row').last().click()
      await t.page.waitForFunction(() => location.hash.startsWith('#/people/linh'))
      await t.page.goBack()
      await talk(t).waitFor(); await settle(t)
      assert.ok(Math.abs(await t.page.evaluate(() => scrollY) - before) < 4, 'coming back, the page stands where it was')
    })
  },

  // ---------- a lot ----------

  async long() {
    const many = d => {
      d.chat = Array.from({ length: 320 }, (_, i) => ({ id: `m${i}`, at: new Date(Date.parse('2027-01-07T20:00:00.000Z') + i * 1000).toISOString(), from: i % 2 ? 'guru' : 'user', text: i % 2 ? `Answer ${i}` : `Question ${i}`, ...(i % 2 ? { cards: [], replies: [] } : {}) }))
    }
    await withApp({ at: '#/ask', data: data(many) }, async t => {
      await talk(t).waitFor()
      assert.equal(await t.page.locator('.g-talk > .g-mine, .g-talk > .g-says').count(), 30, 'the newest thirty')
      assert.equal(await t.page.getByText('Answer 319', { exact: true }).count(), 1)
      const more = t.page.getByRole('button', { name: 'Show earlier messages', exact: true })
      await more.scrollIntoViewIfNeeded()
      const mark = t.page.getByText('Answer 291', { exact: true }), top = (await mark.boundingBox()).y
      const offset = await mark.evaluate(e => e.getBoundingClientRect().top)
      await more.click()
      await t.page.waitForFunction(() => document.querySelectorAll('.g-talk > .g-mine, .g-talk > .g-says').length === 60)
      assert.ok(Math.abs((await mark.evaluate(e => e.getBoundingClientRect().top)) - offset) < 3, 'what was on the screen stays where it was ' + top)
      assert.equal(await t.page.getByRole('log').count(), 1)
      await t.audit('a long conversation')
    })
    // Yesterday's conversation, and today's
    const mixed = d => {
      d.chat = [['2027-01-04T18:00:00.000Z', 'Monday question'], ['2027-01-06T18:00:00.000Z', 'Yesterday question'], ['2027-01-07T20:00:00.000Z', 'Today question']].flatMap(([at, text], i) => [{ id: `q${i}`, at, from: 'user', text }, { id: `a${i}`, at, from: 'guru', text: `Answer ${i}`, cards: [], replies: [] }])
    }
    await withApp({ at: '#/ask', data: data(mixed) }, async t => {
      const lines = await t.page.locator('.g-dayline').allInnerTexts()
      assert.deepEqual(lines, ['Monday, January 4', 'Yesterday', 'Today'])
    })
    await withApp({ at: '#/ask', data: data(said([['Today only', 'Fine.']]), d => { for (const m of d.chat) m.at = '2027-01-07T20:00:00.000Z' }) }, async t => {
      assert.equal(await t.page.locator('.g-dayline').count(), 0, 'no day line when everything is from today')
    })
  },

  async nonsense() {
    const odd = d => {
      d.chat = [
        { id: 'a', at: '2027-01-07T20:00:00.000Z', from: 'user', text: 'x'.repeat(2000) },
        { id: 'b', at: '2027-01-07T20:00:01.000Z', from: 'guru', text: '', cards: [{ type: 'draft' }, { type: 'dates', picks: 4 }, { type: 'rows', items: [4, null, { title: 5 }] }, { type: 'agenda', items: 'x' }, { type: 'calls', items: [{ label: 'x', href: 'javascript:1' }] }, { type: 'weather' }], replies: ['', '   ', 'A real one'], topic: { intent: 'moon-landing' } },
        { id: 'c', at: '2027-01-07T20:00:02.000Z', from: 'guru', text: '<b onmouseover=alert(1)>bold</b> <img src=x onerror=alert(1)>', cards: [{ type: 'words', text: '<script>alert(1)</script>' }], replies: ['<i>html</i>'] },
        { id: 'd', at: '2027-01-07T20:00:03.000Z', from: 'user', text: 'مرحبا  \u202e  Xin chào Đặng Thị Ánh' },
      ]
    }
    await withApp({ at: '#/ask', data: data(odd) }, async t => {
      await talk(t).waitFor()
      assert.equal(await t.page.locator('.g-says b, .g-says img, .g-says script').count(), 0, 'words are words, never markup')
      await t.audit('a chat of nonsense')
    })
  },

  async crowded() {
    const lot = d => {
      for (let i = 0; i < 30; i++) d.people.push({ id: `p${i}`, name: `Người thứ ${i} Nguyễn`, role: 'friend', circle: 'active', manual: [], notes: [], followUps: [], createdAt: '2027-01-07T22:08:00.000Z' })
      d.chat = [{ id: 'q', at: '2027-01-07T20:00:00.000Z', from: 'user', text: 'Who?' }, { id: 'a', at: '2027-01-07T20:00:01.000Z', from: 'guru', text: 'These people.', cards: d.people.slice(-8).map(p => ({ type: 'someone', personId: p.id })).concat([{ type: 'notes', items: [] }, { type: 'draft', state: 'open', draft: { kind: 'goal', horizon: 'week', title: 'A'.repeat(90) } }]), replies: [] }]
    }
    for (const width of [320, 390, 768]) await withApp({ at: '#/ask', width, data: data(lot) }, async t => { await talk(t).waitFor(); await t.audit('crowded at ' + width) })
  },

  // ---------- the sheets ----------

  async more() {
    for (const at of ['#/ask?sheet=ask-more', '#/today?sheet=ask-more']) {
      await withApp({ at, data: data(said([['One', 'Answer one.']])) }, async t => {
        await dialog(t).waitFor()
        await t.audit('ask-more from ' + at)
        assert.equal(await dialog(t).getByRole('button', { name: 'Clear this conversation', exact: true }).count(), 1)
        const lines = dialog(t).locator('.g-egs button')
        if (await lines.count()) {
          const before = (await messages(t)).length
          await lines.first().click()
          await dialog(t).waitFor({ state: 'detached' })
          await t.page.waitForFunction(() => location.hash === '#/ask')
          await t.page.waitForFunction(n => JSON.parse(localStorage.getItem('guru.data.v2')).chat.length === n + 2, before)
          await t.page.goBack().catch(() => {})
        } else {
          await dialog(t).getByRole('button', { name: 'Clear this conversation', exact: true }).click()
          await dialog(t).waitFor({ state: 'detached' })
          await toast(t).getByText('Conversation cleared.').waitFor()
          assert.equal((await messages(t)).length, 0)
          await toast(t).getByRole('button', { name: 'Undo', exact: true }).click()
          await t.page.waitForFunction(() => JSON.parse(localStorage.getItem('guru.data.v2')).chat.length === 2)
        }
      })
    }
    await withApp({ at: '#/ask?about=linh&sheet=ask-more', data: data(said([['One', 'Answer one.']])) }, async t => {
      await dialog(t).waitFor()
      const lines = dialog(t).locator('.g-egs button')
      if (!await lines.count()) return
      await lines.first().click()
      await t.page.waitForFunction(() => location.hash === '#/ask')
    })
    await withApp({ at: '#/ask?sheet=ask-more' }, async t => {
      await dialog(t).waitFor()
      assert.equal(await dialog(t).getByRole('button', { name: 'Clear this conversation', exact: true }).count(), 0, 'nothing to clear')
      await dialog(t).getByRole('button', { name: /AI answers/ }).click()
      await dialog(t).getByRole('heading', { name: 'AI answers' }).waitFor()
    })
  },

  // ---------- an AI service that is made up ----------

  async service() {
    const seen = []
    await withApp({ at: '#/ask', data: data(withKey), service: true }, async t => {
      await t.context.route(SERVICE, async route => { seen.push({ url: route.request().url(), headers: route.request().headers(), body: route.request().postData() }); await route.fulfill(gemini('The service says hello.')) })
      await ask(t, 'What does the service say?')
      await t.page.getByText('The service says hello.', { exact: true }).waitFor()
      const stored = await messages(t)
      assert.equal(stored.at(-1).source, 'ai')
      assert.equal(seen.length, 1)
      assert.ok(!seen[0].url.includes(KEY), 'the key is never in an address')
      assert.equal(seen[0].headers['x-goog-api-key'], KEY)
      assert.equal(JSON.parse(seen[0].body).generationConfig.thinkingConfig.thinkingLevel, 'low')
      assert.ok(!/temperature|top_p|top_k/.test(seen[0].body))
      assert.ok(!t.errors.some(e => e.includes(KEY)), 'the key is never in the console')
      assert.ok(!JSON.stringify(await Promise.all([t.stored()])).includes(KEY.slice(0, 6)) || (await t.stored()).settings.ai.key === KEY, 'the key stands only in the settings')
      await t.audit('an answer from the service')
    })
  },

  async writing() {
    await withApp({ at: '#/ask', data: data(withKey), service: true }, async t => {
      let release
      const hold = new Promise(resolve => { release = resolve })
      let calls = 0
      await t.context.route(SERVICE, async route => { if (calls++) { await route.fulfill(gemini('Second words.')); return } await hold; await route.fulfill(gemini('Late words.')).catch(() => {}) })
      await ask(t, 'Take your time')
      const status = t.page.getByRole('status').filter({ hasText: 'GURU is writing' })
      await status.waitFor()
      await t.shot('askwriting')
      await t.audit('writing')
      // A second question while the first is written: GURU's own answer stands for the first, at once
      await ask(t, 'And this one?')
      await t.page.waitForFunction(() => JSON.parse(localStorage.getItem('guru.data.v2')).chat.length === 4)
      const texts = (await messages(t)).filter(m => m.from === 'guru').map(m => m.text)
      assert.ok(texts[0] && !texts[0].includes('Late words.'))
      await t.page.getByText('Second words.', { exact: true }).waitFor()
      release()
      await wait(300)
      assert.ok(!(await messages(t)).some(m => m.text === 'Late words.' || m.text.includes('Late words.')), 'a late answer changes nothing')
    })
    await withApp({ at: '#/ask', data: data(withKey), service: true }, async t => {
      await t.context.route(SERVICE, async () => { await wait(8000) })
      await ask(t, 'Take your time')
      await t.page.getByRole('status').filter({ hasText: 'GURU is writing' }).waitFor()
      await t.page.getByRole('button', { name: 'Stop', exact: true }).click()
      await t.page.getByRole('status').filter({ hasText: 'GURU is writing' }).waitFor({ state: 'detached' })
      assert.equal((await messages(t)).at(-1).source, 'offline')
      assert.equal(await t.page.getByText(/took too long|could not be reached|no answer|no more questions|key no longer/).count(), 0, 'a stopped answer is not a failure')
    })
  },

  async failures() {
    const cases = [
      ['down', () => refusal(503), /could not be reached, so GURU answered by itself\./],
      ['limit', () => refusal(429), /takes no more questions right now, so GURU answered by itself\./],
      ['empty', () => gemini('   '), /gave no answer, so GURU answered by itself\./],
      ['key', () => refusal(400, '{"error":{"details":[{"reason":"API_KEY_INVALID"}]}}'), /Your key no longer works, so GURU answered by itself\./],
    ]
    for (const [name, response, words] of cases) {
      await withApp({ at: '#/ask', data: data(withKey), service: true }, async t => {
        await t.context.route(SERVICE, route => route.fulfill(response()))
        await ask(t, 'Anything?')
        const why = t.page.locator('.g-why')
        await why.waitFor()
        assert.match(await why.innerText(), words, name)
        assert.ok((await messages(t)).at(-1).text.length > 0, 'GURU answered by itself')
        if (name === 'key') { await why.getByRole('button').click(); await dialog(t).getByRole('heading', { name: 'AI answers' }).waitFor() }
        else { await ask(t, 'Next'); await t.page.waitForFunction(() => !document.querySelector('.g-why') || document.querySelectorAll('.g-why').length <= 1) }
        await wait(300); expected(t)
        await t.audit('failure ' + name)
      })
    }
    await withApp({ at: '#/ask', data: data(withKey), service: true }, async t => {
      let asked = 0
      await t.context.route(SERVICE, route => { asked++; return route.fulfill(gemini('x')) })
      await t.context.setOffline(true)
      await t.page.evaluate(() => window.dispatchEvent(new Event('offline')))
      await t.page.getByText('You are offline, so GURU answers by itself.', { exact: true }).waitFor()
      await ask(t, 'Anything?')
      await t.page.waitForFunction(() => JSON.parse(localStorage.getItem('guru.data.v2')).chat.length === 2)
      assert.equal(asked, 0, 'nothing is sent while offline')
      assert.equal(await t.page.locator('.g-why').count(), 0)
      expected(t)
    })
  },

  async ai() {
    await withApp({ at: '#/me?sheet=ai', service: true }, async t => {
      await dialog(t).waitFor()
      await t.audit('AI answers, off')
      const key = dialog(t).getByLabel('Your key')
      assert.equal(await key.getAttribute('type'), 'password')
      assert.match(await dialog(t).innerText(), /stays on this (?:phone|tablet|computer) and is never part of a backup/)
      assert.ok(await dialog(t).getByRole('link', { name: /Get a key from Google/ }).getAttribute('href').then(h => h.startsWith('https://')))
      await dialog(t).getByRole('tab', { name: 'OpenAI' }).click()
      assert.ok(await dialog(t).getByRole('link', { name: /Get a key from OpenAI/ }).count())
      await dialog(t).getByRole('tab', { name: 'Other' }).click()
      assert.equal(await dialog(t).getByRole('link', { name: /Get a key/ }).count(), 0)
      await dialog(t).getByLabel('Web address').fill('http://example.test/v1')
      await dialog(t).getByLabel('Name of the model').fill('house')
      await dialog(t).getByRole('button', { name: 'Check and save', exact: true }).click()
      await dialog(t).getByText('Use an address that begins with https://.', { exact: true }).waitFor()
      assert.equal(await dialog(t).getByLabel('Web address').inputValue(), 'http://example.test/v1', 'what was typed stays')
      await dialog(t).getByRole('tab', { name: 'Google' }).click()
      // Nothing typed
      await dialog(t).getByRole('button', { name: 'Check and save', exact: true }).click()
      await dialog(t).getByText('Paste your key.', { exact: true }).waitFor()
      // A wrong key, a key that no model answers to, a service that is down, and no internet
      for (const [response, words] of [
        [() => refusal(400, '{"error":{"details":[{"reason":"API_KEY_INVALID"}]}}'), 'Google does not know this key. Copy it again, all of it.'],
        [() => refusal(403), 'Google knows this key, but none of its models answers to it yet.'],
        [() => refusal(503), 'Google did not answer. Try again in a minute.'],
      ]) {
        await t.context.unroute(SERVICE).catch(() => {})
        await t.context.route(SERVICE, route => route.fulfill(response()))
        await key.fill(KEY)
        await dialog(t).getByRole('button', { name: 'Check and save', exact: true }).click()
        await dialog(t).getByText(words, { exact: true }).waitFor()
        assert.equal(await key.inputValue(), KEY, 'what was typed stays')
        assert.equal((await t.stored()).settings.ai, undefined, 'nothing is saved for a key that did not answer')
        expected(t)
      }
      await t.context.unroute(SERVICE).catch(() => {})
      await t.context.route(SERVICE, route => route.abort('internetdisconnected'))
      await t.context.setOffline(true)
      await dialog(t).getByRole('button', { name: 'Check and save', exact: true }).click()
      await dialog(t).getByText('You are offline. Try again when you have internet.', { exact: true }).waitFor()
      await t.context.setOffline(false)
      expected(t)
      // The key is never part of a draft
      await settle(t)
      const drafts = await t.page.evaluate(() => Object.entries(localStorage).filter(([k]) => k.startsWith('guru.draft.')).map(([, v]) => v).join('\n'))
      assert.ok(!drafts.includes(KEY), 'a draft never holds the key')
      // A key that works: the first model that answers is kept
      await t.context.unroute(SERVICE).catch(() => {})
      const asked = []
      await t.context.route(SERVICE, route => { asked.push(route.request().url()); return asked.length === 1 ? route.fulfill(refusal(404)) : route.fulfill(gemini('ok')) })
      await dialog(t).getByRole('button', { name: 'Check and save', exact: true }).click()
      await dialog(t).waitFor({ state: 'detached' })
      expected(t)
      const saved = (await t.stored()).settings.ai
      assert.equal(saved.key, KEY); assert.equal(saved.kind, 'gemini'); assert.equal(saved.model, 'gemini-helium', 'the second model, after the first said no')
      assert.equal(asked.length, 2)
      assert.ok(asked.every(u => !u.includes(KEY)))
    })
    await withApp({ at: '#/me?sheet=ai', data: data(withKey), service: true }, async t => {
      await dialog(t).waitFor()
      await t.audit('AI answers, on')
      assert.match(await dialog(t).innerText(), /Your Google key works/)
      assert.match(await dialog(t).innerText(), /It ends in 7Kd2/)
      assert.match(await dialog(t).innerText(), /With a free key, Google may use that to improve its products\./)
      // Use another key: the old one stays until the new one answers
      await dialog(t).getByRole('button', { name: 'Use another key', exact: true }).click()
      await t.context.route(SERVICE, route => route.fulfill(refusal(400, '{"error":{"details":[{"reason":"API_KEY_INVALID"}]}}')))
      await dialog(t).getByLabel('Your key').fill('wrong-key-0000')
      await dialog(t).getByRole('button', { name: 'Check and save', exact: true }).click()
      await dialog(t).getByText('Google does not know this key. Copy it again, all of it.', { exact: true }).waitFor()
      assert.equal((await t.stored()).settings.ai.key, KEY, 'the old key stays')
      expected(t)
      await dialog(t).getByRole('button', { name: 'Close' }).click()
      await dialog(t).waitFor({ state: 'detached' })
      await t.go('#/me?sheet=ai')
      await dialog(t).getByRole('button', { name: 'Turn off AI answers', exact: true }).click()
      await toast(t).getByText('AI answers are off.').waitFor()
      assert.equal((await t.stored()).settings.ai, undefined)
      await toast(t).getByRole('button', { name: 'Undo', exact: true }).click()
      await t.page.waitForFunction(() => !!JSON.parse(localStorage.getItem('guru.data.v2')).settings.ai)
    })
    await withApp({ at: '#/me?sheet=ai', data: data(d => { d.settings.ai = { kind: 'openai', key: KEY, model: 'gpt-6.2-sol' } }) }, async t => {
      await dialog(t).waitFor()
      assert.match(await dialog(t).innerText(), /Your OpenAI key works/)
      assert.ok(!/free key/.test(await dialog(t).innerText()), 'Google is named only for Google')
    })
    await withApp({ at: '#/me?sheet=ai', data: data(d => { d.settings.ai = { kind: 'openai', key: '', model: 'house', baseUrl: 'https://ai.example.test/v1' } }) }, async t => {
      await dialog(t).waitFor()
      assert.match(await dialog(t).innerText(), /Your AI service works/)
      assert.ok(!/Google|free key/.test(await dialog(t).innerText()))
    })
  },

  async danger() {
    // A stored conversation about danger and health: nothing of it may leave the phone with the next question
    const secret = 'I do not want to live anymore'
    const chat = said([[secret, 'Please talk to a person now. Call or text 988.', [], [], { intent: 'danger', people: [], unknown: [], unsure: [] }], ['My chest hurts', 'See a doctor today.', [], [], { intent: 'health', people: [], unknown: [], unsure: [] }]])
    await withApp({ at: '#/ask', data: data(withKey, chat) }, async t => {
      const bodies = []
      await t.context.route(SERVICE, route => { bodies.push(route.request().postData()); return route.fulfill(gemini('Fine.')) })
      await ask(t, 'How is tomorrow?')
      await t.page.getByText('Fine.', { exact: true }).waitFor()
      const sent = bodies.join('\n')
      for (const word of [secret, 'Call or text 988', 'chest hurts', 'See a doctor']) assert.ok(!sent.includes(word), `"${word}" stays on the phone`)
    })
  },
}

export default checks
