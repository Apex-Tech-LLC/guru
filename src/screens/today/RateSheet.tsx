import { useMemo, useRef, useState } from 'react'
import { Answers, Button, DraftNote, Field, Form, MiniLeaf, Sheet, TextArea } from '../../parts'
import type { SheetProps } from '../../lib/sheet'
import { useApp } from '../../state/store'
import { useDraft } from '../../state/drafts'
import { formPatch, saveCheckIn } from '../../state/actions'
import { addDays, isoDate } from '../../engine/dates'
import { dayReading } from '../../reading/day'
import { askCheckIn } from '../../reading/recap'
import { formatOf } from '../../lib/format'
import { readNow, useNow } from '../../lib/now'
import { tell } from '../../lib/tell'
import { dateFromId } from './DayLeaf'
import { ratings } from './Sections'
import type { PulseRating } from '../../types'
import '../../styles/screens/today.css'

export default function RateSheet({ id, close }: SheetProps) {
  const data = useApp(), now = useNow()
  const [date] = useState(() => dateFromId(id, askCheckIn(data, now)?.date ?? isoDate(addDays(now, -1)))), key = isoDate(date)
  const saved = data.pulses.filter(p => p.date === key && !p.meetingId && new Date(p.at) <= now).sort((a, b) => b.at.localeCompare(a.at))[0]
  const [initial] = useState(() => ({ rating: saved?.rating ?? '' as PulseRating | '', note: saved?.note ?? '' }))
  const [draft, set, clear, left] = useDraft(`rate:${key}`, initial)
  const value = draft && typeof draft.note === 'string' && ['', 'spot_on', 'mixed', 'off'].includes(draft.rating) ? draft : initial
  const [error, setError] = useState(''), form = useRef<HTMLDivElement>(null)
  const reading = useMemo(() => dayReading(data, date, now), [data, key])
  const word = key === isoDate(now) ? 'today' : key === isoDate(addDays(now, -1)) ? 'yesterday' : formatOf(data.settings).day(date)
  const future = key > isoDate(now)
  const save = () => {
    if (key > isoDate(readNow())) { setError('That day is still ahead.'); return }
    if (!value.rating) { setError('Choose one answer.'); form.current?.querySelector<HTMLButtonElement>('.g-answer')?.focus(); return }
    const patch = formPatch(initial, value)
    const result = saveCheckIn({ date: key, rating: value.rating, ...('note' in patch ? { note: value.note } : {}), said: reading.quality ?? undefined })
    if (!result.ok) { tell(result, ''); return }
    clear(); close(); navigator.vibrate?.(8); tell(result, 'Saved.')
  }
  return <Sheet title={`Did ${word} match?`} onClose={close} foot={<Button wide onClick={future ? close : save}>{future ? 'Close' : 'Save'}</Button>}>
    {future ? <p>That day is still ahead.</p> : <>
      <div className="g-who"><MiniLeaf day={reading.key} number={reading.numeral} /><p className="g-voice is-s">{reading.say}</p></div>
      {left && <DraftNote onStartOver={() => { clear(); setError('') }} />}
      <div ref={form}><Form><Answers label={`Did ${word} match?`} value={value.rating} options={[...ratings]} onChange={rating => { set({ ...value, rating: rating as PulseRating }); setError('') }} />
        {error && <p className="g-error" role="alert">{error}</p>}
        <Field label="Anything to remember?"><TextArea value={value.note} onChange={e => set({ ...value, note: e.target.value })} /></Field>
      </Form></div>
    </>}
  </Sheet>
}
