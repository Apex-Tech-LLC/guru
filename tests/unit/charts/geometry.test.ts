import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { describe, expect, it } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import Wheel from '../../../src/screens/charts/Wheel'
import { SAMPLE_BIRTH } from '../../../src/engine/sample'
import { westernView, type WesternView } from '../../../src/reading/charts'
import { wheelGeometry, ZODIAC } from '../../../src/screens/charts/geometry'
import { sampleData } from '../reading/check'

const wrap = (a: number) => (a % 360 + 360) % 360
function check(view: WesternView, width: number) {
  const g = wheelGeometry(view, width), ps = g.planets
  expect(ps.map(p => p.id)).toEqual(view.points.filter(p => !['Ascendant', 'Midheaven'].includes(p.id)).sort((a, b) => a.lon - b.lon).map(p => p.id))
  for (let i = 0; i < ps.length; i++) {
    const p = ps[i], d = Math.hypot(p.x - g.center, p.y - g.center)
    expect(d + p.radius).toBeLessThan(g.rings.signs)
    expect(d - p.radius).toBeGreaterThan(g.rings.houses)
    if (i + 1 < ps.length) expect(p.a).toBeLessThan(ps[i + 1].a)
    for (let j = i + 1; j < ps.length; j++) expect(Math.hypot(p.x - ps[j].x, p.y - ps[j].y), `${width}: ${p.id}/${ps[j].id}`).toBeGreaterThanOrEqual(28.5)
  }
  expect(g.signs.filter(s => s.own).map(s => s.name).sort()).toEqual([...new Set(view.points.filter(p => ['Sun', 'Moon', 'Ascendant'].includes(p.id)).map(p => p.sign))].sort())
  for (const s of g.signs) {
    expect(s.start[0]).toBeLessThan(s.end[0])
    expect(s.lower ? s.arc.includes('0 0 0') : s.arc.includes('0 0 1')).toBe(true)
  }
  expect(g.links.every(l => ps.some(p => p.id === l.a) && ps.some(p => p.id === l.b))).toBe(true)
  return g
}

describe('the readable birth wheel', () => {
  it('keeps real planets apart and in order over 324 births, including northern houses', () => {
    for (let n = 0; n < 324; n++) {
      const birth = { ...SAMPLE_BIRTH, date: `${1930 + n % 97}-${String(n % 12 + 1).padStart(2, '0')}-${String(n % 27 + 1).padStart(2, '0')}`,
        time: `${String(Math.floor(n / 3) % 24).padStart(2, '0')}:30`,
        place: { name: 'Test city', lat: [-33.87, 10.82, 34.05, 59.91, 69.65, 0][n % 6], lon: (n * 17) % 340 - 170, tz: 'UTC' } }
      const view = westernView(sampleData(birth))!
      for (const width of [280, 350, 448]) check(view, width)
    }
  })
  it('handles a dense cluster across Pisces and Aries and ignores absent link endpoints', () => {
    const view = westernView(sampleData(SAMPLE_BIRTH))!
    view.points = view.points.filter(p => !['Ascendant', 'Midheaven'].includes(p.id)).map((p, i) => ({ ...p, lon: wrap(355 + i), sign: i < 5 ? 'Pisces' : 'Aries' }))
    view.links.push({ a: 'Missing', b: 'Sun', side: 'easy' })
    for (const width of [280, 350, 448]) check(view, width)
  })
  it('puts Aries on the left without time, draws every narrow house, and clamps pixel widths', () => {
    const view = westernView(sampleData({ ...SAMPLE_BIRTH, time: undefined, timeTier: 'not_public' }))!
    const g = check(view, 280)
    expect(g.houses).toEqual([])
    expect(g.signs[0].divider).toBe('M28.0 140.0L1.0 140.0')
    expect(g.signs[0].own).toBe(view.points.some(p => p.mine && p.sign === 'Aries'))
    const full = westernView(sampleData(SAMPLE_BIRTH))!
    full.houses = [0, .01, .02, 20, 45, 90, 180, 181, 182, 200, 240, 290]
    expect(wheelGeometry(full, 350).houses.map(h => h.number)).toEqual(Array.from({ length: 12 }, (_, i) => i + 1))
    expect(wheelGeometry(full, 279).width).toBe(280)
    expect(wheelGeometry(full, 350.99).width).toBe(350)
    expect(wheelGeometry(full, 900).width).toBe(448)
  })
  it('keeps each wheel’s label arcs inside its own picture when Me and the sheet share a page', () => {
    const view = westernView(sampleData(SAMPLE_BIRTH))!
    const markup = renderToStaticMarkup(createElement('div', null, createElement(Wheel, { view }), createElement(Wheel, { view })))
    const wheels = [...markup.matchAll(/<svg[\s\S]*?<\/svg>/g)].map(m => m[0])
    expect(wheels).toHaveLength(2)
    const all = new Set<string>()
    for (const svg of wheels) {
      const ids = [...svg.matchAll(/ id="([^"]+)"/g)].map(m => m[1])
      expect(ids).toHaveLength(12)
      for (const id of ids) { expect(all.has(id)).toBe(false); all.add(id) }
      for (const href of svg.matchAll(/ href="#([^"]+)"/g)) expect(ids).toContain(href[1])
    }
  })
  it('matches the working drawing for Sam at its original 350 pixels', () => {
    const data = readFileSync(new URL('../../../docs/leaf/prototype/data.js', import.meta.url), 'utf8')
    const drawing = readFileSync(new URL('../../../docs/leaf/prototype/screens/charts.js', import.meta.url), 'utf8')
    const svg = runInNewContext(data + '\n' + drawing + '\nwheel(G.me.western, 350)', { S: {}, uid: 0 }) as string
    // The prototype's generated data rounds engine positions to two decimals.
    const view = JSON.parse(JSON.stringify(westernView(sampleData(SAMPLE_BIRTH))), (_key, value) => typeof value === 'number' ? Math.round(value * 100) / 100 : value) as WesternView
    const g = check(view, 350)
    expect(g.rings).toEqual({ outer: 174, signs: 147, houses: 95, inner: 76, planets: 125 })
    for (const p of g.planets) expect(svg).toContain(`cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="13.500"`)
    for (const [i, s] of g.signs.entries()) { expect(s.name).toBe(ZODIAC[i]); expect(svg).toContain(s.arc) }
    for (const l of g.links) expect(svg).toContain(l.line)
  })
})
