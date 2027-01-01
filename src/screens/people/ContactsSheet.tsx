import { useRef, useState } from 'react'
import { Button, Check, Chip, Fold, Row, Rows, SearchInput, Section, Select, Sheet } from '../../parts'
import type { AppData, PeoplePlan, PersonDraft, Role } from '../../types'
import { parseIsoDate } from '../../engine/dates'
import { fold } from '../../engine/places'
import { applyPeople } from '../../state/actions'
import { useApp } from '../../state/store'
import { formatOf } from '../../lib/format'
import { isIos } from '../../lib/device'
import { fileTypes } from '../../lib/file'
import { tell } from '../../lib/tell'
import type { SheetProps } from '../../lib/sheet'
import { canPickContacts, pickContacts } from '../../services/contacts'
import { readContacts } from '../../services/importVcf'
import { ROLES } from './form'
import { focusMissing } from '../../lib/focus'
import { Problem, inDialog } from './support'

const WORK: Role[] = ['boss', 'coworker', 'report', 'client', 'investor']
const FEW = 5, SEARCH = 20
const HELP = { ios: 'On an iPhone or iPad: open Contacts, touch and hold a list, tap Export, then Save to Files. Choose that file here.',
  android: 'On Android: open Contacts, choose Fix and manage or Settings, then Export, and save a .vcf file. Choose that file here.',
  computer: 'On a computer: export your contacts as a vCard (.vcf) file from Google Contacts, Apple Contacts or Outlook. Choose that file here.' }
const WORDS: Record<string, string> = { phone: 'a phone number', email: 'an email address', org: 'a company', title: 'a job title', birthday: 'the birthday' }
const listOf = (items: string[]) => items.length < 2 ? items[0] ?? '' : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`
const people = (n: number) => `${n} ${n === 1 ? 'person' : 'people'}`
const only = (draft: PersonDraft, keys: string[]): PersonDraft => ({ name: draft.name, ...Object.fromEntries(keys.filter(k => k in draft).map(k => [k, draft[k as keyof PersonDraft]])) })

/** What is ticked. New people need a role before they can be added, so only a few start ticked; people already in GURU who only get something new always do. */
interface Choices { added: { chosen: boolean; role: Role | '' }[]; changed: boolean[]; replace: boolean[] }
const startWith = (plan: PeoplePlan): Choices => ({
  added: plan.added.map(() => ({ chosen: plan.added.length <= FEW, role: '' })), changed: plan.changed.map(() => true), replace: plan.questions.map(() => false),
})
const countOf = (c: Choices) => c.added.filter(a => a.chosen).length + c.changed.filter(Boolean).length + c.replace.filter(Boolean).length
function picksOf(plan: PeoplePlan, c: Choices, data: AppData) {
  return [
    ...plan.added.flatMap((draft, i) => c.added[i].chosen ? [{ draft, role: c.added[i].role as Role }] : []),
    ...plan.changed.flatMap((x, i) => c.changed[i] ? [{ draft: only(x.draft, x.adds), id: x.id, birthday: 'replace' as const }] : []),
    // Only the birthday is asked about, so only the birthday is sent.
    ...plan.questions.flatMap((q, i) => c.replace[i] ? [{ draft: { name: data.people.find(p => p.id === q.id)?.name ?? q.draft.name, ...(q.theirs.length === 5 ? { monthDay: q.theirs } : { birthDate: q.theirs }) }, id: q.id, birthday: 'replace' as const }] : []),
  ]
}

function Start({ onPlan }: { onPlan(plan: PeoplePlan | null): void }) {
  const data = useApp(), file = useRef<HTMLInputElement>(null)
  const [problem, setProblem] = useState<string | null>(null), [busy, setBusy] = useState(false)
  const picker = canPickContacts()
  const help = isIos() ? HELP.ios : /Android/i.test(navigator.userAgent) ? HELP.android : HELP.computer
  async function run(read: () => Promise<PeoplePlan | null>) {
    setBusy(true); setProblem(null)
    try { onPlan(await read()) } catch { setProblem('GURU could not read that. Choose a .vcf file, or export the contacts again.') }
    setBusy(false)
  }
  const choose = <Button icon="save" kind={picker ? 'quiet' : undefined} busy={busy} onClick={() => file.current?.click()}>Choose a file</Button>
  return <>
    {picker ? <>
      <p className="g-voice is-s">The phone’s picker gives names, phone numbers and email addresses. Birthdays come only with a file.</p>
      <div className="g-btns"><Button icon="people" busy={busy} onClick={() => void run(() => pickContacts(data.people))}>Choose from this phone</Button></div>
      <Fold title="From a file instead"><p className="g-voice is-s">{help}</p><div className="g-btns">{choose}</div></Fold>
    </> : <>
      <p className="g-voice is-s">{help}</p>
      <div className="g-btns">{choose}</div>
    </>}
    <input ref={file} type="file" hidden accept={fileTypes('.vcf,text/vcard,text/x-vcard')} aria-label="Contacts file" onChange={e => {
      const chosen = e.target.files?.[0]; e.target.value = ''
      if (!chosen) return
      if (chosen.size > 50e6) setProblem('This file is very large. Export the contacts again without photos.')
      else void run(async () => readContacts(await chosen.text(), data.people))
    }} />
    {problem && <Problem>{problem}</Problem>}
  </>
}

interface ViewProps { plan: PeoplePlan; pick: Choices; set(next: Choices): void; shown(name: string): boolean; tried: boolean; data: AppData }
function NewPeople({ plan, pick, set, shown, tried }: ViewProps) {
  const update = (at: number, value: Choices['added'][number]) => set({ ...pick, added: pick.added.map((a, i) => i === at ? value : a) })
  const roles = (company: boolean) => company ? ROLES : [...ROLES.filter(r => !WORK.includes(r.value)), ...ROLES.filter(r => WORK.includes(r.value))]
  return <Section title="New people"><div className="g-rows">{plan.added.map((d, i) => shown(d.name) && <div className="g-contact" key={i}>
    <div className="g-row"><Check label={`Add ${d.name}`} on={pick.added[i].chosen} onChange={chosen => update(i, { ...pick.added[i], chosen })} />
      <span className="g-row-t"><b>{d.name}</b>{(d.org || d.title) && <span>{[d.title, d.org].filter(Boolean).join(', ')}</span>}</span></div>
    <Select aria-label={`Who is ${d.name} to you?`} value={pick.added[i].role} aria-invalid={tried && pick.added[i].chosen && !pick.added[i].role ? true : undefined}
      onChange={e => update(i, { chosen: true, role: e.target.value as Role })}>
      <option value="">Who is this to you?</option>{roles(!!d.org).map(r => <option key={r.value} value={r.value}>{r.label}</option>)}</Select>
    {tried && pick.added[i].chosen && !pick.added[i].role && <Problem>Choose who {d.name} is to you.</Problem>}
  </div>)}</div></Section>
}
function Known({ plan, pick, set, shown, data }: ViewProps) {
  const f = formatOf(data.settings), nameOf = (id: string, fallback: string) => data.people.find(p => p.id === id)?.name ?? fallback
  const day = (text: string) => text.length === 5 ? f.day(new Date(2000, Number(text.slice(0, 2)) - 1, Number(text.slice(3)))) : f.day(parseIsoDate(text), { year: true })
  const answer = (at: number, on: boolean) => set({ ...pick, replace: pick.replace.map((v, i) => i === at ? on : v) })
  return <>
    {plan.changed.length > 0 && <Section title="Gets something new"><Rows>{plan.changed.map((c, i) => shown(nameOf(c.id, c.draft.name)) &&
      <Row key={c.id} lead={<Check label={`Update ${nameOf(c.id, c.draft.name)}`} on={pick.changed[i]} onChange={on => set({ ...pick, changed: pick.changed.map((v, j) => j === i ? on : v) })} />}
        title={nameOf(c.id, c.draft.name)} sub={`Adds ${listOf(c.adds.map(a => WORDS[a] ?? a))}`} />)}</Rows></Section>}
    {plan.questions.length > 0 && <Section title="Two different birthdays">{plan.questions.map((q, i) => shown(nameOf(q.id, q.draft.name)) && <div className="g-contact" key={q.id}>
      <p className="g-strong">{nameOf(q.id, q.draft.name)}</p>
      <div className="g-chips"><Chip on={!pick.replace[i]} onClick={() => answer(i, false)}>Keep {day(q.mine)}</Chip><Chip on={pick.replace[i]} onClick={() => answer(i, true)}>Use {day(q.theirs)}</Chip></div>
    </div>)}</Section>}
  </>
}

/** `contacts` reads a .vcf file or the phone's picker. Nothing is saved before the button. */
export default function ContactsSheet({ close }: SheetProps) {
  const data = useApp()
  const [plan, setPlan] = useState<PeoplePlan | null>(null), [pick, setPick] = useState<Choices>({ added: [], changed: [], replace: [] })
  const [query, setQuery] = useState(''), [tried, setTried] = useState(false)
  const total = plan ? plan.added.length + plan.changed.length + plan.questions.length : 0, chosen = countOf(pick)
  const lacking = pick.added.some(a => a.chosen && !a.role)
  const shown = (name: string) => !query.trim() || fold(name).includes(fold(query))

  function save() {
    setTried(true)
    if (!plan || !chosen) return
    if (lacking) return focusMissing(inDialog())
    const result = applyPeople(picksOf(plan, pick, data))
    if (!result.ok) { tell(result, ''); return }
    const { added, changed } = result.value
    tell(result, added && changed ? `${people(added)} added, ${changed} updated.` : added ? `${people(added)} added.` : `${people(changed)} updated.`)
    close()
  }
  const accept = (next: PeoplePlan | null) => { if (next) { setPick(startWith(next)); setTried(false); setQuery(''); setPlan(next) } }
  const view = { plan: plan!, pick, set: setPick, shown, tried, data }
  const label = !chosen ? 'Add people' : `${pick.changed.some(Boolean) || pick.replace.some(Boolean) ? 'Save' : 'Add'} ${people(chosen)}`

  return <Sheet title="Import contacts" onClose={close} foot={!plan ? undefined : !total ? <Button wide onClick={close}>Close</Button> : <>
    <Button wide onClick={save}>{label}</Button>{tried && !chosen && <Problem>Choose at least one person.</Problem>}</>}>
    {!plan ? <Start onPlan={accept} /> : <>
      {!total && <p className="g-voice is-s">{plan.same ? 'Everybody in this file is already saved.' : 'Nobody in this file can be added.'}</p>}
      {total > SEARCH && <SearchInput aria-label="Search this file" placeholder="Search this file" value={query} onChange={e => setQuery(e.target.value)} />}
      {plan.added.length > 0 && <NewPeople {...view} />}
      <Known {...view} />
      {plan.same > 0 && total > 0 && <p className="g-sub g-same">{plan.same === 1 ? '1 person is' : `${plan.same} people are`} already saved as they are.</p>}
      {plan.skipped.length > 0 && <Fold title={`Left out (${plan.skipped.length})`}><Rows>{plan.skipped.map((s, i) => <Row key={i} title={s.name || 'A contact'} sub={s.why} />)}</Rows></Fold>}
    </>}
  </Sheet>
}
