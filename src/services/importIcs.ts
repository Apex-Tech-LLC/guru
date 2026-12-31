import type ICAL from 'ical.js'
import type { Meeting } from '../types'
import { zoneOffsetAt } from '../engine/dates'
import type { CalendarEntry, CalendarPlan, MeetingField } from './importTypes'
export type { CalendarEntry, CalendarPlan, MeetingField } from './importTypes'

type Component = InstanceType<typeof ICAL.Component>
type Time = InstanceType<typeof ICAL.Time>
type Event = InstanceType<typeof ICAL.Event>
type ImportedMeeting = Meeting & { place?: string; source?: CalendarEntry['source'] & { seen: Pick<CalendarEntry, MeetingField> }; cancelled?: boolean }
const FIELDS: MeetingField[] = ['title', 'start', 'minutes', 'place']
const WINDOWS: Record<string, string> = {
  'Pacific Standard Time': 'America/Los_Angeles', 'Eastern Standard Time': 'America/New_York',
  'Central Standard Time': 'America/Chicago', 'Mountain Standard Time': 'America/Denver',
  'GMT Standard Time': 'Europe/London', 'W. Europe Standard Time': 'Europe/Berlin',
  'Romance Standard Time': 'Europe/Paris', 'SE Asia Standard Time': 'Asia/Bangkok',
  'Tokyo Standard Time': 'Asia/Tokyo', 'China Standard Time': 'Asia/Shanghai',
  'India Standard Time': 'Asia/Kolkata', 'AUS Eastern Standard Time': 'Australia/Sydney',
  'Singapore Standard Time': 'Asia/Singapore', UTC: 'UTC',
}

function value(c: Component, name: string): string {
  return String(c.getFirstPropertyValue(name) ?? '')
}

// A source revision is ordered by SEQUENCE first, then LAST-MODIFIED/DTSTAMP.
function revision(c: Component): string {
  return `${Number(value(c, 'sequence')) || 0}|${value(c, 'last-modified') || value(c, 'dtstamp')}`
}
function newer(a = '0|', b = '0|'): boolean {
  const [as, ad = ''] = a.split('|'), [bs, bd = ''] = b.split('|')
  return Number(as) !== Number(bs) ? Number(as) > Number(bs) : ad > bd
}
function hash(s: string): string {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return (h >>> 0).toString(36)
}
const sourceKey = (s: CalendarEntry['source']) => JSON.stringify([s.calendar, s.uid, s.occurrence ?? ''])

/** Preview only. The caller decides which rows to save. The range is [from, to). */
export async function readCalendar(text: string, opts: { file: string; from: Date; to: Date; zone: string; meetings: Meeting[] }): Promise<CalendarPlan> {
  const plan: CalendarPlan = {
    file: opts.file, range: { from: opts.from.toISOString(), to: opts.to.toISOString() },
    added: [], changed: [], conflicts: [], cancelled: [], checkTime: [], birthdays: [], skipped: [],
  }
  const skip = (title: string, when: string, why: string) => plan.skipped.push({ title, when, why })
  if (text.length > 10 * 1024 * 1024 || new TextEncoder().encode(text).length > 10 * 1024 * 1024) {
    skip(opts.file, '', 'This file is over 10 MB. Choose a smaller calendar file.'); return plan
  }
  if (!text.trim()) { skip(opts.file, '', 'This file is empty. Choose a calendar file.'); return plan }
  if (!(opts.from < opts.to)) { skip(opts.file, '', 'Choose an end date after the start date.'); return plan }
  const { default: I } = await import('ical.js')
  let root: Component
  try {
    root = new I.Component(I.parse(text.replace(/^\uFEFF/, '')))
    if (root.name !== 'vcalendar') throw new Error()
  } catch { skip(opts.file, '', 'GURU could not read this calendar file. Export it again and try once more.'); return plan }
  const calendar = value(root, 'x-wr-calname') || value(root, 'name') || `calendar-${hash(value(root, 'prodid') + '\n' + value(root, 'x-wr-calname'))}`
  const existing = new Map((opts.meetings as ImportedMeeting[]).filter(m => m.source).map(m => [sourceKey(m.source!), m]))
  const components = root.getAllSubcomponents('vevent')
  if (!components.length) { skip(opts.file, '', 'This calendar has no events.'); return plan }
  // Dedupe revisions before expansion, including cancelled exceptions without DTSTART.
  const groups = new Map<string, Map<string, Component>>()
  for (const c of components) {
    try {
      const uid = value(c, 'uid')
      if (!uid) { skip(value(c, 'summary'), value(c, 'dtstart'), 'This event has no calendar ID.'); continue }
      const group = groups.get(uid) ?? new Map<string, Component>()
      const rid = value(c, 'recurrence-id')
      const prior = group.get(rid)
      if (!prior || newer(revision(c), revision(prior))) group.set(rid, c)
      groups.set(uid, group)
    } catch { skip(value(c, 'summary'), '', 'GURU could not read this event. Check its dates in your calendar.') }
  }
  const isCancelled = (c: Component) => value(c, 'status').toUpperCase() === 'CANCELLED' || value(root, 'method').toUpperCase() === 'CANCEL'

  // ICAL resolves file VTIMEZONEs through the component, without a shared registry.
  // Browser IANA zones use Intl; a missing zone uses the caller's saved local zone.
  const offsetCache = new Map<string, number | undefined>()
  function offsetForWall(zone: string, wall: number): number | undefined {
    const key = `${zone}/${wall}`
    if (offsetCache.has(key)) return offsetCache.get(key)
    try {
      // RFC 5545: a repeated wall time is the first one. A missing wall time
      // uses the offset before the gap. Sample either side of the local day.
      const offsets = [...new Set([zoneOffsetAt(zone, wall - 86400000), zoneOffsetAt(zone, wall + 86400000)])]
      const valid = offsets.filter(offset => zoneOffsetAt(zone, wall - offset * 3600000) === offset)
      const offset = valid.length ? Math.max(...valid) : offsets[0]
      offsetCache.set(key, offset)
      return offset
    } catch { offsetCache.set(key, undefined); return undefined }
  }
  function moment(t: Time, c: Component, prop = 'dtstart'): { iso: string; ms: number; unknown?: string } {
    const wall = t.toString().replace(/Z$/, '')
    const msWall = Date.UTC(t.year, t.month - 1, t.day, t.hour, t.minute, t.second)
    if (t.zone?.tzid === 'UTC') return { iso: t.toJSDate().toISOString(), ms: t.toJSDate().getTime() }
    const raw = String(c.getFirstProperty(prop)?.getParameter('tzid') ?? '')
    if (raw && root.getTimeZoneByID(raw)) {
      const z = root.getTimeZoneByID(raw)!
      let offset = z.utcOffset(t)
      // ical.js 2.2.1 chooses the later offset in gaps and some overlaps
      // (upstream #1133). Its expanded UTC transitions let us apply RFC 5545.
      for (const change of z.changes) {
        const instant = Date.UTC(change.year, change.month - 1, change.day, change.hour, change.minute, change.second)
        const a = instant + Math.min(change.prevUtcOffset, change.utcOffset) * 1000
        const b = instant + Math.max(change.prevUtcOffset, change.utcOffset) * 1000
        if (msWall >= a && msWall < b) { offset = change.prevUtcOffset; break }
      }
      const ms = msWall - offset * 1000
      return { iso: new Date(ms).toISOString(), ms }
    }
    const zone = WINDOWS[raw] ?? (raw || opts.zone)
    const offset = offsetForWall(zone, msWall)
    if (offset === undefined) return { iso: wall, ms: msWall, unknown: raw || zone }
    const ms = msWall - offset * 3600000
    return { iso: new Date(ms).toISOString(), ms }
  }
  let count = 0, limited = false
  const handled = new Set<string>()
  function emit(event: Event, original: Time, recurring: boolean, revisionComponent = event.component, occurrenceStart?: Time, occurrenceEnd?: Time) {
    const c = event.component
    const occurrence = recurring ? moment(original, c, c.hasProperty('recurrence-id') ? 'recurrence-id' : 'dtstart').iso : undefined
    const source = { calendar, uid: event.uid, occurrence, stamp: revision(revisionComponent) }
    const key = sourceKey(source)
    if (handled.has(key)) return
    handled.add(key)
    const old = existing.get(key)
    const cancelled = isCancelled(c)
    const start = occurrenceStart ?? event.startDate ?? original
    const at = moment(start, c, c.hasProperty('dtstart') ? 'dtstart' : 'recurrence-id')
    // Include cancellations/moved-out instances of meetings previously in the range.
    const oldInRange = old && Date.parse(old.start) >= +opts.from && Date.parse(old.start) < +opts.to
    if ((at.ms < +opts.from || at.ms >= +opts.to) && !oldInRange) return
    if (count >= 400) { limited = true; return }
    count++
    if (old?.source?.stamp && !newer(source.stamp, old.source.stamp)) {
      skip(event.summary || old.title, at.iso, 'This event is already up to date.'); return
    }
    if (cancelled) {
      if (old && !old.cancelled) plan.cancelled.push({ id: old.id, title: old.title, start: old.start })
      else skip(event.summary, at.iso, 'This event was cancelled.'); return
    }
    if (start.isDate) {
      const title = event.summary || 'Untitled event'
      if (c.hasProperty('x-apple-birthday') || /birthday/i.test(value(c, 'categories') + ' ' + title)) {
        const born = value(c, 'x-apple-birthday').match(/(\d{4})-?(\d{2})-?(\d{2})/)
        plan.birthdays.push({ name: title.replace(/(?:[’']s\s+)?birthday/ig, '').trim() || title, month: start.month, day: start.day, ...(born && Number(born[1]) > 1604 ? { year: Number(born[1]) } : {}) })
      } else skip(title, at.iso, 'This is an all-day event. It is not a meeting.')
      return
    }
    const end = moment(occurrenceEnd ?? event.endDate, c, c.hasProperty('dtend') ? 'dtend' : 'dtstart')
    const entry: CalendarEntry = {
      title: event.summary || 'Untitled meeting', start: at.iso,
      minutes: Math.max(0, Math.round((end.ms - at.ms) / 60000)), place: event.location || undefined, source,
      people: c.getAllProperties('attendee').map(p => {
        const email = String(p.getFirstValue() ?? '').replace(/^mailto:/i, '')
        return { name: String(p.getParameter('cn') || email), email: email || undefined }
      }),
    }
    const unknown = at.unknown ?? end.unknown
    if (unknown) { plan.checkTime.push({ entry, zone: unknown }); return }
    if (!old) { plan.added.push(entry); return }
    const baseline = old.source?.seen ?? old
    const fields = FIELDS.filter(f => (entry[f] ?? '') !== (baseline[f] ?? ''))
    if (!fields.length) { skip(entry.title, entry.start, 'This event has no changes.'); return }
    const userChanged = FIELDS.some(f => (old[f] ?? '') !== (baseline[f] ?? ''))
    ;(userChanged ? plan.conflicts : plan.changed).push({ id: old.id, entry, fields })
  }

  for (const group of groups.values()) {
    const base = group.get('')
    try {
      const exceptions = [...group.entries()].filter(([rid]) => rid).map(([, c]) => {
        if (!base) return new I.Event(c, { exceptions: [] })
        // Detached exceptions may omit unchanged fields and cancelled ones omit DTSTART.
        const merged = new I.Component(structuredClone(base.toJSON()), root)
        for (const name of ['rrule', 'rdate', 'exdate', 'dtstart', 'dtend', 'duration']) merged.removeAllProperties(name)
        for (const prop of c.getAllProperties()) {
          if (merged.hasProperty(prop.name)) merged.removeAllProperties(prop.name)
        }
        for (const prop of c.getAllProperties()) merged.addProperty(new I.Property(structuredClone(prop.toJSON())))
        if (!merged.hasProperty('dtstart')) {
          const rid = c.getFirstProperty('recurrence-id')!
          const start = structuredClone(rid.toJSON()); start[0] = 'dtstart'
          merged.addProperty(new I.Property(start))
        }
        if (!merged.hasProperty('dtend') && !merged.hasProperty('duration') && base.hasProperty('dtstart')) merged.addPropertyWithValue('duration', new I.Event(base, { exceptions: [] }).duration)
        return new I.Event(merged, { exceptions: [] })
      })
      // Visit exceptions separately: moved-in occurrences may have an original date outside the range.
      for (const ex of exceptions) emit(ex, ex.recurrenceId, true)
      if (!base) continue
      if (!base.hasProperty('dtstart')) {
        if (isCancelled(base)) {
          for (const old of existing.values()) if (old.source?.calendar === calendar && old.source.uid === value(base, 'uid') &&
            !old.cancelled && Date.parse(old.start) >= +opts.from && Date.parse(old.start) < +opts.to && newer(revision(base), old.source.stamp)) {
            if (count++ < 400) plan.cancelled.push({ id: old.id, title: old.title, start: old.start })
            else limited = true
          }
        } else skip(value(base, 'summary'), '', 'This event has no start time.')
        continue
      }
      const event = new I.Event(base, { exceptions })
      if (!event.isRecurring()) { emit(event, event.startDate, false); continue }
      // Google and Apple also cancel individual dates by EXDATE, without a detached VEVENT.
      for (const prop of base.getAllProperties('exdate')) for (const excluded of prop.getValues() as Time[]) {
        const occurrence = moment(excluded, base, 'exdate').iso
        const key = sourceKey({ calendar, uid: event.uid, occurrence })
        const old = existing.get(key)
        if (!handled.has(key) && old && !old.cancelled && Date.parse(old.start) >= +opts.from && Date.parse(old.start) < +opts.to && newer(revision(base), old.source?.stamp)) {
          if (count++ < 400) plan.cancelled.push({ id: old.id, title: old.title, start: old.start })
          else limited = true
        }
        handled.add(key)
      }
      // DTSTART belongs to the recurrence set even when only RDATE is present.
      const initial = event.getOccurrenceDetails(event.startDate)
      emit(initial.item, event.startDate, true, initial.item.component, initial.startDate, initial.endDate)
      const iterator = event.iterator()
      const periodEnds = new Map<string, Time>()
      for (const prop of base.getAllProperties('rdate')) for (const date of prop.getValues()) {
        if (date instanceof I.Period) periodEnds.set(date.start.toString(), date.getEnd())
      }
      // A THISANDFUTURE move can bring later original dates back into this range.
      const lookAhead = Math.max(0, ...exceptions.filter(ex => ex.modifiesFuture()).map(ex =>
        moment(ex.recurrenceId, ex.component, 'recurrence-id').ms - moment(ex.startDate, ex.component).ms))
      let iterations = 0, item: Time | InstanceType<typeof I.Period> | undefined
      while ((item = iterator.next()) && iterations++ < 100000) {
        const next = item instanceof I.Period ? item.start : item
        // Stop on original dates, after separately handling moved exceptions.
        if (moment(next, base).ms >= +opts.to + lookAhead + (lookAhead ? 86400000 : 0)) break
        const details = event.getOccurrenceDetails(next)
        const end = details.item === event ? periodEnds.get(next.toString()) ?? details.endDate : details.endDate
        emit(details.item, next, true, details.item.component, details.startDate, end)
        if (limited) break
      }
      if (iterations >= 100000) skip(event.summary, '', 'This repeat has too many dates to read. Export only the dates you need.')
    } catch { skip(base ? value(base, 'summary') : '', '', 'GURU could not read this event. Check its dates in your calendar.') }
    if (limited) break
  }
  if (limited) skip(opts.file, '', 'Only the first 400 events are shown. Choose a shorter date range to see the rest.')
  return plan
}
