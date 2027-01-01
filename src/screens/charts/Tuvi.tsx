import { useId, type CSSProperties } from 'react'
import { Button, Legend, Rows, Section, Trait } from '../../parts'
import type { TuviView } from '../../reading/charts'

const SPOT: Record<number, [number, number]> = { 5: [1, 1], 6: [1, 2], 7: [1, 3], 8: [1, 4], 9: [2, 4], 10: [3, 4], 11: [4, 4], 0: [4, 3], 1: [4, 2], 2: [4, 1], 3: [3, 1], 4: [2, 1] }
export default function Tuvi({ view, findTime }: { view: TuviView | null; findTime(): void }) {
  const id = useId()
  if (!view) return <div className="g-empty g-chart-no"><p className="g-voice">Tử Vi needs the hour you were born.</p><p>Nobody in the family remembers? Up to seven quick questions can narrow it down.</p><Button icon="star" onClick={findTime}>Find my time</Button></div>
  const show = (branch: number) => {
    const row = document.getElementById(`${id}-palace-${branch}`)
    row?.focus({ preventScroll: true })
    row?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
  }
  return <>
    <p className="g-chart-in">The Vietnamese chart. Each square is a part of life, and the stars in it say how it tends to go.</p>
    <ul className="g-palaces">
      {view.palaces.map(p => <li key={p.branch} className="g-pal-slot" style={{ '--g-spot': SPOT[p.branch].join('/') } as CSSProperties}>
        <button type="button" className={`g-pal${p.own ? ' is-own' : ''}${p.later ? ' is-later' : ''}`} aria-label={`${p.title}: ${p.stars.length ? p.stars.join(', ') : 'no main star'}`} aria-controls={`${id}-palace-${p.branch}`} onClick={() => show(p.branch)}>
          <b>{p.title}</b>{p.stars.map(s => <span key={s}>{s}</span>)}
        </button>
      </li>)}
      <li className="g-pal-mid"><b>{view.year}</b><span>Year of the {view.animal}</span><span>{view.when}</span><small>{view.cuc}</small></li>
    </ul>
    <Legend items={[{ lead: <i className="g-key" />, label: 'You' }, { lead: <i className="g-key is-line" />, label: 'You, later in life' }]} />
    <Section title="Read it"><Rows>{view.rows.map(r => <div key={r.id} id={`${id}-${r.id}`} className="g-chart-row" tabIndex={-1}><Trait title={r.title} source={r.source}>{r.text}</Trait></div>)}</Rows></Section>
  </>
}
