import type { ReactNode } from 'react'
import { Answers, Button, Card, DoSkip, Icon, IconButton, KindTag, LinkButton, MiniLeaf, OpenRow, PersonMark, Row, Rows, Section, Swatch, words } from '../../parts'
import { lunarDay, tomorrowOf, type DayReading } from '../../reading/day'
import { meetingRows, nextUp, someoneToReach, toDebrief, type MeetingRow } from '../../reading/people'
import { datesAhead, goalRows } from '../../reading/plan'
import { dueOn, toDo } from '../../reading/todo'
import { askCheckIn, record } from '../../reading/recap'
import { addDays, isoDate, parseIsoDate, startOfDay } from '../../engine/dates'
import { herePlace } from '../../engine/profile'
import { addWindow } from './DayLeaf'
import type { TodaySection } from './order'
import type { AppData, PulseRating } from '../../types'
import { formatOf } from '../../lib/format'
import { openSheet } from '../../lib/sheet'
import { growLeaf } from '../../lib/transition'
import { readNow } from '../../lib/now'
import { goTo } from '../../router'
import { hasSample, hideUntil, loadSampleAt } from '../../state/actions'
import { tell } from '../../lib/tell'
import GoalRow from '../plan/GoalRow'
import ToDoItem from '../people/ToDoItem'

export const ratings = [
  { value: 'spot_on', label: 'Spot on', shape: 3 },
  { value: 'mixed', label: 'Partly', shape: 2 },
  { value: 'off', label: 'Not really', shape: 1 },
] as const
const outcomes = [
  { value: 'well', label: 'Well', shape: 'best' },
  { value: 'mixed', label: 'Mixed', shape: 'even' },
  { value: 'hard', label: 'Hard', shape: 'careful' },
] as const

export function sectionsFor(data: AppData, r: DayReading, now: Date) {
  const today = r.date === isoDate(now), f = formatOf(data.settings), week = startOfDay(now)
  week.setDate(week.getDate() - (week.getDay() - f.weekStart + 7) % 7)
  const weekDate = isoDate(week)
  return {
    next: today ? nextUp(data, now) : null,
    meetings: meetingRows(data, r.date, now),
    debrief: today ? toDebrief(data, now) : null,
    todo: today ? toDo(data, now) : { rows: dueOn(data, r.date, now), more: 0 },
    reach: today ? someoneToReach(data, now) : null,
    goals: today ? goalRows(data, 'week', now).filter(g => {
      const raw = data.goals.find(x => x.id === g.id)!
      return raw.status !== 'done' || !!raw.doneAt && isoDate(new Date(raw.doneAt)) >= weekDate
    }) : [],
    dates: today ? datesAhead(data, now, 14) : [],
    lunar: today ? lunarDay(data, parseIsoDate(r.date), now) : null,
    tomorrow: today ? tomorrowOf(data, now, now) : null,
    tomorrowMeetings: today ? meetingRows(data, isoDate(addDays(now, 1)), now) : [],
    check: today ? askCheckIn(data, now) : null,
    already: today && r.basis === 'none' && (!data.people.length || !data.meetings.some(m => !m.cancelled) || !hasSample(data)),
  }
}
export type TodaySections = ReturnType<typeof sectionsFor>

function GoDay({ date, title, sub, day, number }: { date: string; title: string; sub: string | null; day: DayReading['key']; number: number }) {
  return <OpenRow lead={<MiniLeaf day={day} number={number} size="s" />} title={title} sub={sub}
    onClick={event => growLeaf(event.currentTarget.querySelector('.g-mini'), () => goTo({ name: 'today', date }))} />
}
function Meeting({ row: m }: { row: MeetingRow }) {
  return <OpenRow lead={m.faces[0] ? <PersonMark face={m.faces[0]} /> : <Icon name="clock" />} title={m.title} sub={m.with ? `${m.time}, with ${m.with}` : m.time} onClick={() => openSheet('prep', m.id)} />
}

export default function Sections({ section, data, reading: r, now, model: m, check, rating, onRate }: {
  section: TodaySection; data: AppData; reading: DayReading; now: Date; model: TodaySections
  check: ReturnType<typeof askCheckIn>; rating: PulseRating | ''; onRate(rating: PulseRating): void
}) {
  const today = r.date === isoDate(now), canAdd = r.date >= isoDate(now)
  const addMeeting = (date = r.date) => {
    if (date === isoDate(readNow())) { openSheet('meeting'); return }
    const at = parseIsoDate(date, 0, data.settings.workHours[0] * 60)
    openSheet('meeting', null, { at: at.toISOString() })
  }
  const tomorrowRow = m.tomorrow && <GoDay date={m.tomorrow.date} day={m.tomorrow.key} number={m.tomorrow.numeral} title={r.basis === 'none' ? formatOf(data.settings).day(parseIsoDate(m.tomorrow.date), { weekday: true }) : 'Tomorrow'} sub={m.tomorrow.sub} />
  const where = r.basis !== 'none' && !herePlace(data.profile, now) && <OpenRow lead={<Icon name="pin" />} title="Where are you now?" sub="Your hours get sharper." onClick={() => openSheet('where')} />
  let content: ReactNode
  switch (section) {
    case 'next': {
      const n = m.next
      const more = m.meetings.filter(row => row.id !== n?.id && row.end > now && row.state !== 'past')
      return <Section title="Next up" end={<IconButton icon="plus" label="Add a meeting" onClick={() => addMeeting()} />}>
        {n ? <Card className="g-up"><div className="g-up-top"><div><p className="g-sub">{n.until ? n.until[0].toUpperCase() + n.until.slice(1) : n.day}</p><p className="g-h">{n.title}</p><p>{n.when}</p></div>{n.blocks[0]?.face && <PersonMark face={n.blocks[0].face} />}</div>
          {n.hour && <><KindTag kind={n.hour.kind}>{n.hour.label}</KindTag><p className="g-voice is-s">{n.hour.text}</p></>}<Button wide onClick={() => openSheet('prep', n.id)}>Open prep</Button>
        </Card> : <OpenRow lead={<Icon name="clock" />} title="Add a meeting" sub="Type it the way you would say it" onClick={() => addMeeting()} />}
        {!!more.length && <Rows>{more.map(row => <Meeting key={row.id} row={row} />)}</Rows>}
      </Section>
    }
    case 'debrief': return m.debrief && <Section title="How did it go?"><p className="g-row-t g-under-h"><b>{m.debrief.title}</b><span>{m.debrief.with ? `${m.debrief.when}, with ${m.debrief.with}` : m.debrief.when}</span></p><Answers label="How did it go?" value="" options={[...outcomes]} onChange={said => openSheet('debrief', m.debrief!.id, { said })} /></Section>
    case 'check': return check && <Section title={`Did ${check.when} match?`}><Answers label={`Did ${check.when} match?`} value={rating} options={[...ratings]} onChange={v => onRate(v as PulseRating)} />{rating && <p className="g-sub g-after">{record(data, now).line} <LinkButton onClick={() => openSheet('rate', check.date)}>Add a note</LinkButton></p>}</Section>
    case 'todo': return <Section title="To do today" end={<IconButton icon="plus" label="Add a reminder" onClick={() => openSheet('follow-up', null, { due: isoDate(readNow()) })} />}>
      <Rows>{m.todo.rows.map(row => <ToDoItem key={row.id} row={row} />)}{m.todo.more > 0 && <OpenRow title={`${m.todo.more} more`} onClick={() => openSheet('mine')} />}</Rows>
    </Section>
    case 'advice': return <div className="g-today-advice"><DoSkip do={r.do} skip={r.skip} /></div>
    case 'hours': return <div className="g-hours"><Section title={today ? 'Hours left today' : 'Hours'} end={<LinkButton onClick={() => openSheet('why', r.date)}>Why these</LinkButton>}><Rows>
      {r.windows.filter(w => !today || w.end > now).map(w => <Row key={w.id} lead={<Swatch kind={w.kind} />} title={w.when} sub={w.kind === 'careful' ? `Careful. ${w.title}` : `${words[w.kind]} for ${w.title}`} action={canAdd && w.kind !== 'careful' ? <IconButton icon="add" label={`Add to calendar, ${w.when}`} onClick={() => addWindow(w, r)} /> : null} />)}
      {today && where}{today && tomorrowRow}
    </Rows></Section></div>
    case 'tomorrow': return m.tomorrow && <Section title="Tomorrow" end={<IconButton icon="plus" label="Add a meeting" onClick={() => {
      const start = m.tomorrow!.window?.start
      if (start) openSheet('meeting', null, { at: start.toISOString() }); else addMeeting(m.tomorrow!.date)
    }} />}>
      <p className="g-voice is-s g-under-h">{m.tomorrow.line}</p><Rows>{where}{tomorrowRow}{m.tomorrowMeetings.slice(0, 3).map(row => <Meeting key={row.id} row={row} />)}{m.tomorrowMeetings.length > 3 && <OpenRow title={`${m.tomorrowMeetings.length - 3} more meetings`} onClick={() => goTo({ name: 'today', date: m.tomorrow!.date })} />}</Rows>
    </Section>
    case 'that-day': return <Section title="That day"><Rows>{m.meetings.map(row => <Meeting key={row.id} row={row} />)}{m.todo.rows.map(row => <ToDoItem key={row.id} row={row} />)}{canAdd && <Row lead={<span className="g-ib is-wash" aria-hidden="true"><Icon name="plus" /></span>} title="Add a meeting" onClick={() => addMeeting()} />}</Rows></Section>
    case 'reach': return m.reach && <Section title="Someone to reach"><div className="g-reach"><OpenRow lead={<PersonMark face={m.reach} />} title={m.reach.name} sub={m.reach.line} href={`#/people/${encodeURIComponent(m.reach.id)}`} />{m.reach.note && <p className="g-voice is-s">{m.reach.note}</p>}<div className="g-btns"><Button kind="quiet" size="s" icon="text" onClick={() => openSheet('reach', m.reach!.id)}>Write to {m.reach.first}</Button><LinkButton onClick={() => tell(hideUntil(m.reach!.id, isoDate(addDays(readNow(), 7))), `${m.reach!.first} comes back in a week.`)}>Not now</LinkButton></div></div></Section>
    case 'goals': return <Section title="Goals this week" end={<IconButton icon="plus" label="Add a goal" onClick={() => openSheet('goal', null, { for: 'week' })} />}><Rows>{m.goals.map(g => <GoalRow key={g.id} row={g} goal={data.goals.find(x => x.id === g.id)!} now={now} />)}</Rows></Section>
    case 'dates': return <Section title="Dates"><Rows>{m.dates.map(d => <Row key={d.id} lead={<MiniLeaf day={d.key} number={d.numeral} size="s" />} title={d.title} sub={d.sub} href={d.personId ? `#/people/${encodeURIComponent(d.personId)}` : undefined} onClick={d.personId ? undefined : event => growLeaf(event.currentTarget.querySelector('.g-mini'), () => goTo({ name: 'today', date: d.date }))} end={d.personId ? <Icon name="right" small className="g-chev" /> : null} />)}</Rows></Section>
    case 'lunar': return m.lunar && <Section title="Lunar day"><p className="g-under-h">{m.lunar.title}</p>{!!m.lunar.hours.length && <ul className="g-lot">{m.lunar.hours.map(h => <li key={h.when}><b>{h.when}</b><span>{h.name}</span></li>)}</ul>}<p className="g-sub g-foot">Good hours in the almanac. They are the same for everyone.</p></Section>
    case 'already':
      content = <Rows>{!data.people.length && <OpenRow lead={<Icon name="people" />} title="Add someone you deal with this week" sub="Name and role are enough" onClick={() => openSheet('person')} />}{!data.meetings.some(x => !x.cancelled) && <OpenRow lead={<Icon name="clock" />} title="Add a meeting" sub="Type it the way you would say it" onClick={() => addMeeting()} />}{!hasSample(data) && <OpenRow lead={<Icon name="star" />} title="Look around with sample people" sub="One tap removes them again" onClick={() => tell(loadSampleAt(readNow()), 'Sample people are here.')} />}</Rows>
      return <Section title="What you can do already">{content}</Section>
  }
}
