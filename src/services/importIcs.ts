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
type Moment = { iso: string; ms: number; date?: string; unknown?: string }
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
const sourceKey = (s: CalendarEntry['source']) => JSON.stringify([s.calendar, s.uid, s.occurrence ?? ''])
const wallMs = (t: Time) => Date.UTC(t.year, t.month - 1, t.day, t.isDate ? 0 : t.hour, t.isDate ? 0 : t.minute, t.isDate ? 0 : t.second)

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
  const guruEvents = new Set<string>()
  const inRange = (ms: number) => ms >= +opts.from && ms < +opts.to
  let localClock: Intl.DateTimeFormat | undefined
  try { localClock = new Intl.DateTimeFormat('en', { timeZone: opts.zone, year: 'numeric', month: '2-digit', day: '2-digit' }) } catch { /* no local-day guesses with an unknown clock */ }
  function localDay(ms: number): string | undefined {
    if (!localClock || !Number.isFinite(ms)) return undefined
    const parts = localClock.formatToParts(new Date(ms))
    return ['year', 'month', 'day'].map(key => parts.find(p => p.type === key)!.value).join('-')
  }
  function boundaryDay(date: Date): string {
    let offset = 0
    try { offset = zoneOffsetAt(opts.zone, +date) * 3600000 } catch { /* use the UTC range for an unknown clock */ }
    const wall = new Date(+date + offset)
    const day = Date.UTC(wall.getUTCFullYear(), wall.getUTCMonth(), wall.getUTCDate())
    // DATE values stay dates. Round the range boundaries up to calendar days:
    // a partial final day still contains that day's all-day entry.
    return new Date(day + (+wall > day ? 86400000 : 0)).toISOString().slice(0, 10)
  }
  const dateFrom = boundaryDay(opts.from), dateTo = boundaryDay(opts.to)
  const withinPreview = (at: Moment) => at.date ? at.date >= dateFrom && at.date < dateTo : inRange(at.ms)
  function occurrenceMs(iso: string): number {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return Date.parse(iso)
    const [year, month, day] = iso.split('-').map(Number)
    return Date.UTC(year, month - 1, day)
  }
  function findOld(source: CalendarEntry['source']): ImportedMeeting | undefined {
    return existing.get(sourceKey(source))
  }
  function reserve(): boolean { if (count >= 400) { limited = true; return false }; count++; return true }
  function cancel(old: ImportedMeeting, stamp?: string) {
    if (old.cancelled || cancelledIds.has(old.id) || !(Date.parse(old.start) >= +opts.from)) return
    if (compareRevision(stamp, old.source?.stamp) < 0) { skip(old.title, old.start, 'This file is older than the one you imported before.'); return }
    // Explicit cancellations name saved records, not new preview rows. They are
    // not bounded by the preview end or by its 400-row expansion limit.
    cancelledIds.add(old.id); plan.cancelled.push({ id: old.id, title: old.title, start: old.start })
  }
  for (const root of roots) {
    const calendar = value(root, 'x-wr-calname') || value(root, 'name') || ''
    const ownCalendar = (m: ImportedMeeting, uid: string) => m.source?.uid === uid && m.source.calendar === calendar
    const isCancelled = (c: Component) => value(c, 'status').toUpperCase() === 'CANCELLED' || value(root, 'method').toUpperCase() === 'CANCEL'
    const offsetCache = new Map<string, number | undefined>()
    let uncertainClock = false, savedSeries: ImportedMeeting[] = []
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
      // DATE is an ordinal calendar day, never midnight in a time zone. The
      // numeric value below is only for day arithmetic and ordering.
      if (t.isDate) return { iso: t.toString(), date: t.toString(), ms: wall }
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
      if (offset === undefined) { uncertainClock = true; return { iso: t.toString().replace(/Z$/, ''), ms: wall, unknown: raw || opts.zone } }
      const ms = wall - offset * 3600000
      return { iso: new Date(ms).toISOString(), ms }
    }
    function dateProperty(c: Component, name: string): DateProperty | undefined {
      const property = c.getFirstProperty(name)
      return property ? { property, time: property.getFirstValue() as Time } : undefined
    }
    function atInstant(ms: number, reference: DateProperty): DateProperty {
      if (reference.time.isDate) {
        const time = I.Time.fromJSDate(new Date(ms), true)
        time.isDate = true; time.zone = I.Timezone.localTimezone
        return { time, property: reference.property }
      }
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
      if (start.time.isDate) return calendarEnd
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
      if (start.time.isDate) return moment(atInstant(ms, start))
      return { ...at, unknown: event.endUnknown ?? at.unknown, ms, iso: at.unknown ? atInstant(ms, start).time.toString().replace(/Z$/, '') : new Date(ms).toISOString() }
    }
    const groups = new Map<string, Component[]>()
    for (const c of root.getAllSubcomponents('vevent')) {
      hasEvents = true
      const uid = value(c, 'uid')
      if (uid.endsWith('@guru')) { guruEvents.add(uid); continue }
      if (!uid) { skip(value(c, 'summary'), '', 'This event has no calendar ID.'); continue }
      const group = groups.get(uid) ?? []
      group.push(c); groups.set(uid, group)
    }
    function previewEntry(entry: CalendarEntry, old?: ImportedMeeting, unknown?: string) {
      const baseline = old?.source?.seen ?? old
      const fields = FIELDS.filter(f => (entry[f] ?? '') !== (baseline?.[f] ?? ''))
      const identityChanged = old && old.source?.occurrence !== entry.source.occurrence
      if (old && !fields.length && !identityChanged) { skip(entry.title, entry.start, 'This event has no changes.'); return }
      const older = old ? compareRevision(entry.source.stamp, old.source?.stamp) < 0 :
        savedSeries.length > 0 && savedSeries.every(m => compareRevision(entry.source.stamp, m.source?.stamp) < 0)
      if (older) { skip(entry.title, entry.start, 'This file is older than the one you imported before.'); return }
      if (unknown) { plan.checkTime.push({ entry, zone: unknown }); return }
      if (!old) { plan.added.push(entry); return }
      const userChanged = FIELDS.some(f => (old[f] ?? '') !== (baseline?.[f] ?? ''))
      ;(userChanged ? plan.conflicts : plan.changed).push({ id: old.id, entry, fields })
    }
    function emit(event: EventData, original: DateProperty, recurring: boolean, start = event.start!, explicitEnd?: Moment) {
      const source: CalendarEntry['source'] = { calendar, uid: event.uid, occurrence: recurring ? moment(original).iso : undefined, stamp: event.stamp }
      const key = sourceKey(source)
      if (handled.has(key)) return
      handled.add(key)
      const old = findOld(source), at = moment(start), title = field(event, 'summary') || 'Untitled meeting'
      if (isCancelled(event.c)) {
        if (old) cancel(old, event.stamp)
        else if (withinPreview(at) && reserve()) skip(title, at.iso, 'This event was cancelled.')
        return
      }
      if (!withinPreview(at) && !(old && inRange(Date.parse(old.start)))) return
      if (!reserve()) return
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
      previewEntry(entry, old, at.unknown ?? end.unknown)
    }
    function reconcile(uid: string, stamp?: string) {
      const missing = savedSeries.filter(m => !cancelledIds.has(m.id) && m.source && !handled.has(sourceKey(m.source)))
      const added = plan.added.filter(e => e.source.calendar === calendar && e.source.uid === uid && inRange(Date.parse(e.start)))
      const oldDays = new Map<string, ImportedMeeting[]>(), newDays = new Map<string, CalendarEntry[]>()
      for (const m of missing) {
        const day = localDay(Date.parse(m.start))
        if (!day) return // Do not infer a replacement without the requested local clock.
        oldDays.set(day, [...(oldDays.get(day) ?? []), m])
      }
      for (const entry of added) {
        const day = localDay(Date.parse(entry.start))
        if (!day) return
        newDays.set(day, [...(newDays.get(day) ?? []), entry])
      }
      const reused = new Set<string>(), converted = new Set<CalendarEntry>()
      for (const [day, olds] of oldDays) {
        const entries = newDays.get(day) ?? []
        // Exact original starts were matched first. Only a unique remaining
        // pair can reuse an ID; multiple same-day meetings must not be guessed.
        if (olds.length === 1 && entries.length === 1) {
          reused.add(olds[0].id); converted.add(entries[0])
          previewEntry(entries[0], olds[0])
        }
      }
      plan.added = plan.added.filter(entry => !converted.has(entry))
      for (const old of missing) if (!reused.has(old.id)) cancel(old, stamp)
    }
    for (const [uid, components] of groups) {
      try {
        uncertainClock = false
        savedSeries = meetings.filter(m => ownCalendar(m, uid) && !m.cancelled && inRange(Date.parse(m.start)))
        const masters = components.filter(c => !c.hasProperty('recurrence-id'))
        const master = masters.reduce<Component | undefined>((best, c) => !best || compareRevision(revision(c), revision(best)) >= 0 ? c : best, undefined)
        // A master cancellation is about the UID, not its current recurrence shape.
        if (master && isCancelled(master)) {
          for (const old of meetings) if (ownCalendar(old, uid)) cancel(old, revision(master))
          continue
        }
        const base = master ? eventData(master) : undefined
        const exceptions = new Map<string, EventData>()
        for (const c of components.filter(c => c.hasProperty('recurrence-id'))) {
          const ex = eventData(c, base), key = moment(ex.original!).iso, previous = exceptions.get(key)
          if (!previous || compareRevision(ex.stamp, previous.stamp) >= 0) exceptions.set(key, ex)
        }
        const ranges = [...exceptions.values()].filter(ex => ex.range).sort((a, b) => moment(a.original!).ms - moment(b.original!).ms)
        // A detached range cancellation also names saved occurrences beyond the
        // preview. It can be the only event in a cancellation message.
        for (const old of meetings) if (ownCalendar(old, uid) && old.source?.occurrence) {
          const original = occurrenceMs(old.source.occurrence)
          const range = ranges.findLast(ex => moment(ex.original!).ms <= original)
          const direct = exceptions.get(old.source.occurrence)
          if (range && isCancelled(range.c) && !(direct && !isCancelled(direct.c) && compareRevision(direct.stamp, range.stamp) >= 0)) cancel(old, range.stamp)
        }
        // Moved-in detached occurrences may originate beyond the requested range.
        for (const ex of exceptions.values()) emit(ex, ex.original!, true)
        if (!base?.start) {
          if (base) skip(field(base, 'summary'), '', 'This event has no start time.')
          continue
        }
        const recurring = master!.hasProperty('rrule') || master!.hasProperty('rdate') || savedSeries.some(m => m.source?.occurrence !== undefined)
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
        for (const old of meetings) if (ownCalendar(old, uid) && old.source?.occurrence && !handled.has(sourceKey(old.source))) {
          const instant = occurrenceMs(old.source.occurrence)
          const day = atInstant(instant, base.start).time.toString().slice(0, 10)
          if (excludedTimes.has(old.source.occurrence) || excludedDays.has(day)) cancel(old, base.stamp)
        }
        if (limited) continue // Explicit removals above still run for later series.
        const shift = (ex: EventData) => wallMs(atInstant(moment(ex.start!).ms, base.start!).time) - wallMs(atInstant(moment(ex.original!).ms, base.start!).time)
        const lookAhead = Math.max(0, ...ranges.map(ex => -shift(ex)))
        const previewEnd = (base.start.time.isDate ? occurrenceMs(dateTo) : +opts.to) + lookAhead + (lookAhead ? 86400000 : 0)
        const latestSavedOriginal = savedSeries.reduce((latest, meeting) => {
          const original = occurrenceMs(meeting.source?.occurrence ?? '')
          return Number.isFinite(original) ? Math.max(latest, original) : latest
        }, -Infinity)
        function candidate(date: DateProperty, explicitEnd?: Moment) {
          const at = moment(date)
          if (exceptions.has(at.iso) || excluded(date)) return
          const range = ranges.findLast(ex => moment(ex.original!).ms <= at.ms)
          if (range) {
            const moved = atInstant(at.ms, base!.start!), time = moved.time.clone()
            if (time.isDate) time.adjust(Math.round(shift(range) / 86400000), 0, 0, 0)
            else time.adjust(0, 0, 0, shift(range) / 1000)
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
        let complete = true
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
            // Locally moved meetings can have original dates beyond the preview.
            // Visit those dates inclusively before deciding an instance is missing.
            if (at.ms >= previewEnd && at.ms > latestSavedOriginal) break
            candidate(date)
            if (limited) break
          }
          if (iterations >= 100000) { complete = false; skip(field(base, 'summary'), '', 'This repeat has too many dates to read. Export only the dates you need.') }
          if (limited) break
        }
        if (complete && !limited && count < 400 && !uncertainClock) reconcile(uid, base.stamp)
      } catch { skip(value(components[0], 'summary'), '', 'GURU could not read this event. Check its dates in your calendar.') }
    }
  }
  if (guruEvents.size) skip(`${guruEvents.size} ${guruEvents.size === 1 ? 'event' : 'events'} that came from GURU`, '', '')
  if (!hasEvents) skip(opts.file, '', 'This calendar has no events.')
  if (limited) skip(opts.file, '', 'Only the first 400 events are shown. Choose a shorter date range to see the rest.')
  return plan
}
