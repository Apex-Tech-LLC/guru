import { useMemo, useState } from 'react'
import { AddToCalendar } from '../components/AddToCalendar'
import { Icon } from '../components/Icons'
import { MeetingSheet } from '../components/MeetingSheet'
import { Screen } from '../components/Screen'
import { Badge, Card, Empty, FactRow, Section, toast } from '../components/ui'
import type { AppData, Meeting, Person, PulseRating, Window } from '../types'
import { BODY_PLAIN, point, signOf } from '../engine/astro'
import { greetingFor, hhmm, isoDate, longDate, relativeDay, shortDate } from '../engine/dates'
import { ROLE_LABEL } from '../engine/framing'
import { activeGoals } from '../engine/goals'
import { buildIcs, downloadIcs, safeFileName } from '../engine/ics'
import { unreadCount } from '../engine/inbox'
import { firstName, herePlace, myChart } from '../engine/profile'
import { lastNote, nextMove, personSigns, tickLine } from '../engine/synastry'
import { dayWindows, eveningGuidance, morningGuidance, readDay } from '../engine/timing'
import { go, loadSample, markAllRead, markRead, savePulse, sendChat } from '../state/actions'
import { useApp } from '../state/store'

const AREA: Record<string, string> = {
  Sun: 'Confidence and standing',
  Moon: 'Home and how you feel',
  Mercury: 'Thinking and talks',
  Venus: 'People and money',
  Mars: 'Getting things done',
  Jupiter: 'Growth and good luck',
  Saturn: 'Duty and structure',
  Midheaven: 'Work and reputation',
  Ascendant: 'How you come across',
}

export function Today() {
  const data = useApp()
  const now = new Date()
  const today = isoDate(now)
  const chart = myChart(data.profile)
  const style = data.settings.readingStyle
  const place = herePlace(data.profile)
  const name = firstName(data.profile)
  const [sheet, setSheet] = useState<Meeting | 'new' | null>(null)

  const reading = useMemo(() => {
    if (!chart) return null
    const day = readDay(chart, now)
    const w = dayWindows(chart, now, place, style)
    return { day, w, morning: morningGuidance(day, w, style) }
    // Re-read once per hour, or when the chart or style changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chart, today, now.getHours(), style, place?.lat, place?.lon])

  const greeting = data.profile.name ? `${greetingFor(now)}, ${name}.` : `${greetingFor(now)}.`

  return (
    <Screen title="Today">
      <div className="page">
        <div className="mt16">
          <div className="eyebrow num">{longDate(now)}</div>
          <h2 className="h1 mt8">{greeting}</h2>
          {reading && (
            <p className="lead mt8" style={{ color: 'var(--mute)' }}>
              {reading.morning.headline}
            </p>
          )}
          {data.profile.sampleBirth && (
            <p className="meta mt8">Showing a sample birthday. Add your own in Me.</p>
          )}
        </div>
        <div className="cols">
          <div className="stack-l mt24">
            {!chart && (
              <Card title="Finish setting up first" sub="GURU needs your birth date to read your day">
                <p className="small">Add it in Me. A birth time makes the hours sharper, but it is optional.</p>
                <div className="cf">
                  <a className="btn btn-block" href="#/me">
                    Add my birthday
                  </a>
                </div>
              </Card>
            )}
            <HoldingBox data={data} />
            <PrepCards data={data} now={now} onEdit={(m) => setSheet(m)} onAdd={() => setSheet('new')} />
          </div>
          <div className="stack-l mt24">
            {reading && chart && (
              <>
                <Morning reading={reading} chartTier={point(chart, 'Ascendant')} data={data} />
                <Evening data={data} reading={reading} />
              </>
            )}
            <DueThisWeek data={data} />
          </div>
        </div>
        <div style={{ height: 24 }} />
      </div>
      {sheet && <MeetingSheet meeting={sheet === 'new' ? undefined : sheet} people={data.people} onClose={() => setSheet(null)} />}
    </Screen>
  )
}

function HoldingBox({ data }: { data: AppData }) {
  const [all, setAll] = useState(false)
  const items = [...data.inbox].sort((a, b) => Number(a.read) - Number(b.read) || b.at.localeCompare(a.at))
  const unread = unreadCount(items)
  const shown = all ? items.slice(0, 12) : items.slice(0, 2)
  if (!items.length)
    return (
      <Card title="Notes GURU kept for you" sub="Nothing held right now">
        <Empty title="Nothing waiting for you">GURU keeps its notes here while you are away.</Empty>
      </Card>
    )
  return (
    <Card
      title="Notes GURU kept for you"
      sub={
        <>
          Written while you were away · <span>{unread} unread</span>
        </>
      }
      action={
        unread > 0 ? (
          <button type="button" className="btn btn-outline btn-sm" onClick={markAllRead}>
            Mark read
          </button>
        ) : undefined
      }
    >
      <div>
        {shown.map((i) => (
          <div className="note" key={i.id}>
            <div className={`kind${i.read ? '' : ' unread'}`}>
              <span>{i.kind}</span> · <span className="num">{relativeDay(new Date(i.at)) === 'Today' ? hhmm(new Date(i.at)) : `${relativeDay(new Date(i.at))} ${hhmm(new Date(i.at))}`}</span>
            </div>
            <p className="mt8">{i.text}</p>
            {i.actions.length > 0 && (
              <div className="btnrow mt12">
                {i.actions.map((a) => (
                  <button
                    key={a.label}
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => {
                      markRead(i.id)
                      if (a.message) void sendChat(a.message, { navigate: true })
                      else if (a.link) go(a.link)
                    }}
                  >
                    {a.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
      {items.length > 2 && (
        <button type="button" className="linkrow" onClick={() => setAll((x) => !x)}>
          <span>{all ? 'Show fewer' : `${items.length - 2} more ${items.length - 2 === 1 ? 'note' : 'notes'}`}</span>
          <Icon.chev />
        </button>
      )}
    </Card>
  )
}

function minutesUntil(start: Date, now: Date): string {
  const mins = Math.round((start.getTime() - now.getTime()) / 60000)
  if (mins <= 0) return 'now'
  if (mins < 60) return `in ${mins} minutes`
  const h = Math.floor(mins / 60)
  if (h < 24) return `in ${h} hour${h === 1 ? '' : 's'}`
  return relativeDay(start, now)
}

function personTierBadge(p: Person) {
  const s = personSigns(p)
  return <Badge tier={s.sun?.tier ?? 'not_public'} />
}

function meetingIcs(m: Meeting, people: Person[]) {
  const start = new Date(m.start)
  const end = new Date(start.getTime() + m.minutes * 60000)
  const who = m.attendeeIds.map((id) => people.find((p) => p.id === id)).filter(Boolean) as Person[]
  const desc = who.map((p) => `${p.name}: ${nextMove(p)}`).join('\n')
  return buildIcs([{ uid: `prep-${m.id}`, start, end, title: `Prep: ${m.title}`, description: desc || 'Prep from GURU.' }])
}

function PrepCards({ data, now, onEdit, onAdd }: { data: AppData; now: Date; onEdit: (m: Meeting) => void; onAdd: () => void }) {
  const style = data.settings.readingStyle
  const upcoming = data.meetings
    .filter((m) => new Date(m.start).getTime() + m.minutes * 60000 > now.getTime())
    .sort((a, b) => a.start.localeCompare(b.start))
    .slice(0, 3)
  const endedToday = data.meetings.filter(
    (m) => isoDate(new Date(m.start)) === isoDate(now) && new Date(m.start).getTime() + m.minutes * 60000 <= now.getTime() && !data.pulses.some((p) => p.meetingId === m.id),
  )
  return (
    <>
      {upcoming.length === 0 && (
        <Card title="Next meeting" sub="Nothing coming up">
          <Empty title="No meetings coming up">Add one and GURU writes a prep card for it.</Empty>
          <div className="cf">
            <button type="button" className="btn btn-outline btn-block" onClick={onAdd}>
              <Icon.plus />
              Add a meeting
            </button>
            {data.people.length === 0 && (
              <button type="button" className="btn btn-ghost btn-block" onClick={loadSample}>
                Use sample meetings
              </button>
            )}
          </div>
        </Card>
      )}
      {upcoming.map((m) => {
        const start = new Date(m.start)
        const end = new Date(start.getTime() + m.minutes * 60000)
        const who = m.attendeeIds.map((id) => data.people.find((p) => p.id === id)).filter(Boolean) as Person[]
        const lead = who.find((p) => ['boss', 'client', 'investor', 'co-founder', 'coworker'].includes(p.role)) ?? who[0]
        return (
          <Card
            key={m.id}
            title={`Prep: ${m.title}`}
            sub={
              <>
                <span className="num">
                  {relativeDay(start, now) === 'Today' ? '' : `${shortDate(start)} · `}
                  {hhmm(start)} to {hhmm(end)}
                </span>{' '}
                · <span>{minutesUntil(start, now)}</span>
              </>
            }
            action={
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => onEdit(m)} aria-label={`Edit ${m.title}`}>
                Edit
              </button>
            }
          >
            {who.length === 0 && <p className="small">No one added yet. Edit the meeting to add who is in it.</p>}
            {who.map((p) => {
              const first = p.name.split(' ')[0]
              const note = lastNote(p)
              return (
                <div className="note" key={p.id}>
                  <div className="rowflex between wrap">
                    <div>
                      <div className="h3">{p.name}</div>
                      <div className="meta">
                        {ROLE_LABEL[p.role]}
                        {p.title ? ` · ${p.title}` : ''}
                        {p.org ? `${p.title ? ', ' : ' · '}${p.org}` : ''}
                      </div>
                    </div>
                    {personTierBadge(p)}
                  </div>
                  <div className="small mt8">
                    <span className="eyebrow">Last note</span>
                    <br />
                    {note ?? 'No notes yet. Add one after you meet.'}
                  </div>
                  <div className="small mt8">
                    <span className="eyebrow">How {first} ticks</span>
                    <br />
                    {tickLine(p, style)}
                  </div>
                </div>
              )
            })}
            {lead && (
              <>
                <div className="sep" />
                <div className="eyebrow">Your move</div>
                <p className="lead mt8">{nextMove(lead)}</p>
              </>
            )}
            <div className="cf">
              <AddToCalendar
                settings={data.settings}
                source="prep"
                refId={m.id}
                className="btn btn-block"
                local={() => {
                  downloadIcs(`guru-prep-${safeFileName(m.title)}`, meetingIcs(m, data.people))
                  toast('Calendar file saved. Open it to add the event.')
                }}
              />
              <p className="meta">Goes to your Guru Cosmic Timing calendar and shows as free, so it never blocks a meeting.</p>
            </div>
          </Card>
        )
      })}
      {upcoming.length > 0 && (
        <button type="button" className="btn btn-outline btn-block" onClick={onAdd}>
          <Icon.plus />
          Add a meeting
        </button>
      )}
      {endedToday.map((m) => (
        <Card key={m.id} title={`How did ${m.title} go?`} sub="One tap. GURU remembers it in Chat.">
          <PulseButtons onPick={(r) => savePulse(r, isoDate(new Date(m.start)), undefined, m.id)} />
        </Card>
      ))}
    </>
  )
}

function PulseButtons({ onPick, value }: { onPick: (r: PulseRating) => void; value?: PulseRating }) {
  const opts: { r: PulseRating; label: string }[] = [
    { r: 'spot_on', label: 'Spot on' },
    { r: 'mixed', label: 'Mixed' },
    { r: 'off', label: 'Off' },
  ]
  return (
    <div className="btnrow mt8" role="group" aria-label="How it went">
      {opts.map((o) => (
        <button
          key={o.r}
          type="button"
          className={`btn btn-sm${value === o.r ? '' : ' btn-outline'}`}
          aria-pressed={value === o.r}
          onClick={() => {
            onPick(o.r)
            toast('Saved. GURU will remember it.')
          }}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

function windowIcs(w: Window, title: string) {
  return buildIcs([{ uid: `win-${w.start}`, start: new Date(w.start), end: new Date(w.end), title, description: w.why }])
}

function Morning({
  reading,
  chartTier,
  data,
}: {
  reading: { day: ReturnType<typeof readDay>; w: ReturnType<typeof dayWindows>; morning: ReturnType<typeof morningGuidance> }
  chartTier: ReturnType<typeof point>
  data: AppData
}) {
  const { w, morning, day } = reading
  const best = w.morningBest ?? w.best
  const topArea = day.factors.find((f) => f.effect > 0 && AREA[f.natal])
  const chart = myChart(data.profile)!
  return (
    <Section title="This morning" meta="Until 12:00">
      <p className="lead">{morning.headline}</p>
      {best && (
        <div className="card mt16">
          <div className="eyebrow">Best hour for the hard thing</div>
          <div className="rowflex between mt8">
            <span className="h2 num">{best.label}</span>
            <Badge tier={best.tier} />
          </div>
          <p className="small mt8">{best.why}</p>
          <div className="mt12">
            <AddToCalendar
              settings={data.settings}
              source="good_time"
              refId={best.start}
              local={() => {
                downloadIcs('guru-best-hour', windowIcs(best, 'Best hour (GURU)'))
                toast('Calendar file saved.')
              }}
            />
          </div>
        </div>
      )}
      {w.careful && (
        <div className="card flat mt12">
          <div className="eyebrow">Careful window</div>
          <div className="rowflex between mt8">
            <span className="h3 num">{w.careful.label}</span>
            <Badge tier={w.careful.tier} />
          </div>
          <p className="small mt8">{w.careful.why}</p>
        </div>
      )}
      <div className="mt16">
        <div className="eyebrow">Do</div>
        <ul className="small">
          {morning.do.map((x) => (
            <li className="fact" key={x}>
              {x}
            </li>
          ))}
        </ul>
      </div>
      <div className="mt16">
        <div className="eyebrow">Go slowly on</div>
        <ul className="small">
          {morning.avoid.map((x) => (
            <li className="fact" key={x}>
              {x}
            </li>
          ))}
        </ul>
      </div>
      <div className="mt16">
        {topArea && (
          <FactRow
            fact={{
              label: 'Your strongest area today',
              value: data.settings.readingStyle === 'astro' ? `${AREA[topArea.natal]} (${BODY_PLAIN[topArea.natal] ?? topArea.natal})` : AREA[topArea.natal],
              tier: point(chart, 'Sun')!.tier,
            }}
          />
        )}
        <FactRow
          fact={
            chartTier
              ? { label: 'Rising sign', value: signOf(chartTier.lon).name, tier: chartTier.tier }
              : { label: 'Rising sign', value: 'Needs your birth time', tier: 'not_public' }
          }
        />
      </div>
      <a className="linkrow mt8" href="#/me">
        <span>Your chart and Eastern readings</span>
        <Icon.chev />
      </a>
    </Section>
  )
}

function Evening({ data, reading }: { data: AppData; reading: { day: ReturnType<typeof readDay> } }) {
  const today = isoDate(new Date())
  const existing = data.pulses.find((p) => p.date === today && !p.meetingId)
  const [note, setNote] = useState(existing?.note ?? '')
  const built: string[] = []
  const met = data.meetings.filter((m) => isoDate(new Date(m.start)) === today && new Date(m.start) < new Date())
  if (met.length) built.push(`You showed up for ${met.length === 1 ? met[0].title : `${met.length} meetings`}.`)
  const done = data.goals.filter((g) => g.doneAt?.slice(0, 10) === today)
  for (const g of done) built.push(`Finished: ${g.title}.`)
  const g = eveningGuidance(reading.day, built, data.settings.readingStyle)
  return (
    <Section title="This evening" meta="From 18:00">
      <p className="lead">{g.headline}</p>
      <div className="mt16">
        <div className="eyebrow">What today built</div>
        <ul className="small">
          {g.do.map((x) => (
            <li className="fact" key={x}>
              {x}
            </li>
          ))}
        </ul>
      </div>
      <div className="mt16">
        <div className="eyebrow">One thing to let go of</div>
        <ul className="small">
          {g.avoid.map((x) => (
            <li className="fact" key={x}>
              {x}
            </li>
          ))}
        </ul>
      </div>
      <div className="mt16">
        <h3 className="h3">How did today go?</h3>
        <PulseButtons value={existing?.rating} onPick={(r) => savePulse(r, today, note)} />
        <div className="field mt12">
          <label htmlFor="pulse-note">A line about it (optional)</label>
          <textarea
            id="pulse-note"
            className="textarea"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            onBlur={() => existing && savePulse(existing.rating, today, note)}
            placeholder="What went well, or what did not"
          />
        </div>
        <p className="meta mt8">Saved on this device so Chat can bring it up later.</p>
      </div>
    </Section>
  )
}

function DueThisWeek({ data }: { data: AppData }) {
  const goals = activeGoals(data.goals, 'week')
  // Goals get an "Add to Calendar" button only with a live server; offline mode is unchanged.
  const live = Boolean(data.settings.serverUrl && data.settings.serverToken)
  return (
    <Card title="Due this week" sub="From your goals">
      {goals.length === 0 && <p className="small">No goals for this week yet.</p>}
      {goals.map((g) => (
        <div className="fact" key={g.id}>
          <div>
            <div className="v">{g.title}</div>
            {g.target_date && <div className="k">{shortDate(new Date(g.target_date + 'T12:00'))}</div>}
            {live && (
              <div className="mt8">
                <AddToCalendar
                  settings={data.settings}
                  source="goal"
                  refId={g.id}
                  local={() => {
                    const day = new Date((g.target_date ?? isoDate(new Date())) + 'T12:00')
                    downloadIcs(`guru-goal-${safeFileName(g.title)}`, buildIcs([{ uid: `goal-${g.id}`, start: day, end: day, title: g.title, allDay: true }]))
                    toast('Calendar file saved. Open it to add the goal.')
                  }}
                />
              </div>
            )}
          </div>
        </div>
      ))}
      <a className="linkrow" href="#/plan">
        <span>Open Plan</span>
        <Icon.chev />
      </a>
    </Card>
  )
}
