import type { Person } from '../types'
import type { PeoplePlan, PersonDraft } from './importTypes'
export type { PeoplePlan, PersonDraft } from './importTypes'

const nameKey = (s: string) => s.normalize('NFC').trim().replace(/\s+/g, ' ').toLocaleLowerCase()
const emailKey = (s?: string) => s?.trim().toLowerCase() || ''
const phoneKey = (s?: string) => (s?.replace(/\D/g, '') ?? '').slice(-9)
type Contact = Person & { phone?: string; email?: string }
export interface ContactIdentity { emails: string[]; phones: string[] }

/** Merge preview. Empty imported fields never clear a saved field. */
export function planPeople(drafts: PersonDraft[], people: Person[], skipped: PeoplePlan['skipped'] = [], identities: ContactIdentity[] = []): PeoplePlan {
  const plan: PeoplePlan = { added: [], changed: [], questions: [], same: 0, skipped: [...skipped] }
  const saved = people as Contact[]
  const seen = new Set<string>()
  for (const [i, draft] of drafts.entries()) {
    if (!draft.name.trim()) { plan.skipped.push({ name: draft.org ?? '', why: 'This contact has no person’s name.' }); continue }
    const duplicate = JSON.stringify([draft, identities[i] ?? null])
    if (seen.has(duplicate)) { plan.same++; continue }
    seen.add(duplicate)
    const emails = new Set([...(identities[i]?.emails ?? []), draft.email].map(emailKey).filter(Boolean))
    const phones = new Set([...(identities[i]?.phones ?? []), draft.phone].map(phoneKey).filter(p => p.length >= 9))
    const byEmail = saved.filter(p => emails.has(emailKey(p.email)))
    const byPhone = saved.filter(p => phones.has(phoneKey(p.phone)))
    const byName = saved.filter(p => nameKey(p.name) === nameKey(draft.name))
    const matches = byEmail.length ? byEmail : byPhone.length ? byPhone : byName.length === 1 ? byName : []
    if (matches.length > 1) {
      plan.skipped.push({ name: draft.name, why: 'More than one saved person has these contact details. Choose the person before adding this contact.' }); continue
    }
    const mine = matches[0]
    if (!mine) { plan.added.push(draft); continue }
    const myDate = mine.birth?.date || mine.birth?.monthDay
    const theirDate = draft.birthDate || draft.monthDay
    // A yearless birthday on the same day cannot replace or question a known year.
    const different = myDate && theirDate && (myDate.slice(-5) !== theirDate.slice(-5) || (myDate.length === 10 && theirDate.length === 10 && myDate !== theirDate))
    if (different) { plan.questions.push({ id: mine.id, draft, mine: myDate, theirs: theirDate }); continue }
    const adds = (['org', 'title', 'phone', 'email'] as const).filter(k => draft[k] &&
      (k === 'email' ? emailKey(draft[k]) !== emailKey(mine[k]) : k === 'phone' ? phoneKey(draft[k]) !== phoneKey(mine[k]) : draft[k] !== mine[k])) as string[]
    if (theirDate && (!myDate || (myDate.length === 5 && !!draft.birthDate))) adds.push('birthday')
    if (adds.length) plan.changed.push({ id: mine.id, draft, adds })
    else plan.same++
  }
  return plan
}

interface PickerContact { name?: string[]; tel?: string[]; email?: string[] }
type ContactNavigator = Navigator & { contacts?: { select: (properties: string[], options: { multiple: boolean }) => Promise<PickerContact[]> } }
export function canPickContacts(): boolean {
  return typeof navigator !== 'undefined' && typeof (navigator as ContactNavigator).contacts?.select === 'function'
}
export async function pickContacts(people: Person[]): Promise<PeoplePlan | null> {
  if (!canPickContacts()) return null
  try {
    const contacts = await (navigator as ContactNavigator).contacts!.select(['name', 'tel', 'email'], { multiple: true })
    return planPeople(contacts.map(c => ({ name: c.name?.[0] ?? '', phone: c.tel?.[0], email: c.email?.[0] })), people, [],
      contacts.map(c => ({ phones: c.tel ?? [], emails: c.email ?? [] })))
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') return null
    throw error
  }
}
