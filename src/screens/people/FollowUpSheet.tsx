import { useState } from 'react'
import { Button, Chip, DateField, DraftNote, Field, Form, Group, Icon, PersonMark, Sheet, TextInput } from '../../parts'
import type { FollowUp, Person } from '../../types'
import { addDays, isoDate, startOfDay } from '../../engine/dates'
import { addFollowUp, deleteFollowUp, updateFollowUp } from '../../state/actions'
import { useDraft } from '../../state/drafts'
import { useApp } from '../../state/store'
import { readNow } from '../../lib/now'
import { tell } from '../../lib/tell'
import type { SheetProps } from '../../lib/sheet'
import { focusMissing } from '../../lib/focus'
import { Gone, PersonChoice, Problem, inDialog, markOf, saveOnEnter } from './support'

type When = 'tomorrow' | 'monday' | 'week' | 'pick' | 'none'
interface Draft { text: string; when: When; date: string | null }
const CHOICES: { value: When; label: string }[] = [{ value: 'tomorrow', label: 'Tomorrow' }, { value: 'monday', label: 'Monday' }, { value: 'week', label: 'In a week' }, { value: 'pick', label: 'Pick a date' }, { value: 'none', label: 'No date' }]

/** The day each quick choice means, counted from today. */
function dayFor(when: 'tomorrow' | 'monday' | 'week', now: Date): string {
  const today = startOfDay(now), ahead = when === 'tomorrow' ? 1 : when === 'week' ? 7 : (8 - today.getDay()) % 7 || 7
  return isoDate(addDays(today, ahead))
}

/** A quick choice is worked out when it is saved, so a form left open overnight still means what the words say. */
function dueOf(draft: Draft, now: Date): string | undefined {
  if (draft.when === 'none') return undefined
  return draft.when === 'pick' ? draft.date ?? undefined : dayFor(draft.when, now)
}

function Editor({ first, saved, close }: { first: Person | undefined; saved: FollowUp | undefined; close(): void }) {
  const data = useApp()
  const [pid, setPid] = useState(first?.id ?? null), person = data.people.find(p => p.id === pid)
  const [draft, setDraft, clear, left] = useDraft<Draft>(saved ? `follow-up:${pid}:${saved.id}` : `follow-up:${pid ?? 'none'}`,
    { text: saved?.text ?? '', when: saved?.due ? 'pick' : 'none', date: saved?.due ?? null })
  const [tried, setTried] = useState(false), [wrong, setWrong] = useState<string | null>(null)
  const set = (patch: Partial<Draft>) => setDraft({ ...draft, ...patch })
  const noText = !draft.text.trim(), noDate = draft.when === 'pick' && !draft.date

  function save() {
    setTried(true)
    if (!person) return focusMissing(inDialog(), 'button')
    if (noText) return focusMissing(inDialog(), 'input')
    if (noDate || wrong) return focusMissing(inDialog(), '[aria-label="Day"]')
    const due = dueOf(draft, readNow())
    if (saved) {
      const patch = { ...(draft.text !== saved.text ? { text: draft.text } : {}), ...(due !== saved.due ? { due } : {}) }
      if (!Object.keys(patch).length) { clear(); close(); return }
      if (!tell(updateFollowUp(person.id, saved.id, patch), 'Follow-up saved.')) return
    } else if (!tell(addFollowUp(person.id, { text: draft.text, due }), 'Follow-up saved.')) return
    clear(); close()
  }
  const remove = () => { if (person && saved && tell(deleteFollowUp(person.id, saved.id), 'Follow-up deleted.')) { clear(); close() } }
  const choose = (when: When) => set({ when, date: when === 'pick' ? draft.date : null })

  return <Sheet title="A follow-up" onClose={close} foot={<>
    <Button wide onClick={save}>Save</Button>
    {saved && <button type="button" className="g-link g-del" onClick={remove}><Icon name="trash" small />Delete</button>}
  </>}>
    {left && <DraftNote onStartOver={() => { clear(); setWrong(null); setTried(false) }} />}
    {!person ? <>
      <PersonChoice label="Who is it for?" value={pid} onChange={setPid} />
      {tried && <Problem>Choose who this follow-up is for.</Problem>}
    </> : <>
      <div className="g-who"><PersonMark face={markOf(person)} /><p><b>{person.name}</b></p></div>
      <Form onKeyDown={saveOnEnter(save)}>
        <Field label="What needs doing?" error={tried && noText ? 'Write what needs doing.' : null}>
          <TextInput value={draft.text} autoComplete="off" onChange={e => set({ text: e.target.value })} />
        </Field>
        <Group label="When">
          <div className="g-chips">{CHOICES.map(c => <Chip key={c.value} on={draft.when === c.value} onClick={() => choose(c.value)}>{c.label}</Chip>)}</div>
        </Group>
        {draft.when === 'pick' && <DateField label="Date" value={draft.date} error={tried ? wrong ?? (noDate ? 'Choose a date, or choose No date.' : null) : null}
          onChange={(date, problem) => { set({ date }); setWrong(problem) }} />}
      </Form>
    </>}
  </Sheet>
}

/** `follow-up:<id>` edits a saved one, without an id a new one is written for `with`. */
export default function FollowUpSheet({ id, values, close }: SheetProps) {
  const data = useApp()
  const hit = id ? data.people.flatMap(p => p.followUps.filter(f => f.id === id).map(f => ({ p, f })))[0] : undefined
  if (id && !hit) return <Gone title="A follow-up" text="This follow-up is no longer here." close={close} />
  return <Editor key={id ?? 'new'} first={hit?.p ?? data.people.find(p => p.id === values.with)} saved={hit?.f} close={close} />
}
