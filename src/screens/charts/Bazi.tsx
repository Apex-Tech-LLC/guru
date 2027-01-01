import { Button, Legend, Section } from '../../parts'
import type { BaziView } from '../../reading/charts'

export default function Bazi({ view, findTime }: { view: BaziView; findTime(): void }) {
  return <>
    <p className="g-chart-in">Two signs each for the year, the month, the day and the hour you were born. The upper sign of the day is you.</p>
    <ul className="g-pillars">{view.pillars.map(p => <li className="g-pillar" key={p.id}><span>{p.title}</span><p className={p.mine ? 'is-own' : undefined}><b>{p.element}</b><small>{p.stem}</small></p><p><b>{p.animal}</b><small>{p.branch}</small></p></li>)}</ul>
    <Legend items={[{ lead: <i className="g-key" />, label: 'You' }]} />
    {view.missing && <div className="g-chart-missing"><p className="g-sub">{view.missing}</p><Button kind="quiet" size="s" icon="star" onClick={findTime}>Find my time</Button></div>}
    <p className="g-voice g-foot2">{view.text}</p>
    <Section title="What you are made of"><ul className="g-units">{view.units.map(u => <li key={u.element}><span>{u.element}</span><i className="g-unit-b" aria-hidden="true">{Array.from({ length: u.count }, (_, i) => <i key={i} />)}</i><b>{u.count}</b></li>)}</ul><p className="g-sub g-foot">Eight signs, counted by element.</p></Section>
  </>
}
