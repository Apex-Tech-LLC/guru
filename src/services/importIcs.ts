import type ICAL from 'ical.js'
import type { Meeting } from '../types'
import { zoneOffsetAt } from '../engine/dates'
import type { CalendarEntry, CalendarPlan, MeetingField } from './importTypes'
export type { CalendarEntry, CalendarPlan, MeetingField } from './importTypes'

type Component = InstanceType<typeof ICAL.Component>
type Property = InstanceType<typeof ICAL.Property>
type Time = InstanceType<typeof ICAL.Time>
type Duration = InstanceType<typeof ICAL.Duration>
type DateProperty = { time: Time; property: Property }
type Moment = { iso: string; ms: number; unknown?: string }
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
const value = (c: Component, name: string) => String(c.getFirstPropertyValue(name) ?? '')
function revision(c: Component): string | undefined {
  const modified = value(c, 'last-modified') || value(c, 'dtstamp')
  return c.hasProperty('sequence') || modified ? `${Number(value(c, 'sequence')) || 0}|${modified}` : undefined
}
// Missing revision information cannot establish that a file is older.
function compareRevision(a?: string, b?: string): number {
  if (!a || !b) return 0
  const [as, ad = ''] = a.split('|'), [bs, bd = ''] = b.split('|')
  if (Number(as) !== Number(bs)) return Number(as) - Number(bs)
  return ad && bd ? ad.localeCompare(bd) : 0
}
function hash(s: string): string {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return (h >>> 0).toString(36)
}
const sourceKey = (s: CalendarEntry['source']) => JSON.stringify([unnamed(s.calendar) ? '' : s.calendar, s.uid, s.occurrence ?? ''])
const unnamed = (s: string) => /^calendar-[a-z0-9]+$/.test(s)
const wallMs = (t: Time) => Date.UTC(t.year, t.month - 1, t.day, t.hour, t.minute, t.second)

/** Preview only. The caller decides which rows to save. The range is [from, to). */
export async function readCalendar(text: string, opts: { file: string; from: Date; to: Date; zone: string; meetings: Meeting[] }): Promise<CalendarPlan> {
  const plan: CalendarPlan = { file: opts.file, range: { from: opts.from.toISOString(), to: opts.to.toISOString() }, added: [], changed: [], conflicts: [], cancelled: [], checkTime: [], birthdays: [], skipped: [] }
  const skip = (title: string, when: string, why: string) => plan.skipped.push({ title, when, why })
  if (text.length > 10 * 1024 * 1024 || new TextEncoder().encode(text).length > 10 * 1024 * 1024) {
    skip(opts.file, '', 'This file is over 10 MB. Choose a smaller calendar file.'); return plan
  }
  if (!text.trim()) { skip(opts.file, '', 'This file is empty. Choose a calendar file.'); return plan }
  if (!(opts.from < opts.to)) { skip(opts.file, '', 'Choose an end date after the start date.'); return plan }
  const { default: I } = await import('ical.js')
  let roots: Component[]
  try {
    const parsed = I.parse(text.replace(/^\uFEFF/, ''))
    roots = (typeof parsed[0] === 'string' ? [parsed] : parsed).map((c: ConstructorParameters<typeof I.Component>[0]) => new I.Component(c))
    if (!roots.length || roots.some(c => c.name !== 'vcalendar')) throw new Error()
  } catch { skip(opts.file, '', 'GURU could not read this calendar file. Export it again and try once more.'); return plan }
  const meetings = opts.meetings as ImportedMeeting[]
  const existing = new Map(meetings.filter(m => m.source).map(m => [sourceKey(m.source!), m]))
  const handled = new Set<string>(), cancelledIds = new Set<string>()
  let count = 0, limited = false, hasEvents = false
  const inRange = (ms: number) => ms >= +opts.from && ms < +opts.to
  function findOld(source: CalendarEntry['source']): ImportedMeeting | undefined {
    return existing.get(sourceKey(source)) ?? (unnamed(source.calendar) ? meetings.find(m => m.source && unnamed(m.source.calendar) && m.source.uid === source.uid && m.source.occurrence === source.occurrence) : undefined)
  }
  function reserve(): boolean { if (count >= 400) { limited = true; return false }; count++; return true }
  function cancel(old: ImportedMeeting, stamp?: string) {
    if (old.cancelled || cancelledIds.has(old.id)) return
    if (compareRevision(stamp, old.source?.stamp) < 0) { skip(old.title, old.start, 'This file is older than the one you imported before.'); return }
    if (reserve()) { cancelledIds.add(old.id); plan.cancelled.push({ id: old.id, title: old.title, start: old.start }) }
  }
  for (const root of roots) {
    const calendar = value(root, 'x-wr-calname') || value(root, 'name') || `calendar-${hash(value(root, 'prodid') + '\n' + value(root, 'x-wr-calname'))}`
    const ownCalendar = (m: ImportedMeeting, uid: string) => m.source?.uid === uid && (m.source.calendar === calendar || (unnamed(calendar) && unnamed(m.source.calendar)))
    const isCancelled = (c: Component) => value(c, 'status').toUpperCase() === 'CANCELLED' || value(root, 'method').toUpperCase() === 'CANCEL'
    const offsetCache = new Map<string, number | undefined>()
    function offsetForWall(zone: string, wall: number): number | undefined {
      const key = `${zone}/${wall}`
      if (offsetCache.has(key)) return offsetCache.get(key)
      try {
        const offsets = [...new Set([zoneOffsetAt(zone, wall - 86400000), zoneOffsetAt(zone, wall + 86400000)])]
        const valid = offsets.filter(offset => zoneOffsetAt(zone, wall - offset * 3600000) === offset)
        const offset = valid.length ? Math.max(...valid) : offsets[0]
        offsetCache.set(key, offset); return offset
      } catch { offsetCache.set(key, undefined); return undefined }
    }
    // Every value carries its own property, including individual RDATE/EXDATE lines.
    // UNTIL's UTC marker wins; a floating UNTIL uses the DTSTART clock per RFC 5545.
    function moment(date: DateProperty): Moment {
      const { time: t, property } = date, wall = wallMs(t)
      if (t.zone?.tzid === 'UTC') return { iso: new Date(wall).toISOString(), ms: wall }
      const raw = String(property.getParameter('tzid') ?? '')
      const zone = raw ? root.getTimeZoneByID(raw) : undefined
      if (zone) {
        let offset = zone.utcOffset(t)
        // Work around ical.js 2.2.1 #1133: choose the pre-transition offset
        // throughout missing or repeated local-clock intervals (RFC 5545 3.3.5).
        for (const c of zone.changes) {
          const instant = Date.UTC(c.year, c.month - 1, c.day, c.hour, c.minute, c.second)
          if (wall >= instant + Math.min(c.prevUtcOffset, c.utcOffset) * 1000 && wall < instant + Math.max(c.prevUtcOffset, c.utcOffset) * 1000) { offset = c.prevUtcOffset; break }
        }
        const ms = wall - offset * 1000
        return { iso: new Date(ms).toISOString(), ms }
      }
      const offset = offsetForWall(WINDOWS[raw] ?? (raw || opts.zone), wall)
      if (offset === undefined) return { iso: t.toString().replace(/Z$/, ''), ms: wall, unknown: raw || opts.zone }
      const ms = wall - offset * 3600000
      return { iso: new Date(ms).toISOString(), ms }
    }
    function dateProperty(c: Component, name: string): DateProperty | undefined {
      const property = c.getFirstProperty(name)
      return property ? { property, time: property.getFirstValue() as Time } : undefined
    }
    function atInstant(ms: number, reference: DateProperty): DateProperty {
      const raw = String(reference.property.getParameter('tzid') ?? '')
      let offset = 0
      if (reference.time.zone?.tzid !== 'UTC') {
        const zone = raw ? root.getTimeZoneByID(raw) : undefined
        if (zone) {
          const probe = reference.time.clone(); probe.year = new Date(ms).getUTCFullYear()
          zone.utcOffset(probe) // expand file transitions for this year
          for (const c of zone.changes) {
            if (Date.UTC(c.year, c.month - 1, c.day, c.hour, c.minute, c.second) > ms) break
            offset = c.utcOffset * 1000
          }
        } else {
          try { offset = zoneOffsetAt(WINDOWS[raw] ?? (raw || opts.zone), ms) * 3600000 } catch { /* unknown clock stays in review */ }
        }
      }
      const time = I.Time.fromJSDate(new Date(ms + offset), true)
      time.zone = reference.time.zone
      return { time, property: reference.property }
    }
    function durationEnd(start: DateProperty, duration: Duration): Moment {
      const time = start.time.clone(), sign = duration.isNegative ? -1 : 1
      time.day += sign * (duration.weeks * 7 + duration.days)
      const calendarEnd = moment({ time, property: start.property })
      const ms = calendarEnd.ms + sign * (duration.hours * 3600 + duration.minutes * 60 + duration.seconds) * 1000
      return { ...calendarEnd, ms, iso: calendarEnd.unknown ? atInstant(ms, start).time.toString().replace(/Z$/, '') : new Date(ms).toISOString() }
    }
    interface EventData { c: Component; uid: string; start?: DateProperty; original?: DateProperty; stamp?: string; duration?: Duration; exact?: number; endUnknown?: string; fallback?: Component; range: boolean }
    function eventData(c: Component, base?: EventData): EventData {
      const original = dateProperty(c, 'recurrence-id')
      const start = dateProperty(c, 'dtstart') ?? original
      const duration = c.getFirstPropertyValue('duration') as Duration | null
      const end = dateProperty(c, 'dtend')
      return { c, uid: value(c, 'uid'), start, original, stamp: revision(c) ?? base?.stamp,
        duration: duration ?? (end ? undefined : base?.duration), exact: end && start ? moment(end).ms - moment(start).ms : base?.exact,
        endUnknown: end ? moment(end).unknown : duration ? undefined : base?.endUnknown,
        fallback: base?.c, range: c.getFirstProperty('recurrence-id')?.getParameter('range') === 'THISANDFUTURE' }
    }
    function field(event: EventData, name: string): string { return event.c.hasProperty(name) ? value(event.c, name) : event.fallback ? value(event.fallback, name) : '' }
    function endMoment(event: EventData, start: DateProperty, explicit?: Moment): Moment {
      if (explicit) return explicit
      if (event.duration) return durationEnd(start, event.duration)
      const at = moment(start), ms = at.ms + (event.exact ?? 0)
      return { ...at, unknown: event.endUnknown ?? at.unknown, ms, iso: at.unknown ? atInstant(ms, start).time.toString().replace(/Z$/, '') : new Date(ms).toISOString() }
    }
    const groups = new Map<string, Component[]>()
    for (const c of root.getAllSubcomponents('vevent')) {
      hasEvents = true
      const uid = value(c, 'uid')
      if (!uid) { skip(value(c, 'summary'), '', 'This event has no calendar ID.'); continue }
      const group = groups.get(uid) ?? []
      group.push(c); groups.set(uid, group)
    }
    function emit(event: EventData, original: DateProperty, recurring: boolean, start = event.start!, explicitEnd?: Moment) {
      const source: CalendarEntry['source'] = { calendar, uid: event.uid, occurrence: recurring ? moment(original).iso : undefined, stamp: event.stamp }
      const key = sourceKey(source)
      if (handled.has(key)) return
      handled.add(key)
      const old = findOld(source), at = moment(start), title = field(event, 'summary') || 'Untitled meeting'
      if (!inRange(at.ms) && !(old && inRange(Date.parse(old.start)))) return
      if (!reserve()) return
      if (isCancelled(event.c)) {
        if (old) { count--; cancel(old, event.stamp) }
        else skip(title, at.iso, 'This event was cancelled.')
        return
      }
      if (start.time.isDate) {
        if (event.c.hasProperty('x-apple-birthday') || /birthday/i.test(field(event, 'categories') + ' ' + title)) {
          const born = field(event, 'x-apple-birthday').match(/(\d{4})-?(\d{2})-?(\d{2})/)
          plan.birthdays.push({ name: title.replace(/(?:[’']s\s+)?birthday/ig, '').trim() || title, month: start.time.month, day: start.time.day, ...(born && Number(born[1]) > 1604 ? { year: Number(born[1]) } : {}) })
        } else skip(title, at.iso, 'This is an all-day event. It is not a meeting.')
        return
      }
      const end = endMoment(event, start, explicitEnd)
      const entry: CalendarEntry = { title, start: at.iso, minutes: Math.max(0, Math.round((end.ms - at.ms) / 60000)), place: field(event, 'location') || undefined, source,
        people: (event.c.hasProperty('attendee') ? event.c : event.fallback ?? event.c).getAllProperties('attendee').map(p => {
          const email = String(p.getFirstValue() ?? '').replace(/^mailto:/i, '')
          return { name: String(p.getParameter('cn') || email), email: email || undefined }
        }) }
      // Preserve the stored identity when another unnamed export carries this UID.
      if (old?.source) entry.source.calendar = old.source.calendar
      const baseline = old?.source?.seen ?? old
      const fields = FIELDS.filter(f => (entry[f] ?? '') !== (baseline?.[f] ?? ''))
      if (old && !fields.length) { skip(title, at.iso, 'This event has no changes.'); return }
      if (old && compareRevision(source.stamp, old.source?.stamp) < 0) { skip(title, at.iso, 'This file is older than the one you imported before.'); return }
      if (at.unknown || end.unknown) { plan.checkTime.push({ entry, zone: (at.unknown ?? end.unknown)! }); return }
      if (!old) { plan.added.push(entry); return }
      const userChanged = FIELDS.some(f => (old[f] ?? '') !== (baseline?.[f] ?? ''))
      ;(userChanged ? plan.conflicts : plan.changed).push({ id: old.id, entry, fields })
    }
    for (const [uid, components] of groups) {
      try {
        const masters = components.filter(c => !c.hasProperty('recurrence-id'))
        const master = masters.reduce<Component | undefined>((best, c) => !best || compareRevision(revision(c), revision(best)) >= 0 ? c : best, undefined)
        // A master cancellation is about the UID, not its current recurrence shape.
        if (master && isCancelled(master)) {
          for (const old of meetings) if (ownCalendar(old, uid) && inRange(Date.parse(old.start))) cancel(old, revision(master))
          continue
        }
        const base = master ? eventData(master) : undefined
        const exceptions = new Map<string, EventData>()
        for (const c of components.filter(c => c.hasProperty('recurrence-id'))) {
          const ex = eventData(c, base), key = moment(ex.original!).iso, previous = exceptions.get(key)
          if (!previous || compareRevision(ex.stamp, previous.stamp) >= 0) exceptions.set(key, ex)
        }
        // Moved-in detached occurrences may originate beyond the requested range.
        for (const ex of exceptions.values()) emit(ex, ex.original!, true)
        if (!base?.start) {
          if (base) skip(field(base, 'summary'), '', 'This event has no start time.')
          continue
        }
        const recurring = master!.hasProperty('rrule') || master!.hasProperty('rdate')
        if (!recurring) { emit(base, base.start, false); continue }
        const excludedTimes = new Set<string>(), excludedDays = new Set<string>()
        for (const property of master!.getAllProperties('exdate')) for (const time of property.getValues() as Time[]) {
          if (time.isDate) excludedDays.add(time.toString())
          else excludedTimes.add(moment({ time, property }).iso)
        }
        const excluded = (date: DateProperty) => {
          const at = moment(date)
          return excludedTimes.has(at.iso) || excludedDays.has(atInstant(at.ms, base.start!).time.toString().slice(0, 10))
        }
        for (const old of meetings) if (ownCalendar(old, uid) && old.source?.occurrence && inRange(Date.parse(old.start)) && !handled.has(sourceKey(old.source))) {
          const instant = Date.parse(old.source.occurrence)
          const day = atInstant(instant, base.start).time.toString().slice(0, 10)
          if (excludedTimes.has(old.source.occurrence) || excludedDays.has(day)) cancel(old, base.stamp)
        }
        const ranges = [...exceptions.values()].filter(ex => ex.range).sort((a, b) => moment(a.original!).ms - moment(b.original!).ms)
        const shift = (ex: EventData) => wallMs(atInstant(moment(ex.start!).ms, base.start!).time) - wallMs(atInstant(moment(ex.original!).ms, base.start!).time)
        const lookAhead = Math.max(0, ...ranges.map(ex => -shift(ex)))
        function candidate(date: DateProperty, explicitEnd?: Moment) {
          const at = moment(date)
          if (exceptions.has(at.iso) || excluded(date)) return
          const range = ranges.findLast(ex => moment(ex.original!).ms <= at.ms)
          if (range) {
            const moved = atInstant(at.ms, base!.start!), time = moved.time.clone()
            time.adjust(0, 0, 0, shift(range) / 1000)
            emit(range, date, true, { time, property: moved.property })
          } else emit(base!, date, true, date, explicitEnd)
        }
        candidate(base.start)
        for (const property of master!.getAllProperties('rdate')) for (const item of property.getValues()) {
          if (item instanceof I.Period) {
            const start = { time: item.start, property }
            const end = item.end ? moment({ time: item.end, property }) : durationEnd(start, item.duration!)
            candidate(start, end)
          } else candidate({ time: item as Time, property })
          if (limited) break
        }
        for (const property of master!.getAllProperties('rrule')) {
          const rule = property.getFirstValue() as InstanceType<typeof I.Recur>
          const expanded = rule.clone(), until = expanded.until
          // The library cannot compare an Intl TZID with a UTC UNTIL. Keep the
          // original anchor/count/BY rules, and compare each real moment here.
          expanded.until = null
          const iterator = expanded.iterator(base.start.time)
          let iterations = 0, time: Time | null
          while ((time = iterator.next()) && iterations++ < 100000) {
            const date = { time, property: base.start.property }, at = moment(date)
            if (until && (until.isDate ? atInstant(at.ms, base.start).time.toString().slice(0, 10) > until.toString() : at.ms > moment({ time: until, property: base.start.property }).ms)) break
            if (at.ms >= +opts.to + lookAhead + (lookAhead ? 86400000 : 0)) break
            candidate(date)
            if (limited) break
          }
          if (iterations >= 100000) skip(field(base, 'summary'), '', 'This repeat has too many dates to read. Export only the dates you need.')
          if (limited) break
        }
      } catch { skip(value(components[0], 'summary'), '', 'GURU could not read this event. Check its dates in your calendar.') }
      if (limited) break
    }
    if (limited) break
  }
  if (!hasEvents) skip(opts.file, '', 'This calendar has no events.')
  if (limited) skip(opts.file, '', 'Only the first 400 events are shown. Choose a shorter date range to see the rest.')
  return plan
}
