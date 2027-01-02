import { useLayoutEffect, useRef, useState } from 'react'
import { Button, Chip, DateField, DraftNote, Field, Fold, Form, Group, PlaceField, Select, Sheet, TextArea, TextInput, TimeField } from '../../parts'
import type { Person } from '../../types'
import { addPerson, updatePerson } from '../../state/actions'
import { useDraft } from '../../state/drafts'
import { useApp } from '../../state/store'
import { draftAt, settleDraft } from '../../ask/cards'
import { goTo, readRoute } from '../../router'
import { callName } from '../../engine/names'
import { fold } from '../../engine/places'
import { readNow, useNow } from '../../lib/now'
import { tell } from '../../lib/tell'
import type { SheetProps } from '../../lib/sheet'
import { CIRCLES, PRONOUNS, ROLES, addLabel, formOf, issues, missing, sourceOptions, toInput, toPatch, untouched, type PersonForm } from './form'
import { focusField, focusMissing } from '../../lib/focus'
import { Gone, Problem, saveOnEnter } from './support'

const FIELDS: Record<string, string> = { birthday: '[aria-label="Day"]', year: '[aria-label="Year"]', time: 'input[type="time"]', place: '[aria-label="City"],[aria-label="Change the city"]' }
const filled = (f: PersonForm) => !!(f.time || f.place || f.org || f.title || f.phone || f.email || f.pronoun || f.lives || f.manual.length)

function Editor({ person, values, close }: { person: Person | undefined; values: Record<string, string>; close(): void }) {
  const data = useApp(), now = useNow()
  const [opened] = useState(() => formOf(person, values.name?.trim() ?? ''))
  // Each name has its own draft, so an interrupted Kim never turns up in the form for Tom.
  // "Change" on a card of Ask: the birthday starts as the card proposed it, as long as the card is still open.
  const [proposed] = useState(() => {
    const card = person ? draftAt(data, values.card) : null
    return card?.kind === 'birthday' && card.personId === person?.id ? { ...opened, birthday: `${card.year ? `${String(card.year).padStart(4, '0')}-` : '--'}${String(card.month).padStart(2, '0')}-${String(card.day).padStart(2, '0')}` } : null
  })
  const [key] = useState(() => proposed ? `person:${values.card}` : person ? `person:${person.id}` : opened.name ? `person:new:${fold(opened.name)}` : 'person:new')
  const [draft, setForm, clear, left] = useDraft<PersonForm>(key, proposed ?? opened)
  const form: PersonForm = { ...(proposed ?? opened), ...draft }
  const [tried, setTried] = useState(false), [wrong, setWrong] = useState<string | null>(null)
  const role = useRef<HTMLDivElement>(null)
  const set = (patch: Partial<PersonForm>) => setForm({ ...form, ...patch })

  useLayoutEffect(() => {
    const selector = FIELDS[values.field ?? '']
    if (selector) focusField(document.querySelector('[role="dialog"]'), selector)
  }, [])

  const lack = missing(form), check = issues(form, now)
  function save() {
    setTried(true)
    if (wrong) return focusMissing(document.querySelector('[role="dialog"]'))
    if (lack === 'name') return focusMissing(document.querySelector('[role="dialog"]'), 'input')
    if (lack === 'role') return focusMissing(role.current, 'button')
    const at = readNow()
    if (person && untouched(opened, form, at)) { if (proposed) settleDraft(values.card, person.id); clear(); close(); return }
    const result = person ? updatePerson(person.id, toPatch(opened, form, at)) : addPerson(toInput(form, at))
    if (!result.ok) { tell(result, ''); return }
    if (proposed && person) settleDraft(values.card, person.id)
    clear()
    if (person) { close(); tell(result, 'Saved.'); return }
    const id = result.value as string, onPeople = readRoute().name === 'people', added = { name: form.name.trim() }
    close()
    if (onPeople) goTo({ name: 'people', id })
    tell(result, `${callName([...data.people, added], added)} is added.`)
  }
  const enter = saveOnEnter(save)
  const roles = form.role === 'co-founder' ? [...ROLES, { value: 'co-founder' as const, label: 'Co-founder' }] : ROLES

  return <Sheet title={person ? `Edit ${callName(data.people, person)}` : 'Add someone'} onClose={close}
    foot={<Button wide onClick={save}>{person ? 'Save' : addLabel(form)}</Button>}>
    {left && <DraftNote onStartOver={() => { clear(); setWrong(null); setTried(false) }} />}
    <Form onKeyDown={enter}>
      <Field label="Name" error={tried && lack === 'name' ? 'Write a name.' : null}>
        <TextInput value={form.name} autoComplete="off" onChange={e => set({ name: e.target.value })} />
      </Field>
      <div ref={role}><Group label="Who is this to you?">
        <div className="g-chips">{roles.map(r => <Chip key={r.value} on={form.role === r.value} onClick={() => set({ role: r.value })}>{r.label}</Chip>)}</div>
        {tried && lack === 'role' && <Problem>Choose who this is to you.</Problem>}
      </Group></div>
      <DateField label="Birthday" yearOptional birthday value={form.birthday} error={tried ? wrong : null}
        onChange={(birthday, problem) => { set({ birthday }); setWrong(problem) }}
        hint={<>Leave the year empty if you don&apos;t know it. A reminder still works.{check.birthday && <span className="g-issue">{check.birthday}</span>}</>} />
    </Form>
    <Form onKeyDown={enter}>
      <Field label="How do you know it?">
        <Select value={form.source} onChange={e => set({ source: e.target.value })}>{sourceOptions(opened.source).map(s => <option key={s}>{s}</option>)}</Select>
      </Field>
    </Form>
    <Fold title="More: birth time, city, company, phone" open={filled(opened) || values.field === 'time' || values.field === 'place'}>
      <Form onKeyDown={enter}>
        <TimeField label="Birth time" value={form.time || null} onChange={time => set({ time: time ?? '' })} hint={check.time ?? undefined} />
        <PlaceField label="Birth city" value={form.place} onChange={place => set({ place })} />
        <Field label="Company"><TextInput value={form.org} autoComplete="off" onChange={e => set({ org: e.target.value })} /></Field>
        <Field label="Job title"><TextInput value={form.title} autoComplete="off" onChange={e => set({ title: e.target.value })} /></Field>
        <Field label="Phone"><TextInput type="tel" value={form.phone} autoComplete="off" onChange={e => set({ phone: e.target.value })} /></Field>
        <Field label="Email"><TextInput type="email" value={form.email} autoComplete="off" onChange={e => set({ email: e.target.value })} /></Field>
        <Group label="Pronouns" hint="GURU writes “they” until you say.">
          <div className="g-chips">{PRONOUNS.map(p => <Chip key={p.label} on={form.pronoun === p.value} onClick={() => set({ pronoun: p.value })}>{p.label}</Chip>)}</div>
        </Group>
        <PlaceField label="Where they live now" value={form.lives} onChange={lives => set({ lives })} />
        <Group label="Stay in touch" hint="GURU tells you when it has been longer than this.">
          <div className="g-chips">{CIRCLES.map(c => <Chip key={c.value} on={form.circle === c.value} onClick={() => set({ circle: c.value })}>{c.label}</Chip>)}</div>
        </Group>
        <Field label="How they tick, in your words" hint="One line each. GURU shows these first.">
          <TextArea value={form.manual.join('\n')} onChange={e => set({ manual: e.target.value.split('\n') })} />
        </Field>
      </Form>
    </Fold>
  </Sheet>
}

/** `person` adds somebody, or edits the one in the address. */
export default function PersonSheet({ id, values, close }: SheetProps) {
  const data = useApp(), person = id ? data.people.find(p => p.id === id) : undefined
  if (id && !person) return <Gone title="A person" text="This person is no longer here." close={close} />
  return <Editor key={id ?? 'new'} person={person} values={values} close={close} />
}
