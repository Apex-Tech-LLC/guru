import { useMemo } from 'react'
import { Button, LinkButton, Section } from '../../parts'
import { weekReading } from '../../reading/plan'
import { reviewState } from '../../reading/recap'
import { openSheet } from '../../lib/sheet'
import { isoDate, parseIsoDate } from '../../engine/dates'
import {
  Best,
  Birthday,
  dayAddress,
  Marks,
  openDay,
  Range,
  type SpanProps,
} from './helpers'
import { formatOf } from '../../lib/format'
import { goTo } from '../../router'
import { spanAddress, stepSpan } from './span'
import Goals from './Goals'

export default function Week({ data, day, now, weekStart }: SpanProps) {
  const reading = useMemo(
      () => weekReading(data, day, now),
      [data, +day, isoDate(now)],
    ),
    review = reviewState(data, now)
  const current = spanAddress('week', day, now, weekStart) === null
  const earlier = current ? reading.days.filter((d) => d.when === 'past') : []
  const days = current
    ? reading.days.filter((d) => d.when !== 'past')
    : reading.days
  return (
    <>
      <div className="g-a">
        <Range
          title={reading.title}
          span="week"
          day={day}
          now={now}
          weekStart={weekStart}
        />
        {data.profile.birth?.date ? (
          <p className="g-voice g-lede">{reading.line}</p>
        ) : (
          <Birthday />
        )}
        {!!earlier.length && (
          <div className="g-was" role="group" aria-label="Earlier this week">
            {earlier.map((d) => (
              <a
                key={d.date}
                className="g-cell is-date"
                data-when="past"
                data-l={d.level ?? undefined}
                href={dayAddress(d.date, now)}
                aria-label={`${formatOf(data.settings).day(parseIsoDate(d.date), { weekday: true })}${d.kind ? `. ${d.kind}` : ''}`}
                onClick={(e) => {
                  if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return
                  e.preventDefault()
                  openDay(d.date, now, e.currentTarget)
                }}
              >
                <b>{d.numeral}</b>
                <small>{d.weekday.slice(0, 3)}</small>
              </a>
            ))}
          </div>
        )}
        <div className="g-rows g-week">
          {days.map((d) => (
            <a
              className="g-wd"
              key={d.date}
              data-when={d.when}
              href={dayAddress(d.date, now)}
              aria-current={d.when === 'today' ? 'date' : undefined}
              onClick={(e) => {
                if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return
                e.preventDefault()
                openDay(d.date, now, e.currentTarget.querySelector('.g-cell'))
              }}
            >
              <i className="g-cell is-day" data-l={d.level ?? undefined}>
                <b>{d.numeral}</b>
                {d.lunar && <small>{d.lunar}</small>}
              </i>
              <span className="g-wd-t">
                <span className="g-wd-h">
                  <b>{d.title}</b>
                  {d.kind && <span>{d.kind}</span>}
                </span>
                {d.kind && <span className="g-voice is-s">{d.line}</span>}
                <Best day={d} />
                <Marks marks={d.marks} />
              </span>
            </a>
          ))}
        </div>
        {current && (
          <div className="g-btns g-foot">
            <LinkButton
              icon="right"
              onClick={() =>
                goTo(
                  {
                    name: 'plan',
                    span: 'week',
                    at: stepSpan('week', day, 1, now, weekStart),
                  },
                  { replace: true },
                )
              }
            >
              See next week
            </LinkButton>
          </div>
        )}
      </div>
      <div className="g-b">
        <Goals horizon="week" data={data} now={now} day={day} first />
        {current &&
          (review.open ? (
            <Section title="Look back on the week">
              <p className="g-sub">
                Three short answers.
                {review.last
                  ? ` ${review.last.when} you wrote: “${review.last.text}”`
                  : ''}
              </p>
              <div className="g-btns g-foot">
                <Button
                  kind="quiet"
                  size="s"
                  onClick={() => openSheet('review')}
                >
                  Answer now
                </Button>
              </div>
            </Section>
          ) : review.last ? (
            <Section title="You wrote">
              <p className="g-voice is-s">“{review.last.text}”</p>
              <p className="g-sub">{review.last.when}</p>
            </Section>
          ) : null)}
      </div>
    </>
  )
}
