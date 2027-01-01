import { Bar, Button } from '../../parts'
import { goTo, type ScreenProps } from '../../router'
import { openSheet } from '../../lib/sheet'
export default function Plan({ route }: ScreenProps<'plan'>) {
  return <><Bar title="Plan" /><div className="g-view"><p>Your {route.span} will be here{route.at ? `, from ${route.at}` : ''}.</p>
    <div className="g-btns">{(['week', 'month', 'year', 'life'] as const).map(span => <Button key={span} kind="quiet" aria-pressed={span === route.span} onClick={() => goTo({ name: 'plan', span, at: null }, { replace: true })}>{span[0].toUpperCase() + span.slice(1)}</Button>)}</div>
    <Button kind="quiet" onClick={() => openSheet('find-day')}>Find a day</Button>
  </div></>
}
