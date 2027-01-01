import type { Person } from '../types'
import type { PeoplePlan, PersonDraft } from './importTypes'
import { planPeople, type ContactIdentity } from './contacts'
export type { PeoplePlan, PersonDraft } from './importTypes'

interface Field { value: string; params: string; raw: string }
function unescape(s: string): string {
  return s.replace(/\\([nN,;\\])/g, (_, c: string) => /n/i.test(c) ? '\n' : c).trim()
}
function pieces(s: string): string[] { return s.split(/(?<!\\);/).map(unescape) }
function decode(raw: string, params: string): string {
  if (!/ENCODING="?QUOTED-PRINTABLE/i.test(params)) return raw
  const charset = params.match(/CHARSET="?([^;"\s]+)/i)?.[1] || 'utf-8'
  const bytes: number[] = []
  for (let i = 0; i < raw.length; i++) {
    if (raw[i] === '=' && /^[\da-f]{2}$/i.test(raw.slice(i + 1, i + 3))) { bytes.push(parseInt(raw.slice(i + 1, i + 3), 16)); i += 2 }
    else bytes.push(...new TextEncoder().encode(raw[i]))
  }
  try { return new TextDecoder(charset, { fatal: true }).decode(new Uint8Array(bytes)) }
  catch { throw new Error('This contact uses text GURU could not read. Export it as UTF-8 and try again.') }
}
function preferred(fields: Field[], phone = false): string | undefined {
  return fields.map((f, i) => ({ f, i, rank: Number(f.params.match(/(?:^|;)PREF=(\d+)/i)?.[1] ?? (/\bPREF\b/i.test(f.params) ? 1 : 100)) }))
    .sort((a, b) => a.rank - b.rank || (phone ? Number(/\b(?:CELL|MOBILE)\b/i.test(b.f.params)) - Number(/\b(?:CELL|MOBILE)\b/i.test(a.f.params)) : 0) || a.i - b.i)
    .map(({ f }) => unescape(f.value).replace(phone ? /^tel:/i : /^mailto:/i, ''))[0] || undefined
}
function birthday(s: string, omit: boolean): Pick<PersonDraft, 'birthDate' | 'monthDay'> | null {
  const m = s.match(/^(?:(\d{4})-?|--)(\d{2})-?(\d{2})(?:T.*)?$/)
  if (!m) return null
  const year = Number(m[1] || 2000), month = Number(m[2]), day = Number(m[3])
  const date = new Date(2000, month - 1, day)
  if (date.getMonth() !== month - 1 || date.getDate() !== day || (m[1] && !omit && new Date(year, month - 1, day).getDate() !== day)) return null
  const md = `${m[2]}-${m[3]}`
  return m[1] && !omit ? { birthDate: `${m[1]}-${md}` } : { monthDay: md }
}

/** A small vCard reader: skips binary properties before decoding or unfolding them. */
export async function readContacts(text: string, people: Person[]): Promise<PeoplePlan> {
  const drafts: PersonDraft[] = [], skipped: PeoplePlan['skipped'] = [], identities: ContactIdentity[] = []
  let fields: Map<string, Field[]> | null = null, pending = '', binary = false, cards = 0
  function consume(line: string) {
    if (/^BEGIN:VCARD$/i.test(line)) { fields = new Map(); cards++; return }
    if (/^END:VCARD$/i.test(line)) {
      if (!fields) return
      const get = (key: string) => fields!.get(key) ?? []
      try {
        const structured = pieces(get('N')[0]?.value ?? '')
        const org = pieces(get('ORG')[0]?.value ?? '').filter(Boolean).join(', ') || undefined
        const full = unescape(get('FN')[0]?.value ?? '')
        const name = full || [structured[3], structured[1], structured[2], structured[0], structured[4]].filter(Boolean).join(' ')
        if (!name || (/^COMPANY$/i.test(get('X-ABSHOWAS')[0]?.value ?? '') && !structured.some(Boolean)) || (org === name && !structured.some(Boolean))) {
          skipped.push({ name: name || org || '', why: 'This contact has a company name but no person’s name.' })
        } else {
          const draft: PersonDraft = { name, org, title: unescape(get('TITLE')[0]?.value ?? '') || undefined, phone: preferred(get('TEL'), true), email: preferred(get('EMAIL')) }
          const bday = get('BDAY')[0]
          if (bday) {
            const born = birthday(unescape(bday.value), get('X-APPLE-OMIT-YEAR').length > 0 || /X-APPLE-OMIT-YEAR/i.test(bday.params))
            if (born) Object.assign(draft, born)
            else skipped.push({ name, why: 'The birthday could not be read. Add it after importing this person.' })
          }
          drafts.push(draft)
          identities.push({ phones: get('TEL').map(f => unescape(f.value).replace(/^tel:/i, '')), emails: get('EMAIL').map(f => unescape(f.value).replace(/^mailto:/i, '')) })
        }
      } catch (error) { skipped.push({ name: '', why: (error as Error).message }) }
      fields = null; return
    }
    if (!fields) return
    const colon = line.indexOf(':')
    if (colon < 0) return
    const header = line.slice(0, colon), raw = line.slice(colon + 1)
    const [property, ...params] = header.split(';')
    const key = property.split('.').at(-1)!.toUpperCase()
    // Only decode the fields used in the preview. Photos can be megabytes long.
    if (!['N', 'FN', 'ORG', 'TITLE', 'TEL', 'EMAIL', 'BDAY', 'X-APPLE-OMIT-YEAR', 'X-ABSHOWAS'].includes(key)) return
    try {
      const field = { raw, params: params.join(';'), value: decode(raw, params.join(';')) }
      fields.set(key, [...(fields.get(key) ?? []), field])
    } catch (error) { skipped.push({ name: '', why: (error as Error).message }) }
  }
  // Iterate physical lines without making copies of a large PHOTO payload.
  for (const match of text.matchAll(/([^\r\n]*)(?:\r\n|\n|\r|$)/g)) {
    const line = match[1]
    if (!line && !match[0]) break
    const folded = /^[ \t]/.test(line)
    const soft = /ENCODING="?QUOTED-PRINTABLE/i.test(pending.slice(0, pending.indexOf(':'))) && pending.endsWith('=')
    if (folded || soft) {
      if (!binary) pending = soft ? pending.slice(0, -1) + line.replace(/^[ \t]/, '') : pending + line.slice(1)
      continue
    }
    if (pending) consume(pending)
    binary = /^(?:[\w-]+\.)?(?:PHOTO|LOGO|SOUND|KEY)(?:;|:)/i.test(line)
    pending = binary ? '' : line
  }
  if (pending) consume(pending)
  if (fields) skipped.push({ name: '', why: 'This contact is incomplete. Export the contacts file again.' })
  if (!cards) skipped.push({ name: '', why: text.trim() ? 'This file is not a contacts file. Choose a .vcf file.' : 'This file is empty. Choose a contacts file.' })
  return planPeople(drafts, people, skipped, identities)
}
