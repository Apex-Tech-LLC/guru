import { useMemo } from 'react'
import { Button, Section } from '../../parts'
import { weekReading } from '../../reading/plan'
import { reviewState } from '../../reading/recap'
import { openSheet } from '../../lib/sheet'
import { isoDate } from '../../engine/dates'
import {
  Best,
  Birthday,
  dayAddress,
  Marks,
  openDay,
  Range,
  type SpanProps,
} from './helpers'
import { spanAddress } from './span'
import Goals from './Goals'

export default function Week({ data, day, now, weekStart }: SpanProps) {
  const reading = useMemo(
      () => weekReading(data, day, now),
      [data, +day, isoDate(now)],
    ),
    review = reviewState(data, now)
  const current = spanAddress('week', day, now, weekStart) === null
  return (
    <>
      <div className="g-a">
        {data.profile.birth?.date ? (
          <p className="g-voice g-lede">{reading.line}</p>
        ) : (
          <Birthday />
        )}
        <Range
          title={reading.title}
          span="week"
          day={day}
          now={now}
          weekStart={weekStart}
        />
        <div className="g-rows g-week">
          {reading.days.map((d) => (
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
