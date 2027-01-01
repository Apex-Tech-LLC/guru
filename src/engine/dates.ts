// Local-date helpers. All dates on screen are the device's own local time.

export function pad(n: number): string {
  return String(n).padStart(2, '0')
}

export function isoDate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function parseIsoDate(iso: string, hour = 12, minute = 0): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, (m || 1) - 1, d || 1, hour, minute, 0, 0)
}

export function addDays(d: Date, n: number): Date {
  const x = new Date(d)
  x.setDate(x.getDate() + n)
  return x
}

export function startOfDay(d: Date): Date {
  const x = new Date(d)
  x.setHours(0, 0, 0, 0)
  return x
}

export function daysBetween(a: Date, b: Date): number {
  return Math.round((startOfDay(b).getTime() - startOfDay(a).getTime()) / 86400000)
}

export function hhmm(d: Date): string {
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

export function dayName(d: Date, short = false): string {
  const n = DAYS[d.getDay()]
  return short ? n.slice(0, 3) : n
}

export function monthName(m0: number, short = false): string {
  const n = MONTHS[m0]
  return short ? n.slice(0, 3) : n
}

/** "Thursday 26 November" */
export function longDate(d: Date): string {
  return `${dayName(d)} ${d.getDate()} ${monthName(d.getMonth())}`
}

/** "26 November 2026" */
export function fullDate(iso: string): string {
  const d = parseIsoDate(iso)
  return `${d.getDate()} ${monthName(d.getMonth())} ${d.getFullYear()}`
}

/** "Thu 26 Nov" */
export function shortDate(d: Date): string {
  return `${dayName(d, true)} ${d.getDate()} ${monthName(d.getMonth(), true)}`
}

export function relativeDay(d: Date, now = new Date()): string {
  const n = daysBetween(now, d)
  if (n === 0) return 'Today'
  if (n === 1) return 'Tomorrow'
  if (n === -1) return 'Yesterday'
  if (n > 1 && n < 7) return dayName(d, true)
  return `${d.getDate()} ${monthName(d.getMonth(), true)}`
}

export function greetingFor(d: Date): string {
  const h = d.getHours()
  if (h < 12) return 'Good morning'
  if (h < 18) return 'Good afternoon'
  return 'Good evening'
}

const zoneClocks = new Map<string, Intl.DateTimeFormat>()

/** Offset of an IANA zone from UTC at a UTC instant, in hours. */
export function zoneOffsetAt(tz: string, utcMs: number): number {
  let clock = zoneClocks.get(tz)
  if (!clock) {
    clock = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
    zoneClocks.set(tz, clock)
    if (zoneClocks.size > 32) zoneClocks.delete(zoneClocks.keys().next().value!)
  }
  const parts = clock.formatToParts(new Date(utcMs))
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0)
  const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour') % 24, get('minute'), get('second'))
  return Math.round(((asUtc - utcMs) / 3600000) * 4) / 4
}

/**
 * Offset of a zone at a local wall-clock time, in hours. Uses the browser's
 * own time-zone history, so old changes (for example Saigon on UTC+8 from
 * 1960 to 1975) come out right.
 */
export function zoneOffsetForLocal(tz: string, date: string, time = '12:00'): number | undefined {
  try {
    const [y, m, d] = date.split('-').map(Number)
    const [hh, mm] = time.split(':').map(Number)
    const guess = Date.UTC(y, m - 1, d, hh, mm)
    const first = zoneOffsetAt(tz, guess)
    return zoneOffsetAt(tz, guess - first * 3600000)
  } catch {
    return undefined
  }
}

export function formatOffset(h: number): string {
  const sign = h < 0 ? '−' : '+'
  const a = Math.abs(h)
  const hours = Math.floor(a)
  const mins = Math.round((a - hours) * 60)
  return `UTC${sign}${hours}${mins ? ':' + pad(mins) : ''}`
}

export function ageOn(birthIso: string, on: Date): number {
  const b = parseIsoDate(birthIso)
  let age = on.getFullYear() - b.getFullYear()
  const m = on.getMonth() - b.getMonth()
  if (m < 0 || (m === 0 && on.getDate() < b.getDate())) age--
  return age
}

export function uid(prefix = 'id'): string {
  const r = Math.random().toString(36).slice(2, 8)
  return `${prefix}_${Date.now().toString(36)}${r}`
}
