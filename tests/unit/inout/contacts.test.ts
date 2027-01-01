import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Person } from '../../../src/types'
import { readContacts } from '../../../src/services/importVcf'
import { canPickContacts, pickContacts } from '../../../src/services/contacts'

// Handwritten vCard 2.1, RFC 2426 (3.0), RFC 6350 (4.0), made-up people only.
const card = (version: string, body: string) => `BEGIN:VCARD\r\nVERSION:${version}\r\n${body.replace(/\r?\n/g, '\r\n')}\r\nEND:VCARD\r\n`
const person = (data: Partial<Person> & { phone?: string; email?: string } = {}): Person => ({ id: 'test-person', name: 'Test Mai', role: 'friend', circle: 'active', createdAt: '2026-11-01T00:00:00Z', notes: [], manual: [], followUps: [], ...data })
afterEach(() => { vi.unstubAllGlobals() })

describe('contacts preview workflow', () => {
  it('reads three vCard versions, unfolding text, charsets, preferred numbers and yearless birthdays', async () => {
    const text = [
      card('2.1', 'N;CHARSET=UTF-8;ENCODING=QUOTED-PRINTABLE:Test;H=C6=B0=C6=A1ng;;;\nFN;CHARSET=UTF-8;ENCODING=QUOTED-PRINTABLE:Test H=C6=B0=\n=C6=A1ng\nTEL;HOME:0100000001\nTEL;CELL:0100000002\nEMAIL;INTERNET:first@example.invalid\nEMAIL;INTERNET;PREF:chosen@example.invalid\nBDAY:1988-07-05'),
      card('3.0', 'N:Mai;Test;;;\nFN:Test Mai\nORG:Example Studio\nTITLE:Draft re\n viewer\nBDAY:1604-07-05\nX-APPLE-OMIT-YEAR:1604'),
      card('4.0', 'FN:Test An\nTEL;TYPE=work;PREF=10:tel:+1-202-555-0100\nTEL;TYPE=cell;PREF=1:tel:+1-202-555-0101\nEMAIL;PREF=2:other@example.invalid\nEMAIL;PREF=1:an@example.invalid\nBDAY:--0705'),
      card('2.1', 'FN;CHARSET=ISO-8859-1;ENCODING=QUOTED-PRINTABLE:Test Ren=E9\nBDAY:--07-06'),
      card('3.0', 'N:;;;;\nFN:Example Company\nORG:Example Company\nX-ABShowAs:COMPANY'),
    ].join('')
    const plan = await readContacts(text, [])
    expect(plan.added).toHaveLength(4)
    expect(plan.added[0]).toMatchObject({ name: 'Test Hương', phone: '0100000002', email: 'chosen@example.invalid', birthDate: '1988-07-05' })
    expect(plan.added[1]).toMatchObject({ org: 'Example Studio', title: 'Draft reviewer', monthDay: '07-05' })
    expect(plan.added[2]).toMatchObject({ phone: '+1-202-555-0101', email: 'an@example.invalid', monthDay: '07-05' })
    expect(plan.added[3]).toMatchObject({ name: 'Test René', monthDay: '07-06' })
    expect(plan.skipped[0].why).toContain('company')
  })

  it('matches email, last nine phone digits, or unique full name, and asks before replacing a birthday', async () => {
    const people = [person({ email: 'mai@example.invalid', birth: { date: '1988-07-05' } })]
    const before = structuredClone(people)
    expect((await readContacts(card('4.0', 'FN:Another Name\nEMAIL:MAI@example.invalid\nBDAY:--0705'), people)).same).toBe(1)
    expect((await readContacts(card('3.0', 'FN:Test Mai\nTEL:+84 900 555 010\nBDAY:1990-07-05'), people)).questions[0]).toMatchObject({ mine: '1988-07-05', theirs: '1990-07-05' })
    const unchanged = await readContacts(card('4.0', 'FN:Test Mai\nTEL:0900555010'), people)
    expect(unchanged.changed[0].adds).toEqual(['phone']) // absent birthday never clears one
    const phoneMatch = await readContacts(card('4.0', 'FN:Test New Name\nTEL:+84 900 555 010\nEMAIL:new@example.invalid'), [person({ phone: '0900555010' })])
    expect(phoneMatch.changed[0].id).toBe('test-person')
    const ambiguous = await readContacts(card('4.0', 'FN:Test Mai'), [person(), person({ id: 'another' })])
    expect(ambiguous.added).toHaveLength(1) // duplicate names never merge by guess
    expect(people).toEqual(before)
  })

  it('previews 300 contacts while skipping a 2 MB photo; repeated imports add no people', async () => {
    const file = Array.from({ length: 300 }, (_, i) => card('3.0', `N:Person${i};Test;;;\nFN:Test Person${i}\nEMAIL:test${i}@example.invalid\nBDAY:--0705${i === 0 ? '\nPHOTO;ENCODING=b;TYPE=JPEG:' + 'A'.repeat(2 * 1024 * 1024) : ''}`)).join('')
    const start = performance.now()
    const preview = await readContacts(file, [])
    console.log(`300 contacts with 2 MB photo: ${(performance.now() - start).toFixed(2)} ms`)
    expect(preview.added).toHaveLength(300)
    const saved = preview.added.map((draft, i) => person({ ...draft, id: `test-${i}`, birth: { monthDay: draft.monthDay } }))
    const again = await readContacts(file, saved)
    expect(again.added).toHaveLength(0)
    expect(again.same).toBe(300)
    for (const text of ['', 'plain text', 'BEGIN:VCARD\nVERSION:3.0\nFN:Incomplete']) expect((await readContacts(text, [])).skipped[0].why).toMatch(/\.$/)
  })

  it('asks the phone picker for only name, tel and email and treats closing as cancellation', async () => {
    const select = vi.fn(async () => [{ name: ['Test Mai'], tel: ['0100000000'], email: ['mai@example.invalid'] }])
    vi.stubGlobal('navigator', { contacts: { select } })
    expect(canPickContacts()).toBe(true)
    expect((await pickContacts([]))!.added[0]).toMatchObject({ name: 'Test Mai', email: 'mai@example.invalid' })
    expect(select).toHaveBeenCalledWith(['name', 'tel', 'email'], { multiple: true })
    select.mockRejectedValueOnce(new DOMException('Closed', 'AbortError'))
    expect(await pickContacts([])).toBeNull()
  })
})
