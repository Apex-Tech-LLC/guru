import { afterEach, describe, expect, it, vi } from 'vitest'
import ICAL from 'ical.js'
import * as ics from '../../../src/engine/ics'
import { calendarItems, type PlanInput } from '../../../src/engine/calendarPlan'
import { calendarFile, googleLink, type CalendarItem } from '../../../src/services/calendarOut'

afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals() })

describe('calendar output workflow', () => {
  it('roundtrips title, times, text, place and alarms without breaking a Vietnamese letter', () => {
    const now = new Date('2026-10-01T12:00:00Z')
    const title = 'Gặp Test Hương, ở Đà Nẵng; nói về bản thảo'
    const description = 'Dòng thứ nhất\nĐọc kỹ bản thảo; ghi số, ngày và giờ.\\\n' + 'Tiếng Việt: ắ ế ộ ử ỳ '.repeat(40)
    const event: ics.IcsEvent = { uid: 'meeting-test', title, start: new Date('2026-03-08T06:30:00Z'), end: new Date('2026-03-08T08:30:00Z'), description, place: 'Phòng 1; Đà Nẵng', alarms: [30, 0], sequence: 2, lastModified: now }
    const text = ics.buildIcs([event], undefined, now)
    const root = new ICAL.Component(ICAL.parse(text)), component = root.getFirstSubcomponent('vevent')!, parsed = new ICAL.Event(component)
    expect(root.getFirstPropertyValue('x-wr-calname')).toBe('GURU')
    expect(parsed.summary).toBe(title)
    expect(parsed.startDate.toJSDate()).toEqual(event.start)
    expect(parsed.endDate.toJSDate()).toEqual(event.end)
    expect(parsed.description).toBe(description)
    expect(parsed.location).toBe(event.place)
    expect(component.getFirstPropertyValue('sequence')).toBe(Math.floor((+now - Date.UTC(2026, 0, 1)) / 60000))
    expect(String(component.getFirstPropertyValue('last-modified'))).toBe('2026-10-01T12:00:00Z')
    expect(component.getAllSubcomponents('valarm').map(a => (a.getFirstPropertyValue('trigger') as InstanceType<typeof ICAL.Duration>).toSeconds())).toEqual([-1800, 0])
    expect(text).not.toContain('\uFFFD')
    expect(text.split('\r\n').every(line => new TextEncoder().encode(line).length <= 75)).toBe(true)
    const again = new ICAL.Component(ICAL.parse(ics.buildIcs([{ ...event, title: 'Changed title' }], undefined, new Date('2026-10-02T12:00:00Z'))))
    expect(new ICAL.Event(again.getFirstSubcomponent('vevent')!).uid).toBe(parsed.uid)
    // Text containing CR alone cannot inject a second property.
    expect(ics.escapeText('Name\rATTENDEE:someone')).toBe('Name\\nATTENDEE:someone')
  })

  it('builds the chosen 30-day snapshot with calendar-day ends on 23- and 25-hour days', () => {
    const previous = process.env.TZ
    process.env.TZ = 'America/New_York'
    try {
      for (const [month, day, hours] of [[2, 8, 23], [10, 1, 25]]) {
        const start = new Date(2026, month, day), date = `2026-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
        const best = { start: new Date(2026, month, day, 10), end: new Date(2026, month, day, 11), what: 'requests' }
        const input: PlanInput = { days: [{ date, kind: 'Steady day', say: 'Read the draft once more.', best }], wake: 7.5,
          meetings: [{ id: 'test-meeting', title: 'Draft review', start: best.start, minutes: 60, line: 'Agree the next step.' }],
          dates: [{ id: 'test-date', title: 'Test Mai’s birthday', kind: 'birthday', date }],
          kinds: ['brief', 'window', 'prep', 'birthday'], remindBefore: 30, link: 'https://example.invalid/guru/' }
        const items = calendarItems(input)
        expect(items).toHaveLength(4)
        expect(items.find(i => i.uid.startsWith('brief'))!.start.getHours()).toBe(7)
        expect(items.find(i => i.uid.startsWith('brief'))!.start.getMinutes()).toBe(30)
        const birthday = items.find(i => i.allDay)!
        expect(+birthday.end - +start).toBe(hours * 3600000)
        const text = ics.buildIcs(items.map(i => ({ ...i, description: i.note })))
        const read = new ICAL.Component(ICAL.parse(text)).getAllSubcomponents('vevent')
        for (const [i, component] of read.entries()) {
          const event = new ICAL.Event(component), original = items[i]
          expect(event.summary).toBe(original.title)
          expect(event.description).toBe(original.note)
          if (original.allDay) {
            expect(event.startDate.toString()).toBe(date)
            expect(event.endDate.day).toBe(day + 1)
          } else {
            expect(event.startDate.toJSDate()).toEqual(original.start)
            expect(event.endDate.toJSDate()).toEqual(original.end)
          }
          expect(component.getAllSubcomponents('valarm')).toHaveLength(original.alarms?.length ?? 0)
        }
        expect(calendarItems({ ...input, kinds: [] })).toEqual([])
        expect(calendarItems(input).map(i => i.uid)).toEqual(items.map(i => i.uid))
      }
    } finally { if (previous === undefined) delete process.env.TZ; else process.env.TZ = previous }
  })

  it('shares or downloads a readable file; a closed share sheet is cancelled', async () => {
    const item: CalendarItem = { uid: 'share-test', title: 'Đọc bản thảo', start: new Date('2026-11-02T09:00:00Z'), end: new Date('2026-11-02T10:00:00Z'), alarms: [10], note: 'Ghi lại số.' }
    const shared: File[] = []
    const share = vi.fn(async (data: { files: File[] }) => { shared.push(...data.files) })
    vi.stubGlobal('navigator', { userAgent: 'iPhone Version/26 Safari/605', platform: 'iPhone', standalone: true, canShare: () => true, share })
    expect(await calendarFile([item], 'Team plan')).toBe('shared')
    const parsed = new ICAL.Event(new ICAL.Component(ICAL.parse(await shared[0].text())).getFirstSubcomponent('vevent')!)
    expect(parsed.summary).toBe(item.title)
    expect(parsed.description).toBe(item.note)
    expect(parsed.startDate.toJSDate()).toEqual(item.start)
    expect(parsed.endDate.toJSDate()).toEqual(item.end)
    expect(parsed.component.getAllSubcomponents('valarm')).toHaveLength(1)
    share.mockRejectedValueOnce(new DOMException('Closed', 'AbortError'))
    expect(await calendarFile([item], 'Team')).toBe('cancelled')
    const link = { href: '', download: '', click: vi.fn(), remove: vi.fn() }
    vi.stubGlobal('document', { createElement: () => link, body: { append: vi.fn() } })
    const download = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:calendar')
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
    vi.useFakeTimers()
    vi.stubGlobal('navigator', { userAgent: 'Chrome', platform: 'Linux', canShare: () => true, share })
    expect(await calendarFile([item], 'Team')).toBe('downloaded')
    expect(new ICAL.Component(ICAL.parse(await (download.mock.calls[0][0] as Blob).text())).name).toBe('vcalendar')
    vi.stubGlobal('navigator', { userAgent: 'Chrome', platform: 'Linux', canShare: () => false })
    expect(await calendarFile([item], 'Team')).toBe('downloaded')
    expect(link.click).toHaveBeenCalledTimes(2)
    await vi.advanceTimersByTimeAsync(60000)
    expect(URL.revokeObjectURL).toHaveBeenCalledTimes(2)
    vi.useRealTimers()
  })

  it('keeps Google links below 2,000 characters while retaining UTC or calendar-day dates', () => {
    const item: CalendarItem = { uid: 'link', title: 'Đọc bản thảo '.repeat(400), start: new Date(2026, 10, 2), end: new Date(2026, 10, 3), note: 'Nội dung '.repeat(2000), place: 'Phòng họp '.repeat(100) }
    const timed = googleLink(item)
    expect(timed.length).toBeLessThan(2000)
    expect(new URL(timed).searchParams.get('dates')).toBe(`${ics.utcStamp(item.start)}/${ics.utcStamp(item.end)}`)
    const allDay = new URL(googleLink({ ...item, allDay: true })).searchParams
    expect(allDay.get('dates')).toBe('20261102/20261103')
  })
})
