import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { open } from './harness.mjs'

const sample = JSON.parse(readFileSync(new URL('../../docs/leaf/prototype/user.json', import.meta.url), 'utf8'))
const person = sample.people[0].id
const routes = ['#/today', '#/today/2027-01-08', '#/plan/week', '#/plan/month', '#/plan/year', '#/plan/life', '#/plan/week/2027-01-14', '#/plan/month/2027-02', '#/plan/year/2028', '#/people', '#/people/' + encodeURIComponent(person), '#/ask', '#/ask?about=' + encodeURIComponent(person), '#/me', ...[1, 2, 3, 4, 5, 6, 'find'].map(step => '#/welcome/' + step), '#/welcome/1?edit']
const names = ['why', 'share', 'rate', 'find-day', 'date', 'dates', 'goal', 'review', 'chapter', 'person', 'contacts', 'reach', 'note', 'follow-up', 'meeting', 'prep', 'debrief', 'calendar-in', 'lunar-birthday', 'two-birthdays', 'mine', 'where', 'hours', 'work', 'look', 'clock', 'restore', 'delete-all', 'ai', 'server', 'chart', 'calendar-out', 'ask-more', 'calendar-app', 'install']
const waitRoute = (t, name) => t.page.waitForFunction(name => window.__guruShell.readRoute().name === name, name)
const dialog = t => t.page.getByRole('dialog')
const waitSheet = (t, name) => t.page.waitForFunction(name => window.__guruShell.readSheet()?.name === name && !!document.querySelector('[role="dialog"]'), name)
/** The day the leaf shows */
const leafIs = (t, date) => t.page.waitForFunction(date => document.querySelector('.g-main .g-leaf')?.dataset.date === date, date)
async function withApp(options, check) { const t = await open(options); try { await check(t) } finally { await t.close() } }
async function settled(t) { await t.page.waitForFunction(() => !document.querySelector('[role="dialog"]')) }

/** A sheet has slid all the way in */
const still = t => dialog(t).evaluate(async el => { await Promise.all(el.getAnimations().map(a => a.finished.catch(() => {}))) })
export const checks = {
  async gate() {
    await withApp({ beta: { unlocked: false, onboarded: false } }, async t => {
      for (const at of [...routes, ...names.map(name => '#/today?sheet=' + name)]) {
        await t.go(at)
        assert.equal(await t.page.locator('.g-tabs').count(), 0)
        assert.equal(await t.page.getByRole('button', { name: 'Open GURU' }).count(), 1)
        assert.ok(!(await t.page.locator('.g-app').innerText()).includes(sample.profile.name))
      }
      await t.page.getByLabel('Invite code').fill('wrong')
      await t.page.getByRole('button', { name: 'Open GURU' }).click()
      await t.page.getByText('That code did not work. Check your invitation.').waitFor()
      await t.page.getByLabel('Invite code').fill('LOTUS-7')
      await t.page.getByRole('button', { name: 'Open GURU' }).click()
      await waitRoute(t, 'welcome')
      await t.page.getByLabel('Year', { exact: true }).fill('')
      await t.page.getByRole('button', { name: 'Look around first' }).click()
      await t.page.getByRole('navigation', { name: 'Main' }).waitFor()
      assert.ok((await t.stored()).settings.seen.opened)
      await t.page.reload()
      await t.page.getByRole('navigation', { name: 'Main' }).waitFor()
    })
    for (const invite of ['LOTUS-7', 'wrong']) await withApp({ data: null, invite, at: '#/people' }, async t => {
      assert.ok(!t.page.url().includes('invite='))
      if (invite === 'LOTUS-7') await waitRoute(t, 'welcome')
      else assert.equal(await t.page.getByLabel('Invite code').inputValue(), invite)
    })
  },
  async iosGate() {
    for (const ios of ['iphone', 'ipad']) for (const invite of [undefined, 'LOTUS-7', 'wrong']) {
      await withApp({ data: null, ios, invite, userAgent: ios === 'iphone' ? 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1' : undefined }, async t => {
        await t.page.getByRole('heading', { name: 'Put GURU on your home screen first.' }).waitFor()
        assert.equal(await t.page.getByLabel('Invite code', { exact: true }).count(), 0)
        if (invite) assert.ok((await t.page.locator('.g-app').innerText()).includes(invite))
        await t.page.getByRole('button', { name: 'Go on in Safari' }).click()
        if (invite === 'LOTUS-7') await waitRoute(t, 'welcome')
        else {
          await t.page.getByLabel('Invite code').fill('LOTUS-7')
          await t.page.getByRole('button', { name: 'Open GURU' }).click()
          await waitRoute(t, 'welcome')
        }
      })
    }
  },
  async addresses() {
    await withApp({}, async t => {
      for (const at of routes) {
        await t.go(at)
        assert.equal(await t.page.evaluate(() => window.__guruShell.hrefOf(window.__guruShell.readRoute())), at)
      }
      for (const [at, expected] of [['#/chat', '#/ask'], ['#/signin', '#/welcome/1'], ['#/plan', '#/plan/week'], ['#/today/2027-02-30', '#/today'], ['#/plan/month/2027-13', '#/today'], ['#/missing', '#/today'], ['#/people/missing', '#/people'], ['#/%E0%A4', '#/today']]) {
        await t.go(at)
        await t.page.waitForFunction(expected => location.hash === expected, expected)
      }
      assert.equal(await t.page.title(), 'Today | GURU')
    })
  },
  async screenLifetime() {
    await withApp({ width: 1280 }, async t => {
      for (const [start, next] of [
        [{ name: 'people', id: person }, { name: 'people', id: sample.people[1].id }],
        [{ name: 'today', date: '2027-01-07' }, { name: 'today', date: '2027-01-08' }],
        [{ name: 'plan', span: 'week', at: '2027-01-07' }, { name: 'plan', span: 'week', at: '2027-01-14' }],
      ]) {
        await t.call('goTo', start); await waitRoute(t, start.name)
        await t.page.locator('.g-main h1').waitFor()
        await t.page.evaluate(() => { window.__marked = document.querySelector('.g-main h1'); window.__marked.dataset.kept = 'yes' })
        await t.call('goTo', next, { replace: true })
        assert.equal(await t.page.evaluate(() => document.querySelector('.g-main h1') === window.__marked && window.__marked.dataset.kept === 'yes'), true)
      }
    })
  },
  async scrollMoves() {
    await withApp({}, async t => {
      await t.page.addStyleTag({ content: '.g-main::after{content:"";display:block;height:2200px}' })
      await t.call('goTo', { name: 'people', id: person }); await waitRoute(t, 'people')
      await t.page.evaluate(() => scrollTo(0, 700))
      await t.call('goTo', { name: 'today', date: null }); await waitRoute(t, 'today')
      await t.call('goTo', { name: 'people', id: person }); await waitRoute(t, 'people')
      assert.equal(await t.page.evaluate(() => scrollY), 0)
      await t.call('goTo', { name: 'plan', span: 'week', at: '2027-01-07' }); await waitRoute(t, 'plan')
      await t.page.evaluate(() => scrollTo(0, 620))
      await t.call('goTo', { name: 'plan', span: 'week', at: '2027-01-14' }, { replace: true })
      assert.equal(await t.page.evaluate(() => scrollY), 620)
      await t.call('goTo', { name: 'people', id: null }); await waitRoute(t, 'people')
      await t.page.evaluate(() => scrollTo(0, 350))
      await t.page.goBack()
      await waitRoute(t, 'plan')
      assert.equal(await t.page.evaluate(() => scrollY), 620)
      await t.page.goForward()
      await waitRoute(t, 'people')
      assert.equal(await t.page.evaluate(() => scrollY), 350)
      await t.page.getByRole('link', { name: 'Plan', exact: true }).click()
      assert.equal(await t.page.evaluate(() => scrollY), 620)
      await t.page.getByRole('link', { name: 'Plan', exact: true }).click()
      assert.equal(await t.page.evaluate(() => scrollY), 0)
      await t.call('goTo', { name: 'people', id: null }); await waitRoute(t, 'people')
      await t.page.locator(`.g-main a[href$="#/people/${encodeURIComponent(person)}"]`).first().click()
      assert.equal((await t.call('readMovement')).kind, 'new')
      assert.equal(await t.page.evaluate(() => typeof history.state.guruPage), 'string')
    })
  },
  async toastOverSheet() {
    await withApp({}, async t => {
      await t.call('openSheet', 'why'); await dialog(t).waitFor()
      await t.page.evaluate(() => {
        window.__undone = false
        window.__guruShell.toast('A note was removed.', { action: 'Undo', onAction: () => { window.__undone = true } })
      })
      const undo = t.page.getByRole('button', { name: 'Undo', exact: true })
      await undo.waitFor()
      let reached = false
      for (let step = 0; step < 30; step++) {
        await t.page.keyboard.press('Tab')
        assert.equal(await t.page.evaluate(() => !!document.activeElement?.closest('[inert]')), false)
        if (await undo.evaluate(el => el === document.activeElement)) { reached = true; break }
      }
      assert.equal(reached, true)
      await t.page.keyboard.press('Enter')
      assert.equal(await t.page.evaluate(() => window.__undone), true)
      assert.equal(await dialog(t).count(), 1)
    })
  },
  async scrollbarGutter() {
    for (const theme of ['light', 'dark']) await withApp({ width: 1100, height: 900, theme, scrollbars: true }, async t => {
      await t.page.addStyleTag({ content: '.g-main::after{content:"";display:block;height:2200px}' })
      assert.ok(await t.page.evaluate(() => innerWidth - document.documentElement.clientWidth > 0))
      await t.call('openSheet', 'why'); await dialog(t).waitFor()
      await dialog(t).evaluate(async el => { await Promise.all(el.getAnimations().map(a => a.finished.catch(() => {}))) })
      const picture = (await t.page.screenshot()).toString('base64')
      const colors = await t.page.evaluate(async base64 => {
        const bitmap = await createImageBitmap(await (await fetch('data:image/png;base64,' + base64)).blob())
        const canvas = new OffscreenCanvas(bitmap.width, bitmap.height), context = canvas.getContext('2d')
        context.drawImage(bitmap, 0, 0)
        return [bitmap.width - 3, bitmap.width - 50].map(x => [...context.getImageData(x, bitmap.height - 80, 1, 1).data])
      }, picture)
      assert.ok(colors[0].every((value, i) => Math.abs(value - colors[1][i]) <= 2), theme + ': gutter differs from dimmed canvas: ' + JSON.stringify(colors))
    })
  },
  async auditFindsFaults() {
    await withApp({}, async t => {
      await t.page.evaluate(() => {
        const faults = document.createElement('section')
        faults.className = 'g-view'
        faults.innerHTML = '<p>A long dash \u2014 is here.</p><p>This has an exclamation!</p><p>The universe.</p><p>undefined</p><p>This sentence appears twice.</p><p>This sentence appears twice.</p><p class="g-tiny-fault">This is tiny text.</p><button class="g-small-fault">x</button><div class="g-wide-fault">This goes too wide.</div><p class="g-contrast-fault">This text has low contrast.</p>'
        document.querySelector('.g-main').prepend(faults)
        const style = document.createElement('style')
        style.textContent = '.g-tiny-fault{font-size:8px}.g-small-fault{width:12px;height:12px}.g-wide-fault{width:900px}.g-contrast-fault{color:#eee;background:#fff}'
        document.head.append(style)
      })
      let finding = ''
      try { await t.audit('intentional faults') } catch (error) { finding = error.message }
      for (const expected of ['banned words: \u2014', 'banned words: !', 'banned words: universe', 'leaked word: undefined', 'same sentence twice:', 'small text:', 'small target:', 'sideways overflow', 'color-contrast:']) assert.ok(finding.includes(expected), 'Audit missed ' + expected + ': ' + finding)
    })
  },
  async skippedTransition() {
    await withApp({}, async t => {
      await t.page.emulateMedia({ reducedMotion: 'no-preference' })
      await t.page.evaluate(() => {
        document.startViewTransition = update => {
          update()
          return { ready: Promise.reject(new Error('Skipped')), updateCallbackDone: Promise.reject(new Error('Skipped')), finished: Promise.reject(new Error('Skipped')) }
        }
        window.__changed = false
        window.__guruShell.growLeaf(document.querySelector('.g-date'), () => { window.__changed = true })
      })
      await t.page.waitForFunction(() => window.__changed && !document.querySelector('[data-leaf-transition]'))
      await t.page.evaluate(() => new Promise(resolve => setTimeout(resolve, 0)))
      assert.deepEqual(t.errors, [])
    })
  },
  async sheets() {
    await withApp({}, async t => {
      const opener = t.page.getByRole('button', { name: /^Why / }).first()
      await opener.click()
      await dialog(t).waitFor()
      assert.equal(await t.page.locator('.g-shell').getAttribute('inert'), '')
      assert.equal(await t.page.locator('html').getAttribute('data-sheet'), '')
      await t.page.keyboard.press('Tab')
      assert.equal(await t.page.evaluate(() => !document.activeElement.closest('[inert]')), true)
      await t.page.keyboard.press('Shift+Tab')
      assert.equal(await t.page.evaluate(() => !document.activeElement.closest('[inert]')), true)
      await t.page.keyboard.press('Escape')
      await settled(t)
      await opener.evaluate(el => new Promise(ok => { const look = () => document.activeElement === el ? ok() : requestAnimationFrame(look); look() }))
      assert.equal(await t.page.locator('html').getAttribute('data-sheet'), null)
      for (const way of ['cross', 'foot', 'outside', 'back', 'twice', 'drag']) {
        await t.call('openSheet', 'why')
        await dialog(t).waitFor()
        if (way === 'cross') await dialog(t).getByRole('button', { name: 'Close', exact: true }).first().click()
        if (way === 'foot') await dialog(t).getByRole('button', { name: 'Close', exact: true }).last().click()
        if (way === 'outside') await t.page.locator('.g-veil').click({ position: { x: 4, y: 4 } })
        if (way === 'back') await t.page.goBack()
        if (way === 'twice') await t.page.evaluate(() => { window.__guruShell.closeSheet(); window.__guruShell.closeSheet() })
        if (way === 'drag') {
          await still(t)
          // Far enough to close by itself: how fast the sheet is pulled depends on the machine
          const box = await t.page.locator('.g-sheet-h .g-title').boundingBox(), far = await dialog(t).evaluate(el => el.clientHeight / 3 + 40)
          await t.page.mouse.move(box.x + 8, box.y + 12)
          await t.page.mouse.down()
          await t.page.mouse.move(box.x + 8, box.y + 12 + far, { steps: 4 })
          await t.page.mouse.up()
        }
        await settled(t).catch(async error => { throw new Error(way + ': ' + error.message + ' ' + await t.page.locator('.g-sheet').getAttribute('class')) })
        await t.page.waitForFunction(() => location.hash === '#/today')
      }
      await t.call('openSheet', 'why')
      await dialog(t).waitFor()
      await t.page.evaluate(() => { window.__beforeRoute = window.__guruShell.readRoute(); window.__guruShell.openSheet('share', '2027-01-08', { with: 'p1' }) })
      await waitSheet(t, 'share')
      assert.equal(await t.page.evaluate(() => window.__beforeRoute === window.__guruShell.readRoute()), true)
      await t.page.reload()
      await waitSheet(t, 'share')
      assert.equal((await t.call('readSheet')).id, '2027-01-08')
      await t.call('closeSheet'); await settled(t)
    })
    await withApp({ at: '#/today?sheet=prep:m1&title=Hello' }, async t => {
      const length = await t.page.evaluate(() => history.length)
      await dialog(t).waitFor(); await t.call('closeSheet'); await settled(t)
      assert.equal(await t.page.evaluate(() => history.length), length)
      assert.ok(t.page.url().endsWith('#/today'))
    })
  },
  async secondTaps() {
    const middle = async target => { await target.scrollIntoViewIfNeeded(); const box = await target.boundingBox(); return [box.x + box.width / 2, box.y + box.height / 2] }
    /** Two touches in one place, the second when `gone` is through. Says whether it came soon enough to count as a double tap. */
    const twice = async (t, target, gone) => {
      const at = await middle(target)
      await t.page.evaluate(() => { window.__taps = []; if (!window.__tapped) { window.__tapped = true; addEventListener('pointerdown', e => window.__taps.push(e.timeStamp), true) } })
      await t.page.touchscreen.tap(...at); await gone(); await t.page.touchscreen.tap(...at)
      const [first, second] = await t.page.evaluate(() => window.__taps)
      return second - first < 350
    }
    /** A slow machine needs another try, so the check never depends on how fast it is */
    const tries = async once => { for (let i = 0; i < 6; i++) if (await once()) return; throw new Error('No double tap was quick enough on this machine.') }
    const pause = t => t.page.waitForTimeout(500), hash = t => t.page.evaluate(() => location.hash)
    await tries(async () => {
      let quick
      await withApp({}, async t => {
        await t.call('openSheet', 'why'); await dialog(t).waitFor(); await still(t)
        const close = dialog(t).getByRole('button', { name: 'Close', exact: true }).last(), at = await middle(close)
        quick = await twice(t, close, () => settled(t)); await pause(t)
        if (quick) assert.equal(await hash(t), '#/today', 'no tab behind the sheet opens')
        await t.page.touchscreen.tap(...at); await t.page.waitForFunction(() => location.hash !== '#/today')
      })
      return quick
    })
    await tries(async () => {
      let quick
      await withApp({}, async t => {
        quick = await twice(t, t.page.getByRole('button', { name: /^Why / }).first(), () => dialog(t).waitFor()); await pause(t)
        if (quick) assert.equal(await dialog(t).count(), 1, 'a sheet that was opened with a double tap stays open')
      })
      return quick
    })
    await tries(async () => {
      let quick
      await withApp({ beta: { unlocked: true, onboarded: false }, at: '#/welcome/3' }, async t => {
        const step = n => t.page.waitForFunction(n => window.__guruShell.readRoute().step === n && !document.querySelector('.g-loading'), n)
        await step(3)
        quick = await twice(t, t.page.getByRole('button', { name: 'Next', exact: true }), () => step(4)); await pause(t)
        if (quick) assert.equal(await hash(t), '#/welcome/4', 'no step is skipped')
      })
      return quick
    })
    // Arrows are meant to be tapped quickly
    for (const [from, name] of [['#/today', 'The next day'], ['#/plan/week', 'The next week'], ['#/plan/month', 'The next month'], ['#/plan/year', 'The next year']]) await withApp({ at: from }, async t => {
      const arrow = t.page.getByRole('button', { name, exact: true })
      for (let i = 0; i < 3; i++) { const was = await hash(t); await arrow.click(); await t.page.waitForFunction(was => location.hash !== was, was) }
      const to = await hash(t)
      await t.go(from); const at = await middle(arrow)
      for (let i = 0; i < 3; i++) await t.page.touchscreen.tap(...at)
      await t.page.waitForFunction(to => location.hash === to, to).catch(async () => assert.equal(await hash(t), to, name))
    })
    // A mouse says itself that it was a double click
    for (const width of [390, 1280]) await withApp({ width }, async t => {
      await t.page.getByRole('button', { name: /^Why / }).first().dblclick(); await pause(t)
      assert.equal(await dialog(t).count(), 1)
      await dialog(t).getByRole('button', { name: 'Close', exact: true }).last().dblclick(); await settled(t); await pause(t)
      assert.equal(await hash(t), '#/today'); assert.equal(await dialog(t).count(), 0)
    })
  },
  async historyRaces() {
    for (const order of ['go', 'close-go', 'await-go', 'close-open', 'await-open']) await withApp({}, async t => {
      await t.call('goTo', { name: 'plan', span: 'month', at: null })
      await waitRoute(t, 'plan')
      await t.call('openSheet', 'why'); await dialog(t).waitFor()
      if (order.startsWith('await')) {
        await t.call('closeSheet'); await settled(t)
        await t.page.waitForFunction(() => location.hash === '#/plan/month')
        if (order.endsWith('open')) await t.call('openSheet', 'share')
        else await t.call('goTo', { name: 'me' })
      } else await t.page.evaluate(order => {
        const api = window.__guruShell
        if (order !== 'go') api.closeSheet()
        if (order.endsWith('open')) api.openSheet('share')
        else api.goTo({ name: 'me' })
      }, order)
      if (order.endsWith('open')) {
        await waitSheet(t, 'share')
        await t.call('closeSheet'); await settled(t)
        await t.page.waitForFunction(() => location.hash === '#/plan/month')
      } else {
        await waitRoute(t, 'me'); await settled(t)
        await t.page.goBack()
        await t.page.waitForFunction(() => location.hash === '#/plan/month')
        assert.equal(await dialog(t).count(), 0)
      }
    })
  },
  async tabsAndScroll() {
    await withApp({}, async t => {
      await t.page.addStyleTag({ content: '.g-main::after{content:"";display:block;height:2000px}' })
      await t.call('goTo', { name: 'plan', span: 'month', at: '2028-02' }); await waitRoute(t, 'plan')
      await t.page.evaluate(() => scrollTo(0, 620))
      await t.page.getByRole('link', { name: 'People', exact: true }).click()
      await waitRoute(t, 'people')
      await t.page.evaluate(() => scrollTo(0, 350))
      await t.call('goTo', { name: 'people', id: person })
      await t.page.getByRole('button', { name: /^Back to people$/i }).waitFor()
      await t.page.evaluate(() => scrollTo(0, 100))
      await t.page.goBack()
      assert.equal(await t.page.evaluate(() => scrollY), 350)
      await t.page.getByRole('link', { name: 'Plan', exact: true }).click()
      assert.equal((await t.call('readRoute')).at, '2028-02')
      assert.equal(await t.page.evaluate(() => scrollY), 620)
      await t.page.getByRole('link', { name: 'Plan', exact: true }).click()
      assert.equal((await t.call('readRoute')).span, 'week')
      assert.equal(await t.page.evaluate(() => scrollY), 0)
      await t.call('goTo', { name: 'people', id: person }); await waitRoute(t, 'people')
      await t.page.getByRole('button', { name: /^Back to people$/i }).click()
      await t.page.waitForFunction(() => document.activeElement?.classList.contains('g-main'))
    })
    // From 700px the tabs are a rail. It stays where it is while the page scrolls
    for (const width of [768, 1280]) await withApp({ width, height: 700 }, async t => {
      await t.page.addStyleTag({ content: '.g-main::after{content:"";display:block;height:2000px}' })
      await t.page.evaluate(() => scrollTo(0, 900))
      assert.ok(await t.page.evaluate(() => scrollY) > 800)
      assert.equal(await t.page.evaluate(() => Math.round(document.querySelector('.g-tabs').getBoundingClientRect().top)), 0, 'the rail stays, ' + width + ' wide')
    })
  },
  async focusInView() {
    // With the Tab key nothing that has the focus stands behind the tabs of a phone
    await withApp({ height: 640 }, async t => {
      for (const at of ['#/today', '#/plan/week', '#/people', '#/me']) {
        await t.go(at)
        await t.page.evaluate(() => { scrollTo(0, 0); document.querySelector('.g-main').focus({ preventScroll: true }) })
        let inside = 0
        for (let i = 0; i < 45; i++) {
          await t.page.keyboard.press('Tab')
          const on = await t.page.evaluate(() => {
            const el = document.activeElement
            if (!el?.closest('.g-main')) return null
            const box = el.getBoundingClientRect(), tabs = document.querySelector('.g-tabs').getBoundingClientRect()
            return { name: el.getAttribute('aria-label') || el.textContent.trim().slice(0, 60), hidden: box.height < tabs.top && box.bottom > tabs.top + 1 }
          })
          if (!on) break
          inside++
          assert.ok(!on.hidden, `${at}: "${on.name}" has the focus and stands behind the tabs`)
        }
        assert.ok(inside >= 5, `${at}: only ${inside} things got the focus`)
      }
    })
  },
  async clockAndTheme() {
    await withApp({ clock: true, now: '2027-01-07T23:59:20-08:00' }, async t => {
      await t.move('2027-01-08T00:00:00-08:00')
      await leafIs(t, '2027-01-08')
      assert.equal(await t.page.locator('html').getAttribute('data-day'), 'fri')
      await t.move('2027-01-09T08:02:00-08:00', { sleep: true })
      await leafIs(t, '2027-01-09')
      await t.go('#/today/2027-01-07')
      await t.move('2027-01-10T09:00:00-08:00', { sleep: true })
      await leafIs(t, '2027-01-07')
      assert.equal(await t.page.locator('html').getAttribute('data-day'), 'thu')
      for (const theme of ['dark', 'light', 'system']) {
        await t.call('setTheme', theme)
        if (theme === 'system') await t.page.emulateMedia({ colorScheme: 'dark' })
        await t.page.waitForFunction(expected => document.documentElement.dataset.theme === expected, theme === 'system' ? 'dark' : theme)
        assert.equal(await t.page.locator('meta[name="theme-color"]').getAttribute('content'), await t.page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--ink-deep').trim()))
      }
      await t.page.setViewportSize({ width: 1280, height: 900 })
      await t.page.waitForFunction(() => document.querySelector('meta[name="theme-color"]').content === getComputedStyle(document.documentElement).getPropertyValue('--canvas').trim())
      await t.call('goTo', { name: 'me' }); await waitRoute(t, 'me')
      assert.equal(await t.page.locator('html').getAttribute('data-day'), 'sun')
    })
    await withApp({ clock: true, now: '2027-03-14T01:59:30-08:00' }, async t => {
      await t.move('2027-03-14T03:00:00-07:00')
      await leafIs(t, '2027-03-14')
    })
  },
  async calendarChoice() {
    const data = structuredClone(sample); data.settings.calendarApp = 'ask'
    await withApp({ data }, async t => {
      const prepare = () => {
        window.__openedCalendar = []
        window.open = (...args) => { window.__openedCalendar.push({ args, active: navigator.userActivation.isActive }); return null }
      }
      const add = () => window.__guruShell.addTo({ uid: 'test-hour', title: 'An hour to write', start: new Date('2027-01-08T18:00:00Z'), end: new Date('2027-01-08T19:00:00Z') })
      await t.page.evaluate(prepare)
      await t.page.evaluate(add); await dialog(t).waitFor()
      await t.page.goBack(); await settled(t)
      await t.call('openSheet', 'calendar-app'); await dialog(t).waitFor()
      await t.page.getByRole('button', { name: 'Google Calendar', exact: true }).click(); await settled(t)
      assert.equal(await t.page.evaluate(() => window.__openedCalendar.length), 0)
      assert.equal((await t.stored()).settings.calendarApp, 'google')
    })
    await withApp({ data }, async t => {
      await t.page.evaluate(() => {
        window.__openedCalendar = []
        window.open = (...args) => { window.__openedCalendar.push({ args, active: navigator.userActivation.isActive }); return null }
        window.__guruShell.addTo({ uid: 'test-hour', title: 'An hour to write', start: new Date('2027-01-08T18:00:00Z'), end: new Date('2027-01-08T19:00:00Z') })
      })
      await dialog(t).waitFor()
      assert.equal((await t.call('readSheet')).values.add, '1')
      assert.match(await dialog(t).innerText(), /GURU makes a file that your calendar app opens\./)
      await t.page.getByRole('button', { name: 'Google Calendar', exact: true }).click()
      const opened = await t.page.evaluate(() => window.__openedCalendar)
      assert.equal(opened.length, 1); assert.equal(opened[0].active, true)
      assert.ok(opened[0].args[0].startsWith('https://calendar.google.com/'))
      await t.page.getByText('Google Calendar is open. Save the event there. Google reminds you the way you set it there.').waitFor()
    })
  },
  async keyboard() {
    await withApp({}, async t => {
      await t.page.evaluate(() => {
        Object.defineProperty(visualViewport, 'height', { configurable: true, get: () => 534 })
        Object.defineProperty(visualViewport, 'offsetTop', { configurable: true, get: () => 0 })
        visualViewport.dispatchEvent(new Event('resize'))
      })
      assert.equal(await t.page.locator('html').getAttribute('data-kb'), '')
      assert.equal(await t.page.locator('.g-tabs').isVisible(), false)
      assert.equal(await t.page.evaluate(() => document.documentElement.style.getPropertyValue('--kb')), '310px')
      await t.call('openSheet', 'why'); await dialog(t).waitFor()
      await dialog(t).evaluate(async el => { await Promise.all(el.getAnimations().map(a => a.finished.catch(() => {}))) })
      const box = await dialog(t).boundingBox()
      assert.ok(box.y + box.height <= 535)
      await t.audit('keyboard-sheet')
      await t.page.evaluate(() => {
        Object.defineProperty(visualViewport, 'scale', { configurable: true, get: () => 2 })
        Object.defineProperty(visualViewport, 'height', { configurable: true, get: () => 422 })
        visualViewport.dispatchEvent(new Event('resize'))
      })
      assert.equal(await t.page.locator('html').getAttribute('data-kb'), null)
    })
  },
  async offline() {
    await withApp({ offline: true }, async t => {
      await t.page.reload()
      await t.page.getByRole('heading', { name: 'Today', exact: true }).waitFor()
      await t.page.getByRole('link', { name: 'Plan', exact: true }).click()
      await t.page.getByRole('heading', { name: 'Plan', exact: true }).waitFor()
      assert.equal((await t.stored()).profile.name, sample.profile.name)
    })
  },
  async preloadFailure() {
    const file = '**/WhySheet-*.js'
    await withApp({ block: file }, async t => {
      await t.blocked
      await t.page.evaluate(async () => { await window.__guruShell.preloadSheet('why').catch(() => {}) })
      assert.equal(await t.page.getByRole('heading', { name: 'Today', exact: true }).count(), 1)
      assert.equal(await t.page.getByText('Reload to continue', { exact: true }).count(), 0)
      await t.call('openSheet', 'why')
      await t.page.getByRole('dialog', { name: 'Reload to continue' }).waitFor()
      await t.page.getByText('A part of GURU did not load. What you saved is still here.').waitFor()
      assert.equal(await t.page.getByRole('button', { name: 'Reload', exact: true }).count(), 1)
      assert.equal(await t.page.locator('.g-main h1').textContent(), 'Today')
      await t.context.unroute(file)
      await t.page.reload()
      await waitSheet(t, 'why')
      assert.equal(await t.page.getByText('Reload to continue', { exact: true }).count(), 0)
    })
    await withApp({ broken: file }, async t => {
      await t.call('openSheet', 'why')
      await t.page.getByRole('dialog', { name: 'Something broke here.' }).waitFor()
      for (let i=t.errors.length-1;i>=0;i--) if (/^(?:script: A test page failed$|console: Error: A test page failed(?:\n|$))/.test(t.errors[i])) t.errors.splice(i,1)
      assert.equal(await t.page.getByText('Reload to continue', { exact: true }).count(), 0)
      assert.equal(await t.page.getByRole('button', { name: 'Close', exact: true }).count(), 2)
    })
  },

}
for (const width of [320, 390, 768, 1280]) for (const theme of ['light', 'dark']) checks[`audit-${width}-${theme}`] = async () => {
  await withApp({ width, theme }, async t => {
    for (const at of routes) {
      await t.go(at); await t.audit(at); await t.shot(`${width}-${theme}-${at.replace(/\W/g, '-')}`)
    }
    await t.go('#/today')
    for (const name of names) {
      await t.go('#/today?sheet=' + name); await dialog(t).waitFor()
      await t.audit('sheet-' + name)
      await t.call('closeSheet'); await settled(t)
    }
  })
}
for (const width of [320, 390, 768, 1280]) for (const theme of ['light', 'dark']) checks[`entry-audit-${width}-${theme}`] = async () => {
  for (const options of [{ data: null }, { data: null, ios: 'ipad', invite: 'LOTUS-7' }, { data: '{"version":2,"profile":' }, { data: '{"version":99}' }]) {
    await withApp({ width, theme, ...options }, async t => { await t.audit('entry'); await t.shot(`${width}-${theme}-entry-${options.ios ?? (options.data === null ? 'gate' : options.data.includes('99') ? 'newer' : 'unread')}`) })
  }
}
