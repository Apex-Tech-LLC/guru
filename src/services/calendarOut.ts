import { buildIcs, downloadIcs, safeFileName, utcStamp } from '../engine/ics'

export interface CalendarItem {
  uid: string
  title: string
  start: Date
  end: Date
  note?: string
  place?: string
  alarms?: number[]
  allDay?: boolean
}
const dateStamp = (d: Date) => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`

/** A link prepares the event; the person still saves it in Google Calendar. */
export function googleLink(item: CalendarItem): string {
  const end = new Date(item.end)
  if (item.allDay && end <= item.start) { end.setTime(+item.start); end.setDate(end.getDate() + 1) }
  const dates = item.allDay ? `${dateStamp(item.start)}/${dateStamp(end)}` : `${utcStamp(item.start)}/${utcStamp(end)}`
  const fields = { text: Array.from(item.title), details: Array.from(item.note ?? ''), location: Array.from(item.place ?? '') }
  function link() {
    const params = new URLSearchParams({ action: 'TEMPLATE', text: fields.text.join(''), dates })
    if (fields.details.length) params.set('details', fields.details.join(''))
    if (fields.location.length) params.set('location', fields.location.join(''))
    return `https://calendar.google.com/calendar/render?${params}`
  }
  // Keep dates intact. Trim by code points, so no half surrogate is encoded.
  let result = link()
  for (const key of ['details', 'location', 'text'] as const) {
    while (result.length >= 2000 && fields[key].length) {
      fields[key].splice(Math.max(0, fields[key].length - Math.max(1, Math.ceil((result.length - 1999) / 3))))
      result = link()
    }
  }
  return result
}

export async function calendarFile(items: CalendarItem[], name: string): Promise<'shared' | 'downloaded' | 'cancelled' | 'failed'> {
  try {
    const text = buildIcs(items.map(i => ({ ...i, description: i.note })), 'GURU')
    const filename = `${safeFileName(name.replace(/\.ics$/i, ''))}.ics`
    const file = new File([text], filename, { type: 'text/calendar;charset=utf-8' })
    if (typeof navigator !== 'undefined' && navigator.share && navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file] })
      return 'shared'
    }
    downloadIcs(filename, text)
    return 'downloaded'
  } catch (error) {
    return error instanceof Error && error.name === 'AbortError' ? 'cancelled' : 'failed'
  }
}
