// Calendar files (RFC 5545). Events go to a "GURU" calendar
// and show as free time, so they never block anyone's diary.

export interface IcsEvent {
  uid: string
  start: Date
  end: Date
  title: string
  description?: string
  place?: string
  alarms?: number[]
  /** Kept for old callers; a file's sequence is derived from its export time. */
  sequence?: number
  lastModified?: Date
  allDay?: boolean
}

export function escapeText(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r\n|\r|\n/g, '\\n')
}

/** Folds a line at 75 octets, continuing with CRLF and one space. */
export function foldLine(line: string): string {
  const enc = new TextEncoder()
  if (enc.encode(line).length <= 75) return line
  const parts: string[] = []
  let cur = ''
  let curLen = 0
  for (const ch of line) {
    const n = enc.encode(ch).length
    const limit = parts.length === 0 ? 75 : 74
    if (curLen + n > limit) {
      parts.push(cur)
      cur = ''
      curLen = 0
    }
    cur += ch
    curLen += n
  }
  parts.push(cur)
  return parts.join('\r\n ')
}

function p2(n: number): string {
  return String(n).padStart(2, '0')
}

export function utcStamp(d: Date): string {
  return `${d.getUTCFullYear()}${p2(d.getUTCMonth() + 1)}${p2(d.getUTCDate())}T${p2(d.getUTCHours())}${p2(d.getUTCMinutes())}${p2(d.getUTCSeconds())}Z`
}

function dateStamp(d: Date): string {
  return `${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}`
}

export function buildIcs(events: IcsEvent[], calName = 'GURU', now = new Date()): string {
  const sequence = Math.floor((now.getTime() - Date.UTC(2026, 0, 1)) / 60000)
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//GURU//Calendar//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeText(calName)}`,
  ]
  for (const e of events) {
    lines.push('BEGIN:VEVENT', `UID:${escapeText(e.uid.includes('@') ? e.uid : `${e.uid}@guru`)}`, `DTSTAMP:${utcStamp(now)}`,
      `LAST-MODIFIED:${utcStamp(e.lastModified ?? now)}`, `SEQUENCE:${sequence}`)
    if (e.allDay) {
      const next = new Date(e.start)
      next.setDate(next.getDate() + 1)
      lines.push(`DTSTART;VALUE=DATE:${dateStamp(e.start)}`, `DTEND;VALUE=DATE:${dateStamp(e.end > e.start ? e.end : next)}`)
    } else {
      lines.push(`DTSTART:${utcStamp(e.start)}`, `DTEND:${utcStamp(e.end)}`)
    }
    lines.push(`SUMMARY:${escapeText(e.title)}`)
    if (e.description) lines.push(`DESCRIPTION:${escapeText(e.description)}`)
    if (e.place) lines.push(`LOCATION:${escapeText(e.place)}`)
    for (const minutes of new Set(e.alarms ?? [])) {
      if (!Number.isFinite(minutes) || minutes < 0) continue
      lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escapeText(e.title)}`,
        `TRIGGER:${minutes ? '-' : ''}PT${Math.round(minutes)}M`, 'END:VALARM')
    }
    lines.push('TRANSP:TRANSPARENT', 'END:VEVENT')
  }
  lines.push('END:VCALENDAR')
  return lines.map(foldLine).join('\r\n') + '\r\n'
}

/** Saves a .ics file through the browser. */
export function downloadIcs(filename: string, ics: string): void {
  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename.endsWith('.ics') ? filename : `${filename}.ics`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function safeFileName(s: string): string {
  return s.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase() || 'guru'
}
