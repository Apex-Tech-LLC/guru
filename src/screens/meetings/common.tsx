import type { KeyboardEvent } from 'react'
import { Button, Sheet } from '../../parts'
import type { AppData, Meeting } from '../../types'
import { useDraft } from '../../state/drafts'
import { peopleRows } from '../../reading/people'
import { openSheet } from '../../lib/sheet'
import { addDays, isoDate } from '../../engine/dates'

export const answers = [
  { value: 'well', label: 'Well', shape: 'best' as const },
  { value: 'mixed', label: 'Mixed', shape: 'even' as const },
  { value: 'hard', label: 'Hard', shape: 'careful' as const },
]
export const enterSave = (save: () => void) => (event: KeyboardEvent) => {
  if (event.key === 'Enter' && !event.nativeEvent.isComposing && event.target instanceof HTMLInputElement && !['button', 'file'].includes(event.target.type)) { event.preventDefault(); save() }
}
export const facesOf = (data: AppData, now: Date) => peopleRows(data, now)
export function MissingMeeting({ close, gone = false, debrief = false }: { close(): void; gone?: boolean; debrief?: boolean }) {
  return <Sheet title={debrief ? 'How did it go?' : 'Get ready'} onClose={close} foot={<Button wide onClick={gone ? close : () => openSheet('meeting')}>{gone ? 'Close' : 'Add a meeting'}</Button>}><p>{gone ? 'This meeting is no longer here.' : debrief ? 'There is no meeting to look back on yet.' : 'There is no meeting coming up.'}</p></Sheet>
}
export function useMeetingDraft(data: AppData, meeting: Meeting, now: Date, said = '') {
  const people = data.people.filter(p => meeting.attendeeIds.includes(p.id))
  const note = people.flatMap(p => p.notes).find(n => n.meetingId === meeting.id && n.kind === 'debrief')
  const follow = people.flatMap(p => p.followUps).find(f => f.meetingId === meeting.id && !f.doneAt)
  return useDraft(`debrief:${meeting.id}`, {
    outcome: said || meeting.outcome || '', note: note?.text ?? '', next: follow?.text ?? '',
    due: follow?.due ?? isoDate(addDays(now, 1)), personIds: meeting.attendeeIds,
    followUpPersonIds: follow ? people.filter(p => p.followUps.some(f => f.meetingId === meeting.id && !f.doneAt)).map(p => p.id) : meeting.attendeeIds,
  })
}
