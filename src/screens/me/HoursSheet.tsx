import { useState } from 'react'
import { Button, DraftNote, Form, Sheet, TimeField } from '../../parts'
import { focusMissing } from '../../lib/focus'
import { tell } from '../../lib/tell'
import type { SheetProps } from '../../lib/sheet'
import { formPatch, updateSettings } from '../../state/actions'
import { useDraft } from '../../state/drafts'
import { useApp } from '../../state/store'
import { hoursOf, timeOf } from '../welcome/birth'
import { inDialog, saveOnEnter, spanProblems, textOf } from './common'

/** The hours GURU shows good times in. Minutes and a bedtime after midnight are fine. */
export default function HoursSheet({ close }: SheetProps) {
  const { settings } = useApp()
  const [opened] = useState(() => ({ waking: settings.waking })), [initial] = useState(() => ({ wake: timeOf(settings.waking[0]), bed: timeOf(settings.waking[1]) }))
  const [form, set, clear, left] = useDraft('me-hours', initial), [problems, setProblems] = useState<[string | null, string | null]>([null, null])
  const wake = textOf(form.wake), bed = textOf(form.bed)
  const save = () => {
    const found = spanProblems(wake, bed)
    if (found[0] || found[1]) { setProblems(found); focusMissing(inDialog()); return }
    const result = updateSettings(formPatch(opened, { waking: [hoursOf(wake), hoursOf(bed)] }))
    if (!result.ok) { tell(result, ''); return }
    clear(); close(); tell(result, 'Your hours are saved.')
  }
  return <Sheet title="Hours you are up" onClose={close} foot={<Button wide onClick={save}>Save</Button>}>
    {left && <DraftNote onStartOver={() => { clear(); setProblems([null, null]) }} />}
    <p className="g-voice is-s">GURU only shows good hours while you are up.</p>
    <Form onKeyDown={saveOnEnter(save)}><div className="g-two">
      <TimeField label="You get up" value={wake} error={problems[0]} onChange={value => { set({ wake: value ?? '', bed }); setProblems([null, problems[1]]) }} />
      <TimeField label="You go to bed" value={bed} error={problems[1]} onChange={value => { set({ wake, bed: value ?? '' }); setProblems([problems[0], null]) }} />
    </div></Form>
  </Sheet>
}
