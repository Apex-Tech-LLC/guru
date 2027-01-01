import { Check, Dots, Fold, IconButton, LinkButton, Section } from '../../parts'
import { goalRows } from '../../reading/plan'
import { completeGoal, restoreGoal, tickGoal } from '../../state/actions'
import { openSheet } from '../../lib/sheet'
import { tell } from '../../lib/tell'
import { isoDate } from '../../engine/dates'
import { formatOf } from '../../lib/format'
import type { AppData, Horizon } from '../../types'
import { endOfSpan } from './helpers'
import { weekOf } from './span'
const titles = {
  week: 'Goals this week',
  month: 'Goals this month',
  year: 'Goals this year',
  life: 'Goals for this chapter',
}
export default function Goals({
  horizon,
  data,
  now,
  day = now,
  first = false,
}: {
  horizon: Horizon
  data: AppData
  now: Date
  day?: Date
  first?: boolean
}) {
  const rows = goalRows(data, horizon, now),
    start =
      horizon === 'week'
        ? weekOf(day, formatOf(data.settings).weekStart)
        : horizon === 'month'
          ? new Date(day.getFullYear(), day.getMonth(), 1)
          : horizon === 'year'
            ? new Date(day.getFullYear(), 0, 1)
            : new Date(0),
    end = endOfSpan(start, horizon)
  const older = (id: string) => {
    const g = data.goals.find((g) => g.id === id)!
    return (
      g.status === 'done' &&
      (!g.doneAt || new Date(g.doneAt) < start || new Date(g.doneAt) >= end)
    )
  }
  const row = (r: (typeof rows)[number]) => {
    const goal = data.goals.find((g) => g.id === r.id)!,
      on = goal.perWeek
        ? !!goal.ticks?.includes(isoDate(now))
        : goal.status === 'done'
    return (
      <div className="g-row g-goal" key={r.id}>
        <Check
          label={r.title}
          on={on}
          onChange={(checked) => {
            const result = goal.perWeek
              ? tickGoal(r.id, isoDate(now), checked)
              : checked
                ? completeGoal(r.id)
                : restoreGoal(r.id)
            if (
              tell(
                result,
                checked
                  ? goal.perWeek
                    ? 'Counted for today'
                    : 'Goal finished'
                  : goal.perWeek
                    ? 'Not counted for today.'
                    : 'Goal brought back',
              ) &&
              checked
            )
              navigator.vibrate?.(8)
          }}
        />
        <button
          type="button"
          className="g-row-t g-goal-title"
          onClick={() => openSheet('goal', r.id)}
        >
          <b>{r.title}</b>
          {r.times && (
            <span>
              <Dots done={r.times.done} of={r.times.of} />
              {r.times.text}
            </span>
          )}
        </button>
      </div>
    )
  }
  return (
    <Section
      title={titles[horizon]}
      first={first}
      end={
        <IconButton
          icon="plus"
          label="Add a goal"
          onClick={() => openSheet('goal', null, { for: horizon })}
        />
      }
    >
      {rows.some((r) => !older(r.id)) ? (
        <div className="g-rows">
          {rows.filter((r) => !older(r.id)).map(row)}
        </div>
      ) : (
        <>
          <p className="g-sub">One thing you want to make time for.</p>
          <LinkButton onClick={() => openSheet('goal', null, { for: horizon })}>
            Add a goal
          </LinkButton>
        </>
      )}
      {rows.some((r) => older(r.id)) && (
        <Fold title="Done">
          <div className="g-rows">
            {rows.filter((r) => older(r.id)).map(row)}
          </div>
        </Fold>
      )}
    </Section>
  )
}
