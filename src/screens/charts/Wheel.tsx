import { Fragment, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { westernView, type WesternView } from '../../reading/charts'
import { useApp } from '../../state/store'
import { wheelGeometry } from './geometry'
import '../../styles/screens/charts.css'

export default function Wheel({ view }: { view?: WesternView | null }) {
  const data = useApp(), birth = data.profile.birth
  const chart = useMemo(() => view === undefined ? westernView(data) : view, [view, birth])
  const frame = useRef<HTMLDivElement>(null), [width, setWidth] = useState(280), id = useId()
  useLayoutEffect(() => {
    const node = frame.current
    if (!node) return
    const measure = () => {
      const next = Math.max(280, Math.min(448, Math.floor(node.getBoundingClientRect().width)))
      setWidth(before => before === next ? before : next)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(node)
    return () => observer.disconnect()
  }, [!!chart])
  const g = useMemo(() => chart ? wheelGeometry(chart, width) : null, [chart, width])
  if (!g) return null
  const c = g.center, r = g.rings
  return <div className="g-wheel-b" ref={frame}>
    <svg key={width} className={`g-wheel${width < 320 ? ' is-narrow' : ''}`} width={width} height={width} viewBox={`0 0 ${width} ${width}`} role="img" aria-label="Your birth chart">
      <circle cx={c} cy={c} r={r.outer} className="g-w-ring" />
      <circle cx={c} cy={c} r={r.signs} className="g-w-paper" />
      <circle cx={c} cy={c} r={r.houses} className="g-w-line" />
      <circle cx={c} cy={c} r={r.inner} className="g-w-line" />
      <defs>{g.signs.map((s, i) => <path key={s.name} id={`${id}-${i}`} d={s.arc} />)}</defs>
      {g.signs.map((s, i) => <Fragment key={s.name}>
        {s.own && <path d={s.sector} className="g-w-own" />}
        <path d={s.divider} className="g-w-div" />
        <text className={s.own ? 'is-own' : undefined}><textPath href={`#${id}-${i}`} startOffset="50%" textAnchor="middle">{s.name}</textPath></text>
      </Fragment>)}
      {g.houses.map(h => <Fragment key={h.number}>
        <path d={h.line} className={`g-w-house${h.rising ? ' is-rising' : h.angle ? ' is-angle' : ''}`} />
        <text className="g-w-n" x={h.x} y={h.y} textAnchor="middle">{h.number}</text>
      </Fragment>)}
      {g.links.map(l => <path key={`${l.a}-${l.b}`} d={l.line} className={`g-w-asp is-${l.side}`} />)}
      {g.planets.map(p => <Fragment key={p.id}>
        <path d={p.lead} className="g-w-lead" />
        <circle cx={p.x} cy={p.y} r={p.radius} className={`g-w-pt${p.big ? ' is-big' : ''}`} />
        <text className={`g-w-p${p.big ? ' is-big' : ''}`} x={p.x} y={p.y + 4.4} textAnchor="middle">{p.label}</text>
      </Fragment>)}
    </svg>
  </div>
}
