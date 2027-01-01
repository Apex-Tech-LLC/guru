import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Button, DraftNote, Form, LinkButton, Row, Icon, StepBar, StepPage, TimeField, toast } from '../../parts'
import { useApp, keepStorage } from '../../state/store'
import { goTo } from '../../router'
import { updateSettings } from '../../state/actions'
import { morningsBlocked, turnOnMornings, useMorningWay } from '../../pwa/mornings'
import { prepareThirtyDays, thirtyDays } from '../../services/thirtyDays'
import { useNow, readNow } from '../../lib/now'
import { isoDate } from '../../engine/dates'
import { deviceWord, isIos } from '../../lib/device'
import { dropDraft } from '../../state/drafts'
import { focusMissing } from '../../lib/focus'
import { tell } from '../../lib/tell'
import { welcomeMorningReading } from './reading'
import CalendarSteps from '../mornings/CalendarSteps'
import NotePreview from '../mornings/NotePreview'
import { calendarDevice } from '../mornings/steps'
import { useFormDraft, hoursOf, timeOf } from './birth'
import { finishWelcome, StepTop, useStepPage, type StepProps } from './WelcomeParts'

export default function StepMorning({ route, day, next, back }: StepProps) {
  const data = useApp(), now = useNow(), available = useMorningWay(), blocked = morningsBlocked()
  const [calendar, setCalendar] = useState(false), [again, setAgain] = useState(false)
  const way = calendar || blocked ? 'calendar' : available
  const [initial] = useState(() => ({ time: timeOf(data.settings.waking[0]) }))
  const [form, set, clear, left] = useFormDraft('welcome-morning', initial)
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [missing, setMissing] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const own = useMemo(() => way === 'calendar' && form.time ? { ...data, settings: { ...data.settings, waking: [hoursOf(form.time), data.settings.waking[1]] as [number, number] } } : data, [data, form.time, way])
  const ready = useMemo(() => prepareThirtyDays(own, now), [own, now])
  const birth = !!data.profile.birth?.date && !data.profile.sampleBirth
  const done = !again && (data.settings.seen['thirty-days'] ?? '') >= isoDate(now)
  const device = calendarDevice(isIos(), deviceWord(), data.settings.calendarApp)
  const reading = welcomeMorningReading(data, way, ready)
  useStepPage(day, 6)
  useLayoutEffect(() => { heading.current?.focus({ preventScroll: true }) }, [way, done])
  const leaveBack = () => { void keepStorage(); back() }
  const finish = () => { void keepStorage(); clear(); finishWelcome() }
  const start = async () => {
    if (busy) return
    if (way === 'calendar' && !form.time) { setError(''); setMissing(true); focusMissing(document, 'input[type="time"]'); return }
    setBusy(true); setError('')
    try {
      if (way === 'calendar') {
        const { result } = await thirtyDays(own, readNow(), { kinds: data.settings.morning.kinds, remindBefore: data.settings.remindBefore }, ready)
        if (result === 'cancelled') return
        if (result === 'failed') { setError('GURU could not make the calendar file. You can try again later in Me.'); return }
        const saved = updateSettings({ waking: own.settings.waking })
        if (!saved.ok) tell(saved, 'Morning time saved.')
        void keepStorage(); dropDraft('welcome-morning'); setAgain(false); return
      }
      const permission = await turnOnMornings()
      if (!permission.ok) {
        if (permission.why === 'denied') setCalendar(true)
        setError(permission.why === 'denied' ? 'Mornings are not allowed. You can allow notifications in your browser settings, then turn them on in Me.' : permission.message ?? 'GURU could not turn mornings on. You can try again later in Me.'); return
      }
      const result = updateSettings({ morning: { on: true } })
      if (!result.ok) { tell(result, 'Mornings are on.'); return }
      toast('Mornings are on.'); finish()
    } catch { setError(way === 'calendar' ? 'GURU could not make the calendar file. You can try again later in Me.' : 'GURU could not turn mornings on. You can try again later in Me.') } finally { setBusy(false) }
  }
  const foot = !birth ? <><Button wide size="l" onClick={() => { void keepStorage(); goTo({ name: 'welcome', step: 1, edit: false }) }}>Add your birthday</Button><LinkButton className="g-stop" onClick={finish}>No thanks</LinkButton></> : done ? <><Button wide size="l" onClick={finish}>Done</Button><LinkButton className="g-stop" onClick={() => setAgain(true)}>Make the file again</LinkButton></> : <>
    {error && <p className="g-error">{error}</p>}<Button size="l" wide busy={busy} onClick={() => { void start() }}>{way === 'calendar' ? 'Put them in my calendar' : 'Yes, every morning'}</Button>{way === 'calendar' && device === 'ios' && <p className="g-sub g-mid">Then choose “Save to Files”.</p>}<LinkButton className="g-stop" onClick={finish}>No thanks</LinkButton></>
  return <StepPage day={day} top={done || !birth ? <StepBar step={6} onBack={leaveBack} /> : <StepTop step={6} edit={route.edit} back={leaveBack} next={() => { void keepStorage(); next() }} />} foot={foot}>
    <h1 className="g-ask-h" tabIndex={-1} ref={heading}>{done && birth ? 'Your mornings are in one file.' : 'Want a note every morning?'}</h1>
    {!birth ? <p className="g-sub">Add your birthday to get mornings with your best hours.</p> : done ? <><p className="g-sub">Two steps bring them into your calendar.</p><CalendarSteps device={device} out /></> : <>
      <p className="g-sub">{reading.intro}</p>
      <NotePreview preview={ready.preview} hour={way === 'calendar'} />
      {way === 'calendar' ? <>{reading.also && <p className="g-sub g-foot">{reading.also}</p>}<form className="g-submit" onSubmit={event => { event.preventDefault(); void start() }}>{left && <DraftNote onStartOver={clear} />}<Form><div className="g-two"><TimeField label="What time?" error={missing ? 'Choose the time for your morning note.' : null} value={form.time} onChange={time => { setMissing(false); set({ time: time ?? '' }) }} /></div></Form><button hidden type="submit" tabIndex={-1}>Continue</button></form></> : <div className="g-rows"><Row lead={<Icon name="add" />} title="Put it in my calendar instead" sub="30 mornings, with your best hour each day" end={<Icon name="right" small />} onClick={() => setCalendar(true)} /></div>}
    </>}
  </StepPage>
}
