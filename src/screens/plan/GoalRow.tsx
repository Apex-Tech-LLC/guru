import { Check, Dots } from '../../parts'
import type { GoalRow as ReadingRow } from '../../reading/plan'
import type { Goal } from '../../types'
import { completeGoal, restoreGoal, tickGoal } from '../../state/actions'
import { openSheet } from '../../lib/sheet'
import { tell } from '../../lib/tell'
import { readNow } from '../../lib/now'
import { isoDate } from '../../engine/dates'

export default function GoalRow({ row: r, goal, now }: { row: ReadingRow; goal: Goal; now: Date }) {
  const on = goal.perWeek ? !!goal.ticks?.includes(isoDate(now)) : goal.status === 'done'
  return <div className="g-row g-goal">
    <Check label={r.title} on={on} onChange={checked => {
      const result = goal.perWeek ? tickGoal(r.id, isoDate(readNow()), checked) : checked ? completeGoal(r.id) : restoreGoal(r.id)
      if (tell(result, checked ? goal.perWeek ? 'Counted for today.' : 'Goal finished.' : goal.perWeek ? 'Not counted for today.' : 'Goal brought back.') && checked) navigator.vibrate?.(8)
    }} />
    <button type="button" className="g-row-t g-goal-title" onClick={() => openSheet('goal', r.id)}>
      <b>{r.title}</b>{r.times && <span><Dots done={r.times.done} of={r.times.of} />{r.times.text}</span>}
    </button>
  </div>
}
