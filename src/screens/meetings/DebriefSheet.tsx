import { useLayoutEffect, useRef, useState } from 'react'
import { Answers, Button, Chips, DraftNote, Field, Form, Group, PickPeople, Sheet, TextArea, TextInput } from '../../parts'
import type { SheetProps } from '../../lib/sheet'
import { openSheet } from '../../lib/sheet'
import { useApp } from '../../state/store'
import { saveDebrief } from '../../state/actions'
import { meetingRows, prepFor, toDebrief } from '../../reading/people'
import { isoDate } from '../../engine/dates'
import { hourRead } from '../../reading/day'
import { useNow } from '../../lib/now'
import { tell } from '../../lib/tell'
import type { Meeting } from '../../types'
import { answers, enterSave, facesOf, MissingMeeting, useMeetingDraft } from './common'
import { endAt } from './better'
import Due from './Due'
import '../../styles/screens/meetings.css'

export default function DebriefSheet(props: SheetProps) {
  const data = useApp(), now = useNow(), id = props.id ?? toDebrief(data, now)?.id
  const meeting = data.meetings.find(m => m.id === id && !m.cancelled)
  return meeting ? <Debrief key={meeting.id} {...props} meeting={meeting} /> : <MissingMeeting close={props.close} gone={!!props.id} debrief />
}
function Debrief({ meeting, close, values }: SheetProps & { meeting: Meeting }) {
  const data = useApp(), now = useNow(), prep = prepFor(data, meeting.id, now)!
  const [draft, set, clear, left] = useMeetingDraft(data, meeting, now, ['well', 'mixed', 'hard'].includes(values.said) ? values.said : '')
  const [error, setError] = useState(''), box = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => { if (['well','mixed','hard'].includes(values.said)) set({ ...draft,outcome:values.said }) }, [values.said])
  if (endAt(new Date(meeting.start), meeting.minutes) > now) return <Sheet title={prep.title} onClose={close} foot={<Button wide onClick={() => openSheet('prep', meeting.id)}>Open prep</Button>}><p>This meeting is not over yet.</p></Sheet>
  const save = () => {
    if (!draft.outcome) { setError('Choose how it went.'); box.current?.querySelector<HTMLButtonElement>('.g-answer')?.focus(); return }
    if (!draft.personIds.length && (draft.note.trim() || draft.next.trim())) { setError('Choose who was there to keep your note and next step.'); box.current?.querySelector<HTMLButtonElement>('[aria-label="Who was there?"] button')?.focus(); return }
    if (draft.next.trim() && (!draft.due || !draft.followUpPersonIds.length)) {
      setError(draft.due ? 'Choose who the next step is for.' : 'Choose when to see the next step.')
      box.current?.querySelector<HTMLElement>(draft.due ? '[aria-label="Who is the next step for?"] button' : '[aria-label="When to see it"] input')?.focus()
      return
    }
    const start = new Date(meeting.start)
    const work = !draft.personIds.length || data.people.some(p => draft.personIds.includes(p.id) && ['boss','coworker','report','co-founder','client','investor'].includes(p.role))
    const result = saveDebrief({ meetingId: meeting.id, outcome: draft.outcome as NonNullable<Meeting['outcome']>,
      said: hourRead(data, start, endAt(start, meeting.minutes), work ? 'work' : 'personal', meeting.id)?.kind,
      note: draft.note, personIds: draft.personIds, followUpPersonIds: draft.followUpPersonIds,
      followUp: { text: draft.next, due: draft.due || undefined } })
    if (result.ok) { clear(); close() }
    tell(result, 'Saved. It is there before you meet again.')
  }
  const names = facesOf(data, now).filter(p => draft.personIds.includes(p.id))
  const row = meetingRows(data,isoDate(new Date(meeting.start)),now).find(m => m.id === meeting.id)
  const title = `${prep.title}${row?.with ? ` with ${row.with}` : ''}`
  return <Sheet title={title} onClose={close} foot={<Button wide onClick={save}>Save</Button>}>
    <p className="g-sub g-when">{prep.day}, {prep.when}.</p>
    {left && <DraftNote onStartOver={clear} />}
    <div ref={box} className="g-debrief-form"><Form onKeyDown={enterSave(save)}>
      <Group label="How did it go?"><Answers label="How did it go?" value={draft.outcome} options={answers} onChange={outcome => { set({ ...draft, outcome }); setError('') }} /></Group>
      {!meeting.attendeeIds.length && <PickPeople label="Who was there?" people={facesOf(data, now)} value={draft.personIds} multi onChange={personIds => set({ ...draft, personIds, followUpPersonIds: personIds })} />}
      {!!draft.personIds.length && <>
        <Field label="Anything to remember?"><TextArea value={draft.note} onChange={e => set({ ...draft, note: e.target.value })} /></Field>
        <Group label="Something to do next?" hint={names.length === 1 ? `You see it again before your next meeting with ${names[0].first}.` : 'You see it again before your next meeting.'}>
          <TextInput aria-label="Something to do next?" value={draft.next} onChange={e => set({ ...draft, next: e.target.value })} />
          {names.length > 1 && <Chips label="Who is the next step for?" value={draft.followUpPersonIds} multi options={names.map(p => ({ value: p.id, label: p.first }))} onChange={followUpPersonIds => set({ ...draft, followUpPersonIds })} />}
          <Due value={draft.due} now={now} onChange={due => set({ ...draft, due })} />
        </Group>
      </>}
      {error && <p className="g-error" role="alert">{error}</p>}
    </Form></div>
  </Sheet>
}
