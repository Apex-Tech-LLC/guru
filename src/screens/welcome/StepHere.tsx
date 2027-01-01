import { useRef, useState } from 'react'
import { Button, DayToggles, DraftNote, Form, Group, PlaceField, StepPage, TimeField } from '../../parts'
import { formPatch, updateProfile, updateSettings } from '../../state/actions'
import { useApp } from '../../state/store'
import { tell } from '../../lib/tell'
import { useFormDraft, hoursOf, timeOf } from './birth'
import { StepTop, useStepPage, type StepProps } from './WelcomeParts'

const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
export default function StepHere({ route, day, next, back }: StepProps) {
  const data = useApp(), [opened] = useState(() => ({ settings: { waking: data.settings.waking, workHours: data.settings.workHours, workdays: data.settings.workdays }, profile: { currentPlace: data.profile.currentPlace } })), [initial] = useState(() => ({ place: data.profile.currentPlace ?? null, wake: timeOf(data.settings.waking[0]), bed: timeOf(data.settings.waking[1]), days: data.settings.workdays.map(String), start: timeOf(data.settings.workHours[0]), end: timeOf(data.settings.workHours[1]) }))
  const [form, set, clear, left] = useFormDraft('welcome-here', initial), [error, setError] = useState(''), body = useRef<HTMLFormElement>(null)
  useStepPage(day, 4)
  const save = () => {
    if (!form.wake || !form.bed || (form.days.length && (!form.start || !form.end))) {
      setError('Enter the hours before going on, or choose Skip.')
      const fields = body.current?.querySelectorAll<HTMLInputElement>('input[type="time"]')
      if (fields) [...fields].find(field => !field.value)?.focus()
      return
    }
    if (form.wake === form.bed || (form.days.length && form.start === form.end)) {
      setError('Choose different start and end times.')
      body.current?.querySelectorAll<HTMLInputElement>('input[type="time"]')[form.wake === form.bed ? 1 : 3]?.focus()
      return
    }
    const settings = updateSettings(formPatch(opened.settings, { ...opened.settings, waking: [hoursOf(form.wake), hoursOf(form.bed)], workdays: form.days.map(Number), workHours: form.days.length ? [hoursOf(form.start), hoursOf(form.end)] : opened.settings.workHours }))
    if (!settings.ok) { tell(settings, 'Hours saved.'); return }
    const profile = updateProfile(formPatch(opened.profile, { ...opened.profile, currentPlace: form.place ?? undefined }))
    if (!profile.ok) { tell(profile, 'City saved.'); return }
    clear(); next()
  }
  return <StepPage day={day} top={<StepTop step={4} edit={route.edit} back={back} next={next} />} foot={<Button size="l" wide onClick={save}>Next</Button>}>
    <h1 className="g-ask-h" tabIndex={-1}>Where are you now, and when are you up?</h1><p className="g-sub">Good hours depend on the place. GURU only shows the ones you can use.</p>
    <form ref={body} className="g-submit" onSubmit={event => { event.preventDefault(); save() }}>{left && <DraftNote onStartOver={clear} />}<Form>
      <PlaceField label="City" value={form.place} zone={Intl.DateTimeFormat().resolvedOptions().timeZone} onChange={place => set({ ...form, place })} />
      <div className="g-two"><TimeField label="You get up" value={form.wake} onChange={wake => set({ ...form, wake: wake ?? '' })} /><TimeField label="You go to bed" value={form.bed} onChange={bed => set({ ...form, bed: bed ?? '' })} /></div>
      <Group label="You work on"><DayToggles label="Workdays" value={form.days} onChange={days => set({ ...form, days })} items={[1, 2, 3, 4, 5, 6, 0].map(i => ({ value: String(i), short: weekdays[i][0], full: weekdays[i] }))} /></Group>
      {form.days.length > 0 && <div className="g-two"><TimeField label="Work starts" value={form.start} onChange={start => set({ ...form, start: start ?? '' })} /><TimeField label="Work ends" value={form.end} onChange={end => set({ ...form, end: end ?? '' })} /></div>}
    </Form>{error && <p className="g-error">{error}</p>}<button hidden type="submit" tabIndex={-1}>Continue</button></form>
  </StepPage>
}
