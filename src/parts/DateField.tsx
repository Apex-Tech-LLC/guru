import { useId, useRef, useState, type ReactNode } from 'react'
import { Icon } from './icons'

export type DatePart = 'day' | 'month' | 'year'
export interface DateBoxes {
  day: string
  month: string
  year: string
}
const months = Array.from({ length: 12 }, (_, i) =>
  new Intl.DateTimeFormat('en', { month: 'long' }).format(new Date(2000, i, 1)),
)
export function dateOrder(locale?: string): DatePart[] {
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric' })
    .formatToParts(new Date(2000, 2, 14))
    .filter((p) => ['day', 'month', 'year'].includes(p.type))
    .map((p) => p.type as DatePart)
}
export function validateDate(
  { day, month, year }: DateBoxes,
  {
    yearOptional = false,
    birthday = false,
    today = new Date(),
  }: { yearOptional?: boolean; birthday?: boolean | 'own'; today?: Date } = {},
): { value: string | null; wrong: string | null; part: DatePart | null } {
  if (!day || !month || (!year && !yearOptional)) return { value: null, wrong: null, part: null }
  if (year && !/^\d{4}$/.test(year))
    return { value: null, wrong: 'Type the year with four numbers.', part: 'year' }
  const d = Number(day),
    m = Number(month),
    y = year ? Number(year) : 2000
  if (birthday && year && y < 1900)
    return { value: null, wrong: 'GURU knows birthdays from 1900 on.', part: 'year' }
  const max = new Date(y, m, 0).getDate()
  if (!/^\d{1,2}$/.test(day) || d < 1 || d > max) {
    const word = months[m - 1] ?? 'that month'
    return {
      value: null,
      wrong:
        d === 29 && m === 2 && year
          ? `${year} has no 29 February.`
          : `There is no ${day} ${word}. That month has ${max} days.`,
      part: 'day',
    }
  }
  if (m < 1 || m > 12) return { value: null, wrong: 'Choose a month.', part: 'month' }
  const value = `${year ? year + '-' : '--'}${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
  const date = new Date(y, m - 1, d)
  if (birthday && year && date > new Date(today.getFullYear(), today.getMonth(), today.getDate()))
    return { value: null, wrong: 'That day is still ahead.', part: 'day' }
  return { value, wrong: null, part: null }
}
const boxesOf = (value: string | null): DateBoxes =>
  value
    ? {
        day: String(Number(value.slice(-2))),
        month: String(Number(value.slice(-5, -3))),
        year: value.startsWith('--') ? '' : value.slice(0, 4),
      }
    : { day: '', month: '', year: '' }
export function DateField({
  label,
  value,
  onChange,
  yearOptional = false,
  error,
  hint,
  birthday = false,
  locale,
  initialBoxes,
  onBoxesChange,
}: {
  label: string
  value: string | null
  onChange(value: string | null, wrong: string | null): void
  yearOptional?: boolean
  error?: string | null
  hint?: ReactNode
  birthday?: boolean | 'own'
  locale?: string
  initialBoxes?: DateBoxes
  onBoxesChange?(boxes: DateBoxes): void
}) {
  const [boxes, setBoxes] = useState(() => initialBoxes ?? boxesOf(value)),
    [left, setLeft] = useState(false),
    [seen, setSeen] = useState(value)
  const emitted = useRef(value),
    id = useId()
  if (value !== seen) {
    setSeen(value)
    if (value !== emitted.current) setBoxes(boxesOf(value))
  }
  const valid = validateDate(boxes, { yearOptional, birthday }),
    wrong = error || (left ? valid.wrong : null)
  const change = (part: DatePart, text: string) => {
    const next = { ...boxes, [part]: text }
    setBoxes(next)
    onBoxesChange?.(next)
    setLeft(false)
    const result = validateDate(next, { yearOptional, birthday })
    emitted.current = result.value
    onChange(result.value, result.wrong)
  }
  const described =
    [hint ? `${id}-hint` : '', wrong ? `${id}-error` : ''].filter(Boolean).join(' ') || undefined
  return (
    <div
      className="g-field"
      role="group"
      aria-label={label}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setLeft(true)
      }}
    >
      <span className="g-lab">{label}</span>
      <div
        className={`g-cols3 is-${dateOrder(locale)
          .map((p) => p[0])
          .join('')}`}
      >
        {dateOrder(locale).map((part) =>
          part === 'month' ? (
            <select
              key={part}
              className="g-select"
              aria-label="Month"
              aria-describedby={described}
              aria-invalid={wrong && (valid.part === part || (!valid.part && !boxes[part])) ? true : undefined}
              value={boxes.month}
              autoComplete={birthday === 'own' ? 'bday-month' : 'off'}
              onChange={(e) => change(part, e.target.value)}
            >
              <option value="">Month</option>
              {months.map((m, i) => (
                <option key={m} value={i + 1}>
                  {m}
                </option>
              ))}
            </select>
          ) : (
            <input
              key={part}
              className="g-input"
              aria-label={part === 'day' ? 'Day' : 'Year'}
              aria-describedby={described}
              aria-invalid={wrong && (valid.part === part || (!valid.part && !boxes[part])) ? true : undefined}
              inputMode="numeric"
              placeholder={part === 'day' ? 'Day' : 'Year'}
              value={boxes[part]}
              autoComplete={birthday === 'own' ? `bday-${part}` : 'off'}
              onChange={(e) => change(part, e.target.value)}
            />
          ),
        )}
      </div>
      {hint && (
        <p className="g-hint" id={`${id}-hint`}>
          {hint}
        </p>
      )}
      {wrong && (
        <p className="g-error" id={`${id}-error`}>
          <Icon name="info" small />
          {wrong}
        </p>
      )}
    </div>
  )
}
