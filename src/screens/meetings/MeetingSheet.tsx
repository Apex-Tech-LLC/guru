import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Button, Chips, DateField, DraftNote, Field, Form, Group, Icon, IconButton, PickPeople, Sheet, Swatch, TextArea, TextInput, TimeField } from '../../parts'
import type { SheetProps } from '../../lib/sheet'
import { openSheet } from '../../lib/sheet'
import { readNow, useNow } from '../../lib/now'
import { tell } from '../../lib/tell'
import { formatOf } from '../../lib/format'
import { useApp } from '../../state/store'
import { addMeeting, addPerson, deleteMeeting, formPatch, updateMeeting } from '../../state/actions'
import { useDraft } from '../../state/drafts'
import { draftAt, settleDraft } from '../../ask/cards'
import { hoursOf, hourRead } from '../../reading/day'
import { peopleRows } from '../../reading/people'
import { addDays, hhmm, isoDate, parseIsoDate } from '../../engine/dates'
import { asTitle, readSentence, type Sentence } from '../../engine/sentence'
import { ROLE_LABEL } from '../../engine/framing'
import type { Meeting, Role } from '../../types'
import { Tide } from '../../parts/Tide'
import { better, endAt, overlaps } from './better'
import { focusMissing } from '../../lib/focus'
import { enterSave } from './common'
import '../../styles/screens/meetings.css'

export default function MeetingSheet(props: SheetProps) {
  const data = useApp(), meeting = props.id ? data.meetings.find(m => m.id === props.id) : undefined
  return props.id && !meeting ? <Sheet title="Change the meeting" onClose={props.close} foot={<Button wide onClick={props.close}>Close</Button>}><p>This meeting is no longer here.</p></Sheet> : <MeetingForm key={props.id ?? 'new'} {...props} meeting={meeting} />
}
function MeetingForm({ close, id, values, meeting }: SheetProps & { meeting?: Meeting }) {
  const data = useApp(), now = useNow(), format = formatOf(data.settings)
  const [opened] = useState(meeting ? structuredClone(meeting) : undefined)
  const [typed] = useState(!meeting && !Object.keys(values).length)
  const busy = useMemo(() => data.meetings.filter(m => m.id !== id && !m.cancelled).map(m => ({ start: new Date(m.start), end: endAt(new Date(m.start), m.minutes) })), [data.meetings, id])
  const parser = (line: string) => {
    const input = { now:readNow(),people:data.people,dayFirst:format.dayFirst,waking:data.settings.waking,workHours:data.settings.workHours,workdays:data.settings.workdays,busy }
    const parsed = readSentence(line,input)
    if (parsed.said.time) return parsed
    return readSentence(line,{...input,windows:[parsed.start,...(parsed.said.day ? [] : [addDays(input.now,1)])].flatMap(d => hoursOf(data,d,input.now).windows)})
  }
  // "Change" on a card of Ask: the sheet starts from what the card proposed, as long as the card is still open.
  const [proposed] = useState(() => {
    const card = meeting ? null : draftAt(data, values.card)
    return card?.kind === 'meeting' ? card : null
  })
  const [initial] = useState(() => {
    const at = meeting?.start ?? proposed?.start ?? values.at
    const start = at && Number.isFinite(Date.parse(at)) ? new Date(at) : parser('').start
    return { line: '', title: meeting?.title ?? proposed?.title ?? values.title ?? '', attendeeIds: meeting?.attendeeIds ?? (proposed ? proposed.personIds.filter(x => data.people.some(p => p.id === x)) : values.with ? values.with.split(',').filter(x => data.people.some(p => p.id === x)) : []),
      date: isoDate(start), time: hhmm(start), minutes: String(meeting?.minutes ?? proposed?.minutes ?? (Number(values.minutes) || 30)), place: meeting?.place ?? proposed?.place ?? '', manual: [] as string[], newName: proposed?.names[0] ?? '', role:'' }
  })
  const [draft, set, clear, left] = useDraft(`meeting:${proposed ? values.card : id ?? 'new'}`, initial)
  const [read, setRead] = useState<Sentence | null>(null), [row, setRow] = useState<string | null>(!typed && !initial.title ? 'title' : null)
  const [error, setError] = useState('')
  const form = useRef<HTMLDivElement>(null), latest = useRef(draft)
  latest.current = draft
  const newName = draft.newName ?? '', role = draft.role ?? ''
  const setNewName = (newName: string) => set({ ...latest.current,newName })
  const setRole = (role: string) => set({ ...latest.current,role })
  useEffect(() => {
    if (!typed || !draft.line) return
    const timer = setTimeout(() => {
      const parsed = parser(latest.current.line), current = latest.current
      const fields = { title: asTitle(parsed.title, current.line), attendeeIds: parsed.attendeeIds, date: isoDate(parsed.start), time: hhmm(parsed.start), minutes: String(parsed.minutes), place: parsed.place }
      setRead(parsed)
      set({ ...current, ...Object.fromEntries(Object.entries(fields).filter(([key]) => !current.manual.includes(key))) })
    }, 240)
    return () => clearTimeout(timer)
  }, [draft.line, data.people])
  const change = (key: keyof typeof draft, value: string | string[]) => { set({ ...draft, [key]: value, manual: [...new Set([...draft.manual, key])] }); setError('') }
  const start = draft.date && /^\d{2}:\d{2}$/.test(draft.time) ? parseIsoDate(draft.date, ...draft.time.split(':').map(Number) as [number, number]) : null
  const minutes = Number(draft.minutes), end = start && endAt(start, minutes)
  const validTime = !!start && !!end && Number.isFinite(+start) && minutes > 0 && Number.isFinite(minutes)
  const day = useMemo(() => start && Number.isFinite(+start) ? hoursOf(data, start, now) : null, [data, draft.date, now])
  const work = !draft.attendeeIds.length || data.people.some(p => draft.attendeeIds.includes(p.id) && ['boss','coworker','report','co-founder','client','investor'].includes(p.role))
  const hour = validTime ? hourRead(data, start!, end!, work ? 'work' : 'personal', id ?? '') : null
  const offer = !draft.manual.includes('moved') && validTime && hour && day ? better({ start: start!, minutes, now, kind: hour.kind, hours: work ? data.settings.workHours : data.settings.waking, windows: day.windows, busy }) : null
  const window = offer && day?.windows.find(w => w.start <= offer.start && w.end > offer.start)
  const conflict = validTime && overlaps(start!, end!, busy) ? data.meetings.find(m => m.id !== id && !m.cancelled && overlaps(start!, end!, [{start:new Date(m.start),end:endAt(new Date(m.start),m.minutes)}])) : null
  const faces = peopleRows(data, now), chosen = faces.filter(p => draft.attendeeIds.includes(p.id))
  const save = () => {
    if (!draft.title.trim()) { setError('Give the meeting a title.'); setRow('title'); focusMissing(form.current, '[aria-label="Meeting title"]'); return }
    if (!validTime) { setError('Choose a day, time and a length greater than zero.'); setRow('time'); focusMissing(form.current, 'input[type="time"]'); return }
    const input = { title: draft.title.trim(), attendeeIds: draft.attendeeIds, start: start!.toISOString(), minutes, place: draft.place.trim() || undefined }
    const result = opened ? updateMeeting(opened.id, formPatch(opened, { ...opened, ...input })) : addMeeting(input)
    if (result.ok) { if (proposed) settleDraft(values.card, result.value as string); clear(); close() }
    tell(result, 'Saved. Open it before you go in.')
    if (result.ok && !opened && end! <= readNow()) openSheet('debrief', result.value as string)
  }
  const addUnknown = () => {
    if (!role) { setError('Choose who this person is to you.'); return }
    const result = addPerson({ name: newName, role: role as Role })
    if (result.ok) set({ ...draft,attendeeIds:[...draft.attendeeIds,result.value],manual:[...new Set([...draft.manual,'attendeeIds'])],newName:'',role:'' })
    tell(result, 'Person saved.')
  }
  const got = (name: string, icon: 'note'|'people'|'clock'|'pin', title: string, sub: string | undefined, editor: ReactNode) => <div className="g-got" key={name}>
    <Icon name={icon} />{row === name ? <div className="g-meeting-edit">{editor}<Button kind="quiet" size="s" onClick={() => setRow(null)}>Done</Button></div> : <><span className="g-row-t"><b>{title}</b>{sub && <span>{sub}</span>}</span><IconButton icon="edit" label={`Change ${name}`} onClick={() => setRow(name)} /></>}
  </div>
  return <Sheet title={id ? 'Change the meeting' : 'Add a meeting'} onClose={close} foot={<><Button wide onClick={save}>{id ? 'Save' : 'Save meeting'}</Button>{id && <button type="button" className="g-link g-del" onClick={() => { const result = deleteMeeting(id); if (result.ok) { clear(); close() } tell(result, 'Meeting deleted.') }}><Icon name="trash" small />Delete the meeting</button>}</>}>
    {left && <DraftNote onStartOver={() => { clear(); setRead(null) }} />}
    <div ref={form} onKeyDown={enterSave(save)}>
      {typed && <Form><Field label="Say it the way you would write it to a friend"><TextArea voice rows={2} className="is-two" value={draft.line} onChange={e => set({ ...draft, line: e.target.value })} /></Field></Form>}
      <div className="g-gots">
        {got('title', 'note', draft.title || 'Add a title', undefined, <Field label="Meeting title" error={error && !draft.title.trim() ? error : undefined}><TextInput aria-label="Meeting title" autoFocus value={draft.title} onChange={e => change('title', e.target.value)} /></Field>)}
        {got('people', 'people', chosen.map(p => p.name).join(', ') || 'Add people', chosen.length === 1 ? chosen[0].sub : undefined, <PickPeople label="Who is coming?" people={faces} value={draft.attendeeIds} multi onChange={ids => change('attendeeIds', ids)} onAdd={setNewName} />)}
        {got('time', 'clock', validTime ? `${format.day(start!, { weekday: true })}, ${format.range(start!, end!)}` : 'Choose the day and time', [read?.suggested && !draft.manual.includes('time') ? 'GURU chose a free hour for you.' : '',read?.repeats ? 'GURU adds this one. Repeating meetings come in with your calendar.' : ''].filter(Boolean).join(' ') || undefined, <><DateField label="Day" value={draft.date || null} onChange={date => change('date', date ?? '')} /><TimeField label="Time" value={draft.time} onChange={time => change('time', time ?? '')} /><Field label="Length in minutes"><TextInput type="number" min="1" value={draft.minutes} onChange={e => change('minutes', e.target.value)} /></Field></>)}
        {got('place', 'pin', draft.place || 'Add a place', undefined, <Field label="Place"><TextInput autoFocus value={draft.place} onChange={e => change('place', e.target.value)} /></Field>)}
      </div>
      {!draft.manual.includes('attendeeIds') && read?.ambiguous.map(a => <Group key={a.name} label={`Which ${a.name}?`}><Chips label={`Choose ${a.name}`} value={draft.attendeeIds} options={a.ids.map(id => ({ value:id,label:data.people.find(p => p.id === id)!.name }))} onChange={ids => change('attendeeIds', [...draft.attendeeIds, ...ids])} /></Group>)}
      {read?.unknown.filter(name => !data.people.some(p => p.name === name)).map(name => <div className="g-meeting-unknown" key={name}><p>{name} is not in GURU yet.</p>{newName !== name && <Button kind="quiet" size="s" onClick={() => setNewName(name)}>Add {name}</Button>}</div>)}
      {newName && <div className="g-meeting-new"><Field label="Name"><TextInput value={newName} onChange={e => setNewName(e.target.value)} /></Field><Group label="Who is this to you?"><Chips label="Role" value={role} options={Object.entries(ROLE_LABEL).map(([value,label]) => ({value,label}))} onChange={ids => setRole(ids[0])} /></Group><Button kind="quiet" onClick={addUnknown}>Add {newName}</Button></div>}
      {error && !(row === 'title' && !draft.title.trim()) && <p className="g-error" role="alert">{error}</p>}
    </div>
    {data.profile.birth && <div className="g-slot g-meeting-slot">{day?.tide && <Tide tide={day.tide} windows={day.windows} slot={validTime ? { start:start!,end:end! } : null} meetings={busy} paper height={150} clock={data.settings.clock} />}</div>}
    {hour && <div className="g-hour is-flat"><Swatch kind={hour.kind} /><p><b>{hour.label}</b>{offer && window ? `Better from ${format.range(offer.start, offer.end)}. ${window.kind === 'best' ? 'Best' : 'Good'} for ${window.title}.` : hour.text}</p>{offer && <Button kind="quiet" size="s" onClick={() => set({ ...draft, date:isoDate(offer.start),time:hhmm(offer.start), manual:[...new Set([...draft.manual,'time','date','moved'])] })}>Move to {format.time(offer.start)}</Button>}</div>}
    {conflict && <p className="g-meeting-warning">{conflict.attendeeIds.length ? `You meet ${faces.find(p => p.id === conflict.attendeeIds[0])?.first ?? 'someone'} then.` : `You have ${conflict.title} then.`}</p>}
  </Sheet>
}
