import { Button, OpenRow, Rows, Sheet } from '../../parts'
import { useApp } from '../../state/store'
import { nextKeep } from '../../engine/keep'
import { parseIsoDate } from '../../engine/dates'
import { formatOf } from '../../lib/format'
import { useNow } from '../../lib/now'
import { openSheet, type SheetProps } from '../../lib/sheet'
import { Mini } from './helpers'
import '../../styles/screens/plan.css'
export default function DatesSheet({ close }: SheetProps) {
  const data = useApp(),
    now = useNow(),
    f = formatOf(data.settings)
  const rows = data.dates
    .map((date) => ({ date, next: nextKeep(date, now) }))
    .sort(
      (a, b) =>
        (a.next ?? '9999').localeCompare(b.next ?? '9999') ||
        a.date.title.localeCompare(b.date.title),
    )
  return (
    <Sheet
      title="Dates to remember"
      onClose={close}
      foot={
        <Button wide icon="plus" onClick={() => openSheet('date')}>
          Add a date
        </Button>
      }
    >
      {rows.length ? (
        <Rows>
          {rows.map(({ date, next }) => (
            <OpenRow
              key={date.id}
              lead={next ? <Mini date={next} small /> : undefined}
              title={date.title}
              sub={
                next
                  ? `${f.day(parseIsoDate(next), { weekday: true, year: true })}${date.calendar === 'lunar' ? `, ${date.day} tháng ${date.month}${date.leap ? ' nhuận' : ''}` : ''}`
                  : 'Check this date.'
              }
              onClick={() => openSheet('date', date.id)}
            />
          ))}
        </Rows>
      ) : (
        <p className="g-voice is-s">
          Keep the dates that come back every year, such as memorial days for
          your family.
        </p>
      )}
    </Sheet>
  )
}
