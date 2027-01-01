import { useMemo, useState } from 'react'
import { Icon } from '../components/Icons'
import { Screen } from '../components/Screen'
import { Badge, Card, Empty, Section, Seg, toast } from '../components/ui'
import type { AppData, Goal, Horizon, Review } from '../types'
import { addDays, dayName, fullDate, isoDate, longDate, monthName, parseIsoDate, shortDate, startOfDay } from '../engine/dates'
import { GOAL_LIMIT, HORIZON_LABEL, activeGoals } from '../engine/goals'
import { buildIcs, downloadIcs, type IcsEvent } from '../engine/ics'
import { herePlace, myChart } from '../engine/profile'
import {
  PURPOSE_LABEL,
  QUALITY_LABEL,
  dayWindows,
  lifeChapters,
  monthTurningPoints,
  pickDates,
  readMonth,
  readWeek,
  readYear,
  type Purpose,
} from '../engine/timing'
import { addGoal, saveReview, sendChat, setGoalStatus } from '../state/actions'
import { useApp } from '../state/store'
import { useRoute } from '../router'

const HORIZONS: { value: Horizon; label: string }[] = [
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'year', label: 'Year' },
  { value: 'life', label: '7-Yr Life' },
]

export function Plan() {
  const data = useApp()
  const route = useRoute()
  const q = route.query.get('h') as Horizon | null
  const [h, setH] = useState<Horizon>(q && HORIZONS.some((x) => x.value === q) ? q : 'week')
  const chart = myChart(data.profile)
  return (
    <Screen title="Plan" scrollKey={h}>
      <div className="page">
        <div className="mt16">
          <Seg label="Time span" value={h} options={HORIZONS} onChange={setH} />
        </div>
        {!chart || !data.profile.birth ? (
          <div className="mt24">
            <Card title="Finish setting up first" sub="Plan reads your timing from your birth date">
              <div className="cf">
                <a className="btn btn-block" href="#/me">
                  Add my birthday
                </a>
              </div>
            </Card>
          </div>
        ) : (
          <div className="cols">
            <div className="stack-l mt24">
              {h === 'week' && <Week data={data} />}
              {h === 'month' && <Month data={data} />}
              {h === 'year' && <Year data={data} />}
              {h === 'life' && <Life data={data} />}
            </div>
            <div className="stack-l mt24">
              <Goals data={data} horizon={h} />
              {(h === 'week' || h === 'month') && <ReviewCard data={data} kind={h === 'week' ? 'weekly' : 'monthly'} />}
            </div>
          </div>
        )}
        <div style={{ height: 24 }} />
      </div>
    </Screen>
  )
}

function Week({ data }: { data: AppData }) {
  const chart = myChart(data.profile)!
  const style = data.settings.readingStyle
  const place = herePlace(data.profile)
  const today = startOfDay(new Date())
  const week = useMemo(() => readWeek(chart, today, place, style), [chart, today.getTime(), style, place?.lat])
  const [sel, setSel] = useState(0)
  const d = week[sel]
  const w = useMemo(() => dayWindows(chart, d.day, place, style), [chart, d.day.getTime(), place?.lat, style])
  const sunday = week.find((x) => x.day.getDay() === 0)
  const meetings = data.meetings.filter((m) => isoDate(new Date(m.start)) === d.date)

  function weekIcs() {
    const events: IcsEvent[] = []
    for (const x of week) {
      if (x.best) events.push({ uid: `best-${x.date}`, start: new Date(x.best.start), end: new Date(x.best.end), title: 'Best window (GURU)', description: x.best.why })
    }
    downloadIcs('guru-week-windows', buildIcs(events))
    toast('Calendar file saved. Open it to add the windows.')
  }

  return (
    <>
      <Section title="This week" meta={`${shortDate(week[0].day)} to ${shortDate(week[6].day)}`}>
        <div className="strip" role="group" aria-label="Pick a day">
          {week.map((x, i) => (
            <button key={x.date} type="button" aria-pressed={i === sel} onClick={() => setSel(i)} aria-label={`${dayName(x.day)} ${shortDate(x.day)}, ${QUALITY_LABEL[x.quality]}`}>
              <span>{dayName(x.day, true)}</span>
              <b className="num">{x.day.getDate()}</b>
              <span className="mark">{x.quality === 'strong' ? '●' : x.quality === 'slow' ? '○' : '·'}</span>
            </button>
          ))}
        </div>
        <div className="legend mt8">
          <span>● Strong day</span>
          <span>· Steady</span>
          <span>○ Go slowly</span>
        </div>
        <div className="card mt16">
          <div className="rowflex between wrap">
            <h3 className="h3">{longDate(d.day)}</h3>
            <span className="tag">{QUALITY_LABEL[d.quality]}</span>
          </div>
          {w.best && (
            <div className="mt12">
              <div className="eyebrow">Best window</div>
              <div className="rowflex between mt8">
                <span className="h3 num">{w.best.label}</span>
                <Badge tier={w.best.tier} />
              </div>
              <p className="small mt8">{w.best.why}</p>
            </div>
          )}
          {w.careful && (
            <div className="mt12">
              <div className="eyebrow">Careful window</div>
              <div className="rowflex between mt8">
                <span className="h3 num">{w.careful.label}</span>
                <Badge tier={w.careful.tier} />
              </div>
              <p className="small mt8">{w.careful.why}</p>
            </div>
          )}
          {meetings.length > 0 && (
            <div className="mt12">
              <div className="eyebrow">Meetings</div>
              {meetings.map((m) => (
                <div className="ev mt8" key={m.id}>
                  <span className="t num">{new Date(m.start).toTimeString().slice(0, 5)}</span>
                  <span>{m.title}</span>
                </div>
              ))}
            </div>
          )}
        </div>
        <button type="button" className="btn btn-outline btn-block mt12" onClick={weekIcs}>
          <Icon.calendar />
          Add this week’s windows to Calendar
        </button>
      </Section>
      <Card title="Sunday Reset" sub={sunday ? longDate(sunday.day) : 'Once a week'}>
        <p className="small">
          Ten quiet minutes: look back at the week, pick up to three goals for the next one, and note one person to reach out to.
          {sunday && sunday.quality === 'slow' ? ' The day reads slow, which suits looking back more than starting.' : ''}
        </p>
        <button type="button" className="linkrow" onClick={() => void sendChat('Help me with my Sunday Reset', { navigate: true })}>
          <span>Do it with GURU</span>
          <Icon.chev />
        </button>
      </Card>
      <PickDate data={data} />
    </>
  )
}

function PickDate({ data }: { data: AppData }) {
  const chart = myChart(data.profile)!
  const [purpose, setPurpose] = useState<Purpose>('hard-talk')
  const [days, setDays] = useState(30)
  const picks = useMemo(
    () => pickDates(chart, purpose, addDays(new Date(), 1), days, herePlace(data.profile), data.settings.readingStyle),
    [chart, purpose, days, data.profile, data.settings.readingStyle],
  )
  return (
    <Card title="Pick a Date" sub="GURU looks ahead and finds the best days">
      <div className="field">
        <label htmlFor="purpose">What is it for?</label>
        <select id="purpose" className="select input" value={purpose} onChange={(e) => setPurpose(e.target.value as Purpose)}>
          {(Object.keys(PURPOSE_LABEL) as Purpose[]).map((p) => (
            <option key={p} value={p}>
              {PURPOSE_LABEL[p]}
            </option>
          ))}
        </select>
      </div>
      <div className="field">
        <label htmlFor="span">How far ahead</label>
        <select id="span" className="select input" value={days} onChange={(e) => setDays(Number(e.target.value))}>
          <option value={14}>Next 2 weeks</option>
          <option value={30}>Next 30 days</option>
          <option value={90}>Next 3 months</option>
        </select>
      </div>
      <div className="mt12">
        {picks.map((p, i) => (
          <div className="note" key={p.date}>
            <div className="rowflex between wrap">
              <div>
                <div className="eyebrow">{i === 0 ? 'Best pick' : `Option ${i + 1}`}</div>
                <div className="h3 mt8">{fullDate(p.date)}</div>
              </div>
              {p.window && <Badge tier={p.window.tier} />}
            </div>
            {p.window && <div className="meta num mt8">{p.window.label}</div>}
            <p className="small mt8">{p.why}</p>
            <button
              type="button"
              className="btn btn-outline btn-sm mt8"
              onClick={() => {
                const start = p.window ? new Date(p.window.start) : parseIsoDate(p.date, 0)
                const end = p.window ? new Date(p.window.end) : addDays(parseIsoDate(p.date, 0), 1)
                downloadIcs(`guru-pick-${p.date}`, buildIcs([{ uid: `pick-${purpose}-${p.date}`, start, end, title: `${PURPOSE_LABEL[purpose]} (GURU pick)`, description: p.why, allDay: !p.window }]))
                toast('Calendar file saved.')
              }}
            >
              <Icon.calendar />
              Add to Calendar
            </button>
          </div>
        ))}
      </div>
    </Card>
  )
}

function Month({ data }: { data: AppData }) {
  const chart = myChart(data.profile)!
  const now = new Date()
  const [offset, setOffset] = useState(0)
  const first = new Date(now.getFullYear(), now.getMonth() + offset, 1, 12)
  const y = first.getFullYear()
  const m0 = first.getMonth()
  const days = useMemo(() => readMonth(chart, y, m0), [chart, y, m0])
  const turns = useMemo(() => monthTurningPoints(y, m0, data.settings.readingStyle), [y, m0, data.settings.readingStyle])
  const [sel, setSel] = useState<string | null>(null)
  const lead = (first.getDay() + 6) % 7
  const today = isoDate(now)
  const picked = days.find((d) => d.date === sel)
  return (
    <>
      <Section
        title={`${monthName(m0)} ${y}`}
        meta={
          <span className="btnrow">
            <button type="button" className="iconbtn line" aria-label="Previous month" onClick={() => setOffset((o) => o - 1)}>
              <Icon.back />
            </button>
            <button type="button" className="iconbtn line" aria-label="Next month" onClick={() => setOffset((o) => o + 1)} style={{ transform: 'scaleX(-1)' }}>
              <Icon.back />
            </button>
          </span>
        }
      >
        <div className="mgrid" role="grid" aria-label={`${monthName(m0)} ${y}`}>
          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
            <div className="c h" key={d} role="columnheader">
              {d.slice(0, 2)}
            </div>
          ))}
          {Array.from({ length: lead }, (_, i) => (
            <div className="c" key={`x${i}`} aria-hidden="true" />
          ))}
          {days.map((d) => {
            const n = Number(d.date.slice(8))
            const cls = d.date === today ? 'today' : d.quality === 'strong' ? 'good' : d.quality === 'slow' ? 'careful' : ''
            const turn = turns.some((t) => t.date === d.date)
            return (
              <button
                key={d.date}
                type="button"
                className={`c ${cls}`}
                aria-label={`${fullDate(d.date)}, ${QUALITY_LABEL[d.quality]}${turn ? ', turning point' : ''}`}
                onClick={() => setSel(d.date)}
              >
                <span className="num">{n}</span>
                {turn && <i />}
              </button>
            )
          })}
        </div>
        <div className="legend mt8">
          <span>
            <b style={{ border: '2px solid var(--fg)' }} />
            Strong day
          </span>
          <span>
            <b style={{ border: '1px dashed var(--rule)', background: 'var(--bar-track)' }} />
            Go slowly
          </span>
          <span>
            <b style={{ borderRadius: '50%', width: 6, height: 6, background: 'var(--fg)' }} />
            Turning point
          </span>
        </div>
        {picked && (
          <div className="card mt12" role="status">
            <div className="rowflex between wrap">
              <h3 className="h3">{fullDate(picked.date)}</h3>
              <span className="tag">{QUALITY_LABEL[picked.quality]}</span>
            </div>
            {turns
              .filter((t) => t.date === picked.date)
              .map((t) => (
                <p className="small mt8" key={t.title}>
                  <strong>{t.title}.</strong> {t.text}
                </p>
              ))}
          </div>
        )}
      </Section>
      <Card title="Turning points" sub="The sky’s big moments this month">
        {turns.length === 0 && <p className="small">A quiet month. No big turns.</p>}
        {turns.map((t) => (
          <div className="fact" key={t.date + t.title}>
            <div>
              <div className="k num">{fullDate(t.date)}</div>
              <div className="v">{t.title}</div>
              <div className="small mt8">{t.text}</div>
            </div>
          </div>
        ))}
        {turns.length > 0 && (
          <button
            type="button"
            className="btn btn-outline btn-block mt12"
            onClick={() => {
              downloadIcs(
                `guru-${y}-${m0 + 1}-turning-points`,
                buildIcs(turns.map((t) => ({ uid: `turn-${t.date}-${t.title}`, start: parseIsoDate(t.date, 0), end: addDays(parseIsoDate(t.date, 0), 1), title: t.title, description: t.text, allDay: true }))),
              )
              toast('Calendar file saved.')
            }}
          >
            <Icon.calendar />
            Add to Calendar
          </button>
        )}
      </Card>
    </>
  )
}

function Year({ data }: { data: AppData }) {
  const chart = myChart(data.profile)!
  const birth = data.profile.birth!.date
  const yr = useMemo(() => readYear(chart, birth, new Date()), [chart, birth])
  return (
    <>
      <Section title="Your year" meta={`${shortDate(parseIsoDate(yr.from))} to ${shortDate(parseIsoDate(yr.to))}`}>
        <p className="small">Birthday to birthday, in four seasons.</p>
        <div className="mt12">
          {yr.seasons.map((s) => (
            <div className={`band${s.now ? ' now' : ''}`} key={s.label}>
              <div className="age">{s.label}</div>
              <div>
                <div className="meta">{s.months}</div>
                <div className="h3 mt8">
                  {s.title}
                  {s.now && <span className="tag solid" style={{ marginLeft: 8 }}>Now</span>}
                </div>
                <p className="small mt8">{s.text}</p>
              </div>
            </div>
          ))}
        </div>
      </Section>
      <Card title="Strongest months" sub="Where to put the big pushes">
        {yr.strongest.map((m) => (
          <div className="fact" key={m.start}>
            <div>
              <div className="k">{m.label}</div>
              <div className="v">{m.title}</div>
            </div>
          </div>
        ))}
      </Card>
      <Card title="Month by month">
        {yr.months.map((m) => (
          <div className="fact" key={m.start}>
            <div className="grow">
              <div className="k">
                {m.label}
                {m.now ? ' · now' : ''}
              </div>
              <div className="v">{m.title}</div>
              <div className="scorebar mt8" aria-label={`Strength ${m.score} out of 100`}>
                <div className="bar">
                  <i style={{ width: `${Math.max(4, Math.min(100, m.score))}%` }} />
                </div>
              </div>
            </div>
          </div>
        ))}
      </Card>
    </>
  )
}

function Life({ data }: { data: AppData }) {
  const birth = data.profile.birth!.date
  const chapters = useMemo(() => lifeChapters(birth, new Date()), [birth])
  return (
    <Section title="7-year chapters" meta="From age 0">
      <p className="small">Life read in seven-year chapters. The current one is outlined.</p>
      <div className="timeline mt12">
        {chapters.map((c) => (
          <div className={`band ${c.state === 'current' ? 'now' : c.state === 'past' ? 'past' : ''}`} key={c.index}>
            <div className="age num">
              {c.from_age}–{c.to_age}
            </div>
            <div>
              <div className="h3">
                {c.title}
                {c.state === 'current' && <span className="tag solid" style={{ marginLeft: 8 }}>Now</span>}
              </div>
              <div className="meta num mt8">
                {shortDate(parseIsoDate(c.from_date))} {c.from_date.slice(0, 4)} to {shortDate(parseIsoDate(c.to_date))} {c.to_date.slice(0, 4)}
              </div>
              <p className="small mt8">{c.note}</p>
            </div>
          </div>
        ))}
      </div>
    </Section>
  )
}

function Goals({ data, horizon }: { data: AppData; horizon: Horizon }) {
  const [title, setTitle] = useState('')
  const [target, setTarget] = useState('')
  const [err, setErr] = useState('')
  const active = activeGoals(data.goals, horizon)
  const done = data.goals.filter((g) => g.horizon === horizon && g.status === 'done').slice(-3)

  function add() {
    if (!title.trim()) return setErr('Write the goal first.')
    const e = addGoal(horizon, title.trim(), target || undefined)
    if (!e.ok) return setErr(e.message)
    setErr('')
    setTitle('')
    setTarget('')
  }

  function goalIcs(g: Goal) {
    const d = parseIsoDate(g.target_date!, 0)
    downloadIcs(`guru-goal-${g.id}`, buildIcs([{ uid: `goal-${g.id}`, start: d, end: addDays(d, 1), title: `Goal: ${g.title}`, allDay: true }]))
    toast('Calendar file saved.')
  }

  return (
    <Card title={`Goals for ${HORIZON_LABEL[horizon]}`} sub={`${active.length} of ${GOAL_LIMIT}. Three at most, so each one gets real attention.`}>
      {active.length === 0 && <Empty title="No goals yet">Add up to three.</Empty>}
      {active.map((g) => (
        <div className="note" key={g.id}>
          <div className="v" style={{ fontWeight: 600 }}>
            {g.title}
          </div>
          {g.target_date && <div className="meta mt8">By {fullDate(g.target_date)}</div>}
          <div className="btnrow mt8">
            <button type="button" className="btn btn-sm" onClick={() => setGoalStatus(g.id, 'done')}>
              Done
            </button>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setGoalStatus(g.id, 'archived')}>
              Drop it
            </button>
            {g.target_date && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => goalIcs(g)}>
                <Icon.calendar />
                Calendar
              </button>
            )}
          </div>
        </div>
      ))}
      {active.length < GOAL_LIMIT ? (
        <div className="stack mt12">
          <div className="field">
            <label htmlFor={`goal-${horizon}`}>New goal</label>
            <input id={`goal-${horizon}`} className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Send the pricing proposal" />
          </div>
          <div className="field">
            <label htmlFor={`goal-date-${horizon}`}>Target date (optional)</label>
            <input id={`goal-date-${horizon}`} className="input" type="date" value={target} onChange={(e) => setTarget(e.target.value)} />
          </div>
          <button type="button" className="btn btn-outline btn-block" onClick={add}>
            <Icon.plus />
            Add goal
          </button>
        </div>
      ) : (
        <p className="small mt12">That is three. Finish or drop one to add another.</p>
      )}
      {err && (
        <div className="alert warn mt12" role="alert">
          <p>{err}</p>
        </div>
      )}
      {done.length > 0 && (
        <div className="mt16">
          <div className="eyebrow">Recently done</div>
          {done.map((g) => (
            <div className="fact" key={g.id}>
              <div className="v" style={{ textDecoration: 'line-through' }}>
                {g.title}
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  )
}

function ReviewCard({ data, kind }: { data: AppData; kind: Review['kind'] }) {
  const [form, setForm] = useState({ went_well: '', got_in_way: '', next_focus: '' })
  const last = [...data.reviews].reverse().find((r) => r.kind === kind)
  const label = kind === 'weekly' ? 'Weekly review' : 'Monthly review'
  const fields: { k: keyof typeof form; label: string }[] = [
    { k: 'went_well', label: 'What went well' },
    { k: 'got_in_way', label: 'What got in the way' },
    { k: 'next_focus', label: 'What to focus on next' },
  ]
  return (
    <Card title={label} sub={last ? `Last done ${fullDate(last.at.slice(0, 10))}` : 'Three short questions'}>
      {fields.map((f) => (
        <div className="field" key={f.k}>
          <label htmlFor={`${kind}-${f.k}`}>{f.label}</label>
          <textarea id={`${kind}-${f.k}`} className="textarea" value={form[f.k]} onChange={(e) => setForm({ ...form, [f.k]: e.target.value })} />
        </div>
      ))}
      <button
        type="button"
        className="btn btn-block"
        onClick={() => {
          if (!form.went_well.trim() && !form.got_in_way.trim() && !form.next_focus.trim()) return toast('Write at least one line first.')
          saveReview({ kind, ...form })
          setForm({ went_well: '', got_in_way: '', next_focus: '' })
          toast('Review saved.')
        }}
      >
        Save review
      </button>
    </Card>
  )
}
