import { describe, expect, it } from 'vitest'
import type { Meeting } from '../../../src/types'
import type { CalendarEntry, CalendarPlan, MeetingField } from '../../../src/services/importTypes'
import { readCalendar } from '../../../src/services/importIcs'
import { cal, vevent } from './fixtures'

type SavedMeeting = Meeting & { source: CalendarEntry['source'] & { seen: Pick<CalendarEntry, MeetingField> }; goal: string; notes: string[]; cancelled?: boolean }
const opts = (meetings: Meeting[] = [], zone = 'UTC') => ({ file: 'made-up.ics', from: new Date('2026-01-01T00:00:00Z'), to: new Date('2026-02-01T00:00:00Z'), zone, meetings })
const save = (entries: CalendarEntry[]): SavedMeeting[] => entries.map((e, i) => ({ ...e, id: `saved-${i}`, attendeeIds: [`person-${i}`], goal: `Goal ${i}`, notes: [`Note ${i}`], source: { ...e.source, seen: { title: e.title, start: e.start, minutes: e.minutes, place: e.place } } }))
function applyChanges(plan: CalendarPlan, meetings: SavedMeeting[]): SavedMeeting[] {
  return meetings.map(m => {
    const update = [...plan.changed, ...plan.conflicts].find(c => c.id === m.id)
    if (!update) return m
    const { entry } = update
    return { ...m, title: entry.title, start: entry.start, minutes: entry.minutes, source: { ...entry.source, seen: { title: entry.title, start: entry.start, minutes: entry.minutes, place: entry.place } } }
  })
}
const series = (start: string, sequence = 1, rule = 'FREQ=WEEKLY;COUNT=4') => cal(vevent(`UID:weekly\nSEQUENCE:${sequence}\nDTSTART:${start}\nDURATION:PT1H\nRRULE:${rule}\nSUMMARY:Draft review`))

describe('calendar date and series identity regressions', () => {
  it('keeps all-day range moves as dates through shifts, UNTIL, exclusions and RDATE', async () => {
    const base = 'UID:all-day\nDTSTART;VALUE=DATE:20260106\nDTEND;VALUE=DATE:20260107\nRRULE:FREQ=WEEKLY;COUNT=4\nSUMMARY:A day away'
    const move = vevent('UID:all-day\nRECURRENCE-ID;VALUE=DATE;RANGE=THISANDFUTURE:20260113\nDTSTART;VALUE=DATE:20260114\nDTEND;VALUE=DATE:20260115\nSUMMARY:A day away')
    for (const zone of ['UTC', 'America/Los_Angeles', 'Asia/Ho_Chi_Minh', 'Unknown/Clock']) {
      const result = await readCalendar(cal(vevent(base) + '\n' + move), opts([], zone))
      expect(result.added).toEqual([])
      expect(result.checkTime).toEqual([])
      expect(result.skipped.map(e => e.when).sort()).toEqual(['2026-01-06', '2026-01-14', '2026-01-21', '2026-01-28'])
      expect(result.skipped.every(e => e.why.includes('all-day'))).toBe(true)
    }
    const until = await readCalendar(cal(vevent(base.replace('COUNT=4', 'UNTIL=20260120')) + '\n' + move), opts())
    expect(until.added).toEqual([])
    expect(until.skipped).toHaveLength(3)
    const extra = await readCalendar(cal(vevent(base + '\nEXDATE;VALUE=DATE:20260120\nRDATE;VALUE=DATE:20260129') + '\n' + move), opts())
    expect(extra.added).toEqual([])
    expect(extra.skipped.map(e => e.when).sort()).toEqual(['2026-01-06', '2026-01-14', '2026-01-28', '2026-01-30'])
    const leapDays = cal(vevent('UID:leap-days\nDTSTART;VALUE=DATE:20280201\nRRULE:FREQ=DAILY;UNTIL=20280301\nSUMMARY:A day away'))
    const leapRange = { ...opts([], 'America/Los_Angeles'), from: new Date('2028-02-01T00:00:00Z'), to: new Date('2028-03-01T00:00:00Z') }
    const leap = await readCalendar(leapDays, leapRange)
    expect(leap.skipped).toHaveLength(29)
    expect(leap.skipped.at(-1)?.when).toBe('2028-02-29')
    const partial = await readCalendar(leapDays, { ...leapRange, zone: 'Asia/Ho_Chi_Minh' })
    expect(partial.skipped).toHaveLength(29)
    expect(partial.skipped[0].when).toBe('2028-02-02')
    expect(partial.skipped.at(-1)?.when).toBe('2028-03-01')
  })

  it('stores unnamed calendars as empty and never confuses calendar-work with another name', async () => {
    const named = (name: string, start = '20260106T100000Z') => series(start).replace('Made up team', name)
    const work = save((await readCalendar(named('calendar-work'), opts())).added)
    const other = await readCalendar(named('calendar-home', '20260106T110000Z'), opts(work))
    expect(other.added).toHaveLength(4)
    expect(other.changed).toEqual([])
    expect(other.cancelled).toEqual([])
    expect(other.added.every(e => e.source.calendar === 'calendar-home')).toBe(true)
    const unnamed = series('20260106T100000Z').replace('X-WR-CALNAME:Made up team\r\n', '')
    const first = await readCalendar(unnamed, opts(work))
    expect(first.added).toHaveLength(4)
    expect(first.added.every(e => e.source.calendar === '')).toBe(true)
    const repeat = await readCalendar(unnamed.replace('-//Example//Made up calendar//EN', '-//Another exporter//EN'), opts(save(first.added)))
    expect(repeat.added).toEqual([])
    expect(repeat.changed).toEqual([])
    const exact = await readCalendar(named(' calendar-work '), opts(work))
    expect(exact.added[0].source.calendar).toBe(' calendar-work ')
  })

  it('lists explicit future cancellations beyond the preview end and 400-row limit, keeping the past', async () => {
    const sample = (await readCalendar(series('20260106T100000Z'), opts())).added[0]
    const entries = Array.from({ length: 405 }, (_, i) => {
      const start = new Date(Date.UTC(2027, 0, i + 1, 10)).toISOString()
      return { ...sample, start, source: { ...sample.source, occurrence: start, stamp: '2|' } }
    })
    entries.unshift({ ...sample, start: '2025-12-30T10:00:00.000Z', source: { ...sample.source, occurrence: '2025-12-30T10:00:00.000Z', stamp: '2|' } })
    const meetings = save(entries), snapshot = structuredClone(meetings)
    const cancellation = vevent('UID:weekly\nSEQUENCE:3\nSTATUS:CANCELLED')
    for (const body of [cancellation, cancellation.replace('STATUS:CANCELLED', 'STATUS:CANCELLED\nDTSTART:20260106T100000Z\nRRULE:FREQ=WEEKLY')]) {
      const result = await readCalendar(cal(body), opts(meetings))
      expect(result.cancelled.map(c => c.id)).toEqual(meetings.slice(1).map(m => m.id))
    }
    const one = await readCalendar(cal(vevent('UID:weekly\nSEQUENCE:3\nRECURRENCE-ID:20270102T100000Z\nSTATUS:CANCELLED')), opts(meetings))
    expect(one.cancelled.map(c => c.id)).toEqual([meetings[2].id])
    const future = await readCalendar(cal(vevent('UID:weekly\nSEQUENCE:3\nRECURRENCE-ID;RANGE=THISANDFUTURE:20270102T100000Z\nSTATUS:CANCELLED')), opts(meetings))
    expect(future.cancelled.map(c => c.id)).toEqual(meetings.slice(2).map(m => m.id))
    const excluded = await readCalendar(series('20260106T100000Z', 3).replace('SUMMARY:Draft review', 'EXDATE:20270103T100000Z\r\nEXDATE;VALUE=DATE:20270104\r\nSUMMARY:Draft review'), opts(meetings))
    expect(excluded.cancelled.map(c => c.id)).toEqual([meetings[3].id, meetings[4].id])
    const older = await readCalendar(cal(cancellation.replace('SEQUENCE:3', 'SEQUENCE:1')), opts(meetings))
    expect(older.cancelled).toEqual([])
    const manyNew = Array.from({ length: 401 }, (_, i) => vevent(`UID:new-${i}\nDTSTART:20260107T090000Z\nDURATION:PT1H`)).join('\n')
    const capped = await readCalendar(cal(manyNew + '\n' + cancellation), opts(meetings))
    expect(capped.added).toHaveLength(400)
    expect(capped.cancelled).toHaveLength(405)
    expect(meetings).toEqual(snapshot)
  })

  it('reconciles a new series hour by local day without losing IDs, people, goals or notes', async () => {
    const beforeFile = series('20260106T100000Z'), afterFile = series('20260106T110000Z', 2)
    const meetings = save((await readCalendar(beforeFile, opts())).added), snapshot = structuredClone(meetings)
    const next = await readCalendar(afterFile, opts(meetings))
    expect(next.added).toEqual([])
    expect(next.cancelled).toEqual([])
    expect(next.changed.map(c => c.id)).toEqual(meetings.map(m => m.id))
    expect(next.changed.every(c => c.fields.join() === 'start' && c.entry.source.occurrence?.endsWith('11:00:00.000Z'))).toBe(true)
    expect(meetings).toEqual(snapshot)
    const applied = applyChanges(next, meetings)
    expect(applied.map(m => [m.attendeeIds, m.goal, m.notes])).toEqual(meetings.map(m => [m.attendeeIds, m.goal, m.notes]))
    const repeat = await readCalendar(afterFile, opts(applied))
    expect([repeat.added, repeat.changed, repeat.conflicts, repeat.cancelled]).toEqual([[], [], [], []])
    const older = await readCalendar(beforeFile, opts(applied))
    expect([older.added, older.changed, older.conflicts, older.cancelled]).toEqual([[], [], [], []])
    meetings[0].title = 'My own title'
    const conflict = await readCalendar(afterFile, opts(meetings))
    expect(conflict.conflicts.map(c => c.id)).toEqual([meetings[0].id])
    expect(conflict.changed).toHaveLength(3)
    const localBefore = save((await readCalendar(series('20260106T233000Z'), opts([], 'Asia/Ho_Chi_Minh'))).added)
    const localAfter = await readCalendar(series('20260107T003000Z', 2), opts(localBefore, 'Asia/Ho_Chi_Minh'))
    expect(localAfter.changed).toHaveLength(4)
    expect(localAfter.added).toEqual([])
    expect(localAfter.cancelled).toEqual([])
  })

  it.each([
    { name: 'a later original moved into January', start: '20260303T100000Z', zone: 'UTC', index: 1, moved: '2026-01-13T10:00:00.000Z', from: '2026-01-01T00:00:00Z', to: '2026-02-01T00:00:00Z' },
    { name: 'an earlier original moved into April', start: '20260303T100000Z', zone: 'UTC', index: 0, moved: '2026-04-20T10:00:00.000Z', from: '2026-04-01T00:00:00Z', to: '2026-05-01T00:00:00Z' },
    { name: 'a later New York original across daylight saving moved into January', start: '20260303T100000', zone: 'America/New_York', index: 1, moved: '2026-01-13T15:00:00.000Z', from: '2026-01-01T00:00:00Z', to: '2026-02-01T00:00:00Z' },
  ])('retains $name when the identical file is imported again', async ({ start, zone, index, moved, from, to }) => {
    const file = zone === 'UTC' ? series(start) : series(start).replace(`DTSTART:${start}`, `DTSTART;TZID=${zone}:${start}`)
    const meetings = save((await readCalendar(file, { ...opts([], zone), from: new Date('2026-03-01T00:00:00Z'), to: new Date('2026-04-01T00:00:00Z') })).added)
    expect(meetings).toHaveLength(4)
    meetings[index].start = moved
    const snapshot = structuredClone(meetings)
    const result = await readCalendar(file, { ...opts(meetings, zone), from: new Date(from), to: new Date(to) })
    expect([result.added, result.changed, result.conflicts, result.cancelled, result.checkTime]).toEqual([[], [], [], [], []])
    expect(result.skipped).toHaveLength(1)
    expect(result.skipped[0].why).toContain('no changes')
    expect(meetings).toEqual(snapshot)
  })

  it('cancels a locally moved meeting only when a newer file actually removes its later original', async () => {
    const file = series('20260303T100000Z')
    const meetings = save((await readCalendar(file, { ...opts(), from: new Date('2026-03-01T00:00:00Z'), to: new Date('2026-04-01T00:00:00Z') })).added)
    meetings[1].start = '2026-01-13T10:00:00.000Z'
    const result = await readCalendar(series('20260303T100000Z', 2, 'FREQ=WEEKLY;COUNT=1'), opts(meetings))
    expect([result.added, result.changed, result.conflicts]).toEqual([[], [], []])
    expect(result.cancelled.map(c => c.id)).toEqual([meetings[1].id])
  })

  it('removes only missing instances inside the preview when UNTIL shortens a complete series', async () => {
    const full = series('20260106T100000Z', 1, 'FREQ=WEEKLY;COUNT=6')
    const meetings = save((await readCalendar(full, { ...opts(), to: new Date('2026-03-01T00:00:00Z') })).added)
    const shorter = series('20260106T100000Z', 2, 'FREQ=WEEKLY;UNTIL=20260113T100000Z')
    const result = await readCalendar(shorter, opts(meetings))
    expect(result.cancelled.map(c => c.id)).toEqual([meetings[2].id, meetings[3].id])
    expect(result.added).toEqual([])
    const single = await readCalendar(series('20260106T100000Z', 2).replace('RRULE:FREQ=WEEKLY;COUNT=4\r\n', ''), opts(meetings))
    expect(single.added).toEqual([])
    expect(single.cancelled.map(c => c.id)).toEqual([meetings[1].id, meetings[2].id, meetings[3].id])
    const older = await readCalendar(shorter.replace('SEQUENCE:2', 'SEQUENCE:0'), opts(meetings))
    expect(older.cancelled).toEqual([])
    const capped = await readCalendar(series('20260106T110000Z', 2, 'FREQ=DAILY;COUNT=500'), { ...opts(meetings), to: new Date('2028-01-01T00:00:00Z') })
    expect(capped.cancelled).toEqual([])
    expect(capped.changed).toEqual([])
  })

  it('matches exact originals before resolving another hour on the same day, without guessing ambiguous IDs', async () => {
    const before = series('20260106T100000Z', 1, 'FREQ=WEEKLY;COUNT=1').replace('SUMMARY:Draft review', 'RDATE:20260106T140000Z\r\nSUMMARY:Draft review')
    const meetings = save((await readCalendar(before, opts())).added)
    const after = before.replace('SEQUENCE:1', 'SEQUENCE:2').replace('DTSTART:20260106T100000Z', 'DTSTART:20260106T110000Z')
    const result = await readCalendar(after, opts(meetings))
    expect(result.changed.map(c => c.id)).toEqual([meetings[0].id])
    expect(result.added).toEqual([])
    expect(result.cancelled).toEqual([])
    const ambiguous = await readCalendar(after.replace('RDATE:20260106T140000Z', 'RDATE:20260106T150000Z'), opts(meetings))
    expect(ambiguous.changed).toEqual([])
    expect(ambiguous.conflicts).toEqual([])
    expect(ambiguous.added).toHaveLength(2)
    expect(ambiguous.cancelled.map(c => c.id)).toEqual(meetings.map(m => m.id))
  })
})
