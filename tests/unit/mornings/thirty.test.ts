import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import ICAL from 'ical.js'
vi.hoisted(() => { const values = new Map<string, string>(); vi.stubGlobal('localStorage', { getItem: (k: string) => values.get(k) ?? null, setItem: (k: string, v: string) => values.set(k, v), removeItem: (k: string) => values.delete(k), key: (i: number) => [...values.keys()][i], get length() { return values.size } }) })
import sam from '../../../docs/leaf/prototype/user.json'
import type { AppData } from '../../../src/types'
import { calendarStart, calendarSummary, firstMorning, morningKinds, prepareThirtyDays, selectedItems, thirtyDays } from '../../../src/services/thirtyDays'
import * as file from '../../../src/lib/file'
import { getData, normalise } from '../../../src/state/store'
import { buildIcs } from '../../../src/engine/ics'
import { formatOf } from '../../../src/lib/format'
import { reminderItem } from '../../../src/engine/calendarPlan'

const now = new Date('2027-01-07T14:08:00-08:00')
let data: AppData
const read = (text: string) => new ICAL.Component(ICAL.parse(text)).getAllSubcomponents('vevent')
beforeEach(() => { vi.stubEnv('TZ', 'America/Los_Angeles'); vi.stubGlobal('navigator', { language: 'en-IN' }); const Format = Intl.DateTimeFormat; vi.spyOn(Intl, 'DateTimeFormat').mockImplementation((locale, options) => new Format(locale ?? 'en-IN', options)); data = normalise(structuredClone(sam)) })
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs() })
it('exports Sam’s real 36 events with private, stable titles and all six independently selectable kinds', async () => {
  const ready = prepareThirtyDays(data, now)
  expect([ready.first, ready.last]).toEqual(['2027-01-08', '2027-02-06'])
  expect(ready.counts).toEqual({ brief: 30, window: 30, prep: 2, birthday: 2, 'follow-up': 1, date: 1 })
  expect(calendarSummary(ready, data.settings.morning.kinds, data)).toBe('30 mornings, 2 meetings, 2 birthdays, 1 reminder and 1 date to remember, from 8 January to 6 February. It shows your plan as it is today.')
  expect(ready.preview?.title.replaceAll('\u00a0', ' ')).toBe('Steady day, best 10:20 to 10:50 am')
  const save = vi.spyOn(file, 'saveFile').mockResolvedValue('downloaded')
  const pending = thirtyDays(data, now, { kinds: data.settings.morning.kinds, remindBefore: 30 }, ready)
  expect(save).toHaveBeenCalledTimes(1)
  expect(await pending).toMatchObject({ result: 'downloaded', count: 36 })
  const events = read(save.mock.calls[0][1] as string)
  expect(events).toHaveLength(36)
  expect(events.every(c => c.getFirstPropertyValue('class') === 'PRIVATE')).toBe(true)
  expect(events.map(c => c.getFirstPropertyValue('summary'))).toContain('Mom: Choose a day for lunch')
  expect(events.filter(c => String(c.getFirstPropertyValue('uid')).startsWith('brief-')).every(c => String(c.getFirstPropertyValue('summary')).includes(', best '))).toBe(true)
  expect(getData().settings.seen['thirty-days']).toBe('2027-01-08')
  for (const kind of morningKinds) {
    const only = selectedItems(ready, [kind], 10)
    expect(only).toHaveLength(ready.counts[kind])
    expect(selectedItems(ready, morningKinds.filter(k => k !== kind), 10)).toHaveLength(ready.items.length - only.length)
  }
  const again = read(buildIcs(selectedItems(ready, data.settings.morning.kinds, 30)))
  expect(again.map(c => c.getFirstPropertyValue('uid'))).toEqual(events.map(c => c.getFirstPropertyValue('uid')))
  expect(events.find(c => String(c.getFirstPropertyValue('uid')).startsWith('prep-'))?.getFirstPropertyValue('description')).toContain('“')
  expect(calendarSummary(ready, [], data)).toBe('Nothing is in it yet.')
})
it('starts by the local waking minute, across midnight, early mornings and a clock change', () => {
  for (const [wake, before, after] of [[7, '06:59', '07:00'], [5.5, '05:29', '05:30'], [0, null, '00:00']] as const) {
    data.settings.waking[0] = wake
    if (before) expect(firstMorning(data, new Date(`2027-01-07T${before}:00-08:00`))).toBe('2027-01-07')
    expect(firstMorning(data, new Date(`2027-01-07T${after}:00-08:00`))).toBe('2027-01-08')
  }
  data.settings.waking[0] = 7
  const ready = prepareThirtyDays(data, new Date('2027-03-13T14:00:00-08:00'))
  expect([ready.first, ready.last]).toEqual(['2027-03-14', '2027-04-12'])
  expect(selectedItems(ready, ['brief'], 30).every(i => i.start.getHours() === 7)).toBe(true)
  data.settings.seen['thirty-days'] = '2026-12-11'
  expect(calendarStart(data, now)).toMatchObject({ chosen: '2027-01-10', after: '2027-01-10', question: true })
  expect(prepareThirtyDays(data, now, '2027-01-10').first).toBe('2027-01-10')
  data.settings.seen['thirty-days'] = '2027-01-01'
  expect(calendarStart(data, now).chosen).toBe('2027-01-08')
})
it('keeps first-day all-day dates, and excludes samples, cancelled, over and overdue events even without a birthday', () => {
  data.dates.push({ id: 'first', title: 'First day', calendar: 'solar', month: 1, day: 7, createdAt: now.toISOString() })
  data.meetings.push({ ...data.meetings[0], id: 'cancelled', title: 'Cancelled', start: '2027-01-08T20:00:00Z', cancelled: true }, { ...data.meetings[0], id: 'sample', title: 'Sample', start: '2027-01-08T20:00:00Z', sample: true })
  data.people.push({ ...structuredClone(data.people[0]), id: 'sample', name: 'Sample Person', sample: true })
  data.dates.push({ ...data.dates[0], id: 'sample', title: 'Sample Date', sample: true })
  const ready = prepareThirtyDays(data, now, '2027-01-07')
  const titles = ready.items.map(i => i.item.title)
  expect(titles).toContain('First day')
  expect(titles.join(' ')).not.toMatch(/Cancelled|Sample/)
  expect(ready.items.every(({ item }) => item.allDay || item.end > now)).toBe(true)
  expect(ready.counts['follow-up']).toBe(1)
  for (const sample of [true, false]) {
    data.profile.sampleBirth = sample
    if (!sample) delete data.profile.birth
    const none = prepareThirtyDays(data, now)
    expect(none.counts.brief).toBe(0); expect(none.counts.window).toBe(0)
    expect(none.counts.prep).toBe(2); expect(none.counts.birthday).toBe(2)
    expect(none.preview).toBeNull()
  }
})
it('saves the file date only after delivery, and never changes the device-note setting', async () => {
  const save = vi.spyOn(file, 'saveFile'), seen = getData().settings.seen['thirty-days'], on = getData().settings.morning.on
  for (const result of ['cancelled', 'failed'] as const) {
    save.mockResolvedValue(result)
    expect((await thirtyDays(data, now, { kinds: ['brief'], remindBefore: 30, from: '2027-01-10' })).result).toBe(result)
    expect(getData().settings.seen['thirty-days']).toBe(seen)
  }
  expect(getData().settings.morning.on).toBe(on)
})

it('filters preparation by the chosen lead time when today’s earlier reminder is already over', () => {
  data.meetings = [{ ...data.meetings[0], id: 'soon', start: '2027-01-07T07:05:00-08:00', minutes: 30 }]
  const at = new Date('2027-01-07T06:55:00-08:00')
  expect(prepareThirtyDays(data, at, undefined, 30).counts.prep).toBe(0)
  const ready = prepareThirtyDays(data, at, undefined, 10)
  expect(ready.counts.prep).toBe(1)
  expect(selectedItems(ready, ['prep'], 10)[0].start).toEqual(at)
  expect(selectedItems(ready, ['prep'], 10, new Date('2027-01-07T07:06:00-08:00'))).toEqual([])
})

it('puts your own reminders in the file: a timed entry of 15 minutes that rings at its start, or a whole day, and the same event as the one "Put it in my calendar too" makes', () => {
  data.reminders.push(
    { id: 'bank', text: 'Call the bank', due: '2027-01-08', at: '10:00', createdAt: now.toISOString() },
    { id: 'paper', text: 'Buy rice paper', due: '2027-01-09', createdAt: now.toISOString() },
    { id: 'old', text: 'Over', due: '2027-01-05', createdAt: now.toISOString() },
    { id: 'done', text: 'Done', due: '2027-01-09', doneAt: now.toISOString(), createdAt: now.toISOString() },
    { id: 'no-day', text: 'No day', createdAt: now.toISOString() })
  const ready = prepareThirtyDays(data, now), items = ready.items.filter(i => i.kind === 'follow-up').map(i => i.item)
  expect(ready.counts['follow-up']).toBe(3)
  const bank = items.find(i => i.uid === 'follow-up-bank-2027-01-08')!, paper = items.find(i => i.uid === 'follow-up-paper-2027-01-09')!
  expect(bank).toMatchObject({ title: 'Call the bank', alarms: [0] })
  expect(bank.allDay).toBeUndefined()
  expect([bank.start.getHours(), bank.start.getMinutes(), (+bank.end - +bank.start) / 60000]).toEqual([10, 0, 15])
  expect(paper).toMatchObject({ title: 'Buy rice paper', allDay: true })
  expect(items.map(i => i.title)).toContain('Mom: Choose a day for lunch')
  expect(items.map(i => i.title).join()).not.toMatch(/Over|Done|No day/)
  expect(reminderItem({ id: 'bank', title: 'Call the bank', date: '2027-01-08', at: '10:00' }, bank.note ?? '')).toEqual(bank)
  data.reminders.splice(1)
  data.people.forEach(p => { p.followUps = [] })
  expect(prepareThirtyDays(data, now).rows['follow-up']).toBe(`Call the bank, ${formatOf({ clock: '12' }, 'en-IN').day(new Date(2027, 0, 8))}`)
})
it('gives an entry of 15 minutes on the day of a clock change, as the clock of the phone says it', () => {
  data.reminders.push({ id: 'spring', text: 'After the change', due: '2027-03-14', at: '10:00', createdAt: now.toISOString() })
  const ready = prepareThirtyDays(data, new Date('2027-03-13T14:00:00-08:00'), '2027-03-14'), item = ready.items.find(i => i.item.uid === 'follow-up-spring-2027-03-14')!.item
  expect(item.start.toISOString()).toBe('2027-03-14T17:00:00.000Z')
  expect((+item.end - +item.start) / 60000).toBe(15)
})
