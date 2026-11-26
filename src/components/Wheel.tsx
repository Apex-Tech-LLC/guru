// Hairline chart wheel: twelve signs, houses when the birth time is known,
// planets as short labels and aspect lines in the middle. With `outer` it
// becomes a two-chart view (the other person's planets on the outer ring).
import { BODY_SHORT, SIGNS, aspectBetween, norm, type NatalChart, type Point } from '../engine/astro'

const C = 200

function xy(r: number, deg: number): [number, number] {
  const t = (deg * Math.PI) / 180
  return [C + r * Math.cos(t), C - r * Math.sin(t)]
}

/** Spreads labels that would overlap, keeping their order around the wheel. */
function spread(points: Point[], minGap = 9): { p: Point; at: number }[] {
  const sorted = [...points].sort((a, b) => a.lon - b.lon).map((p) => ({ p, at: p.lon }))
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 1; i < sorted.length; i++) {
      if (sorted[i].at - sorted[i - 1].at < minGap) sorted[i].at = sorted[i - 1].at + minGap
    }
  }
  return sorted
}

export function Wheel({
  chart,
  outer,
  label,
  showAspects = true,
}: {
  chart: NatalChart
  outer?: NatalChart | null
  label: string
  showAspects?: boolean
}) {
  const asc = chart.asc ?? 0
  const ang = (lon: number) => 180 + norm(lon - asc)
  const R1 = 186
  const R2 = 160
  const R3 = outer ? 106 : 124
  const inner = chart.points.filter((p) => p.name !== 'Ascendant' && p.name !== 'Midheaven')
  const outs = outer ? outer.points.filter((p) => p.name !== 'Ascendant' && p.name !== 'Midheaven' && p.tier !== 'not_public') : []
  const aspects: { a: number; b: number; hard: boolean }[] = []
  if (showAspects) {
    const pool = outer ? outs : inner
    for (let i = 0; i < inner.length; i++)
      for (let j = outer ? 0 : i + 1; j < pool.length; j++) {
        if (!outer && i === j) continue
        const hit = aspectBetween(inner[i].lon, pool[j].lon, outer ? 0.6 : 0.8)
        if (hit && hit.rule.type !== 'conjunction') aspects.push({ a: inner[i].lon, b: pool[j].lon, hard: hit.rule.feel < 0 })
      }
  }
  return (
    <div className="wheel">
      <svg viewBox="0 0 400 400" role="img" aria-label={label}>
        <circle className="l f" cx={C} cy={C} r={R1} />
        <circle className="l" cx={C} cy={C} r={R2} />
        <circle className="m" cx={C} cy={C} r={R3} />
        {outer && <circle className="m" cx={C} cy={C} r={136} />}
        {SIGNS.map((s, i) => {
          const a = ang(i * 30)
          const [x1, y1] = xy(R2, a)
          const [x2, y2] = xy(R1, a)
          const [tx, ty] = xy((R1 + R2) / 2, a + 15)
          return (
            <g key={s.name}>
              <line className="l" x1={x1} y1={y1} x2={x2} y2={y2} />
              <text className="t" x={tx} y={ty} textAnchor="middle" dominantBaseline="central">
                {s.short}
              </text>
            </g>
          )
        })}
        {chart.cusps?.map((c, i) => {
          const a = ang(c)
          const [x1, y1] = xy(outer ? 60 : 70, a)
          const [x2, y2] = xy(R2, a)
          const strong = i === 0 || i === 3 || i === 6 || i === 9
          return <line key={i} className={strong ? 'l' : 'h'} x1={x1} y1={y1} x2={x2} y2={y2} />
        })}
        {aspects.map((x, i) => {
          const r = outer ? 60 : 70
          const [x1, y1] = xy(r, ang(x.a))
          const [x2, y2] = xy(r, ang(x.b))
          return <line key={i} className={`a${x.hard ? ' hard' : ''}`} x1={x1} y1={y1} x2={x2} y2={y2} />
        })}
        {spread(inner).map(({ p, at }) => {
          const [tx, ty] = xy(outer ? 92 : 108, ang(at))
          const [mx1, my1] = xy(R2, ang(p.lon))
          const [mx2, my2] = xy(R2 - 6, ang(p.lon))
          return (
            <g key={p.name}>
              <line className="l" x1={mx1} y1={my1} x2={mx2} y2={my2} />
              <text className="p" x={tx} y={ty} textAnchor="middle" dominantBaseline="central">
                {BODY_SHORT[p.name]}
              </text>
            </g>
          )
        })}
        {spread(outs).map(({ p, at }) => {
          const [tx, ty] = xy(148, ang(at))
          return (
            <text key={`o-${p.name}`} className="p" x={tx} y={ty} textAnchor="middle" dominantBaseline="central" style={{ fontStyle: 'italic' }}>
              {BODY_SHORT[p.name]}
            </text>
          )
        })}
      </svg>
    </div>
  )
}
