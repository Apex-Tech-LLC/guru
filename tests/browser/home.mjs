import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { open } from './harness.mjs'

const sample = JSON.parse(readFileSync(new URL('../../docs/leaf/prototype/user.json', import.meta.url), 'utf8'))
const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Mobile/15E148 Safari/604.1'
const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Safari/605.1.15'
const android = 'Mozilla/5.0 (Linux; Android 16; Pixel 10) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36'
const instagram = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_5_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/23F84 Instagram 444.0.0.31.65 (iPhone18,3; iOS 26_5_2; en_US; en; scale=3.00; 1206x2622; IABMV/1; 1047335181) NW/7 Safari/604.1'
const zalo = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Zalo iOS/625 ZaloTheme/light ZaloLanguage/vn'
const facebook = 'Mozilla/5.0 (Linux; Android 16; Pixel 10 Build/BP2A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/143.0.0.0 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/575.1.0.55.73;IABMV/1;]'
const windows = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36'
/** What an install says on a home screen that was just made */
const fresh = 'Open it from there. Everything you entered is there too.'
const signed = { unlocked: true, onboarded: true, code: 'LOTUS-7' }
/** Sam's data with one thing changed */
const changed = change => { const data = structuredClone(sample); change(data); return data }
async function withApp(options, check) { const t = await open(options); try { await check(t) } finally { await t.close() } }
const words = (t, text) => t.page.getByText(text, { exact: true })
const heading = t => t.page.evaluate(() => document.activeElement?.tagName)
const none = t => t.page.waitForFunction(() => !document.querySelector('.g-view .g-note, .g-view .g-get'))
const seenOf = async (t, key) => (await t.stored()).settings.seen[key]
/** Every width and look the audits cover */
const looks = [[320, 'light'], [320, 'dark'], [1280, 'light'], [1280, 'dark']]
/** A button of the note on top of Today, or of the sheet, reached and pressed with the keyboard */
const press = async (root, name) => { await root.getByRole('button', { name, exact: true }).focus(); await root.page().keyboard.press('Enter') }
const taps = (t, name) => press(t.page.locator('.g-view > .g-sec').first(), name)

const due = {
  keep: { options: { ios: 'iphone', userAgent: iphone }, data: changed(d => { delete d.settings.seen['home-screen'] }), title: 'Put GURU on your home screen', button: 'Show me how', sheet: 'Take GURU to your home screen', key: 'home-screen' },
  calendar: { options: { now: '2027-01-28T14:08:00-08:00' }, data: changed(d => { d.settings.seen['thirty-days'] = '2027-01-01' }), title: 'Your calendar runs out of mornings', button: 'Add the next 30', key: 'thirty-note' },
  backup: { options: {}, data: changed(d => { d.settings.backup = { at: '2026-12-01T10:00:00.000Z', rev: 300 } }), title: 'Time for a backup', button: 'Save a backup', key: 'backup-note' },
}

export const checks = {
  async notes() {
    for (const [name, note] of Object.entries(due)) {
      for (const [width, theme] of looks) await withApp({ ...note.options, data: note.data, width, theme, beta: signed, height: 844 }, async t => {
        await words(t, note.title).waitFor()
        assert.equal(await t.page.locator('.g-view .g-note.is-do').count(), 1, name + ': one note')
        await t.audit(`note ${name} ${width} ${theme}`)
      })
      // "Not now": no words, no Undo, the note goes and the cursor stands on the heading
      await withApp({ ...note.options, data: note.data, beta: signed }, async t => {
        await words(t, note.title).waitFor()
        await taps(t, 'Not now'); await none(t)
        assert.ok(await seenOf(t, note.key), name + ': remembered')
        assert.equal(await heading(t), 'H1')
        assert.equal(await t.page.locator('.g-toast').count(), 0)
        await t.page.reload(); await t.page.locator('.g-app h1').waitFor(); await t.page.waitForTimeout(200)
        assert.equal(await t.page.locator('.g-view .g-note.is-do').count(), 0, name + ': stays away')
      })
    }
    await withApp({ ...due.keep.options, data: due.keep.data, beta: signed }, async t => {
      await taps(t, 'Show me how')
      await t.page.getByRole('dialog', { name: due.keep.sheet }).waitFor()
    })
    await withApp({ ...due.calendar.options, data: due.calendar.data, beta: signed }, async t => {
      await taps(t, 'Add the next 30')
      await t.page.waitForFunction(() => window.__guruShell.readSheet()?.name === 'calendar-out')
    })
    await withApp({ ...due.backup.options, data: due.backup.data, beta: signed }, async t => {
      const download = t.page.waitForEvent('download')
      await taps(t, 'Save a backup')
      assert.match((await download).suggestedFilename(), /^guru-backup-/)
      await none(t)
      assert.equal(await heading(t), 'H1')
      assert.ok((await t.stored()).settings.backup.at > '2027')
    })
  },
  async notesStandBack() {
    // Another day's page and the save banner leave the page to what it is about
    await withApp({ data: due.backup.data, beta: signed, at: '#/today/2027-01-08' }, async t => {
      await t.page.waitForTimeout(300)
      assert.equal(await t.page.locator('.g-view .g-note.is-do').count(), 0)
      await t.go('#/today')
      await words(t, due.backup.title).waitFor()
    })
    await withApp({ data: due.backup.data, beta: signed, storage: 'full', at: '#/people?sheet=note&with=linh' }, async t => {
      await t.page.getByLabel('Note', { exact: true }).fill('Words kept even when saving fails')
      await press(t.page.getByRole('dialog'), 'Save')
      await t.page.keyboard.press('Escape')
      await t.page.getByText("GURU can't save right now.", { exact: true }).waitFor()
      await t.go('#/today')
      assert.equal(await t.page.locator('.g-view .g-note.is-do').count(), 0)
    })
  },
  async card() {
    const data = changed(d => { delete d.settings.seen['home-note'] })
    for (const outcome of ['accepted', 'dismissed']) await withApp({ data, beta: signed, userAgent: android, installPrompt: outcome }, async t => {
      await t.page.locator('.g-view .g-get').waitFor()
      assert.equal(await t.page.locator('.g-getpic').evaluate(img => img.complete && img.naturalWidth), 192)
      await taps(t, 'Install')
      await none(t)
      assert.equal(await t.page.evaluate(() => window.__guruPrompts), 1)
      assert.equal(await heading(t), 'H1')
      assert.equal(!!(await seenOf(t, 'home-note')), outcome === 'dismissed', 'a no is for good, a yes needs no memory')
      if (outcome === 'accepted') {
        await t.call('openSheet', 'install')
        await words(t, fresh).waitFor()
      }
    })
    await withApp({ data, beta: signed, userAgent: android, installPrompt: 'dismissed' }, async t => {
      await t.page.locator('.g-view .g-get').waitFor()
      await taps(t, 'Not now'); await none(t)
      assert.ok(await seenOf(t, 'home-note'))
      assert.equal(await t.page.evaluate(() => window.__guruPrompts ?? 0), 0)
      await t.installPrompt('dismissed'); await t.page.waitForTimeout(300)
      assert.equal(await t.page.locator('.g-view .g-get').count(), 0, 'a new question of the browser does not bring it back')
    })
    for (const [width, theme] of looks) await withApp({ data, beta: signed, userAgent: width > 700 ? windows : android, installPrompt: 'dismissed', width, theme }, async t => {
      await t.page.locator('.g-view .g-get').waitFor()
      await t.audit(`card ${width} ${theme}`)
    })
  },
  async sheets() {
    const rows = [
      ['an iPhone', { ios: 'iphone', userAgent: iphone }, 'Take GURU to your home screen', ['Save a backup', 'Tap Share', 'Choose “Add to Home Screen”', 'Open GURU there and tap “Restore a backup”'], 'Save a backup'],
      ['an iPad', { ios: 'ipad', userAgent: mac, width: 820 }, 'Take GURU to your home screen', ['Save a backup', 'Tap Share', 'Choose “Add to Home Screen”', 'Open GURU there and tap “Restore a backup”'], 'Save a backup', 'One file, on this tablet.'],
      ['a Mac', { platform: 'MacIntel', userAgent: mac, width: 1280 }, 'Put GURU in your Dock', ['Save a backup', 'Choose “File”, then “Add to Dock”', 'Open GURU from the Dock and tap “Restore a backup”'], 'Save a backup'],
      ['Android', { userAgent: android }, 'Put GURU on your home screen', ['Open the menu', 'Tap “Install and create shortcut”', 'Open GURU from there'], 'Close'],
      ['a computer', { userAgent: windows, width: 1280 }, 'Open GURU like an app', ['Open the menu', 'Choose “Cast, save, and share”', 'Open GURU from there'], 'Close'],
    ]
    for (const [name, options, title, steps, foot, first] of rows) {
      await withApp({ beta: signed, at: '#/today?sheet=install', ...options }, async t => {
        const dialog = t.page.getByRole('dialog', { name: title })
        await dialog.waitFor()
        const listed = await dialog.locator('.g-steps li b').allInnerTexts()
        assert.deepEqual(listed, steps, name)
        if (first) await dialog.getByText(first, { exact: true }).waitFor()
        if (foot === 'Save a backup') await dialog.getByText('It may ask for your invite code first. Then choose the file you saved.').waitFor()
        assert.ok(await dialog.locator('.g-sheet-f').getByRole('button', { name: foot, exact: true }).isVisible(), name + ': ' + foot)
        if (foot === 'Save a backup') {
          await t.context.grantPermissions(['clipboard-read', 'clipboard-write'])
          await dialog.getByRole('button', { name: 'Copy' }).click()
          assert.equal(await t.page.evaluate(() => navigator.clipboard.readText()), 'LOTUS-7', name + ': the code')
          await dialog.getByRole('button', { name: 'Copied.' }).waitFor()
        }
        await t.page.keyboard.press('Escape')
        await t.page.waitForFunction(() => !document.querySelector('[role="dialog"]'))
      })
    }
    await withApp({ beta: { unlocked: true, onboarded: true }, at: '#/today?sheet=install', ios: 'iphone', userAgent: iphone }, async t => {
      await words(t, 'You need your invite code once. It stands in your invitation.').waitFor()
      // right under the steps, with the room the code card has
      const room = await t.page.evaluate(() => { const list = document.querySelector('[role="dialog"] .g-steps'), next = list?.nextElementSibling; return { sentence: next?.tagName === 'P' && next.textContent, gap: next && Math.round(next.getBoundingClientRect().top - list.getBoundingClientRect().bottom) } })
      assert.equal(room.sentence, 'You need your invite code once. It stands in your invitation.')
      assert.ok(room.gap >= 16 && room.gap <= 28, 'room above: ' + room.gap)
      assert.equal(await t.page.getByRole('button', { name: 'Copy' }).count(), 0)
    })
    for (const [width, theme] of looks) for (const [options, at] of [[{ ios: 'iphone', userAgent: iphone }, 'iphone'], [{ platform: 'MacIntel', userAgent: mac }, 'mac'], [{ userAgent: android }, 'android'], [{ userAgent: windows }, 'windows']])
      await withApp({ beta: signed, at: '#/today?sheet=install', width, theme, ...options }, async t => {
        await t.page.getByRole('dialog').waitFor()
        await t.audit(`install sheet ${at} ${width} ${theme}`)
      })
  },
  async sheetAnswers() {
    // The browser answers its own question while the sheet is open: the words change in place and the sheet stays
    for (const outcome of ['accepted', 'dismissed']) await withApp({ beta: signed, at: '#/today?sheet=install', userAgent: android }, async t => {
      const dialog = t.page.getByRole('dialog')
      await dialog.getByText('Tap “Install and create shortcut”').waitFor()
      await t.installPrompt(outcome)
      await dialog.getByText('Everything you entered stays.').waitFor()
      assert.equal(await dialog.locator('.g-steps').count(), 0)
      await press(dialog, 'Install')
      if (outcome === 'accepted') await dialog.getByText(fresh).waitFor()
      else await dialog.getByText('Tap “Install and create shortcut”').waitFor()
      assert.equal(await t.page.getByRole('dialog').count(), 1)
      assert.ok(await seenOf(t, 'home-note') !== undefined || outcome === 'accepted')
    })
    // An installed GURU says so
    await withApp({ beta: signed, at: '#/today?sheet=install', userAgent: android }, async t => {
      await t.page.emulateMedia({ media: 'screen' })
      await t.page.evaluate(() => window.dispatchEvent(new Event('appinstalled')))
      await words(t, fresh).waitFor()
    })
  },
  async handover() {
    const cookiesOf = async t => (await t.context.cookies()).filter(cookie => cookie.name === 'guru-invite')
    const welcome = t => t.page.waitForFunction(() => window.__guruShell.readRoute().name === 'welcome')
    const direct = { data: null, beta: undefined }
    // A browser that is not the home screen leaves the code, and only the code, when it is a right one
    await withApp({ ...direct, ios: 'iphone', userAgent: iphone, invite: 'LOTUS-7', at: '' }, async t => {
      await t.page.getByRole('heading', { name: 'Put GURU on your home screen first.' }).waitFor()
      await t.page.waitForFunction(() => document.cookie.includes('guru-invite'))
      const all = await t.context.cookies()
      assert.deepEqual(all.map(cookie => cookie.name), ['guru-invite'], 'nothing else goes into a cookie')
      const [cookie] = all, days = (cookie.expires - Date.now() / 1000) / 86400
      assert.equal(cookie.value, 'LOTUS-7'); assert.ok(cookie.secure); assert.equal(cookie.sameSite, 'Lax')
      assert.equal(cookie.path, new URL(t.page.url()).pathname.replace(/[^/]*$/, ''))
      assert.ok(days > 6.9 && days < 7.1, 'seven days: ' + days)
      assert.ok((await t.page.locator('.g-app').innerText()).includes('It may ask for your invite code once.'))
    })
    for (const [name, options] of [['a wrong code', { ios: 'iphone', userAgent: iphone, invite: 'wrong' }], ['no code', { ios: 'iphone', userAgent: iphone }], ['Android', { userAgent: android, invite: 'LOTUS-7' }]]) await withApp({ ...direct, at: '', ...options }, async t => {
      await t.page.locator('.g-app h1').waitFor(); await t.page.waitForTimeout(400)
      assert.deepEqual(await cookiesOf(t), [], name)
    })
    // The install sheet leaves it where the way ends in a place of its own
    for (const [name, options, left] of [['iPhone', { ios: 'iphone', userAgent: iphone }, true], ['iPad', { ios: 'ipad', userAgent: mac, width: 820 }, true], ['Mac', { platform: 'MacIntel', userAgent: mac, width: 1280 }, true], ['Android', { userAgent: android }, false], ['a computer', { userAgent: windows, width: 1280 }, false]]) {
      await withApp({ beta: signed, at: '#/today?sheet=install', ...options }, async t => {
        await t.page.getByRole('dialog').waitFor(); await t.page.waitForTimeout(300)
        assert.deepEqual((await cookiesOf(t)).map(cookie => cookie.value), left ? ['LOTUS-7'] : [], name)
      })
    }
    await withApp({ beta: { unlocked: true, onboarded: true }, at: '#/today?sheet=install', ios: 'iphone', userAgent: iphone }, async t => {
      await t.page.getByRole('dialog').waitFor(); await t.page.waitForTimeout(300)
      assert.deepEqual(await cookiesOf(t), [], 'nobody knows the code')
    })
    // GURU from the home screen: empty, with the cookie, straight to Welcome; the cookie is gone
    const start = { ...direct, ios: 'iphone', userAgent: iphone, standalone: true, at: '' }
    await withApp({ ...start, cookies: [{ name: 'guru-invite', value: 'LOTUS-7' }] }, async t => {
      await welcome(t)
      assert.equal(await t.page.getByLabel('Invite code', { exact: true }).count(), 0)
      assert.deepEqual(await cookiesOf(t), [], 'read once')
      await t.page.reload(); await welcome(t)
    })
    // a code that is no longer right is a plain gate, without an error
    await withApp({ ...start, cookies: [{ name: 'guru-invite', value: 'STALE-1' }] }, async t => {
      const field = t.page.getByLabel('Invite code', { exact: true })
      await field.waitFor()
      assert.equal(await field.inputValue(), ''); assert.equal(await t.page.locator('.g-error').count(), 0)
      assert.deepEqual(await cookiesOf(t), [])
    })
    // nobody but the home screen reads it
    await withApp({ ...direct, ios: 'iphone', userAgent: iphone, at: '', cookies: [{ name: 'guru-invite', value: 'LOTUS-7' }] }, async t => {
      await t.page.getByRole('heading', { name: 'Put GURU on your home screen first.' }).waitFor()
      assert.equal((await cookiesOf(t)).length, 1)
    })
    // and the sheet's cookie opens the same door
    await withApp({ beta: signed, at: '#/today?sheet=install', ios: 'iphone', userAgent: iphone }, async t => {
      await t.page.getByRole('dialog').waitFor(); await t.page.waitForTimeout(300)
      const [cookie] = await cookiesOf(t)
      const home = await open({ ...start, cookies: [{ name: cookie.name, value: cookie.value }] })
      try { await welcome(home); assert.deepEqual(await cookiesOf(home), []) } finally { await home.close() }
    })
  },
  async gateApp() {
    const where = (t, invite = 'LOTUS-7') => { const url = new URL(t.page.url()); return { shown: (url.host + url.pathname).replace(/\/$/, ''), full: `https://${url.host}${url.pathname}` + (invite ? `?invite=${invite}` : ''), plain: url.host + url.pathname, url } }
    const versions = [
      ['Instagram on an iPhone', { ios: 'iphone', userAgent: instagram }, 'Open GURU in Safari first.', 'closed'],
      ['Zalo on an iPhone', { ios: 'iphone', userAgent: zalo }, 'Open GURU in Safari first.', 'open'],
      ['Facebook on Android', { userAgent: facebook }, 'Open GURU in your browser first.', 'open'],
    ]
    for (const [name, options, say, way] of versions) {
      for (const [width, theme] of [[320, 'light'], [320, 'dark'], [390, 'light'], [390, 'dark']]) await withApp({ data: null, invite: 'LOTUS-7', at: '', width, theme, ...options }, async t => {
        await t.page.getByRole('heading', { name: say }).waitFor()
        assert.equal(await t.page.getByRole('link', { name: /^Open in (Safari|my browser)$/ }).count(), way === 'open' ? 1 : 0, name)
        await t.audit(`gateapp ${name} ${width} ${theme}`)
        if (way === 'open') { await t.page.getByText('The button does nothing?').click(); await t.page.getByText('Tap the three dots').waitFor(); await t.audit(`gateapp open fold ${name} ${width} ${theme}`) }
      })
    }
    // the button is a real link
    for (const [name, options, button, make] of [
      ['Zalo', { ios: 'iphone', userAgent: zalo }, 'Open in Safari', (w, q) => `x-safari-https://${w}${q}`],
      ['Facebook', { userAgent: facebook }, 'Open in my browser', (w, q) => `intent://${w}${q}#Intent;scheme=https;action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;end`],
    ]) for (const invite of ['LOTUS-7', undefined]) await withApp({ data: null, invite, at: '', ...options }, async t => {
      const link = t.page.getByRole('link', { name: button, exact: true }), { plain } = where(t, invite)
      assert.equal(await link.getAttribute('href'), make(plain, invite ? '?invite=LOTUS-7' : ''), `${name} ${invite}`)
      assert.equal(await link.evaluate(el => el.tagName + ' ' + el.classList.contains('g-btn')), 'A true')
    })
    // "Copy": the whole link, with the code; where the clipboard refuses, the older way; where that refuses too, the shown address is selected
    const copyCard = t => t.page.locator('.g-note', { hasText: 'Or open this link in' })
    await withApp({ data: null, invite: 'LOTUS-7', at: '', ios: 'iphone', userAgent: instagram }, async t => {
      const card = copyCard(t), { shown, full } = where(t)
      assert.equal(await card.locator('b').innerText(), shown); assert.ok(!shown.includes('https://') && !shown.endsWith('/'))
      await t.context.grantPermissions(['clipboard-read', 'clipboard-write'])
      await card.getByRole('button', { name: 'Copy' }).click()
      assert.equal(await t.page.evaluate(() => navigator.clipboard.readText()), full)
      await card.getByRole('button', { name: 'Copied.' }).waitFor()
    })
    await withApp({ data: null, invite: 'LOTUS-7', at: '', ios: 'iphone', userAgent: instagram }, async t => {
      await t.context.grantPermissions(['clipboard-read', 'clipboard-write'])
      await t.page.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new DOMException('refused', 'NotAllowedError')) })
      const card = copyCard(t)
      await card.getByRole('button', { name: 'Copy' }).click()
      assert.equal(await t.page.evaluate(() => navigator.clipboard.readText()), where(t).full, 'through the hidden field')
      await card.getByRole('button', { name: 'Copied.' }).waitFor()
      assert.equal(await t.page.locator('textarea').count(), 0, 'the hidden field is gone')
    })
    for (const failing of ['returns false', 'throws']) await withApp({ data: null, invite: 'LOTUS-7', at: '', ios: 'iphone', userAgent: instagram }, async t => {
      await t.page.evaluate(failing => {
        navigator.clipboard.writeText = () => Promise.reject(new DOMException('refused', 'NotAllowedError'))
        document.execCommand = () => { if (failing === 'throws') throw new Error('refused'); return false }
      }, failing)
      const card = copyCard(t)
      await card.getByRole('button', { name: 'Copy' }).click()
      assert.equal(await t.page.evaluate(() => getSelection().toString()), where(t).shown, failing + ': the address stands selected')
      assert.equal(await card.getByRole('button', { name: 'Copied.' }).count(), 0, failing + ': no false "Copied."')
      await card.getByRole('button', { name: 'Copy' }).waitFor()
    })
    // no code in the address: the link is the plain address
    await withApp({ data: null, at: '', ios: 'iphone', userAgent: instagram }, async t => {
      await t.context.grantPermissions(['clipboard-read', 'clipboard-write'])
      await copyCard(t).getByRole('button', { name: 'Copy' }).click()
      assert.equal(await t.page.evaluate(() => navigator.clipboard.readText()), where(t, null).full)
    })
    // "Go on here": the normal gate, never the home screen page; the code leaves the address
    for (const [invite, after] of [['LOTUS-7', 'welcome'], ['wrong', 'gate'], [undefined, 'gate']]) await withApp({ data: null, invite, at: '', ios: 'iphone', userAgent: instagram }, async t => {
      if (invite) assert.ok(t.page.url().includes('invite=' + invite), 'the code stays in the address inside the other app')
      await t.page.getByRole('button', { name: 'Go on here' }).click()
      if (after === 'welcome') await t.page.waitForFunction(() => window.__guruShell.readRoute().name === 'welcome')
      else {
        const field = t.page.getByLabel('Invite code', { exact: true })
        await field.waitFor()
        assert.equal(await field.inputValue(), invite ?? '')
        assert.equal(await t.page.getByRole('heading', { name: 'Put GURU on your home screen first.' }).count(), 0)
      }
      assert.ok(!t.page.url().includes('invite='), 'the address afterwards')
    })
    await withApp({ data: null, invite: 'LOTUS-7', at: '', userAgent: facebook }, async t => {
      await t.page.getByRole('button', { name: 'Go on here' }).click()
      await t.page.waitForFunction(() => window.__guruShell.readRoute().name === 'welcome')
      assert.ok(!t.page.url().includes('invite='))
    })
    // A GURU that is no part of another app does not say a word about it
    await withApp({ data: null, invite: 'LOTUS-7', at: '', ios: 'iphone', userAgent: iphone }, async t => {
      await t.page.getByRole('heading', { name: 'Put GURU on your home screen first.' }).waitFor()
      assert.equal(await t.page.getByText('Go on here', { exact: true }).count(), 0)
    })
  },
  async insideAppNotes() {
    // Somebody who went on inside another app: the note and the sheet say where to go
    for (const [name, options, title, steps, foot] of [
      ['iPhone', { ios: 'iphone', userAgent: instagram }, 'Open GURU in Safari', ['Save a backup', 'Open GURU in Safari', 'Tap “Restore a backup” there'], 'Save a backup'],
      ['Android', { userAgent: facebook }, 'Open GURU in your browser', ['Open GURU in your browser', 'Go on there'], 'Close'],
    ]) {
      await withApp({ ...options, data: due.keep.data, beta: signed }, async t => {
        await words(t, title).waitFor()
        assert.ok(await t.page.locator('.g-view .g-note.is-do').getByText('It is open inside another app, which may not keep what you write.').isVisible(), name)
        await t.audit(`note inside ${name}`)
        await taps(t, 'Show me how')
        const dialog = t.page.getByRole('dialog', { name: title })
        await dialog.waitFor()
        assert.deepEqual(await dialog.locator('.g-steps li b').allInnerTexts(), steps, name)
        assert.ok(await dialog.locator('.g-sheet-f').getByRole('button', { name: foot, exact: true }).isVisible(), name + ': ' + foot)
        assert.ok(await dialog.getByText('Or open this link in').count() > 0, name + ': the address')
        await t.audit(`install sheet inside ${name}`)
      })
      for (const [width, theme] of looks) await withApp({ ...options, beta: signed, at: '#/today?sheet=install', width, theme }, async t => {
        await t.page.getByRole('dialog').waitFor()
        await t.audit(`install sheet inside ${name} ${width} ${theme}`)
      })
    }
  },
  async manifest() {
    await withApp({ beta: signed }, async t => {
      const manifest = await t.page.evaluate(async () => {
        const link = document.querySelector('link[rel="manifest"]').href, body = await (await fetch(link)).json()
        const sizes = await Promise.all([...body.icons, ...body.shortcuts.flatMap(s => s.icons)].map(async icon => {
          const picture = await createImageBitmap(await (await fetch(new URL(icon.src, link))).blob())
          return { src: icon.src, claimed: icon.sizes, found: `${picture.width}x${picture.height}` }
        }))
        return { link, body, sizes, links: body.shortcuts.map(s => new URL(s.url, link).href) }
      })
      const { body } = manifest
      assert.equal(body.id, './'); assert.equal(body.start_url, './'); assert.equal(body.scope, './')
      assert.ok(!('orientation' in body), 'no locked orientation')
      assert.equal(body.theme_color, '#f6f7f8'); assert.equal(body.background_color, '#f6f7f8')
      assert.deepEqual(body.launch_handler, { client_mode: ['navigate-existing', 'auto'] })
      assert.deepEqual(body.shortcuts.map(s => s.name), ['Add a meeting', 'Ask GURU', 'People'])
      for (const size of manifest.sizes) assert.equal(size.found, size.claimed, size.src)
      const opens = [['today', 'meeting'], ['ask', null], ['people', null]]
      for (const [i, href] of manifest.links.entries()) {
        const tab = await t.tab(new URL(href).hash)
        try {
          if (opens[i][1]) await tab.page.getByRole('dialog').waitFor()
          assert.equal(await tab.page.evaluate(() => window.__guruShell.readRoute().name), opens[i][0])
          assert.equal(await tab.page.evaluate(() => window.__guruShell.readSheet()?.name ?? null), opens[i][1])
        } finally { await tab.close() }
      }
    })
  },
  async barColour() {
    const tabs = ['#/plan/week', '#/people', '#/ask', '#/me']
    for (const theme of ['light', 'dark']) for (const width of [390, 768]) await withApp({ width, theme, choice: theme, beta: signed }, async t => {
      const bar = () => t.page.evaluate(() => {
        const probe = document.createElement('i'); probe.style.background = 'var(--ink-deep)'; document.documentElement.append(probe)
        const ink = getComputedStyle(probe).backgroundColor; probe.remove()
        const body = getComputedStyle(document.body).backgroundColor
        return { top: document.documentElement.dataset.top, body, ink, meta: document.querySelector('meta[name="theme-color"]').content, html: getComputedStyle(document.documentElement).backgroundColor }
      })
      for (const at of ['#/today', ...tabs]) {
        await t.go(at); await t.page.waitForTimeout(100)
        const now = await bar(), inked = width < 700 && at === '#/today'
        assert.equal(now.top, inked ? 'ink' : 'paper', `${at} ${width} ${theme}`)
        assert.equal(now.body, inked ? now.ink : 'rgba(0, 0, 0, 0)', `${at} ${width} ${theme}: colour behind the bar`)
        assert.notEqual(now.html, now.ink, 'the html itself never takes the strip colour')
      }
    })
    // The very first paint, before any script of the app has run
    for (const theme of ['light', 'dark']) for (const [width, at, top] of [[390, '#/today', 'ink'], [390, '#/people', 'paper'], [768, '#/today', 'paper']]) await withApp({ width, theme, choice: theme, beta: signed }, async t => {
      // A new context without the app's service worker, so the script of the app can really be kept away
      const context = await t.context.browser().newContext({ viewport: { width, height: 844 }, colorScheme: theme, serviceWorkers: 'block' })
      const page = await context.newPage()
      await page.route('**/assets/*.js', route => route.abort())
      await page.clock.setFixedTime(new Date('2027-01-07T14:08:00-08:00'))
      await page.goto(t.page.url().split('#')[0] + at)
      const first = await page.evaluate(() => {
        const html = document.documentElement
        return { top: html.dataset.top, meta: document.querySelector('meta[name="theme-color"]').content, body: getComputedStyle(document.body).backgroundColor, canvas: getComputedStyle(html).backgroundColor }
      })
      assert.equal(first.top, top, `${at} ${width} ${theme}`)
      assert.equal(first.meta, theme === 'dark' ? '#101214' : '#f6f7f8')
      if (top === 'ink') assert.notEqual(first.body, 'rgba(0, 0, 0, 0)'); else assert.equal(first.body, 'rgba(0, 0, 0, 0)')
      await context.close()
    })
  },
  async noTranslation() {
    await withApp({ beta: signed }, async t => {
      assert.equal(await t.page.locator('html').getAttribute('translate'), 'no')
      assert.equal(await t.page.locator('meta[name="google"]').getAttribute('content'), 'notranslate')
    })
  },
}
