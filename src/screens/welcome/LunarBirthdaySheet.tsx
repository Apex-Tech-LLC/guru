import { useRef, useState } from 'react'
import { Button, Check, DraftNote, Field, Form, MiniLeaf, Note, Select, Sheet, TextInput } from '../../parts'
import type { SheetProps } from '../../lib/sheet'
import { readRoute } from '../../router'
import { useApp } from '../../state/store'
import { readDraft, useDraft } from '../../state/drafts'
import { updateProfile } from '../../state/actions'
import { canChiYear, leapMonthOf, solarToLunar } from '../../engine/lunar'
import { formatOf } from '../../lib/format'
import { readNow } from '../../lib/now'
import { tell } from '../../lib/tell'
import { BIRTH_DRAFT, birthdayForm, birthdayPatch, boxesOf, westernBirthday, writeBirthday } from './birth'
import { datePage } from './WelcomeParts'
import '../../styles/screens/welcome.css'

export default function LunarBirthdaySheet({ close }: SheetProps) {
  const { profile, settings } = useApp(), route = readRoute(), inWelcome = route.name === 'welcome' && route.step === 1
  const [source] = useState(() => inWelcome ? readDraft(BIRTH_DRAFT, birthdayForm(profile)) : birthdayForm(profile))
  const [initial] = useState(() => {
    const at = source.date ? new Date(source.date + 'T12:00') : null, lunar = at ? solarToLunar(at.getDate(), at.getMonth() + 1, at.getFullYear()) : null
    return { day: lunar ? String(lunar.day) : '', month: lunar ? String(lunar.month) : '', year: lunar ? String(lunar.year) : '', leap: lunar?.leap ?? false }
  })
  const [form, set, clear, left] = useDraft('lunar-birthday', initial), [error, setError] = useState(''), body = useRef<HTMLFormElement>(null)
  const change = (value: typeof form) => { set(value); setError('') }
  const leapMonth = form.year ? leapMonthOf(Number(form.year)) : 0, leap = Number(form.month) === leapMonth && form.leap
  const date = form.day && form.month && form.year ? westernBirthday(Number(form.day), Number(form.month), Number(form.year), leap) : null
  const tooLate = date && date > `${readNow().getFullYear()}-${String(readNow().getMonth() + 1).padStart(2, '0')}-${String(readNow().getDate()).padStart(2, '0')}`
  const wrong = form.day && form.month && form.year && !date ? 'That lunar month did not have this day. Check the day or the leap month.' : tooLate ? 'That day is still ahead.' : ''
  const [opened] = useState(() => ({ name: profile.name, birth: profile.birth, sampleBirth: profile.sampleBirth, paperBirthDate: profile.paperBirthDate, discovery: profile.discovery }))
  const save = () => {
    if (!date || wrong) {
      setError(wrong || 'Enter the lunar day, month and year.')
      const fields = body.current?.querySelectorAll<HTMLInputElement | HTMLSelectElement>('input,select')
      ;(fields && [...fields].find(field => !field.value) || fields?.[0])?.focus()
      return
    }
    const edited = { ...source, date, boxes: boxesOf(date) }
    const saved = inWelcome ? (writeBirthday(edited), { ok: true as const, value: undefined }) : updateProfile(birthdayPatch(edited, Intl.DateTimeFormat().resolvedOptions().timeZone, opened))
    if (saved.ok) { clear(); close() }
    tell(saved, inWelcome ? 'Birthday chosen.' : 'Birthday saved.')
  }
  const page = date ? datePage(date) : null
  return <Sheet title="Your lunar birthday" onClose={close} foot={<Button wide onClick={save}>Use this date</Button>}>
    <form ref={body} className="g-submit" onSubmit={event => { event.preventDefault(); save() }}>{left && <DraftNote onStartOver={clear} />}<Form>
      <div className="g-pair"><Field label="Day" error={wrong || (error && !form.day ? 'Enter the lunar day.' : null)}><TextInput inputMode="numeric" value={form.day} onChange={event => change({ ...form, day: event.target.value })} /></Field><Field label="Lunar month" error={error && !form.month ? 'Choose the lunar month.' : null}><Select value={form.month} onChange={event => change({ ...form, month: event.target.value, leap: false })}><option value="">Lunar month</option>{Array.from({ length: 12 }, (_, i) => <option key={i + 1} value={i + 1}>Tháng {i + 1}{i === 0 ? ' (Giêng)' : i === 11 ? ' (Chạp)' : ''}</option>)}</Select></Field></div>
      <Field label="Lunar year" error={error && !form.year ? 'Choose the lunar year.' : null}><Select value={form.year} onChange={event => change({ ...form, year: event.target.value, leap: false })}><option value="">Lunar year</option>{Array.from({ length: readNow().getFullYear() - 1899 }, (_, i) => readNow().getFullYear() - i).map(year => <option key={year} value={year}>{canChiYear(year)}, {year}</option>)}</Select></Field>
      {!!leapMonth && Number(form.month) === leapMonth && <div className="g-checkline"><Check label="Leap month" on={form.leap} onChange={value => change({ ...form, leap: value })} /><span>Leap month</span></div>}
    </Form><button hidden type="submit" tabIndex={-1}>Continue</button></form>
    {date && !wrong && page && <Note lead={<MiniLeaf day={page.day} number={page.number} />} title={formatOf(settings).day(new Date(date + 'T12:00'), { weekday: true, year: true })}>This is the same day in the Western calendar.</Note>}
  </Sheet>
}
