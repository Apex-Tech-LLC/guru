import { useId, useRef, useState } from 'react'
import { Icon, LinkButton, Section } from '../../parts'
import { yearReading, type CycleRow } from '../../reading/plan'
import { dayNumber, levelOf } from '../../reading/shared'
import { addDays, isoDate, monthName, parseIsoDate } from '../../engine/dates'
import { formatOf } from '../../lib/format'
import { goTo } from '../../router'
import {
  Birthday,
  Range,
  Turnings,
  useAfterPaint,
  useWidth,
  type SpanProps,
} from './helpers'
import { spanAddress } from './span'
import { swell, yearCurve } from './drawing'
import Goals from './Goals'

function Axis({
  year,
  width,
  height,
  now,
  labels = false,
}: {
  year: number
  width: number
  height: number
  now: Date
  labels?: boolean
}) {
  const first = dayNumber(new Date(year, 0, 1)),
    days = dayNumber(new Date(year + 1, 0, 1)) - first
  const x = (month: number) =>
    ((dayNumber(new Date(year, month, 1)) - first) / days) * width
  return (
    <>
      {[3, 6, 9].map((m) => (
        <path
          key={m}
          d={`M${x(m).toFixed(1)} ${labels ? 20 : 0}V${height}`}
          stroke="var(--line)"
        />
      ))}
      {labels &&
        Array.from({ length: 12 }, (_, m) => (
          <text
            key={m}
            x={(x(m) + x(m + 1)) / 2}
            y="12"
            textAnchor="middle"
            className={
              year === now.getFullYear() && m === now.getMonth()
                ? 'is-on'
                : undefined
            }
          >
            {monthName(m).slice(0, width > 520 ? 3 : 1)}
          </text>
        ))}
      {year === now.getFullYear() && (
        <path
          d={`M${(((dayNumber(now) - first) / days) * width).toFixed(1)} ${labels ? 20 : 0}V${height}`}
          stroke="var(--text)"
          strokeWidth="1.5"
        />
      )}
    </>
  )
}
function Cycle({ row, year, now }: { row: CycleRow; year: number; now: Date }) {
  const { ref, width } = useWidth(),
    id = useId().replaceAll(':', ''),
    from = +new Date(year, 0, 1),
    to = +new Date(year + 1, 0, 1)
  const paths = swell(row.curve, width, from, to)
  return (
    <div className="g-cyc">
      <details open={row.state === 'now'}>
        <summary>
          <span className="g-row-t">
            <b>{row.title}</b>
            <span>{row.when}</span>
          </span>
          <Icon name="down" small className="g-chev" />
        </summary>
      </details>
      <div className="g-cyc-s" ref={ref}>
        <svg
          viewBox={`0 0 ${width} 38`}
          width={width}
          height="38"
          aria-hidden="true"
        >
          <defs>
            <pattern
              id={id}
              width="5.5"
              height="5.5"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(45)"
            >
              <path d="M0 0V5.5" stroke="var(--accent)" strokeWidth="2" />
            </pattern>
          </defs>
          <Axis year={year} width={width} height={38} now={now} />
          <path
            d={paths.area}
            fill={row.tone === 'test' ? `url(#${id})` : 'var(--fill)'}
          />
          {row.tone === 'test' && (
            <path
              d={paths.crest}
              fill="none"
              stroke="var(--accent)"
              strokeWidth="1.75"
            />
          )}
          <path d={`M0 37.25H${width}`} stroke="var(--edge)" />
        </svg>
      </div>
      <p className="g-voice is-s">{row.text}</p>
    </div>
  )
}
export default function Year({ data, day, now, weekStart }: SpanProps) {
  const year = day.getFullYear(),
    reading = useAfterPaint(data, `year/${year}/${isoDate(now)}`, () =>
      yearReading(data, year, now),
    ),
    { ref, width } = useWidth(),
    id = useId().replaceAll(':', ''),
    [selected, select] = useState<{ year: number; i: number } | null>(null),
    [dragging, drag] = useState(false),
    lastTap = useRef<{ year: number; i: number } | null>(null),
    pendingOpen = useRef<number | null>(null)
  const days =
      dayNumber(new Date(year + 1, 0, 1)) - dayNumber(new Date(year, 0, 1)),
    weeks = reading?.weeks ?? [],
    index =
      selected?.year === year
        ? Math.max(0, Math.min(selected.i, weeks.length - 1))
        : null
  const chosen = index === null ? null : weeks[index],
    level = chosen
      ? levelOf({
          score: chosen.level,
          quality:
            chosen.level >= 60
              ? 'strong'
              : chosen.level <= 41
                ? 'slow'
                : 'steady',
        })
      : null
  const words = chosen
    ? `Week of ${formatOf(data.settings).day(parseIsoDate(chosen.from))}. ${level! <= 1 ? 'Slow' : level === 2 ? 'Steady' : 'Strong'}`
    : 'Read the year week by week'
  const open = (i: number) => {
    const week = weeks[i]
    if (week)
      goTo(
        {
          name: 'plan',
          span: 'week',
          at: spanAddress(
            'week',
            addDays(parseIsoDate(week.from), 3),
            now,
            weekStart,
          ),
        },
        { replace: true },
      )
  }
  const point = (clientX: number) =>
    Math.min(
      weeks.length - 1,
      Math.max(
        0,
        Math.floor(
          (((clientX - (ref.current?.getBoundingClientRect().left ?? 0)) /
            width) *
            days) /
            7,
        ),
      ),
    )
  const curve = yearCurve(weeks, width, days)
  return (
    <div className="g-full">
      {!data.profile.birth?.date ? (
        <>
          <Birthday text="See the shape of your year, the periods that help and the ones to take slowly." />
          <Goals horizon="year" data={data} now={now} day={day} />
        </>
      ) : (
        <>
          <p className="g-voice g-lede g-year-lede">
            {reading?.line ?? '\u00a0'}
          </p>
          <Range
            title={String(year)}
            span="year"
            day={day}
            now={now}
            weekStart={weekStart}
          />
          <p className="g-sub">Every week of your year. Higher is easier.</p>
          <div
            className="g-year"
            ref={ref}
            role="slider"
            tabIndex={0}
            aria-label="Your year, week by week"
            aria-valuemin={1}
            aria-valuemax={weeks.length || 53}
            aria-valuenow={index === null ? 1 : index + 1}
            aria-valuetext={words}
            aria-busy={!reading}
            onKeyDown={(e) => {
              if (!weeks.length) return
              const i = index ?? 0,
                next =
                  e.key === 'ArrowLeft'
                    ? Math.max(0, i - 1)
                    : e.key === 'ArrowRight'
                      ? Math.min(weeks.length - 1, i + 1)
                      : e.key === 'Home'
                        ? 0
                        : e.key === 'End'
                          ? weeks.length - 1
                          : null
              if (next !== null) {
                e.preventDefault()
                select({ year, i: next })
                lastTap.current = { year, i: next }
              } else if (e.key === 'Enter' && index !== null) {
                e.preventDefault()
                open(index)
              }
            }}
            onPointerDown={(e) => {
              if (!weeks.length) return
              const i = point(e.clientX)
              if (
                lastTap.current?.year === year &&
                Math.abs(lastTap.current.i - i) <= 1
              )
                pendingOpen.current = lastTap.current.i
              else {
                pendingOpen.current = null
                lastTap.current = { year, i }
                select({ year, i })
                drag(true)
                e.currentTarget.setPointerCapture(e.pointerId)
              }
            }}
            onPointerMove={(e) => {
              if ((dragging || e.pointerType === 'mouse') && weeks.length) {
                const i = point(e.clientX)
                select({ year, i })
                if (dragging) {
                  lastTap.current = { year, i }
                  pendingOpen.current = null
                }
              }
            }}
            onPointerUp={() => drag(false)}
            onPointerCancel={() => {
              drag(false)
              pendingOpen.current = null
            }}
            onClick={(e) => {
              if (pendingOpen.current === null) return
              e.preventDefault()
              const i = pendingOpen.current
              pendingOpen.current = null
              open(i)
            }}
          >
            <svg
              viewBox={`0 0 ${width} 132`}
              width={width}
              height="132"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
                  <stop stopColor="var(--accent)" stopOpacity=".34" />
                  <stop
                    offset="1"
                    stopColor="var(--accent)"
                    stopOpacity=".06"
                  />
                </linearGradient>
              </defs>
              <Axis year={year} width={width} height={132} now={now} labels />
              {reading && (
                <>
                  <path d={`${curve}V131H0Z`} fill={`url(#${id})`} />
                  <path
                    d={curve}
                    fill="none"
                    stroke="var(--accent)"
                    strokeWidth="2.25"
                    strokeLinejoin="round"
                  />
                </>
              )}
              <path
                d={`M0 131.25H${width}`}
                stroke="var(--edge)"
                strokeWidth="1.5"
              />
              {chosen && (
                <path
                  d={`M${Math.min(width, ((index! * 7 + 3.5) / days) * width)} 20V132`}
                  stroke="var(--accent)"
                  strokeWidth="2"
                />
              )}
            </svg>
          </div>
          <div className={`g-legend g-legend-y${chosen ? ' g-reading' : ''}`}>
            {chosen ? (
              <>
                <span>{words}</span>
                <LinkButton onClick={() => open(index!)}>
                  Open the week
                </LinkButton>
              </>
            ) : (
              <>
                <span>
                  <i className="g-key" />
                  Opening
                </span>
                <span>
                  <i className="g-key is-hatch" />
                  Testing
                </span>
                {year === now.getFullYear() && (
                  <span>
                    <i className="g-key is-now" />
                    Today
                  </span>
                )}
              </>
            )}
          </div>
          {reading && (
            <>
              {year === now.getFullYear() && !!reading.running.length && (
                <Section title="Running now">
                  <div className="g-cycs">
                    {reading.running.map((row) => (
                      <Cycle key={row.id} row={row} year={year} now={now} />
                    ))}
                  </div>
                </Section>
              )}
              {!!reading.coming.length && (
                <Section title="Coming up">
                  <div className="g-cycs">
                    {reading.coming.map((row) => (
                      <Cycle key={row.id} row={row} year={year} now={now} />
                    ))}
                  </div>
                </Section>
              )}
              {!!reading.eclipses.length && (
                <Section title="Eclipses">
                  <Turnings rows={reading.eclipses} />
                </Section>
              )}
            </>
          )}
          <Goals horizon="year" data={data} now={now} day={day} />
        </>
      )}
    </div>
  )
}
