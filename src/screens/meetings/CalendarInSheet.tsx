import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { Button, CheckRow, Chips, DraftNote, Fold, Rows, Section, Segmented, Sheet } from '../../parts'
import type { SheetProps } from '../../lib/sheet'
import { useApp } from '../../state/store'
import { useDraft } from '../../state/drafts'
import { addDate, applyCalendar } from '../../state/actions'
import { fileTypes } from '../../lib/file'
import { tell } from '../../lib/tell'
import { readNow } from '../../lib/now'
import { formatOf } from '../../lib/format'
import { addDays } from '../../engine/dates'
import { firstName } from '../../engine/names'
import { readCalendar } from '../../services/importIcs'
import { CALENDAR_LIMIT, unzip, type CalendarFile } from '../../services/unzip'
import type { CalendarEntry, CalendarPlan, Person } from '../../types'
import { endAt } from './better'
import '../../styles/screens/meetings.css'

export default function CalendarInSheet({ close }: SheetProps) {
  const data = useApp(), [files, setFiles] = useState<CalendarFile[]>([]), [chosen, choose] = useState('')
  const [plan, setPlan] = useState<CalendarPlan | null>(null), [error, setError] = useState(''), [busy, setBusy] = useState(false)
  const request = useRef(0)
  useEffect(() => () => { request.current++ }, [])
  const preview = async (file: CalendarFile) => {
    const token = ++request.current
    setBusy(true); setError(''); setPlan(null); choose(file.name)
    try {
      const from = readNow(), next = await readCalendar(file.text, { file:file.name,from,to:addDays(from,30),zone:Intl.DateTimeFormat().resolvedOptions().timeZone,meetings:data.meetings })
      if (token === request.current) setPlan(next)
    } catch { if (token === request.current) setError('GURU could not read this calendar file. Export it again and try once more.') }
    finally { if (token === request.current) setBusy(false) }
  }
  const pickFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    const token = ++request.current
    setError(''); setPlan(null); setFiles([]); setBusy(true)
    try {
      if (file.size > CALENDAR_LIMIT + 1024 * 1024) throw new Error('This file is over 10 MB. Choose a smaller calendar file.')
      const next = /\.zip$/i.test(file.name) ? await unzip(await file.arrayBuffer()) : [{ name:file.name,text:await file.text() }]
      if (token !== request.current) return
      setFiles(next); await preview(next[0])
    } catch (error) { if (token === request.current) { setBusy(false); setError(error instanceof Error ? error.message : 'GURU could not read this file. Choose a calendar file.') } }
  }
  const chooser = <label className="g-meeting-file">Choose the file<input type="file" aria-label="Choose the file" accept={fileTypes('.ics,.zip,text/calendar,application/zip')} onChange={pickFile} /></label>
  const calendarChips = files.length > 1 && <div className="g-meeting-files"><Chips label="Which calendar?" value={chosen} options={files.map(f => ({value:f.name,label:f.name.replace(/\.ics$/i,'').split('/').pop()!}))} onChange={names => { const file = files.find(f => f.name === names[0]); if (file) void preview(file) }} /></div>
  return plan ? <CalendarPreview key={chosen} plan={plan} close={close} chooser={chooser} calendars={calendarChips} /> : <Sheet title="From your calendar" onClose={close} foot={<Button wide onClick={close}>Close</Button>}>
    <p className="g-sub">Bring the next 30 days from your calendar into GURU. You choose what to keep before anything is saved.</p>
    <div className="g-btns g-foot">{chooser}</div>{calendarChips}
    {busy && <p role="status">Reading your calendar…</p>}{error && <p className="g-error" role="alert">{error}</p>}
    <Fold title="How do I get it?"><div className="g-calendar-help">
      <p><b>Google Calendar</b><br />On a computer, open Settings, then Import &amp; export, and Export. Choose the ZIP here; GURU opens the calendars inside. <a href="https://support.google.com/calendar/answer/37111?hl=en" target="_blank" rel="noreferrer">Google’s steps</a></p>
      <p><b>Outlook</b><br />In classic Outlook, open your calendar and choose File, then Save Calendar. In More Options choose the date range, then save the .ics file. <a href="https://support.microsoft.com/en-us/outlook/export-an-outlook-calendar-to-google-calendar" target="_blank" rel="noreferrer">Microsoft’s steps</a></p>
      <p><b>Apple Calendar</b><br />On a Mac, select the calendar in the list and choose File, Export, then Export. Choose the .ics file here. <a href="https://support.apple.com/en-ie/guide/calendar/icl1023/mac" target="_blank" rel="noreferrer">Apple’s steps</a></p>
    </div></Fold>
  </Sheet>
}

const keyOf = (entry: CalendarEntry) => JSON.stringify([entry.source.calendar, entry.source.uid, entry.source.occurrence ?? ''])
const fold = (text: string) => text.normalize('NFD').replace(/\p{M}/gu,'').replace(/[đĐ]/g,'d').toLowerCase().trim()
export const calendarPeople = (entry: CalendarEntry, people: Person[]) => [...new Set(entry.people.flatMap(who => {
  const email = who.email?.trim().toLowerCase(), byEmail = email ? people.filter(p => p.email?.trim().toLowerCase() === email) : []
  const matches = byEmail.length ? byEmail : people.filter(p => fold(p.name) === fold(who.name))
  return matches.length === 1 ? [matches[0].id] : []
}))]
function CalendarPreview({ plan, close, chooser, calendars }: { plan: CalendarPlan; close(): void; chooser: React.ReactNode; calendars: React.ReactNode }) {
  const data = useApp(), format = formatOf(data.settings)
  const initial = Object.fromEntries([...plan.added.map(e => keyOf(e)), ...plan.changed.map(x => keyOf(x.entry)), ...plan.cancelled.map(x => 'cancel:'+x.id)].map(key => [key,true]))
  // Choices belong to this preview, so an older draft cannot preselect a new conflict.
  const signature = JSON.stringify([plan.added,plan.changed,plan.conflicts,plan.cancelled,plan.checkTime]).split('').reduce((n,c) => Math.imul(n ^ c.charCodeAt(0),16777619) >>> 0,2166136261)
  const [picked, setPicked, clear, left] = useDraft(`calendar-in:${plan.file}:${signature}`, initial)
  const [kept, keep] = useState<string[]>([])
  const toggle = (key: string, on: boolean) => setPicked({...picked,[key]:on})
  const picks = [...plan.added.map(entry => ({entry})), ...plan.changed.map(x => ({entry:x.entry,id:x.id,take:x.fields})), ...plan.conflicts.map(x => ({entry:x.entry,id:x.id,take:x.fields})), ...plan.checkTime.map(x => ({entry:x.entry}))].filter(x => picked[keyOf(x.entry)])
  const cancelled = plan.cancelled.filter(x => picked['cancel:'+x.id]).map(x => x.id), count = picks.length + cancelled.length
  const save = () => {
    if (!count) { clear(); close(); return }
    const result = applyCalendar(picks.map(p => {
      const existing = data.meetings.some(m => m.source && keyOf({ ...p.entry,source:m.source }) === keyOf(p.entry))
      return { ...p,attendeeIds:existing ? undefined : calendarPeople(p.entry,data.people) }
    }),cancelled)
    if (result.ok) { clear(); close() }
    tell(result, `${count === 1 ? 'Meeting' : 'Meetings'} saved.`)
  }
  const when = (entry: CalendarEntry) => {
    const start = new Date(entry.start), ids = calendarPeople(entry,data.people)
    return `${format.day(start,{weekday:true})}, ${format.range(start,endAt(start,entry.minutes))}${ids.length ? `, with ${ids.map(id => firstName(data.people.find(p => p.id === id)!.name)).join(' and ')}` : ''}`
  }
  const oldTime = (id: string) => { const meeting = data.meetings.find(m => m.id === id); return meeting ? format.time(new Date(meeting.start)) : '' }
  const section = (title: string, entries: CalendarEntry[], sub = when) => entries.length > 0 && <Section title={title} end={<span className="g-sub">{entries.length}</span>}><Rows>{entries.map(e => <CheckRow key={keyOf(e)} title={e.title} sub={sub(e)} on={!!picked[keyOf(e)]} onChange={on => toggle(keyOf(e),on)} />)}</Rows></Section>
  const nothing = !plan.added.length && !plan.changed.length && !plan.conflicts.length && !plan.cancelled.length && !plan.checkTime.length
  const leftTitle = plan.skipped.length && plan.skipped.every(x => x.why.includes('all-day')) ? `Left out: ${plan.skipped.length} all-day event${plan.skipped.length===1?'':'s'}` : `Left out: ${plan.skipped.length + plan.birthdays.length}`
  return <Sheet title="From your calendar" onClose={close} foot={<Button wide onClick={save}>{count ? `Save ${count} ${count === 1 ? 'meeting' : 'meetings'}` : 'Close'}</Button>}>
    <p className="g-sub">{plan.file}, the next 30 days. Nothing is saved until you press Save.</p>
    {left && <DraftNote onStartOver={clear} />}{calendars}
    {nothing && <p className="g-voice is-s g-calendar-choose">{plan.skipped.find(x => /older|could not read|empty|over 10 MB/.test(x.why))?.why ?? 'Nothing new in this file.'}</p>}
    {section('New',plan.added)}
    {section('Changed',plan.changed.map(x => x.entry),entry => {
      const changed = plan.changed.find(x => x.entry === entry)!
      return changed.fields.includes('start') ? `Was ${oldTime(changed.id)}, is now ${format.time(new Date(entry.start))}. Your notes stay.` : `${changed.fields.includes('title') ? 'The title changed.' : changed.fields.includes('place') ? 'The place changed.' : 'The length changed.'} Your notes stay.`
    })}
    {plan.conflicts.length > 0 && <Section title="You both changed it" end={<span className="g-sub">{plan.conflicts.length}</span>}>{plan.conflicts.map(x => <div className="g-choose" key={x.id}><p className="g-strong">{x.entry.title}</p><Segmented label={x.entry.title} value={picked[keyOf(x.entry)] ? 'theirs' : 'mine'} onChange={value => toggle(keyOf(x.entry),value === 'theirs')} options={[{value:'mine',label:`Keep mine, ${oldTime(x.id)}`},{value:'theirs',label:`Take theirs, ${format.time(new Date(x.entry.start))}`}]} /></div>)}</Section>}
    {plan.cancelled.length > 0 && <Section title="Cancelled"><Rows>{plan.cancelled.map(x => <CheckRow key={x.id} title={x.title} sub="Their organiser cancelled it. Your notes stay." on={!!picked['cancel:'+x.id]} onChange={on => toggle('cancel:'+x.id,on)} />)}</Rows></Section>}
    {section('Check the time',plan.checkTime.map(x => x.entry),entry => `${format.range(new Date(entry.start),endAt(new Date(entry.start),entry.minutes))} in a time zone GURU does not know. Choose it if that is your own time.`)}
    {!!(plan.skipped.length + plan.birthdays.length) && <Fold title={leftTitle}><Rows>{plan.skipped.map((x,i) => <div className="g-row" key={i}><span className="g-row-t"><b>{x.title}</b><span>{x.why}</span></span></div>)}{plan.birthdays.map((b,i) => <div className="g-calendar-pick" key={i}><p>{b.name}</p><p className="g-sub">Birthday, every year</p><Button kind="quiet" size="s" onClick={() => {
      const key = `${b.name}:${b.month}:${b.day}`
      if (kept.includes(key)) return
      const result = addDate({title:b.name,month:b.month,day:b.day,calendar:'solar'})
      if(result.ok) keep([...kept,key])
      tell(result,'Date kept, every year.')
    }}>{kept.includes(`${b.name}:${b.month}:${b.day}`) ? 'Date kept' : 'Keep the date'}</Button></div>)}</Rows><div className="g-calendar-choose">{chooser}</div></Fold>}
    {nothing ? <div className="g-calendar-choose">{chooser}</div> : !plan.skipped.length && !plan.birthdays.length && <Fold title="Choose another file">{chooser}</Fold>}
  </Sheet>
}
