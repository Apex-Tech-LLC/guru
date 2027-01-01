import { useMemo, useState } from 'react'
import { Button, DraftNote, Form, LinkButton, MiniLeaf, Row, Icon, StepPage, TimeField, toast } from '../../parts'
import { useApp, getData, keepStorage } from '../../state/store'
import { formPatch, updateSettings } from '../../state/actions'
import { useDraft } from '../../state/drafts'
import { turnOnMornings, useMorningWay } from '../../pwa/mornings'
import { thirtyDays } from '../../services/thirtyDays'
import { useNow, readNow } from '../../lib/now'
import { tell } from '../../lib/tell'
import { formatOf } from '../../lib/format'
import { morningReading } from './reading'
import { hoursOf, timeOf } from './birth'
import { finishWelcome, StepTop, useStepPage, type StepProps } from './WelcomeParts'

export default function StepMorning({ route, day, next, back }: StepProps) {
  const data = useApp(), now = useNow(), available = useMorningWay(), [calendar, setCalendar] = useState(false)
  const way = calendar ? 'calendar' : available
  const [initial] = useState(() => ({ settings: data.settings, time: timeOf(data.settings.waking[0]) }))
  const [form, set, clear, left] = useDraft('welcome-morning', initial), [busy, setBusy] = useState(false), [error, setError] = useState('')
  const reading = useMemo(() => morningReading(data, now), [data, now])
  useStepPage(day, 6)
  const start = async () => {
    if (busy) return
    void keepStorage()
    if (!form.time) { setError('Choose the time for your morning note.'); document.querySelector<HTMLInputElement>('input[type="time"]')?.focus(); return }
    const saved = updateSettings(formPatch(initial.settings, { ...initial.settings, waking: [hoursOf(form.time), data.settings.waking[1]] }))
    if (!saved.ok) { tell(saved, 'Morning time saved.'); return }
    setBusy(true); setError('')
    try {
      if (way === 'calendar') {
        const { result } = await thirtyDays(getData(), readNow(), { kinds: data.settings.morning.kinds, remindBefore: data.settings.remindBefore })
        if (result === 'cancelled') return
        if (result === 'failed') { setError('GURU could not make the calendar file. You can try again later in Me.'); return }
        clear(); finishWelcome(); toast('Open the calendar file to add your morning notes.'); return
      }
      const permission = await turnOnMornings()
      if (!permission.ok) { setError(permission.why === 'denied' ? 'Mornings are not allowed. You can allow notifications in your browser settings, then turn them on in Me.' : 'GURU could not turn mornings on. You can try again later in Me.'); return }
      const result = updateSettings({ morning: { on: true } })
      if (!result.ok) { tell(result, 'Mornings are on.'); return }
      clear(); finishWelcome()
    } catch { setError('GURU could not turn mornings on. You can try again later in Me.') } finally { setBusy(false) }
  }
  const preview = new Date(now); if (form.time) { const [hour, minute] = form.time.split(':').map(Number); preview.setHours(hour, minute, 0, 0) }
  return <StepPage day={day} top={<StepTop step={6} edit={route.edit} back={back} next={() => { void keepStorage(); next() }} />} foot={<><Button size="l" wide busy={busy} onClick={() => { void start() }}>{way === 'calendar' ? 'Put them in my calendar' : 'Yes, every morning'}</Button><LinkButton className="g-stop" onClick={() => { void keepStorage(); finishWelcome() }}>No thanks</LinkButton></>}>
    <h1 className="g-ask-h" tabIndex={-1}>Want a note every morning?</h1><p className="g-sub">{way === 'calendar' ? 'GURU puts 30 mornings into your calendar, each with your best hour.' : way === 'browser' ? 'Each morning, when your browser wakes up.' : 'One short note. It works without internet.'}</p>
    <div className="g-bell"><MiniLeaf day={reading.day.key} number={reading.day.numeral} size="s" /><p><b>{reading.note}</b>{reading.day.line}</p><span>{formatOf(data.settings).time(preview)}</span></div>
    <form className="g-submit" onSubmit={event => { event.preventDefault(); void start() }}>{left && <DraftNote onStartOver={clear} />}<Form><div className="g-two"><TimeField label="What time?" value={form.time} onChange={time => set({ ...form, time: time ?? '' })} /></div></Form><button hidden type="submit" tabIndex={-1}>Continue</button></form>
    {way !== 'calendar' && <div className="g-rows g-foot"><Row lead={<Icon name="add" />} title="Put it in my calendar instead" sub="30 mornings, with your best hour each day" end={<Icon name="right" small />} onClick={() => setCalendar(true)} /></div>}
    {error && <p className="g-error g-foot">{error}</p>}
  </StepPage>
}
