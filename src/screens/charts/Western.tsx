import { Button, Fold, Legend, Rows, Section, Trait } from '../../parts'
import type { WesternView } from '../../reading/charts'
import Wheel from './Wheel'

const line = (className: string) => <svg width="22" height="12" aria-hidden="true"><path d="M1 6H21" className={className} /></svg>
export default function Western({ view, missing, findTime }: { view: WesternView; missing: string | null; findTime(): void }) {
  return <>
    <Wheel view={view} />
    <Legend items={[
      ...(view.links.length ? [{ lead: line('g-w-asp is-easy'), label: 'Works together' }, { lead: line('g-w-asp is-hard'), label: 'Pulls apart' }] : []),
      ...(view.rising === null ? [] : [{ lead: line('g-w-house is-rising'), label: 'Rising' }]),
    ]} />
    <Section title="Read it">
      <Rows>{view.rows.map(r => <Trait key={r.id} title={r.title} source={r.source}>{r.text}</Trait>)}</Rows>
      {view.rising === null && <div className="g-chart-missing"><p className="g-sub">{missing}</p><Button kind="quiet" size="s" icon="star" onClick={findTime}>Find my time</Button></div>}
      <Fold title="Three you share with people your age"><p className="g-sub">{view.slow.note}</p><Rows>{view.slow.rows.map(r => <Trait key={r.id} title={r.title} source={r.source}>{r.text}</Trait>)}</Rows></Fold>
    </Section>
  </>
}
