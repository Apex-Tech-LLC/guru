import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { open } from './harness.mjs'
const sample = () => JSON.parse(readFileSync(new URL('../../docs/leaf/prototype/user.json', import.meta.url), 'utf8'))
const placeFacts = [
  { name: 'City readings', sentence: 'You come across as steady and practical.', reason: 'The birth city and current city both have an Earth Rising; each city keeps its own fact.' },
  { name: 'City readings', sentence: 'Work rewards ideas, writing and knowing people.', reason: 'The tried city and current city both have an Air Midheaven; each city keeps its own fact.' },
]
const labels = ['Western', 'Tử Vi', 'BaZi', 'Places']
const ready = p => p.locator('.g-chart').waitFor()
const tab = (p, name) => p.getByRole('tab', { name, exact: true }).click()
const hash = p => p.evaluate(() => location.hash)
const content = p => p.locator('.g-sheet')
async function wheelFits(p) {
  const issues = await p.locator('.g-wheel').evaluate(svg => {
    const bad = []
    for (const label of svg.querySelectorAll('textPath')) {
      const arc = svg.querySelector(`[id="${label.getAttribute('href').slice(1)}"]`)
      if (label.getComputedTextLength() > arc.getTotalLength()) bad.push(label.textContent + ' exceeds its arc')
    }
    const scale = svg.getBoundingClientRect().width / svg.viewBox.baseVal.width
    for (const label of svg.querySelectorAll('text')) if (parseFloat(getComputedStyle(label).fontSize) * scale < 11.99) bad.push(label.textContent + ' smaller than 12px: ' + JSON.stringify({ scale, width: svg.getBoundingClientRect().width, view: svg.viewBox.baseVal.width, size: getComputedStyle(label).fontSize, frame: svg.parentElement.getBoundingClientRect().width }))
    return bad
  })
  assert.deepEqual(issues, [])
}
export const checks = {
  async chartTabsAndKeyboard() {
    const t = await open({ at: '#/today?sheet=chart&tab=wrong', width: 320 }), p = t.page
    try {
      await ready(p)
      assert.equal(await p.getByRole('tab', { selected: true }).innerText(), 'Western')
      await content(p).getByText('Three you share with people your age', { exact: true }).click()
      assert.equal(await p.locator('.g-more .g-trait').count(), 3)
      await content(p).getByText('Three you share with people your age', { exact: true }).click()
      const address = await hash(p), length = await p.evaluate(() => history.length)
      await p.getByRole('tab', { name: 'Western', exact: true }).focus()
      await p.keyboard.press('ArrowRight')
      assert.equal(await p.getByRole('tab', { selected: true }).innerText(), 'Tử Vi')
      const squares = p.locator('.g-pal'), titles = await squares.evaluateAll(nodes => nodes.map(b => b.querySelector('b').textContent))
      assert.deepEqual(titles, ['You', 'Parents', 'Inner peace', 'Home', 'Career', 'Friends', 'Travel', 'Health', 'Money', 'Children', 'Partner', 'Siblings'])
      for (const name of ['Money: Tử Vi, Phá Quân', 'Travel: no main star']) {
        const square = p.getByRole('button', { name, exact: true }), id = await square.getAttribute('aria-controls')
        await square.click()
        assert.equal(await p.locator(`[id="${id}"]`).evaluate(e => e.matches(':focus')), true)
        const row = await p.locator(`[id="${id}"]`).boundingBox(), body = await p.locator('.g-sheet-b').boundingBox()
        assert.ok(row.y >= body.y && row.y < body.y + body.height)
      }
      await p.getByRole('tab', { name: 'Tử Vi', exact: true }).focus()
      await p.keyboard.press('ArrowRight')
      assert.equal(await p.getByRole('tab', { selected: true }).innerText(), 'BaZi')
      assert.equal(await p.locator('.g-sheet-b').evaluate(e => e.scrollTop), 0)
      const zero = p.locator('.g-units li').filter({ hasText: 'Water' })
      assert.equal(await zero.locator('b').innerText(), '0')
      assert.equal(await zero.locator('.g-unit-b i').count(), 0)
      await p.keyboard.press('End')
      const field = p.getByRole('combobox', { name: 'City', exact: true })
      await p.keyboard.press('Tab')
      assert.equal(await field.evaluate(e => e.matches(':focus')), true)
      await field.fill('Lisbon')
      await p.keyboard.press('Enter')
      await p.locator('.g-place').waitFor()
      assert.equal(await p.locator('.g-chart .g-trait .g-strong').first().innerText(), 'Lisbon')
      await p.getByRole('tab', { name: 'Places', exact: true }).focus()
      await p.keyboard.press('Home')
      await wheelFits(p)
      await p.keyboard.press('End')
      assert.equal(await p.locator('.g-chart .g-trait .g-strong').first().innerText(), 'Lisbon')
      const saved = JSON.stringify(await t.stored())
      assert.ok(!saved.includes('Lisbon'))
      await p.getByRole('button', { name: 'Change the city', exact: true }).click()
      await field.waitFor()
      assert.equal(await p.locator('.g-chart .g-trait .g-strong').count(), 2)
      assert.equal(await hash(p), address)
      assert.equal(await p.evaluate(() => history.length), length)
      await p.keyboard.press('Escape')
      await p.getByRole('dialog').waitFor({ state: 'detached' })
      await t.call('openSheet', 'chart', 'gone', { tab: 'bazi' })
      await ready(p)
      assert.equal(await p.getByRole('tab', { selected: true }).innerText(), 'BaZi')
      assert.deepEqual(t.errors, [])
    } finally { await t.close() }
  },
  async chartBirthStates() {
    for (const variant of ['none', 'sample', 'no-time', 'no-city', 'no-time-city']) {
      const data = sample()
      if (variant === 'none') delete data.profile.birth
      if (variant === 'sample') data.profile.sampleBirth = true
      if (variant === 'no-time' || variant === 'no-time-city') { delete data.profile.birth.time; data.profile.birth.timeTier = 'not_public' }
      if (variant === 'no-city' || variant === 'no-time-city') delete data.profile.birth.place
      const t = await open({ data, at: '#/today?sheet=chart', width: 390 }), p = t.page
      try {
        await ready(p)
        for (const label of labels) {
          await tab(p, label)
          if (variant === 'none') await content(p).getByText('Your chart begins with your birthday.', { exact: true }).waitFor()
          if (variant === 'sample') await content(p).getByText('This is the chart of a made-up person.', { exact: true }).waitFor()
          if (variant === 'no-time' || variant === 'no-time-city') {
            assert.equal(await p.locator('.g-w-house,.g-w-n').count(), 0)
            assert.equal(await content(p).getByText('Rising', { exact: true }).count(), 0)
            if (label === 'Western') {
              await wheelFits(p)
              assert.ok(!(await content(p).innerText()).includes('house:'))
            }
            if (label === 'Tử Vi') await content(p).getByText('Tử Vi needs the hour you were born.', { exact: true }).waitFor()
            if (label === 'BaZi') assert.equal(await p.locator('.g-pillar').count(), 3)
            if (label === 'Places') await content(p).getByText('Reading another city needs the hour you were born.', { exact: true }).waitFor()
          }
          if (variant === 'no-city' && label === 'Places') await content(p).getByText('Reading another city needs the city you were born in.', { exact: true }).waitFor()
          await t.audit(`chart-state-${variant}-${label}`, label === 'Places' ? placeFacts : [])
        }
        if (variant === 'none' || variant === 'sample') {
          await content(p).getByRole(variant === 'none' ? 'button' : 'link', { name: variant === 'none' ? 'Add your birthday' : 'Use my birthday', exact: true }).click()
          assert.equal(await hash(p), '#/welcome/1')
        } else if (variant === 'no-city') {
          await content(p).getByRole('button', { name: 'Add the city', exact: true }).click()
          assert.equal(await hash(p), '#/welcome/2?edit')
        } else {
          await content(p).getByRole('button', { name: 'Find my time', exact: true }).click()
          assert.equal(await hash(p), variant === 'no-time' ? '#/welcome/find?edit' : '#/welcome/2?edit')
        }
        assert.deepEqual(t.errors, [])
      } finally { await t.close() }
    }
  },
  async chartAudits() {
    for (const width of [320, 390, 768, 1280]) for (const theme of ['light', 'dark']) {
      const t = await open({ width, theme, at: '#/today?sheet=chart' }), p = t.page
      try {
        await ready(p)
        for (const label of labels) {
          await tab(p, label)
          if (label === 'Western') await wheelFits(p)
          assert.equal(await p.locator('.g-sheet-b').evaluate(e => e.scrollWidth <= e.clientWidth), true)
          await t.audit(`chart-${label}-${width}-${theme}`, label === 'Places' ? placeFacts : [])
        }
      } finally { await t.close() }
    }
  },
  async chartCrowdedAndEmpty() {
    const data = sample()
    data.profile.name = 'Nguyễn Thị Minh ' + 'A'.repeat(90)
    data.people = Array.from({ length: 30 }, (_, i) => ({ ...data.people[0], id: 'p' + i, name: 'Nguyễn Thị Minh ' + i }))
    data.meetings = Array.from({ length: 12 }, (_, i) => ({ ...data.meetings[0], id: 'm' + i, title: i ? 'Hẹn gặp Nguyễn Thị Minh ' + i : 'A'.repeat(90) }))
    const t = await open({ data, width: 320, at: '#/today?sheet=chart&tab=places' }), p = t.page
    try {
      await ready(p)
      await p.getByRole('combobox', { name: 'City', exact: true }).fill('Unlisted test city')
      await p.getByRole('button', { name: 'Type in its position', exact: true }).click()
      const name = 'Thành phố ' + 'A'.repeat(90)
      await content(p).getByLabel('Name', { exact: true }).fill(name)
      await content(p).getByLabel('Latitude', { exact: true }).fill('38.72')
      await content(p).getByLabel('Longitude', { exact: true }).fill('-9.14')
      await content(p).getByRole('button', { name: 'Use this place', exact: true }).click()
      assert.equal(await p.locator('.g-chart .g-trait .g-strong').first().innerText(), name)
      await t.audit('crowded-chart-city', placeFacts)
      assert.ok(!JSON.stringify(await t.stored()).includes(name))
    } finally { await t.close() }
    const empty = sample()
    delete empty.profile.birth
    empty.people = []; empty.meetings = []; empty.goals = []; empty.dates = []
    const e = await open({ data: empty, width: 320, at: '#/today?sheet=chart' })
    try {
      await ready(e.page)
      for (const label of labels) { await tab(e.page, label); await e.audit('empty-chart-' + label) }
    } finally { await e.close() }
  },
  async chartWheelWidthsAndText() {
    for (const width of [312, 360, 768]) {
      const t = await open({ width, at: '#/today?sheet=chart', scrollbars: true }), p = t.page
      try {
        await ready(p)
        await p.evaluate(() => document.fonts.ready)
        assert.equal(await p.locator('.g-wheel').getAttribute('width'), String(width === 312 ? 280 : width === 360 ? 320 : 448))
        await wheelFits(p)
        const before = await p.locator('.g-wheel').getAttribute('width')
        await p.locator('.g-sheet-b').evaluate(el => { el.scrollTop = el.scrollHeight })
        assert.equal(await p.locator('.g-wheel').getAttribute('width'), before)
      } finally { await t.close() }
    }
    const t = await open({ width: 390, at: '#/today?sheet=chart' }), p = t.page
    try {
      await ready(p)
      await p.evaluate(() => { document.documentElement.style.fontSize = '200%' })
      for (const label of labels) {
        await tab(p, label)
        if (label === 'Western') await wheelFits(p)
        if (label === 'Tử Vi') {
          assert.equal(await p.locator('.g-palaces').evaluate(e => getComputedStyle(e).display), 'flex')
          assert.ok((await p.locator('.g-pal-mid').boundingBox()).y < (await p.locator('.g-pal-slot').first().boundingBox()).y)
        }
        if (label === 'BaZi') assert.equal(await p.locator('.g-pillars').evaluate(e => getComputedStyle(e).gridTemplateColumns.split(' ').length), 2)
        await t.audit('large-text-' + label, label === 'Places' ? placeFacts : [])
      }
    } finally { await t.close() }
  },
}
