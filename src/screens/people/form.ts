// The person form as plain data. Pure: what is typed goes in, what `addPerson` or `updatePerson` takes comes out.
import type { Circle, Patch, Person, Place, Pronoun, Role } from '../../types'
import { firstName } from '../../engine/names'
import { SOURCE_LABEL, verifyMatch, type SourceKind, type VerifyResult } from '../../engine/verify'

export const SOURCE_KINDS: SourceKind[] = ['self', 'record', 'calendar', 'public', 'friend', 'guess']
export const ROLES: { value: Role; label: string }[] = [
  { value: 'boss', label: 'Boss' }, { value: 'coworker', label: 'Coworker' }, { value: 'report', label: 'My team' },
  { value: 'client', label: 'Client' }, { value: 'investor', label: 'Investor' }, { value: 'friend', label: 'Friend' },
  { value: 'family', label: 'Family' }, { value: 'partner', label: 'Partner' }, { value: 'dating', label: 'Dating' },
  { value: 'other', label: 'Other' },
]
export const CIRCLES: { value: Circle; label: string }[] = [
  { value: 'inner', label: 'Every 3 weeks' }, { value: 'active', label: 'Every month' }, { value: 'everyone', label: 'Every 3 months' },
]
export const PRONOUNS: { value: Pronoun | ''; label: string }[] = [
  { value: 'he', label: 'He' }, { value: 'she', label: 'She' }, { value: 'they', label: 'They' }, { value: '', label: 'Not said' },
]

export interface PersonForm {
  name: string
  role: Role | ''
  /** `YYYY-MM-DD`, `--MM-DD` without a year, or null while it is empty or unfinished. */
  birthday: string | null
  /** The sentence that is saved in `birthSource`. */
  source: string
  time: string
  place: Place | null
  org: string
  title: string
  phone: string
  email: string
  pronoun: Pronoun | ''
  lives: Place | null
  circle: Circle
  manual: string[]
}

export function formOf(person?: Person, name = ''): PersonForm {
  if (!person) return { name, role: '', birthday: null, source: SOURCE_LABEL.self, time: '', place: null, org: '', title: '', phone: '', email: '',
    pronoun: '', lives: null, circle: 'everyone', manual: [] }
  const b = person.birth
  return { name: person.name, role: person.role, birthday: b?.date ?? (b?.monthDay ? `--${b.monthDay}` : null), source: person.birthSource?.trim() || SOURCE_LABEL.self,
    time: b?.time ?? '', place: b?.place ?? null, org: person.org ?? '', title: person.title ?? '', phone: person.phone ?? '', email: person.email ?? '',
    pronoun: person.pronoun ?? '', lives: person.lives ?? null, circle: person.circle, manual: [...person.manual] }
}

/** The options of "How do you know it?": the known sentences, and a saved one GURU does not know stays the chosen one. */
export function sourceOptions(saved: string): string[] {
  const known = SOURCE_KINDS.map(kind => SOURCE_LABEL[kind])
  return known.includes(saved) ? known : [saved, ...known]
}
/** A sentence GURU does not know counts as a best guess, never as more. */
export function kindOf(sentence: string): SourceKind {
  return SOURCE_KINDS.find(kind => SOURCE_LABEL[kind] === sentence) ?? 'friend'
}

const clean = (s: string) => s.trim()
const lines = (manual: string[]) => manual.map(clean).filter(Boolean)
const monthDayOf = (birthday: string | null) => birthday?.slice(-5) ?? null
const fullDate = (birthday: string | null) => birthday && !birthday.startsWith('--') ? birthday : null
const samePlace = (a: Place | null, b: Place | null) => a === b || (!!a && !!b && a.name === b.name && a.lat === b.lat && a.lon === b.lon && a.tz === b.tz)
const hasBirth = (f: PersonForm) => !!(f.birthday || f.time || f.place)

/** What is still missing before the form can be saved. */
export function missing(form: PersonForm): 'name' | 'role' | null {
  return !clean(form.name) ? 'name' : !form.role ? 'role' : null
}
/** The button says who is being added as soon as there is a name. */
export function addLabel(form: PersonForm): string {
  return clean(form.name) ? `Add ${firstName(clean(form.name))}` : 'Add'
}

export function verify(form: PersonForm, now: Date): VerifyResult {
  return verifyMatch({ name: clean(form.name), role: form.role || 'other', date: fullDate(form.birthday) ?? undefined, monthDay: fullDate(form.birthday) ? undefined : monthDayOf(form.birthday) ?? undefined,
    time: form.time || undefined, place: form.place ?? undefined, source: kindOf(form.source) }, now)
}
/** The first issue stands under the birthday. A birth time without a city is said beside the time. */
export function issues(form: PersonForm, now: Date): { birthday: string | null; time: string | null } {
  if (!hasBirth(form)) return { birthday: null, time: null }
  const date = verify({ ...form, time: '' }, now).issues
  const time = form.time && !form.place ? verify(form, now).issues.find(text => !date.includes(text)) ?? null : null
  return { birthday: form.birthday ? date[0] ?? null : null, time }
}

function birthOf(form: PersonForm, v: VerifyResult): NonNullable<Person['birth']> {
  const birth: NonNullable<Person['birth']> = { dateTier: form.birthday ? v.dateTier : 'not_public', timeTier: form.time ? v.timeTier : 'not_public', placeTier: form.place ? v.placeTier : 'not_public' }
  const date = fullDate(form.birthday), md = monthDayOf(form.birthday)
  if (date) birth.date = date
  else if (md) birth.monthDay = md
  if (form.time) birth.time = form.time
  if (form.place) birth.place = form.place
  return birth
}

/** A new person for `addPerson`. Empty fields are left out. */
export function toInput(form: PersonForm, now: Date): Pick<Person, 'name' | 'role'> & Partial<Person> {
  const input: Pick<Person, 'name' | 'role'> & Partial<Person> = { name: clean(form.name), role: form.role as Role, circle: form.circle, manual: lines(form.manual) }
  for (const key of ['org', 'title', 'phone', 'email'] as const) if (clean(form[key])) input[key] = clean(form[key])
  if (form.pronoun) input.pronoun = form.pronoun
  if (form.lives) input.lives = form.lives
  if (hasBirth(form)) {
    input.birth = birthOf(form, verify(form, now))
    input.birthSource = form.source
  }
  return input
}

/**
 * Only what was touched, compared with the form as it was opened. The birthday check runs only when the birthday,
 * the birth time, the birth city or the source changed, and then it writes only the facts it covers.
 */
export function toPatch(opened: PersonForm, edited: PersonForm, now: Date): Patch<Omit<Person, 'id'>> {
  const patch: Record<string, unknown> = {}
  for (const key of ['name', 'org', 'title', 'phone', 'email'] as const) if (clean(opened[key]) !== clean(edited[key])) patch[key] = clean(edited[key]) || undefined
  if (opened.role !== edited.role && edited.role) patch.role = edited.role
  if (opened.pronoun !== edited.pronoun) patch.pronoun = edited.pronoun || undefined
  if (opened.circle !== edited.circle) patch.circle = edited.circle
  if (!samePlace(opened.lives, edited.lives)) patch.lives = edited.lives ?? undefined
  if (JSON.stringify(lines(opened.manual)) !== JSON.stringify(lines(edited.manual))) patch.manual = lines(edited.manual)

  const dated = opened.birthday !== edited.birthday, timed = opened.time !== edited.time, placed = !samePlace(opened.place, edited.place), sourced = opened.source !== edited.source
  if (dated || timed || placed || sourced) {
    const v = verify(edited, now), birth: Record<string, unknown> = {}
    if (dated || sourced) {
      const date = fullDate(edited.birthday), md = monthDayOf(edited.birthday)
      if (dated) { birth.date = date ?? undefined; birth.monthDay = date ? undefined : md ?? undefined }
      if (edited.birthday || dated) birth.dateTier = edited.birthday ? v.dateTier : 'not_public'
    }
    if (timed || placed || (sourced && edited.time)) { birth.time = edited.time || undefined; birth.timeTier = edited.time ? v.timeTier : 'not_public' }
    if (placed || (sourced && edited.place)) { birth.place = edited.place ?? undefined; birth.placeTier = edited.place ? v.placeTier : 'not_public' }
    // A person who had nothing yet needs all three tiers, the way `addPerson` makes them.
    if (!hasBirth(opened)) Object.assign(birth, { dateTier: birth.dateTier ?? 'not_public', timeTier: birth.timeTier ?? 'not_public', placeTier: birth.placeTier ?? 'not_public' })
    patch.birth = birth
    patch.birthSource = hasBirth(edited) ? edited.source : undefined
  }
  return patch as Patch<Omit<Person, 'id'>>
}

/** Whether saving would change nothing. */
export function untouched(opened: PersonForm, edited: PersonForm, now: Date): boolean {
  return Object.keys(toPatch(opened, edited, now)).length === 0
}
