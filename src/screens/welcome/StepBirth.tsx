import { useRef, useState } from 'react'
import { Button, DraftNote, Field, Form, LinkButton, StepPage, TextInput } from '../../parts'
import { openSheet } from '../../lib/sheet'
import { tell } from '../../lib/tell'
import { updateProfile } from '../../state/actions'
import { useApp } from '../../state/store'
import { birthdayPatch, useBirthday } from './birth'
import { BirthdayField, datePage, finishWelcome, StepLeaf, type StepProps } from './WelcomeParts'

export default function StepBirth({ route, next, back }: StepProps) {
  const { profile } = useApp(), { form, set, clear, left } = useBirthday(profile)
  const [wrong, setWrong] = useState<string | null>(null), body = useRef<HTMLFormElement>(null), [reset, setReset] = useState(0)
  const day = form.date ? datePage(form.date).day : 'blank'
  const [opened] = useState(() => ({ name: profile.name, birth: profile.birth, sampleBirth: profile.sampleBirth, paperBirthDate: profile.paperBirthDate, discovery: profile.discovery }))
  const save = () => {
    if (!form.date) {
      setWrong(wrong ?? 'Enter your day, month and year of birth.')
      const fields = body.current?.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[aria-label="Day"],[aria-label="Month"],[aria-label="Year"]')
      const missing = fields && [...fields].find(field => !field.value)
      ;(missing || fields?.[0])?.focus()
      return
    }
    const result = updateProfile(birthdayPatch(form, Intl.DateTimeFormat().resolvedOptions().timeZone, opened))
    if (!result.ok) { tell(result, 'Birthday saved.'); return }
    clear()
    next()
  }
  return <StepPage day={day} top={<StepLeaf date={form.date} step={1} edit={route.edit} back={route.edit ? back : undefined} say={form.name.trim() ? `Nice to meet you, ${form.name.trim().split(/\s+/)[0]}.` : 'Hello. Which day is yours?'} />} foot={<Button size="l" wide className={!form.date ? 'g-next-quiet' : ''} onClick={save}>{route.edit ? 'Save' : 'Next'}</Button>}>
    <form ref={body} className="g-submit" onSubmit={event => { event.preventDefault(); save() }}>
      {left && <DraftNote onStartOver={() => { clear(); setReset(reset + 1); setWrong(null) }} />}
      <Form key={reset}><Field label="What should GURU call you?"><TextInput autoComplete="given-name" placeholder="Your first name" value={form.name} onChange={event => set({ ...form, name: event.target.value })} /></Field>
        <BirthdayField label="When were you born?" birthday="own" value={form.date} boxes={form.boxes} error={wrong} onEdit={(date, boxes, error) => { set({ ...form, date, boxes }); setWrong(error) }} />
      </Form>
      <div className="g-step-links"><LinkButton onClick={() => openSheet('lunar-birthday')}>I only know the lunar date</LinkButton>{form.date && <LinkButton onClick={() => openSheet('two-birthdays')}>My papers show another date</LinkButton>}{!route.edit && !form.date && <><LinkButton onClick={() => openSheet('restore')}>Restore a backup</LinkButton><LinkButton onClick={finishWelcome}>Look around first</LinkButton></>}</div>
      <button hidden type="submit" tabIndex={-1}>Continue</button>
    </form>
  </StepPage>
}
