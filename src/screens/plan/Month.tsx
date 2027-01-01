import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Button, Card, LinkButton, Section } from '../../parts'
import { monthReading, planDay } from '../../reading/plan'
import { addDays, isoDate, parseIsoDate } from '../../engine/dates'
import { goTo } from '../../router'
import { openSheet } from '../../lib/sheet'
import {
  Best,
  Birthday,
  Marks,
  Mini,
  openDay,
  Range,
  Turnings,
  type SpanProps,
} from './helpers'
import { monthStep, spanAddress } from './span'
import Goals from './Goals'
const savedChoices = new Map<string, string>()

export default function Month({ data, day, now, weekStart }: SpanProps) {
  const key = isoDate(day).slice(0, 7),
    firstPick = () =>
      key === isoDate(now).slice(0, 7) ? isoDate(now) : isoDate(day)
  const [choice, setChoice] = useState(
      () => savedChoices.get(key) ?? firstPick(),
    ),
    grid = useRef<HTMLDivElement>(null),
    pending = useRef<string | null>(null),
    focus = useRef(false)
  const choose = (date: string) => {
    savedChoices.set(date.slice(0, 7), date)
    setChoice(date)
  }
  const selected = choice.startsWith(key) ? choice : firstPick()
  const reading = useMemo(
    () => monthReading(data, day.getFullYear(), day.getMonth(), now),
    [data, key, isoDate(now)],
  )
  const chosen = useMemo(
    () => planDay(data, parseIsoDate(selected), now),
    [data, selected, isoDate(now)],
  )
  useLayoutEffect(() => {
    const date = pending.current?.startsWith(key)
      ? pending.current
      : choice.startsWith(key)
        ? choice
        : firstPick()
    pending.current = null
    choose(date)
    if (focus.current) {
      grid.current
        ?.querySelector<HTMLButtonElement>(`[data-date="${date}"]`)
        ?.focus()
      focus.current = false
    }
  }, [key])
  const move = (next: Date) => {
    const date = isoDate(next)
    choose(date)
    if (!date.startsWith(key)) {
      pending.current = date
      focus.current = true
      goTo(
        {
          name: 'plan',
          span: 'month',
          at: spanAddress('month', next, now, weekStart),
        },
        { replace: true },
      )
    } else
      grid.current
        ?.querySelector<HTMLButtonElement>(`[data-date="${date}"]`)
        ?.focus()
  }
  const cells = [...Array(reading.blanks).fill(null), ...reading.days]
  while (cells.length % 7) cells.push(null)
  return (
    <>
      <div className="g-a">
        <Range
          title={reading.title}
          span="month"
          day={day}
          now={now}
          weekStart={weekStart}
        />
        {!data.profile.birth?.date && <Birthday />}
        <div
          className="g-month"
          ref={grid}
          role="grid"
          aria-label={reading.title}
        >
          <div className="g-month-row" role="row">
            {reading.weekdays.map((w, i) => (
              <span
                key={i}
                className="g-month-w"
                role="columnheader"
                aria-label={w}
              >
                {w[0]}
              </span>
            ))}
          </div>
          {Array.from({ length: cells.length / 7 }, (_, row) => (
            <div className="g-month-row" role="row" key={row}>
              {cells.slice(row * 7, row * 7 + 7).map((d, col) =>
                d ? (
                  <button
                    className="g-cell is-date"
                    role="gridcell"
                    key={d.date}
                    data-date={d.date}
                    data-l={d.level ?? undefined}
                    data-when={d.when}
                    aria-selected={d.date === selected}
                    aria-label={d.label}
                    tabIndex={d.date === selected ? 0 : -1}
                    onFocus={() => choose(d.date)}
                    onClick={() => choose(d.date)}
                    onKeyDown={(e) => {
                      const date = parseIsoDate(d.date),
                        offset = (date.getDay() - weekStart + 7) % 7
                      const next =
                        e.key === 'ArrowLeft'
                          ? addDays(date, -1)
                          : e.key === 'ArrowRight'
                            ? addDays(date, 1)
                            : e.key === 'ArrowUp'
                              ? addDays(date, -7)
                              : e.key === 'ArrowDown'
                                ? addDays(date, 7)
                                : e.key === 'Home'
                                  ? addDays(date, -offset)
                                  : e.key === 'End'
                                    ? addDays(date, 6 - offset)
                                    : e.key === 'PageUp'
                                      ? monthStep(date, -1)
                                      : e.key === 'PageDown'
                                        ? monthStep(date, 1)
                                        : null
                      if (next) {
                        e.preventDefault()
                        move(next)
                      } else if (e.key === 'Enter') {
                        e.preventDefault()
                        openDay(d.date, now, e.currentTarget)
                      }
                    }}
                  >
                    <b>{d.numeral}</b>
                    {!!d.marks.length && <i className="g-dot" />}
                    {d.lunar && <small>{d.lunar}</small>}
                  </button>
                ) : (
                  <span role="gridcell" key={`blank-${col}`} />
                ),
              )}
            </div>
          ))}
        </div>
        <div className="g-legend g-legend-m">
          {data.profile.birth?.date &&
            [1, 2, 3].map((l, i) => (
              <span key={l}>
                <i className="g-cell is-key" data-l={l} />
                {['Slow', 'Steady', 'Strong'][i]}
              </span>
            ))}
          <span>
            <i className="g-dot is-key" />
            Plans
          </span>
        </div>
      </div>
      <div className="g-b">
        <Card className="g-pick">
          <div className="g-pick-h">
            <Mini date={selected} />
            <div>
              <p className="g-h">
                {chosen.when === 'today'
                  ? chosen.title
                  : reading.days
                      .find((d) => d.date === selected)
                      ?.label.split('. ')[0]}
              </p>
              {chosen.kind && <p className="g-sub">{chosen.kind}</p>}
            </div>
          </div>
          {chosen.kind && <p className="g-voice is-s">{chosen.line}</p>}
          <Best day={chosen} long />
          <Marks marks={chosen.marks} interactive />
          <Button
            kind="quiet"
            wide
            onClick={(e) =>
              openDay(
                selected,
                now,
                e.currentTarget.closest('.g-pick')?.querySelector('.g-mini') ??
                  null,
              )
            }
          >
            Open the day
          </Button>
        </Card>
        <Section
          title="Turning points"
          end={
            <LinkButton icon="plus" onClick={() => openSheet('date')}>
              Add a date
            </LinkButton>
          }
        >
          <Turnings rows={reading.turning} />
        </Section>
        <Goals horizon="month" data={data} now={now} day={day} />
      </div>
    </>
  )
}
