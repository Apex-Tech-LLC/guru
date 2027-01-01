import { Button, PlaceField, Rows, Trait } from '../../parts'
import type { ChartRow } from '../../reading/charts'
import type { Place } from '../../types'
import { goTo } from '../../router'

export default function Places({ rows, extra, onChange, hasTime, hasCity, findTime }: { rows: ChartRow[]; extra: Place | null; onChange(place: Place | null): void; hasTime: boolean; hasCity: boolean; findTime(): void }) {
  if (!hasTime || !hasCity) return <div className="g-empty g-chart-no"><p className="g-voice">{hasTime ? 'Reading another city needs the city you were born in.' : 'Reading another city needs the hour you were born.'}</p>{hasTime ? <Button icon="add" onClick={() => goTo({ name: 'welcome', step: 2, edit: true })}>Add the city</Button> : <Button icon="star" onClick={findTime}>Find my time</Button>}</div>
  return <>
    <p className="g-chart-in">The same birth, read from another city. It changes how people meet you and what work rewards.</p>
    <div className="g-form g-chart-place"><PlaceField label="Try a city" value={extra} onChange={onChange} /></div>
    <div className="g-foot"><Rows>{rows.map(r => <Trait key={r.id} title={r.title} source={r.source}>{r.text}</Trait>)}</Rows></div>
  </>
}
