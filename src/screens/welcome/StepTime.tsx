import { useRef, useState } from 'react'
import { Button, Card, Chips, DraftNote, Form, Group, PlaceField, Segmented, StepPage, TimeField, LinkButton } from '../../parts'
import { formPatch, updateProfile } from '../../state/actions'
import { useApp } from '../../state/store'
import { formatOf } from '../../lib/format'
import { tell } from '../../lib/tell'
import { useFormDraft, clockNote, savedBirth, TIME_DRAFT, timeForm, timeParts, type TimeForm } from './birth'
import { moveStep, StepTop, useStepPage, type StepProps } from './WelcomeParts'

export default function StepTime({ route, day, next, back }: StepProps) {
  const { profile, settings } = useApp(), [opened] = useState(() => ({ birth: profile.birth, discovery: profile.discovery })), [initial] = useState(() => timeForm(profile))
  const [form, set, clear, left] = useFormDraft(`${TIME_DRAFT}/${initial.date ?? 'none'}`, initial)
  const [error, setError] = useState<string | null>(null), body = useRef<HTMLFormElement>(null)
  useStepPage(day, 2)
  const save = (value = form, find = false) => {
    if (!profile.birth || profile.sampleBirth) {
      setError('Enter your birthday first.')
      return false
    }
    if (value.knows === 'yes' && !value.time && !find) {
      setError('Enter the time, or choose Roughly or No idea.')
      body.current?.querySelector<HTMLInputElement>('input[type="time"]')?.focus()
      return false
    }
    const before = opened, result = updateProfile(formPatch(before, { ...before, birth: savedBirth(value, profile.birth), discovery: value.found ? before.discovery : undefined }))
    if (!result.ok) { tell(result, 'Birth details saved.'); return false }
    return true
  }
  const find = (value = form) => {
    if (!value.place) {
      set({ ...value, finding: true })
      setError('Choose the city where you were born first.')
      body.current?.querySelector<HTMLInputElement>('input[role="combobox"]')?.focus()
      return
    }
    if (save(value, true)) { set({ ...value, finding: false }); moveStep('find', route.edit) }
  }
  const change = (patch: Partial<TimeForm>) => { set({ ...form, ...patch, found: undefined }); setError(null) }
  const clock = (time: string) => new Date('2000-01-01T' + time)
  const foundSpan = form.found ? formatOf(settings).range(clock(form.found.from), clock(form.found.to)) : null
  const note = initial.date ? clockNote(initial.date, form.place, form.knows === 'yes' ? form.time : null) : null
  return <StepPage day={day} top={<StepTop step={2} edit={route.edit} back={back} next={next} />} foot={<Button size="l" wide onClick={() => { if (save()) { clear(); next() } }}>{route.edit ? 'Save' : 'Next'}</Button>}>
    <h1 tabIndex={-1} className="g-ask-h">What time were you born?</h1><p className="g-sub">With the time, GURU can also read how people meet you and what calms you.</p>
    <form className="g-submit" ref={body} onSubmit={event => { event.preventDefault(); if (save()) { clear(); next() } }}>
      {left && <DraftNote onStartOver={clear} />}
      <Form><Group label="Do you know it?"><Segmented label="Birth time" value={form.knows} onChange={knows => change({ knows: knows as TimeForm['knows'] })} options={[{ value: 'yes', label: 'Yes' }, { value: 'roughly', label: 'Roughly' }, { value: 'no', label: 'No idea' }]} /></Group>
        {form.knows === 'yes' && <><TimeField label="Time of birth" value={form.time} error={!form.time && initial.date ? error : null} onChange={time => change({ time })} />{note && <p className="g-hint">{note}</p>}</>}
        {form.knows === 'roughly' && <Group label="Which part of the day?"><Chips label="Part of the day" value={form.part} onChange={values => change({ part: values[0], time: null })} options={timeParts} /></Group>}
        <PlaceField label="Where were you born?" value={form.place} onChange={place => { const value = { ...form, place, found: undefined }; set(value); setError(null); if (place && form.finding) find(value) }} />
      </Form>
      {error && (form.knows !== 'yes' || !!form.time || !initial.date) && <p className="g-error">{error}{!initial.date && <LinkButton onClick={() => moveStep(1, route.edit)}>Enter my birthday</LinkButton>}</p>}
      {form.knows !== 'yes' && <Card className="g-offer"><p className="g-strong">{foundSpan ? `Most likely ${foundSpan}` : 'GURU can narrow it down'}</p><p className="g-sub">{foundSpan ? 'GURU worked this out from your answers. You can answer again, or choose a part of the day.' : 'Up to seven quick questions about how you are. It takes a minute.'}</p><Button kind="quiet" size="s" icon="star" onClick={() => find({ ...form, found: undefined })}>{foundSpan ? 'Answer again' : 'Find my time'}</Button></Card>}
      <button hidden type="submit" tabIndex={-1}>Continue</button>
    </form>
  </StepPage>
}
