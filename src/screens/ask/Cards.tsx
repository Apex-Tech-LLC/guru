import { Fragment, useRef, type MouseEvent, type ReactNode } from 'react'
import { Button, Cell, Check, Icon, IconButton, MiniLeaf, Moon, OpenRow, PersonMark, Row, Swatch, toast } from '../../parts'
import { isIcon, type IconName } from '../../parts/icons'
import { cardRef, isOldCard, readCard } from '../../ask/cards'
import { almanac } from '../../engine/almanac'
import { dayName, isoDate, parseIsoDate } from '../../engine/dates'
import { callName } from '../../engine/names'
import { dayNumber } from '../../reading/shared'
import { dayKey, moonPhase } from '../../engine/sky'
import { saveBackupAndSay } from '../../lib/backup'
import { addTo } from '../../lib/addTo'
import { deviceWord } from '../../lib/device'
import type { Format } from '../../lib/format'
import { formatOf } from '../../lib/format'
import { readNow } from '../../lib/now'
import { openSheet } from '../../lib/sheet'
import { growLeaf } from '../../lib/transition'
import { tell } from '../../lib/tell'
import { meetingRows, peopleRows, type MeetingRow } from '../../reading/people'
import { datesAhead, goalRows } from '../../reading/plan'
import { toDoRow } from '../../reading/todo'
import { goTo } from '../../router'
import { tickFollowUp } from '../../state/actions'
import type { AppData, ChatCard, ChatMessage, Person } from '../../types'
import GoalRow from '../plan/GoalRow'
import { canShare, copyAdvice, copyText, shareText } from '../people/ways'
import { markOf } from '../people/support'
import { GONE_LINE, capital, dayWord, draftIsStranded, leadsTo, pickItem, type Lead } from './cardText'
import DraftCard from './DraftCard'

interface Ctx { data: AppData; now: Date; f: Format }
/** Rows stand together in one box; a draft, words or calls stand alone. `below` is what goes under the rows of the box. */
type Piece = { rows: ReactNode[]; below?: ReactNode } | { alone: ReactNode }

const person = (c: Ctx, id: string | undefined): Person | undefined => id ? c.data.people.find(p => p.id === id) : undefined
const year = (day: Date, c: Ctx) => day.getFullYear() !== c.now.getFullYear()

/** What a tap on a row does when the row is not a link. */
function go(lead: Exclude<Lead, { kind: 'app' | 'phone' }>): void {
  switch (lead.kind) {
    case 'web': window.open(lead.href, '_blank', 'noopener,noreferrer'); break
    case 'sheet': openSheet(lead.name, lead.id, lead.values); break
    case 'backup': void saveBackupAndSay(); break
  }
}
const chevron = <Icon name="right" small className="g-chev" />

function DayRow({ date, lunar, level, text, c }: { date: string; lunar?: true; level?: 0 | 1 | 2 | 3 | 4; text?: string; c: Ctx }) {
  const day = parseIsoDate(date), moon = moonPhase(new Date(day.getFullYear(), day.getMonth(), day.getDate(), 12))
  return <OpenRow lead={<MiniLeaf day={dayKey(day)} number={day.getDate()} size="s" />}
    title={c.f.day(day, { weekday: true, year: lunar || year(day, c) })}
    sub={lunar ? <span className="g-date-l"><Moon lit={moon.lit} waxing={moon.waxing} r={7} />{almanac(day).label}</span> : <>{level !== undefined && <Cell level={level} />}{text}</>}
    onClick={event => growLeaf(event.currentTarget.querySelector('.g-mini'), () => goTo({ name: 'today', date }))} />
}

function MeetingLine({ row }: { row: MeetingRow }) {
  return <OpenRow lead={row.faces[0] ? <PersonMark face={row.faces[0]} /> : <Icon name="clock" />} title={row.title} sub={row.with ? `${row.time}, with ${row.with}` : row.time} onClick={() => openSheet('prep', row.id)} />
}
const meetingRow = (c: Ctx, id: string): MeetingRow | undefined => {
  const meeting = c.data.meetings.find(m => m.id === id && !m.cancelled)
  return meeting ? meetingRows(c.data, isoDate(new Date(meeting.start)), c.now).find(row => row.id === id) : undefined
}

const reminderOf = (c: Ctx, owner: string | undefined, id: string) => (person(c, owner)?.followUps ?? c.data.reminders).find(x => x.id === id)

function Reminder({ id, owner, c }: { id: string; owner: string | undefined; c: Ctx }) {
  const who = person(c, owner), item = reminderOf(c, owner, id)!
  const row = toDoRow(item, who ?? null, c.now, c.f)
  return <div className="g-row g-goal">
    <Check label={row.text} on={row.done} onChange={on => { tell(tickFollowUp(who?.id ?? null, id, on), on ? 'Done.' : 'Not done.') }} />
    <button type="button" className="g-row-t g-goal-title" onClick={() => openSheet('follow-up', id, who ? { with: who.id } : {})}><b>{row.text}</b>{row.sub && <span>{row.sub}</span>}</button>
  </div>
}

function agendaRows(card: Extract<ChatCard, { type: 'agenda' }>, c: Ctx): ReactNode[] {
  const ahead = datesAhead(c.data, c.now, 400)
  return card.items.flatMap((item, i): ReactNode[] => {
    if (item.kind === 'meeting') { const row = meetingRow(c, item.id); return row ? [<MeetingLine key={i} row={row} />] : [] }
    if (item.kind === 'follow-up') return reminderOf(c, item.personId, item.id) ? [<Reminder key={i} id={item.id} owner={item.personId} c={c} />] : []
    const found = ahead.find(r => r.id === item.id && r.date === item.date)
    if (!found) return []
    const day = parseIsoDate(found.date)
    return [<Row key={i} lead={<MiniLeaf day={found.key} number={found.numeral} size="s" />} title={found.title} sub={found.sub}
      {...(found.personId ? { href: `#/people/${encodeURIComponent(found.personId)}` } : { onClick: (event: MouseEvent<HTMLElement>) => growLeaf(event.currentTarget.querySelector('.g-mini'), () => goTo({ name: 'today', date: isoDate(day) })) })} />]
  })
}

function datesRows(card: Extract<ChatCard, { type: 'dates' }>, c: Ctx): ReactNode[] {
  return card.picks.flatMap((pick, i): ReactNode[] => {
    const meeting = pick.meetingId ? meetingRow(c, pick.meetingId) : undefined
    if (pick.meetingId && !meeting) return []
    const day = parseIsoDate(pick.date), timed = !!pick.start && !!pick.end
    const near = dayNumber(day) - dayNumber(c.now), named = near >= 2 && near <= 6 ? dayName(day) : dayWord(day, c.now, c.f)
    const when = timed ? `${capital(named)}, ${c.f.range(new Date(pick.start!), new Date(pick.end!))}` : c.f.day(day, { weekday: true, year: year(day, c) })
    const lead = timed ? <Swatch kind={pick.kind ?? 'good'} /> : <MiniLeaf day={dayKey(day)} number={day.getDate()} size="s" />
    if (meeting) return [<OpenRow key={i} lead={lead} title={when} sub={pick.text ?? meeting.title} onClick={() => openSheet('prep', meeting.id)} />]
    if (!timed) return [<OpenRow key={i} lead={lead} title={when} sub={pick.text} onClick={event => growLeaf(event.currentTarget.querySelector('.g-mini'), () => goTo({ name: 'today', date: pick.date }))} />]
    const add = () => { const item = pickItem(card, pick, readNow(), c.data.settings.remindBefore); if (item) addTo(item) }
    return [<Row key={i} lead={lead} title={when} sub={pick.text} action={pickItem(card, pick, c.now, c.data.settings.remindBefore) ? <IconButton icon="add" label={`Add to calendar, ${when}`} onClick={add} /> : undefined} />]
  })
}

function someoneRows(card: Extract<ChatCard, { type: 'someone' }>, c: Ctx): Piece | null {
  const who = person(c, card.personId)
  if (!who) return null
  const sub = card.text ?? peopleRows(c.data, c.now).find(p => p.id === who.id)?.sub
  return { rows: [<OpenRow key={who.id} lead={<PersonMark face={markOf(who)} />} title={who.name} sub={sub} href={`#/people/${encodeURIComponent(who.id)}`} />],
    below: <Button kind="quiet" size="s" icon="text" onClick={() => openSheet('reach', who.id)}>Write to {callName(c.data.people, who)}</Button> }
}

function noteRows(card: Extract<ChatCard, { type: 'notes' }>, c: Ctx): ReactNode[] {
  return card.items.flatMap((item, i): ReactNode[] => {
    const who = person(c, item.personId), note = (who?.notes ?? c.data.notes).find(n => n.id === item.id)
    if (!note) return []
    const at = new Date(note.at), when = c.f.day(at, { year: year(at, c) })
    return [<button key={i} type="button" className="g-notes" onClick={() => openSheet('note', note.id, who ? { with: who.id } : {})}>
      <span>{note.text}</span><span className="g-sub">{who ? `${callName(c.data.people, who)}, ${when}` : when}</span></button>]
  })
}

function rowsRows(card: Extract<ChatCard, { type: 'rows' }>): ReactNode[] {
  return card.items.map((item, i) => {
    const lead = leadsTo(item.to), icon = isIcon(item.icon) ? <span className="g-start-i"><Icon name={item.icon as IconName} /></span> : undefined
    const link = lead?.kind === 'app' || lead?.kind === 'phone' ? { href: lead.href } : lead ? { onClick: () => go(lead) } : {}
    return <Row key={i} lead={icon} title={item.title} sub={item.sub} end={lead?.kind === 'app' || lead?.kind === 'sheet' ? chevron : undefined} {...link} />
  })
}

function Words({ card, at, c }: { card: Extract<ChatCard, { type: 'words' }>; at: string; c: Ctx }) {
  const who = person(c, card.personId), text = useRef<HTMLParagraphElement>(null)
  const copy = () => void copyText(card.text).then(ok => {
    if (ok) { toast('Copied.'); return }
    if (text.current) getSelection()?.selectAllChildren(text.current)
    toast(copyAdvice(deviceWord(), /Mac/.test(navigator.platform)))
  })
  return <div className="g-card g-draft">
    <p ref={text} className="g-voice">{card.text}</p>
    <div className="g-btns">
      {who ? <Button size="s" icon="text" onClick={() => openSheet('reach', who.id, { card: at })}>Change or send</Button>
        : canShare() && <Button size="s" icon="share" onClick={() => shareText(card.text)}>Send</Button>}
      <Button kind="quiet" size="s" icon="copy" onClick={copy}>Copy</Button>
    </div>
  </div>
}

type Call = { label: string; lead: Extract<Lead, { kind: 'phone' | 'web' }> }
/** Only a phone, a text, a mail or a page may be called. */
const callsOf = (card: Extract<ChatCard, { type: 'calls' }>): Call[] => card.items.flatMap(item => { const lead = leadsTo({ href: item.href }); return lead?.kind === 'phone' || lead?.kind === 'web' ? [{ label: item.label, lead }] : [] })

function Calls({ items }: { items: Call[] }) {
  const icon = (href: string): IconName => href.startsWith('tel:') ? 'phone' : href.startsWith('sms:') ? 'text' : href.startsWith('mailto:') ? 'mail' : 'web'
  return <div className="g-calls">{items.map(({ label, lead }, i) => <Button key={i} wide kind={i ? 'quiet' : 'ink'} icon={icon(lead.href)} href={lead.href}
    {...(lead.kind === 'web' ? { target: '_blank', rel: 'noopener noreferrer' } as object : {})}>{label}</Button>)}</div>
}

/** One card as a piece of the answer. Null when what it shows is gone. */
function pieceOf(card: ChatCard, index: number, at: string, c: Ctx): Piece | null {
  const rows = (list: ReactNode[]): Piece | null => list.length ? { rows: list } : null
  switch (card.type) {
    case 'day': return { rows: [<DayRow key={index} date={card.date} level={card.level} text={card.text} c={c} />] }
    case 'moon-date': return { rows: [<DayRow key={index} date={card.date} lunar c={c} />] }
    case 'dates': return rows(datesRows(card, c))
    case 'agenda': return rows(agendaRows(card, c))
    case 'prep': { const row = meetingRow(c, card.meetingId); return row ? { rows: [<MeetingLine key={index} row={row} />] } : null }
    case 'goal-list': return rows(goalRows(c.data, card.horizon, c.now).filter(g => !card.goalId || g.id === card.goalId).flatMap(g => {
      const goal = c.data.goals.find(x => x.id === g.id)
      return goal ? [<GoalRow key={g.id} row={g} goal={goal} now={c.now} />] : []
    }))
    case 'someone': return someoneRows(card, c)
    case 'notes': return rows(noteRows(card, c))
    case 'rows': return rows(rowsRows(card))
    case 'words': return { alone: <Words card={card} at={at} c={c} /> }
    case 'calls': { const items = callsOf(card); return items.length ? { alone: <Calls items={items} /> } : null }
    case 'draft': return draftIsStranded(card, c.data) ? null : { alone: <DraftCard card={card} cardRef={at} data={c.data} now={c.now} /> }
    default: return null
  }
}

/** The cards of one answer as they were said. A card whose record is gone is left out; when nothing is left, one line says so. Cards of the first version are not drawn and are not missed. */
export default function Cards({ message, data, now }: { message: ChatMessage; data: AppData; now: Date }) {
  const raw = Array.isArray(message.cards) ? message.cards : []
  if (!raw.length) return null
  const c: Ctx = { data, now, f: formatOf(data.settings) }, boxes: ReactNode[] = []
  let run: { rows: ReactNode[]; below: ReactNode[] } | null = null, wanted = 0
  const close = () => {
    if (run) boxes.push(<div className="g-card g-acard" key={`box${boxes.length}`}><div className="g-rows">{run.rows}</div>{run.below.length > 0 && <div className="g-btns">{run.below}</div>}</div>)
    run = null
  }
  raw.forEach((value, index) => {
    const card = readCard(value)
    if (card && isOldCard(card)) return
    wanted++
    const piece = card && pieceOf(card, index, cardRef(message.id, index), c)
    if (!piece) return
    if ('alone' in piece) { close(); boxes.push(<Fragment key={index}>{piece.alone}</Fragment>); return }
    run ??= { rows: [], below: [] }
    run.rows.push(...piece.rows)
    if (piece.below) run.below.push(piece.below)
  })
  close()
  if (wanted && !boxes.length) return <p className="g-sub">{GONE_LINE}</p>
  return <>{boxes}</>
}
