import type { WesternView } from '../../reading/charts'

export const ZODIAC = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'] as const
const SHORT: Record<string, string> = { Sun: 'Sun', Moon: 'Mo', Mercury: 'Me', Venus: 'Ve', Mars: 'Ma', Jupiter: 'Ju', Saturn: 'Sa', Uranus: 'Ur', Neptune: 'Ne', Pluto: 'Pl' }
const rad = Math.PI / 180
const wrap = (a: number) => (a % 360 + 360) % 360
const pair = (p: number[]) => p.map(n => n.toFixed(1)).join(' ')

/** All coordinates use the measured pixel width; the SVG never shrinks its lettering. */
export function wheelGeometry(chart: WesternView, width: number) {
  const W = Math.max(280, Math.min(448, Math.floor(width))), c = W / 2
  const asc = chart.rising ?? 0, R = c - 1, r1 = R - 27, r2 = r1 - 52, r3 = r2 - 19, rp = r1 - 22
  const at = (r: number, lon: number) => {
    const a = (180 + lon - asc) * rad
    return [c + r * Math.cos(a), c - r * Math.sin(a)]
  }
  const own = new Set(chart.points.filter(p => p.mine).map(p => p.sign))
  const signs = ZODIAC.map((name, i) => {
    const a = i * 30, b = a + 30, lower = wrap(180 + a + 15 - asc) > 180, radius = lower ? R - 9.5 : R - 18
    const start = at(radius, lower ? a : b), end = at(radius, lower ? b : a)
    return { name, own: own.has(name), lower, radius, start, end,
      arc: `M${pair(start)}A${radius} ${radius} 0 0 ${lower ? 0 : 1} ${pair(end)}`,
      sector: `M${pair(at(r1, b))}A${r1} ${r1} 0 0 1 ${pair(at(r1, a))}L${pair(at(R, a))}A${R} ${R} 0 0 0 ${pair(at(R, b))}Z`,
      divider: `M${pair(at(r1, a))}L${pair(at(R, a))}` }
  })
  const houses = chart.rising === null ? [] : (chart.houses ?? []).map((h, i, all) => {
    const mid = h + wrap(all[(i + 1) % all.length] - h) / 2, [x, y] = at((r2 + r3) / 2, mid)
    return { number: i + 1, x, y: y + 4.4, line: `M${pair(at(r3, h))}L${pair(at(r1, h))}`, rising: i === 0, angle: i % 3 === 0 }
  })
  const ps = chart.points.filter(p => SHORT[p.id]).map(p => ({ ...p, a: p.lon })).sort((a, b) => a.lon - b.lon)
  const need = 2 * Math.asin(29 / 2 / rp) / rad
  // Unwrapped angles preserve the cyclic order, including a cluster at 359° and 1°.
  for (let k = 0; k < 400 && ps.length > 1; k++) for (let i = 0; i < ps.length; i++) {
    const p = ps[i], q = ps[(i + 1) % ps.length], gap = q.a + (i === ps.length - 1 ? 360 : 0) - p.a
    if (gap < need) { const push = (need - gap) / 2 + .01; p.a -= push; q.a += push }
  }
  const planets = ps.map(p => {
    const [x, y] = at(rp, p.a)
    return { ...p, x, y, label: SHORT[p.id], big: p.id === 'Sun' || p.id === 'Moon', radius: 13.5,
      lead: `M${pair(at(r1, p.lon))}L${pair(at(rp + 13.5, p.a))}` }
  })
  const links = chart.links.flatMap(l => {
    const a = ps.find(p => p.id === l.a), b = ps.find(p => p.id === l.b)
    return a && b ? [{ ...l, line: `M${pair(at(r3, a.lon))}L${pair(at(r3, b.lon))}` }] : []
  })
  return { width: W, center: c, rings: { outer: R, signs: r1, houses: r2, inner: r3, planets: rp }, signs, houses, planets, links }
}
