import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { open } from './harness.mjs'
const sample = () =>
  JSON.parse(
    readFileSync(
      new URL('../../docs/leaf/prototype/user.json', import.meta.url),
      'utf8',
    ),
  )
const click = (p, name) => p.getByRole('button', { name, exact: true }).click()
const tab = (p, name) => p.getByRole('tab', { name, exact: true }).click()
const visible = async (p, selector) => {
  await p.locator(selector).first().waitFor()
}
async function ready(p, span) {
  await visible(
    p,
    span === 'year'
      ? '.g-year:not([aria-busy="true"])'
      : span === 'life'
        ? '.g-life'
        : span === 'month'
          ? '.g-month'
          : '.g-week',
  )
}
const url = async (p) => p.evaluate(() => location.hash)
export const checks = {
  async calendar() {
    const t = await open({ at: '#/today' }),
      p = t.page
    try {
      await p.getByRole('link', { name: 'Plan', exact: true }).click()
      await ready(p, 'week')
      const heading = await p.locator('h1').evaluate((el) => {
        el.dataset.same = 'yes'
        return el.textContent
      })
      assert.equal(heading, 'Plan')
      await click(p, 'The next week')
      await ready(p, 'week')
      assert.match(await url(p), /plan\/week\/2027-01-10/)
      await tab(p, 'Month')
      await ready(p, 'month')
      assert.equal(await url(p), '#/plan/month')
      await tab(p, 'Year')
      await ready(p, 'year')
      await click(p, 'The next year')
      await ready(p, 'year')
      assert.match(await url(p), /2028$/)
      assert.equal(await p.getByText('Running now', { exact: true }).count(), 0)
      await tab(p, 'Month')
      await ready(p, 'month')
      assert.match(await url(p), /month\/2028-01$/)
      await tab(p, 'Life')
      await ready(p, 'life')
      await tab(p, 'Week')
      await ready(p, 'week')
      assert.equal(await url(p), '#/plan/week')
      assert.equal(await p.locator('h1').getAttribute('data-same'), 'yes')
      await click(p, 'The week before')
      await click(p, 'This week')
      assert.equal(await url(p), '#/plan/week')
      await p.locator('.g-wd').filter({ hasText: 'Today' }).click()
      assert.equal(await url(p), '#/today')
      await p.goBack()
      await ready(p, 'week')
      await tab(p, 'Month')
      await ready(p, 'month')
      const chosen = p.getByRole('gridcell', { selected: true })
      await chosen.focus()
      await p.keyboard.press('ArrowRight')
      assert.match(
        await p
          .getByRole('gridcell', { selected: true })
          .getAttribute('data-date'),
        /2027-01-08/,
      )
      await p.keyboard.press('Home')
      assert.equal(
        await p
          .getByRole('gridcell', { selected: true })
          .getAttribute('data-date'),
        '2027-01-03',
      )
      await p.keyboard.press('End')
      assert.equal(
        await p
          .getByRole('gridcell', { selected: true })
          .getAttribute('data-date'),
        '2027-01-09',
      )
      await p.keyboard.press('PageDown')
      await ready(p, 'month')
      assert.equal(
        await p
          .getByRole('gridcell', { selected: true })
          .getAttribute('data-date'),
        '2027-02-09',
      )
      await p.keyboard.press('Enter')
      assert.equal(await url(p), '#/today/2027-02-09')
      await p.goBack()
      await ready(p, 'month')
      assert.equal(
        await p
          .getByRole('gridcell', { selected: true })
          .getAttribute('data-date'),
        '2027-02-09',
      )
      await click(p, 'Open the day')
      assert.equal(await url(p), '#/today/2027-02-09')
      await p.goBack()
      await ready(p, 'month')
      await tab(p, 'Year')
      await ready(p, 'year')
      const slider = p.getByRole('slider')
      await slider.focus()
      await p.keyboard.press('Home')
      await p.keyboard.press('ArrowRight')
      assert.match(
        await slider.getAttribute('aria-valuetext'),
        /Week of January 8. (Slow|Steady|Strong)/,
      )
      await p.keyboard.press('Enter')
      await ready(p, 'week')
      assert.equal(await url(p), '#/plan/week/2027-01-10')
      await p.goBack()
      assert.equal(await url(p), '#/today')
      assert.deepEqual(t.errors, [])
    } finally {
      await t.close()
    }
  },
  async weekInProgress() {
    const t = await open({
        at: '#/plan/week',
        now: '2027-01-03T14:00:00-08:00',
        width: 320,
      }),
      p = t.page
    try {
      for (const [date, past] of [
        ['2027-01-03', 0],
        ['2027-01-06', 3],
        ['2027-01-09', 6],
      ]) {
        await t.move(`${date}T14:00:00-08:00`, { sleep: true })
        await ready(p, 'week')
        assert.equal(await p.locator('.g-was a').count(), past)
        assert.equal(await p.locator('.g-week .g-wd').count(), 7 - past)
        assert.equal(
          await p.locator('.g-week .g-wd').first().getAttribute('aria-current'),
          'date',
        )
        await t.audit(`begun-week-${past}`)
      }
      await p.locator('.g-was a').first().click()
      assert.equal(await url(p), '#/today/2027-01-03')
      await p.goBack()
      await ready(p, 'week')
      await click(p, 'See next week')
      await ready(p, 'week')
      assert.equal(await url(p), '#/plan/week/2027-01-10')
      assert.equal(await p.locator('.g-was').count(), 0)
      assert.equal(await p.locator('.g-week .g-wd').count(), 7)
      await click(p, 'This week')
      await ready(p, 'week')
      assert.equal(await p.locator('.g-was a').count(), 6)
      await click(p, 'The week before')
      await ready(p, 'week')
      assert.equal(await p.locator('.g-was').count(), 0)
      assert.equal(await p.locator('.g-week .g-wd').count(), 7)
    } finally {
      await t.close()
    }
  },
  async yearAndPastGoals() {
    const data = sample()
    for (const g of data.goals.filter((g) => g.horizon === 'week')) {
      g.status = 'done'
      g.doneAt = '2026-12-30T20:00:00.000Z'
    }
    const t = await open({ data, at: '#/plan/week', width: 320 }),
      p = t.page
    try {
      await ready(p, 'week')
      await p
        .getByText('One thing you want to make time for.', { exact: true })
        .waitFor()
      await p
        .getByRole('button', { name: 'Add a goal', exact: true })
        .filter({ hasText: 'Add a goal' })
        .click()
      await visible(p, '.g-sheet')
      await t.call('closeSheet')
      await p.locator('.g-sheet').waitFor({ state: 'detached' })
      await p
        .locator('summary')
        .filter({ hasText: /^Done$/ })
        .click()
      assert.equal(await p.locator('.g-more .g-goal').count(), 2)
      await tab(p, 'Year')
      await ready(p, 'year')
      const slider = p.getByRole('slider'),
        box = await slider.boundingBox()
      await p.touchscreen.tap(
        box.x + ((8 * 7 + 3.5) / 365) * box.width,
        box.y + 70,
      )
      assert.match(
        await slider.getAttribute('aria-valuetext'),
        /Week of February 26/,
      )
      const height = (await p.locator('.g-legend-y').boundingBox()).height
      await p.touchscreen.tap(
        box.x + ((9 * 7 + 3.5) / 365) * box.width,
        box.y + 70,
      )
      assert.equal(await url(p), '#/plan/week/2027-02-28')
      await ready(p, 'week')
      await tab(p, 'Year')
      await ready(p, 'year')
      const before = (await p.locator('.g-legend-y').boundingBox()).height
      await slider.focus()
      await p.keyboard.press('Home')
      await p.keyboard.press('ArrowRight')
      assert.equal(
        (await p.locator('.g-legend-y').boundingBox()).height,
        before,
      )
      assert.equal(height, before)
      await t.audit('selected-year')
      await click(p, 'Open the week')
      await ready(p, 'week')
      assert.equal(await url(p), '#/plan/week/2027-01-10')
    } finally {
      await t.close()
    }
  },
  async datesAndGoals() {
    const t = await open({ at: '#/plan/month' }),
      p = t.page
    try {
      await ready(p, 'month')
      await click(p, 'Add a date')
      await visible(p, '.g-sheet')
      await click(p, 'Save')
      assert.equal(
        await p
          .getByLabel('What is it?', { exact: true })
          .getAttribute('aria-invalid'),
        'true',
      )
      await p
        .getByLabel('What is it?', { exact: true })
        .fill('Memorial day for our family')
      await tab(p, 'Vietnamese lunar')
      await p.locator('.g-plan-check label').click()
      assert.equal(
        await p
          .getByRole('checkbox', { name: 'It was a leap month (tháng nhuận)' })
          .getAttribute('aria-checked'),
        'true',
      )
      await p.locator('.g-plan-check label').click()
      await p.getByLabel('Day', { exact: true }).fill('10')
      await p.getByLabel('Lunar month', { exact: true }).selectOption('12')
      await visible(p, '.g-note')
      assert.match(
        await p.locator('.g-note').last().innerText(),
        /January 17, 2027/,
      )
      await click(p, 'Save')
      await p.locator('.g-sheet').waitFor({ state: 'detached' })
      assert.ok(
        (await t.stored()).dates.some(
          (d) => d.title === 'Memorial day for our family',
        ),
      )
      await p.getByRole('gridcell').filter({ hasText: /^17/ }).click()
      assert.match(
        await p.locator('.g-pick').innerText(),
        /Memorial day for our family/,
      )
      await t.call('openSheet', 'dates')
      await visible(p, '.g-sheet')
      await p
        .getByRole('button', { name: /Memorial day for our family/ })
        .click()
      await p.getByLabel('What is it?', { exact: true }).fill('A family day')
      await click(p, 'Save')
      await p.locator('.g-sheet').waitFor({ state: 'detached' })
      const stored = await t.stored(),
        date = stored.dates.find((d) => d.title === 'A family day')
      assert.ok(date)
      await t.call('openSheet', 'date', date.id)
      await click(p, 'Delete')
      await p.locator('.g-sheet').waitFor({ state: 'detached' })
      await click(p, 'Undo')
      assert.ok((await t.stored()).dates.some((d) => d.id === date.id))
      await t.call('openSheet', 'goal', null, { for: 'week' })
      await p
        .getByLabel('What do you want?', { exact: true })
        .fill('The third weekly goal')
      await click(p, 'Add goal')
      await p.locator('.g-sheet').waitFor({ state: 'detached' })
      await t.call('openSheet', 'goal', null, { for: 'week' })
      await p
        .getByLabel('What do you want?', { exact: true })
        .fill('A fourth weekly goal')
      await click(p, 'Add goal')
      assert.match(
        await p
          .getByRole('group', { name: 'By when?', exact: true })
          .innerText(),
        /three goals/,
      )
      await click(p, 'This month')
      await click(p, 'Add goal')
      await p.locator('.g-sheet').waitFor({ state: 'detached' })
      await tab(p, 'Week')
      await ready(p, 'week')
      const habit = p.getByRole('checkbox', {
        name: 'Walk after lunch',
        exact: true,
      })
      await habit.click()
      assert.equal(await habit.getAttribute('aria-checked'), 'true')
      assert.ok(
        (await t.stored()).goals
          .find((g) => g.id === 'walk')
          .ticks.includes('2027-01-07'),
      )
      await habit.click()
      assert.equal(await habit.getAttribute('aria-checked'), 'false')
      await p.getByText('Not counted for today.', { exact: true }).waitFor()
      await t.call('openSheet', 'goal', 'missing')
      await visible(p, '.g-sheet')
      assert.match(await p.locator('.g-sheet').innerText(), /no longer here/)
      assert.deepEqual(t.errors, [])
    } finally {
      await t.close()
    }
  },
  async findReviewChapter() {
    const t = await open({
        at: '#/plan/week',
        now: '2027-01-10T19:00:00-08:00',
      }),
      p = t.page
    try {
      await ready(p, 'week')
      await click(p, 'Answer now')
      // The cursor is in the empty field before the tap is over: a frame later the next words land in the wrong one.
      assert.equal(
        await p
          .getByRole('button', { name: 'Save', exact: true })
          .evaluate((b) => {
            b.click()
            return document.activeElement?.getAttribute('aria-invalid')
          }),
        'true',
      )
      await p
        .getByLabel('One thing for next week', { exact: true })
        .fill('Ask for a clear answer')
      await p
        .getByLabel('One thing for next week', { exact: true })
        .press('Enter')
      await p.locator('.g-sheet').waitFor({ state: 'detached' })
      assert.equal(
        (await t.stored()).goals.filter(
          (g) => g.title === 'Ask for a clear answer',
        ).length,
        1,
      )
      await t.call('openSheet', 'review')
      await p.getByLabel('What went well?', { exact: true }).fill('I asked')
      await click(p, 'Save')
      await p.locator('.g-sheet').waitFor({ state: 'detached' })
      assert.equal(
        (await t.stored()).goals.filter(
          (g) => g.title === 'Ask for a clear answer',
        ).length,
        1,
      )
      await click(p, 'Find a day')
      await visible(p, '.g-pickrow')
      await p.locator('[data-person="dana"]').click()
      await p.locator('.g-pickrow-choice').nth(1).click()
      await click(p, 'Plan it')
      await visible(p, '.g-sheet')
      const q = new URLSearchParams((await url(p)).split('?')[1])
      assert.equal(q.get('sheet'), 'meeting')
      assert.equal(q.get('with'), 'dana')
      assert.equal(q.get('title'), 'Talk with Dana')
      assert.ok(Number(q.get('minutes')) <= 60)
      assert.ok(Number.isFinite(Date.parse(q.get('at'))))
      await t.call('closeSheet')
      await p.locator('.g-sheet').waitFor({ state: 'detached' })
      await tab(p, 'Life')
      await ready(p, 'life')
      await click(p, 'Write an answer')
      await p.locator('.g-sheet textarea').fill('I will choose my own work.')
      await click(p, 'Save')
      await p.locator('.g-sheet').waitFor({ state: 'detached' })
      await p.reload()
      await ready(p, 'life')
      assert.match(
        await p.locator('.g-life').innerText(),
        /I will choose my own work/,
      )
      assert.deepEqual(t.errors, [])
    } finally {
      await t.close()
    }
  },
  async audits() {
    for (const width of [320, 390, 768, 1280])
      for (const theme of ['light', 'dark']) {
        const t = await open({ width, theme, at: '#/plan/week' }),
          p = t.page
        try {
          for (const span of ['week', 'month', 'year', 'life']) {
            await t.go('#/plan/' + span)
            await ready(p, span)
            await t.audit(`${span}-${theme}-${width}`)
            if (span === 'month' && width !== 320)
              assert.equal(
                Math.round((await p.locator('.g-pick').boundingBox()).height),
                width === 390 ? 305 : 258,
              )
            if (span !== 'life') {
              await click(p, `The next ${span}`)
              await ready(p, span)
              await t.audit(`${span}-away-${theme}-${width}`)
            }
          }
          for (const sheet of [
            'find-day',
            'date',
            'dates',
            'goal',
            'review',
            'chapter',
          ]) {
            await t.go('#/plan/week?sheet=' + sheet)
            await visible(p, '.g-sheet')
            await t.audit(`${sheet}-${theme}-${width}`)
          }
        } finally {
          await t.close()
        }
      }
  },
  async emptyAndCrowded() {
    const empty = sample()
    delete empty.profile.birth
    empty.people = []
    empty.meetings = []
    empty.goals = []
    empty.dates = []
    empty.reviews = []
    const t = await open({ data: empty, width: 320, at: '#/plan/week' }),
      p = t.page
    try {
      for (const span of ['week', 'month', 'year', 'life']) {
        await t.go('#/plan/' + span)
        await p
          .getByRole('button', { name: 'Add your birthday', exact: true })
          .waitFor()
        await t.audit('no-birthday-' + span)
      }
      for (const sheet of [
        'find-day',
        'date',
        'dates',
        'goal',
        'review',
        'chapter',
      ]) {
        await t.go('#/plan/week?sheet=' + sheet)
        await visible(p, '.g-sheet')
        await t.audit('empty-' + sheet)
      }
      await t.go('#/plan/week?sheet=goal&for=week')
      await p
        .getByLabel('What do you want?', { exact: true })
        .fill('Walk by the river')
      await click(p, 'Add goal')
      await p.locator('.g-sheet').waitFor({ state: 'detached' })
      await p
        .getByRole('checkbox', { name: 'Walk by the river', exact: true })
        .click()
      assert.equal((await t.stored()).goals[0].status, 'done')
      await t.call('openSheet', 'date')
      await p
        .getByLabel('What is it?', { exact: true })
        .fill('A family memorial')
      await p.getByLabel('Month', { exact: true }).selectOption('2')
      await p.getByLabel('Day', { exact: true }).fill('30')
      await click(p, 'Save')
      assert.match(
        await p.locator('.g-sheet').innerText(),
        /February has at most 29 days/,
      )
      await p.getByLabel('Day', { exact: true }).fill('28')
      await click(p, 'Save')
      await p.locator('.g-sheet').waitFor({ state: 'detached' })
      assert.equal((await t.stored()).dates[0].day, 28)
      await t.call('openSheet', 'review')
      await p
        .getByLabel('One thing for next week', { exact: true })
        .fill('One small plan')
      await click(p, 'Save')
      await p.locator('.g-sheet').waitFor({ state: 'detached' })
      assert.ok(
        (await t.stored()).goals.some((g) => g.title === 'One small plan'),
      )
    } finally {
      await t.close()
    }
    const crowd = sample()
    crowd.people = Array.from({ length: 30 }, (_, i) => ({
      ...crowd.people[0],
      id: 'p' + i,
      name: 'Nguyễn Thị Minh ' + i,
    }))
    crowd.meetings = Array.from({ length: 12 }, (_, i) => ({
      id: 'm' + i,
      title: i ? 'Hẹn gặp Nguyễn Thị Minh ' + i : 'A'.repeat(90),
      start: `2027-01-07T${String(i + 8).padStart(2, '0')}:00:00-08:00`,
      minutes: 30,
      attendeeIds: ['p0'],
    }))
    const c = await open({ data: crowd, width: 320, at: '#/plan/week' })
    try {
      await ready(c.page, 'week')
      await c.audit('crowded-week')
      await c.go('#/plan/month')
      await ready(c.page, 'month')
      await c.audit('crowded-month')
    } finally {
      await c.close()
    }
  },
  async navigationBudget() {
    const t = await open({ at: '#/plan/week' }),
      p = t.page
    try {
      await ready(p, 'week')
      const cdp = await p.context().newCDPSession(p)
      await cdp.send('Performance.enable')
      const duration = async () =>
        (await cdp.send('Performance.getMetrics')).metrics.find(
          (m) => m.name === 'ScriptDuration',
        ).value
      const measured = {}
      for (const span of ['week', 'month']) {
        await tab(p, span[0].toUpperCase() + span.slice(1))
        await ready(p, span)
        const before = await duration()
        await click(p, `The next ${span}`)
        await ready(p, span)
        measured[span] = ((await duration()) - before) * 1000
      }
      console.log(
        'Plan navigation script ms (local goal 50ms):',
        JSON.stringify(measured),
      )
      for (const [span, ms] of Object.entries(measured))
        assert.ok(ms < 500, `${span} step: ${ms.toFixed(1)} ms`)
    } finally {
      await t.close()
    }
  },
}
