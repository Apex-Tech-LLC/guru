import { Bind, Button, Page, Torn, Under } from '../../parts'
import { dayKey } from '../../engine/sky'
import { useInk } from '../../lib/theme'
import { useNow } from '../../lib/now'
import { openSheet } from '../../lib/sheet'
import type { ScreenProps } from '../../router'
export default function Today({ route }: ScreenProps<'today'>) {
  const now = useNow(), day = route.date ? new Date(route.date + 'T12:00:00') : now
  useInk(dayKey(day), { top: 'ink' })
  const date = route.date ?? `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`
  return <div className="g-day"><div className="g-left"><section className="g-leaf" data-date={date}>
    <Bind><h1 className="g-title">Today</h1></Bind><Torn day="blank" /><Page>
    <div className="g-date"><b className="g-num">{day.getDate()}</b><div className="g-date-t"><span className="g-date-w">{day.toLocaleDateString('en', { weekday: 'long' })}</span><time dateTime={date}>{day.toLocaleDateString('en', { month: 'long', year: 'numeric' })}</time></div></div>
    <p className="g-say">Your day will be here.</p></Page><Under day="blank" first />
  </section></div><div className="g-view"><section className="g-sec"><Button kind="quiet" onClick={() => openSheet('why')}>Why this day</Button></section></div></div>
}
