const finite = (n: number, fallback = 0) => (Number.isFinite(n) ? n : fallback)
const clip = (n: number, max: number) => Math.max(0, Math.min(max, finite(n)))
const n = (v: number) => finite(v).toFixed(1)
export function yearCurve(
  weeks: { level: number }[],
  width: number,
  days = 365,
): string {
  const w = Math.max(0, finite(width)),
    base = 131,
    top = 30
  if (!weeks.length) return `M0 ${base}H${n(w)}`
  const levels = weeks.map((x) => finite(x.level, 50)),
    lo = Math.min(...levels) - 7,
    hi = Math.max(...levels)
  const points = levels.map((level, i) => [
    clip(((i * 7 + 3.5) / days) * w, w),
    top + (base - top) * (1 - (level - lo) / (hi - lo)),
  ])
  points.unshift([0, points[0][1]])
  points.push([w, points.at(-1)![1]])
  let path = `M${points[0].map(n).join(' ')}`
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i - 1] ?? points[i],
      b = points[i],
      c = points[i + 1],
      e = points[i + 2] ?? c
    path += `C${n(clip(b[0] + (c[0] - a[0]) / 6, w))} ${n(b[1] + (c[1] - a[1]) / 6)} ${n(clip(c[0] - (e[0] - b[0]) / 6, w))} ${n(c[1] - (e[1] - b[1]) / 6)} ${n(c[0])} ${n(c[1])}`
  }
  return path
}
export function swell(
  curve: { t: number; v: number }[],
  width: number,
  from: number,
  to: number,
): { area: string; crest: string } {
  const w = Math.max(0, finite(width)),
    span = to - from
  if (!curve.length || span <= 0) return { area: '', crest: '' }
  const points: { x: number; y: number; v: number }[] = []
  const sorted = curve
    .filter((p) => Number.isFinite(p.t) && Number.isFinite(p.v))
    .sort((a, b) => a.t - b.t)
  for (let i = 0; i < sorted.length; i++) {
    const p = sorted[i],
      prev = sorted[i - 1]
    for (const edge of [from, to])
      if (prev && prev.t < edge && p.t > edge) {
        const v = prev.v + ((p.v - prev.v) * (edge - prev.t)) / (p.t - prev.t)
        points.push({
          x: ((edge - from) / span) * w,
          y: 37 - clip(v, 1) * 31,
          v,
        })
      }
    if (p.t >= from && p.t <= to)
      points.push({
        x: ((p.t - from) / span) * w,
        y: 37 - clip(p.v, 1) * 31,
        v: p.v,
      })
  }
  points.sort((a, b) => a.x - b.x)
  if (!points.length) return { area: '', crest: '' }
  const line = points
    .map((p, i) => `${i ? 'L' : 'M'}${n(p.x)} ${n(p.y)}`)
    .join('')
  let crest = ''
  points.forEach((p, i) => {
    if (
      p.v >= 0.02 ||
      points[i - 1]?.v >= 0.02 ||
      (points[i + 1]?.v ?? 0) >= 0.02
    )
      crest += `${i && (p.v >= 0.02 || points[i - 1].v >= 0.02) ? 'L' : 'M'}${n(p.x)} ${n(p.y)}`
  })
  return {
    area: `${line}L${n(points.at(-1)!.x)} 37L${n(points[0].x)} 37Z`,
    crest,
  }
}
