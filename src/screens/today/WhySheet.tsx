import { useMemo, useState, type CSSProperties } from 'react'
import { Button, Legend, Rows, Row, Section, Sheet, Swatch } from '../../parts'
import type { SheetProps } from '../../lib/sheet'
import { useApp } from '../../state/store'
import { useNow } from '../../lib/now'
import { whyDay } from '../../reading/day'
import { addDays, isoDate, monthName } from '../../engine/dates'
import { dateFromId } from './DayLeaf'
import { goTo } from '../../router'
import '../../styles/screens/today.css'

export default function WhySheet({ id, close }: SheetProps) {
  const data = useApp(), now = useNow(), [date] = useState(() => dateFromId(id, isoDate(now))), key = isoDate(date)
  const why = useMemo(() => whyDay(data, date, now), [data, key])
  const up = Math.max(0, ...why?.day.map(r => r.value) ?? []), down = Math.max(0, ...why?.day.map(r => -r.value) ?? []), all = up + down || 1
  return <Sheet title="Why this day" onClose={close} foot={<Button wide onClick={close}>Close</Button>}>
    {why ? <div className="g-why-reading" tabIndex={0} role="document" aria-label="Why this day">
      <p className="g-voice">{why.compared}.</p>
      <div className="g-strip60" aria-hidden="true">{why.around.map(d => <i key={d.date} className={d.date === key ? 'is-on' : ''} style={{ height: `${Math.max(6, d.level)}%` }} />)}</div>
      <p className="g-sub g-axis3"><span>{monthName(addDays(date, -30).getMonth())}</span><span>{key === isoDate(now) ? 'Today' : 'This day'}</span><span>{monthName(addDays(date, 30).getMonth())}</span></p>
      <Section title="What makes the day"><Legend items={[{ lead: <i className="g-key" />, label: 'Helps' }, { lead: <i className="g-key is-hatch" />, label: 'Slows you down' }]} />
        <ul className="g-bars" style={{ '--mid': `${down / all * 100}%` } as CSSProperties}>{why.day.map(row => <li key={row.id} className={row.value < 0 ? 'is-down' : ''}><span>{row.text}{row.term && <small className="g-sub g-why-term">{row.term}</small>}</span><i aria-hidden="true" style={{ '--n': `${Math.max(2.5, Math.abs(row.value) / all * 100)}%` } as CSSProperties} /></li>)}</ul>
      </Section>
      {!!why.hours.length && <Section title="What makes the hours"><Rows>{why.hours.map(h => <Row key={h.id} lead={<Swatch kind={h.kind} />} title={h.when} sub={h.text} />)}</Rows></Section>}
      <p className="g-sub g-why-foot">This is a timing tradition, not a forecast of events. Your check-ins change how much each part counts.</p>
    </div> : <><p>With your birthday GURU can say why a day is strong or quiet.</p><Button onClick={() => goTo({ name: 'welcome', step: 1, edit: false })}>Add your birthday</Button></>}
  </Sheet>
}
