import { useState } from 'react'
import { Button, DayToggles, DraftNote, Form, Group, Sheet, TimeField } from '../../parts'
import { focusMissing } from '../../lib/focus'
import { tell } from '../../lib/tell'
import type { SheetProps } from '../../lib/sheet'
import { formPatch, updateSettings } from '../../state/actions'
import { useDraft } from '../../state/drafts'
import { useApp } from '../../state/store'
import { hoursOf, timeOf } from '../welcome/birth'
import { inDialog, saveOnEnter, spanProblems, textOf } from './common'

const NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const DAYS = [1, 2, 3, 4, 5, 6, 0].map(i => ({ value: String(i), short: NAMES[i][0], full: NAMES[i] }))

/** The days GURU counts as work, and the hours. With no day at all the hours stay as they were. */
export default function WorkSheet({ close }: SheetProps) {
  const { settings } = useApp()
  const [opened] = useState(() => ({ workdays: settings.workdays, workHours: settings.workHours }))
  const [initial] = useState(() => ({ days: settings.workdays.map(String), start: timeOf(settings.workHours[0]), end: timeOf(settings.workHours[1]) }))
  const [form, set, clear, left] = useDraft('me-work', initial), [problems, setProblems] = useState<[string | null, string | null]>([null, null])
  const days = Array.isArray(form.days) ? form.days.filter(day => typeof day === 'string') : [], start = textOf(form.start), end = textOf(form.end)
  const save = () => {
    const found = days.length ? spanProblems(start, end) : [null, null] as const
    if (found[0] || found[1]) { setProblems([found[0], found[1]]); focusMissing(inDialog()); return }
    const workHours: [number, number] = days.length ? [hoursOf(start), hoursOf(end)] : opened.workHours
    const result = updateSettings(formPatch(opened, { workdays: days.map(Number).sort((a, b) => a - b), workHours }))
    if (!result.ok) { tell(result, ''); return }
    clear(); close(); tell(result, 'Your work days are saved.')
  }
  return <Sheet title="Work" onClose={close} foot={<Button wide onClick={save}>Save</Button>}>
    {left && <DraftNote onStartOver={() => { clear(); setProblems([null, null]) }} />}
    <Form onKeyDown={saveOnEnter(save)}>
      <Group label="You work on"><DayToggles label="Work days" value={days} onChange={next => set({ days: next, start, end })} items={DAYS} /></Group>
      {days.length > 0 && <div className="g-two">
        <TimeField label="Work starts" value={start} error={problems[0]} onChange={value => { set({ days, start: value ?? '', end }); setProblems([null, problems[1]]) }} />
        <TimeField label="Work ends" value={end} error={problems[1]} onChange={value => { set({ days, start, end: value ?? '' }); setProblems([problems[0], null]) }} />
      </div>}
    </Form>
  </Sheet>
}
