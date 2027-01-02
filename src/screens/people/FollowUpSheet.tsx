import { useState } from 'react'
import { Button, Chip, DateField, DraftNote, Field, Form, Group, Icon, PersonMark, Sheet, SwitchRow, TextInput, TimeField } from '../../parts'
import type { AppData, FollowUp, Person } from '../../types'
import { todayLink } from '../../services/thirtyDays'
import { reminderItem } from '../../engine/calendarPlan'
import { addDays, isoDate, parseIsoDate, startOfDay } from '../../engine/dates'
import { firstName } from '../../engine/names'
import { draftAt, settleDraft } from '../../ask/cards'
import { addFollowUp, deleteFollowUp, updateFollowUp } from '../../state/actions'
import { useDraft } from '../../state/drafts'
import { useApp, validDay } from '../../state/store'
import { addTo } from '../../lib/addTo'
import { readNow, useNow } from '../../lib/now'
import { tell } from '../../lib/tell'
import { readSheet, type SheetProps } from '../../lib/sheet'
import { focusMissing } from '../../lib/focus'
import { Gone, inDialog, markOf, saveOnEnter } from './support'
import { Whose, personOf, useLeave } from './own'

type When = 'today' | 'tomorrow' | 'monday' | 'week' | 'pick' | 'none'
/** All the form shows, and nothing else: drafts are written into the saved backup. */
interface Draft { text: string; when: When; date: string | null; at: string | null; calendar: boolean; who: string | null }
const CHOICES: { value: When; label: string; icon?: 'plan' }[] = [{ value: 'today', label: 'Today' }, { value: 'tomorrow', label: 'Tomorrow' }, { value: 'monday', label: 'Monday' }, { value: 'week', label: 'In a week' }, { value: 'pick', label: 'Pick a date', icon: 'plan' }, { value: 'none', label: 'No date' }]

/** The day each quick choice means, counted from today. */
function dayFor(when: 'today' | 'tomorrow' | 'monday' | 'week', now: Date): string {
  const today = startOfDay(now), plus = when === 'today' ? 0 : when === 'tomorrow' ? 1 : when === 'week' ? 7 : (8 - today.getDay()) % 7 || 7
  return isoDate(addDays(today, plus))
}

/** A quick choice is worked out when it is saved, so a form left open overnight still means what the words say. */
function dueOf(draft: Draft, now: Date): string | undefined {
  if (draft.when === 'none') return undefined
  return draft.when === 'pick' ? draft.date ?? undefined : dayFor(draft.when, now)
}

const named = (saved: Pick<FollowUp, 'text' | 'due' | 'at'>): Draft => ({ text: saved.text, when: saved.due ? 'pick' : 'none', date: saved.due ?? null, at: saved.at ?? null, calendar: false, who: null })
/** Whether that hour of that day is still to come. */
const ahead = (day: string, at: string, now: Date) => parseIsoDate(day, ...at.split(':').map(Number) as [number, number]) > now

/** What the form starts with: a saved reminder, the card of the conversation it was opened from, or a new one, for the day and the person it was asked for. */
function startOf(data: AppData, saved: FollowUp | undefined, owner: Person | undefined, values: SheetProps['values']): Draft {
  if (saved) return { ...named(saved), who: owner?.id ?? null }
  const card = draftAt(data, values.card)
  if (card?.kind === 'follow-up') return { ...named(card), who: personOf(data.people, card.personId) }
  const due = values.due && validDay(values.due) ? values.due : null
  return { text: '', when: due ? due === isoDate(readNow()) ? 'today' : 'pick' : 'none', date: due && due !== isoDate(readNow()) ? due : null, at: null, calendar: false, who: personOf(data.people, values.with) }
}

function Editor({ saved, owner, values, close }: { saved: FollowUp | undefined; owner: Person | undefined; values: SheetProps['values']; close(): void }) {
  const data = useApp(), now = useNow(), leave = useLeave(values.from, close)
  const [first] = useState(() => startOf(data, saved, owner, values))
  const [key] = useState(() => saved?.id ?? values.card ?? personOf(data.people, values.with) ?? 'new')
  const [draft, setDraft, clear, left] = useDraft<Draft>(`follow-up:${key}`, first)
  const [tried, setTried] = useState(false), [wrong, setWrong] = useState<string | null>(null)
  const set = (patch: Partial<Draft>) => setDraft({ ...draft, ...patch })
  const who = saved ? owner?.id ?? null : personOf(data.people, draft.who ?? undefined)
  const person = saved ? owner : data.people.find(p => p.id === who)
  const noText = !draft.text.trim(), noDate = draft.when === 'pick' && !draft.date
  const due = dueOf(draft, now), coming = !!due && !!draft.at && ahead(due, draft.at, now)

  function save() {
    setTried(true)
    if (noText) return focusMissing(inDialog(), 'input')
    if (noDate || wrong) return focusMissing(inDialog(), '[aria-label="Day"]')
    const day = dueOf(draft, readNow()), at = day && draft.at ? draft.at : undefined, text = draft.text.trim()
    let id = saved?.id
    if (saved) {
      const patch = { ...(text !== saved.text ? { text } : {}), ...(day !== saved.due ? { due: day } : {}), ...(at !== saved.at ? { at } : {}) }
      if (Object.keys(patch).length && !tell(updateFollowUp(who, saved.id, patch), 'Reminder saved.')) return
    } else {
      const result = addFollowUp(who, { text, ...(day ? { due: day } : {}), ...(at ? { at } : {}) })
      if (!tell(result, 'Reminder saved.') || !result.ok) return
      id = result.value
      settleDraft(values.card, id)
    }
    clear()
    // The calendar is asked in this very tap: `addTo` may open its own sheet, which then must stay.
    if (draft.calendar && day && at && id && ahead(day, at, readNow())) addTo(reminderItem({ id, title: person ? `${firstName(person.name)}: ${text}` : text, date: day, at }, todayLink()))
    if (readSheet()?.name !== 'calendar-app') leave()
  }
  const remove = () => { if (saved && tell(deleteFollowUp(who, saved.id), 'Reminder deleted.')) { clear(); leave() } }
  const choose = (when: When) => set({ when, date: when === 'pick' ? draft.date : null, ...(when === 'none' ? { at: null, calendar: false } : {}) })

  return <Sheet title="A reminder" onClose={leave} foot={<>
    <Button wide onClick={save}>Save</Button>
    {saved && <button type="button" className="g-link g-del" onClick={remove}><Icon name="trash" small />Delete</button>}
  </>}>
    {left && <DraftNote onStartOver={() => { clear(); setWrong(null); setTried(false) }} />}
    {saved && person && <div className="g-who"><PersonMark face={markOf(person)} /><p><b>{person.name}</b></p></div>}
    <Form onKeyDown={saveOnEnter(save)}>
      <Field label="What needs doing?" error={tried && noText ? 'Write what needs doing.' : null}>
        <TextInput value={draft.text} autoComplete="off" onChange={e => set({ text: e.target.value })} />
      </Field>
      <Group label="When?">
        <div className="g-chips">{CHOICES.map(c => <Chip key={c.value} on={draft.when === c.value} icon={c.icon} onClick={() => choose(c.value)}>{c.label}</Chip>)}</div>
      </Group>
      {draft.when === 'pick' && <DateField label="Date" value={draft.date}
        error={tried ? wrong ?? (noDate ? 'Choose a date, or choose No date.' : null) : null}
        onChange={(date, problem) => { set({ date }); setWrong(problem) }} />}
      {draft.when !== 'none' && <div>
        <div className="g-two"><TimeField label="At what time?" value={draft.at} onChange={at => set({ at, ...(at ? {} : { calendar: false }) })} /></div>
        <p className="g-hint">You see it on Today from that day on. GURU cannot ring, but your calendar can.</p>
        {coming && <div className="g-rows"><SwitchRow title="Put it in my calendar too" on={draft.calendar} onChange={calendar => set({ calendar })} /></div>}
      </div>}
      {!saved && <Whose label="Who is it for?" none="Just me" value={who} onChange={id => set({ who: id })} />}
    </Form>
  </Sheet>
}

/** `follow-up:<id>` edits a saved one, without an id a new one is written, for `with` when that is a person, from a card with `card`. */
export default function FollowUpSheet({ id, values, close }: SheetProps) {
  const data = useApp()
  const mine = id ? data.reminders.find(f => f.id === id) : undefined
  const theirs = id && !mine ? data.people.flatMap(p => p.followUps.filter(f => f.id === id).map(f => ({ p, f })))[0] : undefined
  if (id && !mine && !theirs) return <Gone title="A reminder" text="This reminder is no longer here." close={close} />
  return <Editor key={id ?? 'new'} saved={mine ?? theirs?.f} owner={theirs?.p} values={values} close={close} />
}
