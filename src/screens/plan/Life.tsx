import type { CSSProperties } from 'react'
import { Button, Section } from '../../parts'
import { lifeReading, type MilestoneRow } from '../../reading/plan'
import { isoDate, monthName } from '../../engine/dates'
import { openSheet } from '../../lib/sheet'
import { Birthday, useAfterPaint, type SpanProps } from './helpers'
import Goals from './Goals'
const stone = (m: MilestoneRow) => (
  <li className={`is-${m.state}`} key={m.id}>
    <p className="g-sub">{m.when}</p>
    <p className="g-strong">{m.title}</p>
    <p className="g-voice is-s">{m.text}</p>
  </li>
)
export default function Life({ data, now }: SpanProps) {
  const reading = useAfterPaint(data, `life/${isoDate(now)}`, () =>
      lifeReading(data, now),
    ),
    answer = reading
      ? data.profile.chapters?.[String(reading.chapter.from)]
      : undefined
  return (
    <>
      <div className="g-a">
        {!data.profile.birth?.date ? (
          <Birthday text="See your life in chapters of seven years, with the milestones behind and ahead of you." />
        ) : reading ? (
          <section className="g-leaf g-life">
            <div className="g-page">
              <div className="g-date">
                <b className="g-num">{reading.age}</b>
                <div className="g-date-t">
                  <span className="g-date-w">{reading.chapter.title}</span>
                  <span>
                    The chapter from {reading.chapter.from} to{' '}
                    {reading.chapter.to}
                  </span>
                </div>
              </div>
              <ol
                className="g-chaps"
                aria-label="Thirteen chapters of seven years"
              >
                {Array.from({ length: 13 }, (_, i) => {
                  const a = i * 7,
                    on = reading.age >= a && (reading.age < a + 7 || i === 12)
                  return (
                    <li
                      key={a}
                      className={
                        on ? 'is-on' : a + 7 <= reading.age ? 'is-past' : ''
                      }
                      style={
                        on
                          ? ({
                              '--h': `${Math.min(100, Math.round(((reading.age - a + 0.5) / 7) * 100))}%`,
                            } as CSSProperties)
                          : undefined
                      }
                    >
                      <i />
                      <span>{i % 2 && !on ? '' : a}</span>
                    </li>
                  )
                })}
              </ol>
              <p className="g-say is-long">{reading.chapter.text}</p>
              <div className="g-ask-in">
                <p className="g-strong">{reading.chapter.question}</p>
                {answer && (
                  <p className="g-voice is-s g-chapter-answer">“{answer}”</p>
                )}
                <Button
                  kind="white"
                  size="s"
                  onClick={() =>
                    openSheet('chapter', String(reading.chapter.from))
                  }
                >
                  {answer ? 'Change your answer' : 'Write an answer'}
                </Button>
              </div>
            </div>
          </section>
        ) : (
          <div
            className="g-life-frame"
            aria-label="Reading your chapters"
            aria-busy="true"
          />
        )}
        <Goals horizon="life" data={data} now={now} />
      </div>
      {reading && (
        <div className="g-b">
          <Section title="Milestones" first>
            <ol className="g-road">
              {reading.milestones.filter((m) => m.state === 'past').map(stone)}
              <li className="is-here">
                <p className="g-strong">You are here</p>
                <p className="g-sub">
                  {monthName(now.getMonth())} {now.getFullYear()}
                </p>
              </li>
              {reading.milestones.filter((m) => m.state !== 'past').map(stone)}
            </ol>
          </Section>
        </div>
      )}
    </>
  )
}
