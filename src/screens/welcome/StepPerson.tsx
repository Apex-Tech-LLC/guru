import { useRef, useState } from 'react'
import { Button, Chips, DraftNote, Field, Form, Group, LinkButton, StepPage, TextInput } from '../../parts'
import type { Role } from '../../types'
import { addPerson, loadSampleAt } from '../../state/actions'
import { keepStorage } from '../../state/store'
import { useDraft } from '../../state/drafts'
import { tell } from '../../lib/tell'
import { readNow } from '../../lib/now'
import { boxesOf } from './birth'
import { BirthdayField, StepTop, useStepPage, type StepProps } from './WelcomeParts'

const roles: { value: Role; label: string }[] = [
  { value: 'boss', label: 'Boss' }, { value: 'coworker', label: 'Coworker' }, { value: 'report', label: 'My team' }, { value: 'client', label: 'Client' }, { value: 'investor', label: 'Investor' }, { value: 'friend', label: 'Friend' }, { value: 'family', label: 'Family' }, { value: 'partner', label: 'Partner' }, { value: 'dating', label: 'Dating' }, { value: 'other', label: 'Other' },
]
export default function StepPerson({ route, day, next, back }: StepProps) {
  const [form, set, clear, left] = useDraft('welcome-person', { name: '', role: '' as Role | '', date: null as string | null, boxes: boxesOf(null) })
  const [error, setError] = useState(''), [dateError, setDateError] = useState<string | null>(null), body = useRef<HTMLFormElement>(null)
  useStepPage(day, 5)
  const save = () => {
    void keepStorage()
    if (!form.name.trim() || !form.role) {
      setError(!form.name.trim() ? 'Enter their name.' : 'Choose who this is to you.')
      body.current?.querySelector<HTMLElement>(!form.name.trim() ? 'input' : '.g-chip')?.focus()
      return
    }
    const started = Object.values(form.boxes).some(Boolean)
    if (dateError || (started && !form.date)) {
      setDateError(dateError ?? 'Enter a day and month, or leave the birthday empty.')
      body.current?.querySelector<HTMLElement>('[aria-label="Day"]')?.focus()
      return
    }
    const result = addPerson({ name: form.name, role: form.role, ...(form.date ? { birth: { ...(form.date.startsWith('--') ? { monthDay: form.date.slice(2) } : { date: form.date }), dateTier: 'verified', timeTier: 'not_public', placeTier: 'not_public' } } : {}) })
    if (!result.ok) { tell(result, 'Person saved.'); return }
    clear(); next()
  }
  return <StepPage day={day} top={<StepTop step={5} edit={route.edit} back={back} next={() => { void keepStorage(); next() }} />} foot={<><Button size="l" wide onClick={save}>Add and go on</Button><LinkButton className="g-stop" onClick={() => { void keepStorage(); const result = loadSampleAt(readNow()); if (result.ok) { clear(); next() } else tell(result, 'Sample people are ready.') }}>Show me with sample people</LinkButton></>}>
    <h1 className="g-ask-h" tabIndex={-1}>Who do you deal with most this week?</h1><p className="g-sub">GURU helps you get ready for them. Nobody is told.</p>
    <form ref={body} className="g-submit" onSubmit={event => { event.preventDefault(); save() }}>{left && <DraftNote onStartOver={clear} />}<Form>
      <Field label="Name" error={error.startsWith('Enter') ? error : null}><TextInput value={form.name} onChange={event => { set({ ...form, name: event.target.value }); setError('') }} /></Field>
      <Group label="Who is this to you?"><Chips label="Role" options={roles} value={form.role} onChange={values => { set({ ...form, role: values[0] as Role }); setError('') }} />{error.startsWith('Choose') && <p className="g-error">{error}</p>}</Group>
      <BirthdayField label="Birthday" value={form.date} boxes={form.boxes} yearOptional birthday error={dateError} hint="Leave the year empty if you don't know it. A reminder still works." onEdit={(date, boxes, wrong) => { set({ ...form, date, boxes }); setDateError(wrong) }} />
    </Form><button hidden type="submit" tabIndex={-1}>Continue</button></form>
  </StepPage>
}
