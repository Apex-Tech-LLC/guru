import { useState } from 'react'
import { Answers, Chip, DoSkip, DraftNote, Field, Form, Icon, IconButton, LinkButton, OpenRow, CheckRow, Rows, Section, Sheet, Swatch, TextArea, TextInput } from '../../parts'
import type { SheetProps } from '../../lib/sheet'
import { openSheet } from '../../lib/sheet'
import { useApp } from '../../state/store'
import { useDraft } from '../../state/drafts'
import { tickFollowUp, updateMeeting } from '../../state/actions'
import { nextUp, prepFor } from '../../reading/people'
import { addTo } from '../../lib/addTo'
import { useNow } from '../../lib/now'
import { tell } from '../../lib/tell'
import type { Meeting } from '../../types'
import { answers, MissingMeeting, useMeetingDraft } from './common'
import { endAt } from './better'
import '../../styles/screens/meetings.css'

export default function PrepSheet(props: SheetProps) {
  const data = useApp(), now = useNow(), id = props.id ?? nextUp(data, now)?.id
  const meeting = data.meetings.find(m => m.id === id && !m.cancelled)
  return meeting ? <Prep key={meeting.id} {...props} meeting={meeting} /> : <MissingMeeting close={props.close} gone={!!props.id} />
}
function Prep({ meeting, close }: SheetProps & { meeting: Meeting }) {
  const data = useApp(), now = useNow(), prep = prepFor(data, meeting.id, now)!
  const [person, setPerson] = useState(0), [opener, setOpener] = useState(0), [editing, edit] = useState(false)
  const [goalDraft, writeGoal, clearGoal, goalLeft] = useDraft(`prep-goal:${meeting.id}`, { text:meeting.goal ?? '' })
  const [goal, setGoal] = useState(goalDraft.text)
  const [draft, setDraft, clearDraft, left] = useMeetingDraft(data, meeting, now)
  const block = prep.blocks[person] ?? prep.blocks[0], start = new Date(meeting.start), end = endAt(start, meeting.minutes)
  const during = start <= now && end > now, after = end <= now
  const saveGoal = () => {
    if (goal.trim() === (meeting.goal ?? '')) { edit(false); return }
    const result = updateMeeting(meeting.id, { goal: goal.trim() || undefined })
    if (result.ok) { clearGoal(); edit(false) }
    tell(result, 'Goal saved.')
  }
  return <Sheet title={prep.title} onClose={close}>
    {goalLeft && <DraftNote onStartOver={() => { clearGoal(); setGoal(meeting.goal ?? '') }} />}
    {during && <Form>{left && <DraftNote onStartOver={clearDraft} />}<Field label="Write down what matters"><TextArea value={draft.note} onChange={e => setDraft({ ...draft, note: e.target.value })} /></Field></Form>}
    {after && <Form><div className="g-field"><p className="g-lab">How did it go?</p><Answers label="How did it go?" value="" options={answers} onChange={said => openSheet('debrief', meeting.id, { said })} /></div></Form>}
    <p className="g-sub g-when">{prep.day}, {prep.when}.{prep.until ? ` Starts ${prep.until}.` : ''}</p>
    {prep.hour && <div className="g-hour"><Swatch kind={prep.hour.kind} /><p><b>{prep.hour.label}</b>{prep.hour.text}</p></div>}
    {prep.blocks.length > 1 && <div className="g-chips g-whose" role="group" aria-label="Whose advice">{prep.blocks.map((b,i) => <Chip key={b.face?.id ?? i} on={i === person} onClick={() => { setPerson(i); setOpener(0) }}>{b.face?.first}</Chip>)}</div>}
    {prep.goal && !editing ? <div className="g-aim"><p className="g-sub">You want</p><p className="g-voice">{prep.goal}</p><IconButton icon="edit" label="Change your goal" onClick={() => { setGoal(meeting.goal ?? ''); edit(true) }} /></div> : <div className="g-aimf" onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); saveGoal() } }}><Field label="What do you want from this?"><TextInput autoFocus={editing} placeholder="One clear thing" value={goal} onChange={e => { setGoal(e.target.value); writeGoal({ text:e.target.value }) }} onBlur={saveGoal} /></Field></div>}
    <Section title={`Say this first${prep.blocks.length > 1 ? ` to ${block.face?.first}` : ''}`} end={<LinkButton icon="redo" onClick={() => setOpener((opener + 1) % block.openers.length)}>Try another</LinkButton>}><blockquote className="g-quote">{block.openers[opener]}</blockquote></Section>
    <DoSkip do={block.do} skip={block.skip} />
    {!!(block.open.length || block.note) && <Section title={`Last time with ${block.face?.first}`}>
      {!!block.open.length && <Rows>{block.open.map(f => <CheckRow key={f.id} title={f.text} sub={f.due} on={false} onChange={() => tell(tickFollowUp(block.face!.id, f.id), 'Done.')} />)}</Rows>}
      {block.note && <div className="g-notes"><p>{block.note.text}</p><p className="g-sub">{block.note.when}</p></div>}
    </Section>}
    <div className="g-rows g-rem">
      {!meeting.source && <OpenRow lead={<Icon name="add" />} title="Put it in my calendar" sub={`With a reminder ${data.settings.remindBefore} minutes before`} onClick={() => addTo({ uid: `meeting-${meeting.id}`, title: meeting.title, start, end, place: meeting.place, alarms: [data.settings.remindBefore] })} />}
      <OpenRow lead={<Icon name="edit" />} title="Change the meeting" sub="Time, people or place" onClick={() => openSheet('meeting', meeting.id)} />
    </div>
  </Sheet>
}
