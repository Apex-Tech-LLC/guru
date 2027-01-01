import { useRef, useState } from 'react'
import { Button, DraftNote, Form, Sheet } from '../../parts'
import type { SheetProps } from '../../lib/sheet'
import { readRoute } from '../../router'
import { useApp } from '../../state/store'
import { readDraft, useDraft } from '../../state/drafts'
import { updateProfile } from '../../state/actions'
import { tell } from '../../lib/tell'
import { BIRTH_DRAFT, birthdayForm, birthdayPatch, boxesOf, writeBirthday } from './birth'
import { BirthdayField } from './WelcomeParts'
import '../../styles/screens/welcome.css'

export default function TwoBirthdaysSheet({ close }: SheetProps) {
  const { profile } = useApp(), route = readRoute(), inWelcome = route.name === 'welcome' && route.step === 1
  const [source] = useState(() => inWelcome ? readDraft(BIRTH_DRAFT, birthdayForm(profile)) : birthdayForm(profile))
  const [initial] = useState(() => ({ date: source.date, paper: source.paper, boxes: source.boxes, paperBoxes: boxesOf(source.paper) }))
  const [form, set, clear, left] = useDraft('two-birthdays', initial), [error, setError] = useState(''), [wrong, setWrong] = useState<string | null>(null), body = useRef<HTMLFormElement>(null), [reset, setReset] = useState(0)
  const [opened] = useState(() => ({ name: profile.name, birth: profile.birth, sampleBirth: profile.sampleBirth, paperBirthDate: profile.paperBirthDate, discovery: profile.discovery }))
  const save = () => {
    if (!form.date || !form.paper || wrong) {
      setError(wrong ?? 'Enter both dates before saving.')
      const groups = body.current?.querySelectorAll<HTMLElement>('[role="group"]'), group = groups?.[!form.date ? 0 : 1]
      group?.querySelector<HTMLElement>('[aria-invalid="true"],input,select')?.focus()
      return
    }
    const edited = { ...source, date: form.date, boxes: form.boxes, paper: form.paper }
    const saved = inWelcome ? (writeBirthday(edited), { ok: true as const, value: undefined }) : updateProfile(birthdayPatch(edited, Intl.DateTimeFormat().resolvedOptions().timeZone, opened))
    if (saved.ok) { clear(); close() }
    tell(saved, inWelcome ? 'Birthdays chosen.' : 'Birthdays saved.')
  }
  return <Sheet title="Two birthdays" onClose={close} foot={<Button wide onClick={save}>Save both</Button>}>
    <p>Many families have one date they celebrate and another one on the papers. GURU reads your chart from the real one.</p>
    <form className="g-submit" ref={body} onSubmit={event => { event.preventDefault(); save() }}>{left && <DraftNote onStartOver={() => { clear(); setReset(reset + 1) }} />}<Form key={reset}>
      <BirthdayField label="The day you were really born" birthday="own" value={form.date} boxes={form.boxes} error={error && !form.date ? 'Enter the real birthday.' : null} onEdit={(date, boxes, error) => { set({ ...form, date, boxes }); setWrong(error); setError('') }} />
      <BirthdayField label="The date on your papers" birthday value={form.paper} boxes={form.paperBoxes} error={error && !form.paper ? 'Enter the date on the papers.' : null} hint="GURU keeps it beside the real one, so you can look it up when a form asks." onEdit={(paper, paperBoxes, error) => { set({ ...form, paper, paperBoxes }); setWrong(error); setError('') }} />
    </Form>{error && <p className="g-error">{error}</p>}{form.date && form.date === form.paper && <p className="g-hint">These are the same date.</p>}<button hidden type="submit" tabIndex={-1}>Continue</button></form>
  </Sheet>
}
