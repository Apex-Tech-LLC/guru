import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Button, Chip, DraftNote, Fold, Form, Group, LinkButton, Rows, Section, Sheet, SwitchRow } from '../../parts'
import type { SheetProps } from '../../lib/sheet'
import { deviceWord, isIos } from '../../lib/device'
import { useNow, readNow } from '../../lib/now'
import { useApp } from '../../state/store'
import { updateSettings } from '../../state/actions'
import { dropDraft, useDraft } from '../../state/drafts'
import { tell } from '../../lib/tell'
import { calendarChoiceRows, calendarStart, calendarSummary, morningKinds, nearestReminder, prepareThirtyDays, thirtyDays } from '../../services/thirtyDays'
import CalendarSteps from './CalendarSteps'
import NotePreview from './NotePreview'
import { calendarDevice } from './steps'

const labels = ['A note every morning', 'Your best time of the day', 'Before meetings', 'Birthdays', 'Follow-ups', 'Dates to remember']

export default function CalendarOutSheet({ close }: SheetProps) {
  const data = useApp(), now = useNow(), [start] = useState(() => calendarStart(data, now))
  const [initial] = useState(() => ({ kinds: data.settings.morning.kinds, minutes: nearestReminder(data.settings.remindBefore), from: start.chosen }))
  const [form, set, clear, left] = useDraft('calendar-out', initial)
  const [made, setMade] = useState(false), [again, setAgain] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState(''), [empty, setEmpty] = useState(false)
  // Choices left from another day may hold a start that is no longer offered
  const from = form.from === start.after || form.from === start.first ? form.from : start.chosen
  const ready = useMemo(() => prepareThirtyDays(data, now, from, form.minutes), [data, now, from, form.minutes])
  const rows = calendarChoiceRows(ready, form.minutes)
  const sentence = useRef<HTMLParagraphElement>(null), choices = useRef<HTMLDivElement>(null)
  const device = calendarDevice(isIos(), deviceWord(), data.settings.calendarApp), birth = !!data.profile.birth?.date && !data.profile.sampleBirth
  useLayoutEffect(() => { if (made) sentence.current?.focus({ preventScroll: true }) }, [made])
  const make = async () => {
    if (busy) return
    if (!ready.items.some(i => form.kinds.includes(i.kind))) {
      setEmpty(true); setError('There is nothing to add. Choose at least one kind.')
      const fold = choices.current?.querySelector('details'); if (fold) fold.open = true
      choices.current?.querySelector<HTMLElement>('summary')?.focus(); return
    }
    setBusy(true); setError('')
    try {
      const { result } = await thirtyDays(data, readNow(), { kinds: form.kinds, remindBefore: form.minutes, from }, ready)
      if (result === 'cancelled') return
      if (result === 'failed') { setError('GURU could not make the calendar file. Try again.'); return }
      const saved = updateSettings({ morning: { kinds: form.kinds }, remindBefore: form.minutes })
      if (!saved.ok) tell(saved, 'Calendar choices saved.')
      dropDraft('calendar-out'); setMade(true)
    } catch { setError('GURU could not make the calendar file. Try again.') } finally { setBusy(false) }
  }
  return <Sheet title="30 days in your calendar" onClose={close} foot={made ? <><Button wide onClick={() => { clear(); close() }}>Done</Button><LinkButton className="g-del" onClick={() => { setAgain(true); setMade(false) }}>Make the file again</LinkButton></> : <>
    {error && <p className="g-error">{error}</p>}<Button wide icon="save" busy={busy} onClick={() => { void make() }}>Make the file</Button>{device === 'ios' && <p className="g-sub g-mid">Then choose “Save to Files”.</p>}</>}>
    {made ? <><p className="g-voice" ref={sentence} tabIndex={-1}>The file is ready. Now bring it into your calendar.</p><CalendarSteps device={device} out /></> : <>
      <p>One file with your next 30 days. Your calendar can then remind you, even when GURU is closed.</p>
      {form.kinds.includes('brief') && <NotePreview preview={ready.preview} />}
      {start.question && !again && <Form><Group label="When should it start?" hint={start.hint + (from === start.first ? ' Did you add the last file? Delete its events first, or they stand there twice.' : '')}><div className="g-chips"><Chip on={from === start.after} onClick={() => set({ ...form, from: start.after })}>{start.afterLabel}</Chip><Chip on={from === start.first} onClick={() => set({ ...form, from: start.first })}>{start.firstLabel}</Chip></div></Group></Form>}
      <p className={start.question && !again ? 'g-foot' : undefined}>{calendarSummary(ready, form.kinds, data)}</p>
      {!birth && <p className="g-foot">Add your birthday to get mornings with your best hours. <LinkButton href="#/welcome/1">Add your birthday</LinkButton></p>}
      <div ref={choices}><Fold title="Choose what goes in" open={empty}>{left && !again && <DraftNote onStartOver={clear} />}<Rows>{morningKinds.map((kind, i) => !birth && (kind === 'brief' || kind === 'window') ? null : <SwitchRow key={kind} title={labels[i]} sub={rows[kind]} on={form.kinds.includes(kind)} onChange={on => { setEmpty(false); setError(''); set({ ...form, kinds: on ? [...form.kinds, kind] : form.kinds.filter(k => k !== kind) }) }} />)}</Rows>
      {(form.kinds.includes('prep') || form.kinds.includes('window')) && <Form><Group label="How long before?"><div className="g-chips">{[10, 30, 60].map(minutes => <Chip key={minutes} on={form.minutes === minutes} onClick={() => set({ ...form, minutes })}>{minutes === 60 ? '1 hour' : `${minutes} minutes`}</Chip>)}</div></Group></Form>}</Fold></div>
      <Section title="How it gets into your calendar"><CalendarSteps device={device} /></Section>
    </>}
  </Sheet>
}
