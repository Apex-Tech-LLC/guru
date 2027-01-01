import { readFileSync, readdirSync } from 'node:fs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import ICAL from 'ical.js'
import type { Meeting, Person } from '../../../src/types'
import type { CalendarEntry } from '../../../src/services/importTypes'
import { readCalendar } from '../../../src/services/importIcs'
import { readContacts } from '../../../src/services/importVcf'
import { buildIcs } from '../../../src/engine/ics'
import { calendarFile } from '../../../src/services/calendarOut'
import { cal, vevent } from './fixtures'

// Independent review fixtures, handwritten after RFC 5545 / 2426 / 6350.
// People and contact details are made up. Keep fixtures local so review cases stay reproducible.
const folder = new URL('./fixtures/round2/', import.meta.url)
// JSON preserves the export fixture's meaningful spaces at UTF-8 fold boundaries.
const fixtureNames = readdirSync(folder).map(name => name.replace(/\.ics\.json$/, '.ics'))
const fixture = (name: string): string => name === 'export.ics' ? JSON.parse(readFileSync(new URL(`${name}.json`, folder), 'utf8')) : readFileSync(new URL(name, folder), 'utf8')
const opts = (meetings: Meeting[] = []) => ({ file: 'review.ics', from: new Date('2026-01-01T00:00:00Z'), to: new Date('2027-01-01T00:00:00Z'), zone: 'America/Los_Angeles', meetings })
const saved = (entries: CalendarEntry[]): Meeting[] => entries.map((entry, i) => ({ ...entry, id: `saved-${i}`, attendeeIds: [], source: { ...entry.source, seen: { title: entry.title, start: entry.start, minutes: entry.minutes, place: entry.place } } }))
const read = (name: string, meetings: Meeting[] = []) => readCalendar(fixture(name), opts(meetings))
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.resetModules() })

describe('independent calendar cases', () => {
  for (const [name, dates] of [
    ['until-la.ics', ['2026-01-06T17:00:00.000Z', '2026-01-20T17:00:00.000Z']],
    ['until-vietnam.ics', ['2026-01-06T02:00:00.000Z', '2026-01-20T02:00:00.000Z', '2026-02-03T02:00:00.000Z']],
  ] as const) it(`${name}: compares UTC UNTIL with each actual occurrence`, async () => {
    expect((await read(name)).added.map(e => e.start)).toEqual(dates)
    expect((await read(`verified-${name}`)).added.map(e => e.start)).toEqual(dates)
  })

  it('uses each RDATE, period, DTEND and RECURRENCE-ID property’s own clock', async () => {
    for (const name of ['rdate-other-zone.ics', 'verified-rdate-other-zone.ics', 'rdate-utc.ics']) {
      expect((await read(name)).added.map(e => e.start)).toEqual(['2026-01-06T17:00:00.000Z', '2026-01-13T17:00:00.000Z'])
    }
    const base = saved((await read('cross-zone-base.ics')).added)
    const exception = await read('cross-zone-exception.ics', base)
    expect(exception.added).toEqual([])
    expect(exception.changed).toMatchObject([{ id: base[1].id, fields: ['start'], entry: { start: '2026-01-13T19:00:00.000Z', minutes: 60 } }])
    const text = cal(vevent('UID:property-clocks\nDTSTART;TZID=America/Los_Angeles:20260106T090000\nDTEND;TZID=America/New_York:20260106T130000\nRDATE;TZID=America/New_York;VALUE=PERIOD:20260113T120000/PT2H\nRDATE;VALUE=PERIOD:20260120T170000Z/20260120T200000Z\nSUMMARY:Different clocks'))
    expect((await readCalendar(text, opts())).added.map(e => [e.start, e.minutes])).toEqual([
      ['2026-01-06T17:00:00.000Z', 60], ['2026-01-13T17:00:00.000Z', 120], ['2026-01-20T17:00:00.000Z', 180],
    ])
    const unknownEnd = await readCalendar(cal(vevent('UID:unknown-end\nDTSTART:20260106T170000Z\nDTEND;TZID=Unknown/End:20260106T180000\nSUMMARY:Check end')), opts())
    expect(unknownEnd.added).toEqual([])
    expect(unknownEnd.checkTime[0].zone).toBe('Unknown/End')
    const clearPlace = cal(vevent('UID:clear-place\nDTSTART:20260106T090000Z\nDURATION:PT1H\nRRULE:FREQ=WEEKLY;COUNT=2\nLOCATION:Room A') + '\n' + vevent('UID:clear-place\nRECURRENCE-ID:20260113T090000Z\nDTSTART:20260113T090000Z\nLOCATION:'))
    expect((await readCalendar(clearPlace, opts())).added.find(e => e.start.startsWith('2026-01-13'))!.place).toBeUndefined()
  })

  it('excludes each date in its own clock, including date-only exclusions and the first date', async () => {
    const base = saved((await read('exdate-base.ics')).added)
    for (const name of ['exdate-date.ics', 'exdate-other-zone.ics', 'exdate-utc.ics']) {
      expect((await read(name)).added.map(e => e.start)).toEqual(['2026-01-06T17:00:00.000Z', '2026-01-20T17:00:00.000Z'])
      expect((await read(name, base)).cancelled.map(e => e.id)).toEqual([base[1].id])
    }
    expect((await read('multiple-exdates.ics')).added.map(e => e.start)).toEqual(['2026-01-06T17:00:00.000Z'])
    expect((await read('multiple-exdates.ics', base)).cancelled.map(e => e.id)).toEqual([base[1].id, base[2].id])
    expect((await read('first-date-excluded.ics')).added.map(e => e.start)).toEqual(['2026-01-13T17:00:00.000Z', '2026-01-20T17:00:00.000Z'])
    expect((await read('first-date-excluded.ics', base)).cancelled.map(e => e.id)).toEqual([base[0].id])
  })

  const durations = fixtureNames.filter(name => /^(?:dst-|verified-dst-|custom-|windows\.ics)/.test(name))
  for (const name of durations) it(`${name}: PT1H is 60 elapsed minutes across the clock change`, async () => {
    const plan = await read(name)
    expect(plan.added).toHaveLength(1)
    expect(plan.added[0].minutes).toBe(60)
    expect(plan.added[0].start).toBe(name.includes('20261101') ? '2026-11-01T08:30:00.000Z' : '2026-03-08T10:30:00.000Z')
  })

  it('adds nominal days before elapsed hours, including calendar weeks in custom and Windows zones', async () => {
    for (const [day, next, minutes] of [['20260307T120000', '20260308T120000', 23 * 60], ['20261031T120000', '20261101T120000', 25 * 60]] as const) {
      for (const zone of ['America/Los_Angeles', 'Pacific Standard Time', 'Customized Time Zone']) {
        const custom = fixture('custom-20260308T023000.ics').match(/BEGIN:VTIMEZONE[\s\S]*?END:VTIMEZONE/)![0]
        const plan = await readCalendar(cal(custom + '\n' + vevent(`UID:duration\nDTSTART;TZID=${zone}:${day}\nDURATION:P1DT1H\nSUMMARY:Calendar day`)), opts())
        expect(plan.added[0].minutes).toBe(minutes + 60)
        const explicit = await readCalendar(cal(custom + '\n' + vevent(`UID:end\nDTSTART;TZID=${zone}:${day}\nDTEND;TZID=${zone}:${next}\nSUMMARY:Calendar day`)), opts())
        expect(explicit.added[0].minutes).toBe(minutes)
      }
    }
    const weeks = await readCalendar(cal(vevent('UID:week\nDTSTART;TZID=America/Los_Angeles:20260301T120000\nDURATION:P1W\nSUMMARY:One week')), opts())
    expect(weeks.added[0].minutes).toBe((7 * 24 - 1) * 60)
  })

  it('a cancelling master covers every saved instance, including an older moved exception', async () => {
    const range = { ...opts(), to: new Date('2026-02-01T00:00:00Z') }
    const base = saved((await readCalendar(fixture('corrected-base.ics'), range)).added)
    for (const name of ['cancel-series.ics', 'method-cancel.ics', 'corrected-method-cancel.ics', 'cancel-with-dtstart.ics']) {
      const plan = await readCalendar(fixture(name), { ...range, meetings: base })
      expect(plan.cancelled.map(e => e.id).sort()).toEqual(base.map(e => e.id).sort())
    }
    const moved = saved((await readCalendar(fixture('cancel-moved-base.ics'), range)).added)
    const plan = await readCalendar(fixture('cancel-moved-series.ics'), { ...range, meetings: moved })
    expect(plan.cancelled.map(e => e.id).sort()).toEqual(moved.map(e => e.id).sort())
    expect(plan.added).toEqual([])
    expect(plan.changed).toEqual([])
  })

  it('keeps separate VCALENDAR names, VTIMEZONE definitions and methods', async () => {
    for (const name of ['two-calendars.ics', 'verified-two-calendars.ics']) {
      expect((await read(name)).added.map(e => [e.source.calendar, e.start])).toEqual([['A', '2026-01-06T09:00:00.000Z'], ['B', '2026-01-07T09:00:00.000Z']])
    }
    const custom = fixture('custom-20260308T023000.ics').match(/BEGIN:VTIMEZONE[\s\S]*?END:VTIMEZONE/)![0]
    const body = vevent('UID:root-event\nDTSTART;TZID=Customized Time Zone:20260705T090000\nDURATION:PT1H\nSUMMARY:Root clock')
    const a = cal(custom + '\n' + body).replace('Made up team', 'A')
    const b = cal(custom.replaceAll('-0800', '+0700').replaceAll('-0700', '+0700') + '\n' + body).replace('Made up team', 'B')
    const first = await readCalendar(a + b, opts())
    expect(first.added.map(e => e.start)).toEqual(['2026-07-05T16:00:00.000Z', '2026-07-05T02:00:00.000Z'])
    const cancelA = a.replace('VERSION:2.0', 'VERSION:2.0\r\nMETHOD:CANCEL').replace('UID:root-event', 'UID:root-event\r\nSEQUENCE:2')
    const mixed = await readCalendar(cancelA + b, opts(saved(first.added)))
    expect(mixed.cancelled).toHaveLength(1)
    expect(mixed.cancelled[0].start).toBe('2026-07-05T16:00:00.000Z')
  })

  it('compares content before stamps and recognises unnamed UID identities across different files', async () => {
    const initial = (await read('unnamed-base.ics')).added
    const base = saved(initial)
    const updated = await readCalendar(fixture('unnamed-other-file.ics').replace('-//Review//EN', '-//Another exporter//EN'), { ...opts(base), file: 'another.ics' })
    expect(updated.added).toEqual([])
    expect(updated.changed[0]).toMatchObject({ id: base[0].id, fields: ['start'] })
    expect((await read('unnamed-base.ics', base)).skipped[0].why).toBe('This event has no changes.')
    const newerSaved = saved(initial) as (Meeting & { source: CalendarEntry['source'] })[]
    newerSaved[0].source.stamp = '2|2026-01-02T00:00:00Z'
    expect((await read('unnamed-other-file.ics', newerSaved)).skipped[0].why).toBe('This file is older than the one you imported before.')
    expect((await read('unnamed-base.ics', newerSaved)).skipped[0].why).toBe('This event has no changes.')
    const noStamps = fixture('unnamed-other-file.ics').replace(/^SEQUENCE:.*\r?\n/gm, '').replace(/^DTSTAMP:.*\r?\n/gm, '')
    expect((await readCalendar(noStamps, opts(newerSaved))).changed).toHaveLength(1)
    base[0].title = 'My own title'
    expect((await readCalendar(noStamps, opts(base))).conflicts).toHaveLength(1)
  })

  for (const field of ['title', 'start', 'minutes', 'place'] as const) for (const mode of ['source', 'local', 'both-same', 'both-different', 'other-field']) {
    it(`merge ${field}, ${mode}: only the imported baseline decides what changed`, async () => {
      const base = saved((await read('merge-base.ics')).added)
      const values = { title: 'Edited', start: '2026-01-06T10:00:00.000Z', minutes: 120, place: 'Room B' }
      if (mode !== 'source') (base[0] as unknown as Record<string, unknown>)[field] = mode === 'both-different' ? field === 'minutes' ? 90 : field === 'start' ? '2026-01-06T11:00:00.000Z' : 'Local edit' : values[field]
      const plan = await read(`merge-${field}-${mode}.ics`, base)
      expect(plan.added).toEqual([])
      if (mode === 'local') { expect(plan.changed).toEqual([]); expect(plan.conflicts).toEqual([]); expect(plan.skipped[0].why).toContain('no changes') }
      else expect(mode === 'source' ? plan.changed : plan.conflicts).toHaveLength(1)
    })
  }

  for (const field of ['title', 'start', 'minutes', 'place'] as const) it(`reverted-${field}: a local override stays when calendar content equals seen`, async () => {
    const base = saved((await read('merge-base.ics')).added)
    ;(base[0] as unknown as Record<string, unknown>)[field] = field === 'minutes' ? 120 : field === 'start' ? '2026-01-06T10:00:00.000Z' : 'Local edit'
    const plan = await read(`reverted-${field}.ics`, base)
    expect(plan.changed).toEqual([]); expect(plan.conflicts).toEqual([])
    expect(plan.skipped[0].why).toContain('no changes')
  })

  const covered = /^(?:until-|verified-until-|rdate-|verified-rdate-|cross-zone-|exdate-|multiple-exdates|first-date-excluded|dst-|verified-dst-|custom-|windows|cancel-|method-cancel|corrected-method-cancel|two-calendars|verified-two-calendars|unnamed-|merge-|reverted-)/
  const counts: Record<string, number> = { 'calendarFile-first.ics': 1, 'calendarFile-second.ics': 1, 'corrected-base.ics': 5, 'corrected-moved-out.ics': 5,
    'export.ics': 1, 'export-edited.ics': 1, 'html-title.ics': 1, 'last-friday.ics': 4, 'midnight.ics': 1, 'moved-base.ics': 5, 'moved-in.ics': 5, 'moved-out.ics': 5, 'nested.ics': 1, 'range-future.ics': 5, 'weekly.ics': 4 }
  for (const name of fixtureNames.filter(n => n.endsWith('.ics') && !covered.test(n))) it(`${name}: keeps the review file usable as a preview`, async () => {
    const plan = await read(name)
    if (name === 'broken.ics') expect(plan.skipped[0].why).toContain('could not read')
    else if (name === 'unknown-zone.ics') expect(plan.checkTime[0].zone).toBe('Unknown/Zone')
    else if (['all-day-export.ics', 'calendarFile-first.ics', 'calendarFile-second.ics', 'export-edited.ics', 'export.ics'].includes(name)) {
      expect(plan.added).toEqual([]); expect(plan.birthdays).toEqual([])
      expect(plan.skipped).toHaveLength(1); expect(plan.skipped[0].title).toMatch(/events? that came from GURU/)
    } else if (name === 'all-day-birthday.ics') expect(plan.birthdays[0]).toMatchObject({ month: 7, day: 5, year: 1990 })
    else if (name === 'all-day.ics') expect(plan.skipped[0].why).toContain('all-day')
    else if (name.startsWith('floating-')) {
      const clocks: Record<string, [string, string]> = { Ho_Chi_Minh: ['Asia/Ho_Chi_Minh', '02:00'], Kathmandu: ['Asia/Kathmandu', '03:15'], London: ['Europe/London', '08:00'], Los_Angeles: ['America/Los_Angeles', '16:00'] }
      const [zone, clock] = clocks[name.slice(9, -4)]
      const local = await readCalendar(fixture(name), { ...opts(), zone })
      expect(local.added).toMatchObject([{ start: `2026-07-05T${clock}:00.000Z`, minutes: 60 }])
    } else {
      expect(plan.added).toHaveLength(counts[name])
      expect(plan.skipped).toEqual([])
      if (name.includes('moved-out')) expect(plan.added.some(e => e.start === '2026-02-03T10:00:00.000Z' && e.source.occurrence === '2026-01-13T09:00:00.000Z')).toBe(true)
      if (name === 'moved-in.ics') expect(plan.added.some(e => e.start === '2026-01-12T10:00:00.000Z' && e.source.occurrence === '2026-02-03T09:00:00.000Z')).toBe(true)
      if (name === 'midnight.ics') expect(plan.added[0].minutes).toBe(120)
      if (name === 'last-friday.ics') expect(plan.added.map(e => e.start.slice(0, 10))).toEqual(['2026-01-30', '2026-02-27', '2026-03-27', '2026-04-24'])
    }
  })
})

describe('other independent cases', () => {
  it('recognises a card by a secondary phone before trying its full name', async () => {
    const people = [{ id: 'a', name: 'Mai Nguyen', phone: '+84 912 345 678' }, { id: 'b', name: 'Mai Tran', phone: '0987654321' }] as unknown as Person[]
    const plan = await readContacts(fixture('contact-match.vcf'), people)
    expect(plan.changed).toMatchObject([{ id: 'a', draft: { phone: '0900000000', birthDate: '1995-07-05' } }])
    const card = 'BEGIN:VCARD\r\nVERSION:4.0\r\nFN:Mai Tran\r\nEMAIL;PREF=1:new@example.invalid\r\nEMAIL:known@example.invalid\r\nTEL;TYPE=cell:0900000000\r\nTEL;TYPE=home:0912345678\r\nEND:VCARD\r\n'
    const byEmail = await readContacts(card, [...people, { id: 'c', name: 'Another name', email: 'known@example.invalid' }] as Person[])
    expect(byEmail.changed[0].id).toBe('c')
    expect(byEmail.changed[0].draft.email).toBe('new@example.invalid')
    expect(Object.keys(byEmail.changed[0].draft)).not.toContain('emails')
  })

  it('uses one increasing export sequence for the whole file, including calendarFile', async () => {
    vi.useFakeTimers()
    const files: string[] = [], now = new Date('2026-07-05T00:01:00Z')
    vi.stubGlobal('navigator', { userAgent: 'iPhone Version/26 Safari/605', platform: 'iPhone', standalone: true, canShare: () => true, share: async ({ files: incoming }: { files: File[] }) => { files.push(await incoming[0].text()) } })
    const items = [1, 2].map(i => ({ uid: `sequence-${i}`, title: 'Draft review', start: new Date('2026-07-05T02:00:00Z'), end: new Date('2026-07-05T03:00:00Z'), sequence: i }))
    for (const time of [now, new Date(+now + 60000)]) { vi.setSystemTime(time); expect(await calendarFile(items, 'Review')).toBe('shared') }
    for (const [i, text] of files.entries()) {
      const root = new ICAL.Component(ICAL.parse(text)), events = root.getAllSubcomponents('vevent')
      expect(root.getFirstPropertyValue('prodid')).toBe('-//GURU//Calendar//EN')
      expect(events.map(e => e.getFirstPropertyValue('sequence'))).toEqual([266401 + i, 266401 + i])
      expect(events.map(e => String(e.getFirstPropertyValue('dtstamp')))).toEqual([new Date(+now + i * 60000).toISOString().replace('.000Z', 'Z'), new Date(+now + i * 60000).toISOString().replace('.000Z', 'Z')])
    }
    const explicit = new ICAL.Component(ICAL.parse(buildIcs(items, 'GURU', new Date('2026-01-01T00:02:00Z'))))
    expect(explicit.getAllSubcomponents('vevent').map(e => e.getFirstPropertyValue('sequence'))).toEqual([2, 2])
  })

  it('finds spaced, dotted and compact HCM aliases before and after loading', async () => {
    const cities = await import('../../../src/engine/places')
    for (const q of ['tp hcm', 'tp. hcm', 'hcm city', 'tphcm']) expect(cities.searchPlaces(q)[0].place.name).toContain('Hồ Chí Minh')
    vi.stubGlobal('fetch', async () => ({ ok: true, json: async () => JSON.parse(readFileSync(new URL('../../../public/data/cities.json', import.meta.url), 'utf8')) }))
    expect(await cities.loadCities()).toBe('ready')
    for (const q of ['tp hcm', 'tp. hcm', 'hcm city', 'tphcm']) expect(cities.searchPlaces(q)[0].place.name).toContain('Hồ Chí Minh')
    const start = performance.now()
    expect(cities.searchPlaces('sai gon')[0].place.name).toContain('Hồ Chí Minh')
    console.log(`Cold loaded-city query: ${(performance.now() - start).toFixed(2)} ms`)
  })
})
