import type { Tide } from '../engine/tide'
import type { WindowRow } from '../reading/day'
import type { HourKind } from '../reading/shared'
import { formatOf } from '../lib/format'
export interface CurveWindow {
  a: number
  b: number
  kind: Exclude<HourKind, 'even'>
  title?: string
}
export interface CurveDay {
  from: number
  to: number
  pts: [number, number][]
  windows: CurveWindow[]
  meetings?: { a: number; b: number }[]
}
export interface CurveOptions {
  now?: number | null
  W?: number
  H?: number
  v?: string
  on?: boolean
  slot?: { a: number; b: number } | null
  labels?: boolean
  draws?: boolean
  id?: string
  textScale?: number
  formatTime?(minute: number): string
}
const WORD: Record<HourKind, string> = {
  best: 'Best',
  good: 'Good',
  even: 'Ordinary',
  careful: 'Careful',
}
const format = formatOf({ clock: '12' }, 'en-US')
const clock = (m: number) => {
  const d = new Date(2000, 0, 1, 0, m)
  return format.time(d).replace(/\u00a0/g, ' ')
}
export const wallMinute = (d: Date, date?: string) => {
  const origin = date
    ? date.split('-').map(Number)
    : [d.getFullYear(), d.getMonth() + 1, d.getDate()]
  const days =
    (Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) -
      Date.UTC(origin[0], origin[1] - 1, origin[2])) /
    86400000
  return days * 1440 + d.getHours() * 60 + d.getMinutes()
}
export function curveSpan(tide: Pick<Tide, 'date' | 'from' | 'to'>, start: Date, end: Date) {
  const a = Math.max(tide.from * 60, wallMinute(start, tide.date))
  const b = Math.min(tide.to * 60, wallMinute(end, tide.date))
  return b >= a ? { a, b } : null
}
export function windowAt(tide: Pick<Tide, 'date'>, windows: WindowRow[], minute: number) {
  return (
    windows.find(
      (w) => minute >= wallMinute(w.start, tide.date) && minute <= wallMinute(w.end, tide.date),
    ) ?? null
  )
}
export function readingMinute(m: number, from: number, to: number) {
  return Math.max(from, Math.min(to, Math.round(m / 10) * 10))
}
export function curveDay(
  tide: Tide,
  windows: WindowRow[],
  meetings: { start: Date; end: Date }[] = [],
): CurveDay {
  return {
    from: tide.from * 60,
    to: tide.to * 60,
    pts: tide.points.length
      ? tide.points.map((p) => [p.m, p.level])
      : [
          [tide.from * 60, tide.mean],
          [tide.to * 60, tide.mean],
        ],
    windows: windows.flatMap((w) => {
      const span = curveSpan(tide, w.start, w.end)
      return span ? [{ ...span, kind: w.kind, title: w.title }] : []
    }),
    meetings: meetings.flatMap((m) => {
      const span = curveSpan(tide, m.start, m.end)
      return span ? [span] : []
    }),
  }
}
export function curveSVG(
  d: CurveDay,
  {
    now = null,
    W = 390,
    H = 184,
    v = 'b',
    on = true,
    slot = null,
    labels = true,
    draws = false,
    id = 'tide',
    textScale = 1,
    formatTime = clock,
  }: CurveOptions = {},
) {
  const top = labels ? 28 * textScale : 10,
    foot = labels ? 42 * textScale : 8,
    base = H - foot
  const span = Math.max(1, d.to - d.from),
    x = (m: number) => ((m - d.from) / span) * W
  const lv = d.pts.map((p) => p[1]),
    lo = Math.min(28, ...lv) - 6,
    hi = Math.max(78, ...lv),
    y = (l: number) => top + (base - top) * (1 - (l - lo) / (hi - lo))
  const at = (m: number) =>
    d.pts.reduce((a, b) => (Math.abs(a[0] - m) <= Math.abs(b[0] - m) ? a : b))
  const P = (a: [number, number][]) =>
    a.map((p, i) => `${i ? 'L' : 'M'}${x(p[0]).toFixed(1)} ${y(p[1]).toFixed(1)}`).join('')
  const A = (a: [number, number][]) =>
    `${P(a)}L${x(a.at(-1)![0]).toFixed(1)} ${base}L${x(a[0][0]).toFixed(1)} ${base}Z`
  const seg = (w: CurveWindow) => {
    const points = d.pts.filter((p) => p[0] >= w.a && p[0] <= w.b)
    return points.length ? points : [at(w.a), at(w.b)]
  }
  const F = on ? '#fff' : 'var(--accent)',
    back = on ? 'var(--ink)' : 'var(--canvas)',
    words = on ? '#fff' : 'var(--text)'
  const best = d.windows.find((w) => w.kind === 'best'),
    good = d.windows.filter((w) => w.kind === 'good'),
    bad = d.windows.filter((w) => w.kind === 'careful')
  let s = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true"><defs>
<pattern id="${id}h" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V6" stroke="${F}" stroke-width="2.200" stroke-opacity=".8"/></pattern>
<linearGradient id="${id}g" x1="0" y1="${top}" x2="0" y2="${base}" gradientUnits="userSpaceOnUse"><stop stop-color="${F}" stop-opacity="${on ? 0.26 : 0.2}"/><stop offset="1" stop-color="${F}" stop-opacity="${on ? 0.1 : 0.07}"/></linearGradient></defs>`
  const nx = now === null ? null : x(now)
  if (now !== null)
    s += `<clipPath id="${id}p"><path d="M0 0H${nx}V${H}H0Z"/></clipPath><clipPath id="${id}f"><path d="M${nx} 0H${W}V${H}H${nx}Z"/></clipPath>`
  let body = `<path d="${A(d.pts)}" fill="url(#${id}g)"/>`
  for (const w of bad) body += `<path d="${A(seg(w))}" fill="url(#${id}h)"/>`
  for (const w of good)
    body +=
      v === 'a'
        ? `<path d="${A(seg(w))}" fill="${F}" fill-opacity=".36"/>`
        : v === 'b'
          ? `<path d="${A(seg(w))}" fill="${F}" fill-opacity=".36"/><path d="${P(seg(w))}" fill="none" stroke="${F}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`
          : `<path d="${A(seg(w))}" fill="${F}" fill-opacity=".62"/>`
  if (best) body += `<path d="${A(seg(best))}" fill="${on ? '#fff' : 'var(--fill)'}"/>`
  body += `<path d="${P(d.pts)}" fill="none" stroke="${F}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`
  s +=
    now === null
      ? `<g${draws ? ' class="g-draw"' : ''}>${body}</g>`
      : `<g${draws ? ' class="g-draw"' : ''}><g clip-path="url(#${id}p)" opacity=".5">${body}</g><g clip-path="url(#${id}f)">${body}</g></g>`
  if (slot)
    s += `<rect x="${x(slot.a)}" y="${top - 6}" width="${x(slot.b) - x(slot.a)}" height="${base - top + 6}" rx="4" fill="none" stroke="${words}" stroke-width="2"/>`
  s += `<path d="M0 ${base}H${W}" stroke="${F}" stroke-width="1.500" stroke-opacity=".9"/>`
  if (labels)
    for (const m of d.meetings ?? [])
      s += `<rect x="${x(m.a) + 0.5}" y="${base + 5}" width="${Math.max(7, x(m.b) - x(m.a) - 1)}" height="5" rx="2.500" fill="${F}"/>`
  if (now !== null) {
    const p = at(now)
    s += `<path d="M${nx} ${y(p[1])}V${base}" stroke="${F}" stroke-width="1.750"/><circle cx="${nx}" cy="${y(p[1])}" r="6.500" fill="${F}" stroke="${back}" stroke-width="3"/>`
  }
  if (labels) {
    // Best first, then Careful, then Good. A word that would touch another one is left out, the row below still names it
    const taken: number[][] = [],
      wide: Record<string, number> = { Best: 29, Good: 34, Careful: 48 }
    for (const w of [best, ...bad, ...good].filter((w): w is CurveWindow => !!w)) {
      const word = WORD[w.kind],
        half = (wide[word] * textScale) / 2,
        mid = Math.max(half + 8, Math.min(W - half - 8, x((w.a + w.b) / 2)))
      const near = d.pts.filter((p) => Math.abs(x(p[0]) - mid) <= half + 2),
        yy = Math.max(13 * textScale, Math.min(...near.map((p) => y(p[1]))) - 11 * textScale)
      if (taken.some((t) => Math.abs(t[0] - mid) < t[1] + half + 7 && Math.abs(t[2] - yy) < 17))
        continue
      if (now !== null && Math.abs(nx! - mid) < half + 9 && Math.abs(y(at(now)[1]) - yy) < 14)
        continue
      taken.push([mid, half, yy])
      s += `<text x="${mid}" y="${yy}" text-anchor="middle" fill="${words}"${now !== null && w.b <= now ? ' fill-opacity=".72"' : ''}>${word}</text>`
    }
    for (let h = Math.ceil((d.from + 30) / 180) * 180; h < d.to - 20; h += 180)
      if (now === null || Math.abs(x(h) - nx!) > 40)
        s += `<text class="is-hour" x="${textScale === 1 ? x(h) : Math.max(38 * textScale, Math.min(W - 38 * textScale, x(h)))}" y="${H - 9}" text-anchor="middle" fill="${words}">${formatTime(h)}</text>`
    if (now !== null) {
      const px = Math.max(25, Math.min(W - 25, nx!))
      s += `<rect x="${px - 20}" y="${H - 26}" width="40" height="21" rx="10.500" fill="${F}"/><text x="${px}" y="${H - 11}" text-anchor="middle" fill="${on ? 'var(--ink-deep)' : 'var(--canvas)'}">Now</text>`
    }
  }
  return s + '</svg>'
}
