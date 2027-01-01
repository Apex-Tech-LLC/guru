// Handwritten fixtures, all people and addresses invented.
// File structure: https://support.google.com/calendar/answer/37118
// Apple export: https://support.apple.com/guide/calendar/icl1023/mac
// Recurrences: RFC 5545 sections 3.8.4.4 / 3.8.5.1 / 3.8.7.4.
// Outlook TZIDs: Microsoft [MS-OXCICAL] 2.1.3.1.1.19 (TZID).
export const clients = [
  { name: 'Google', prodid: '-//Google Inc//Google Calendar 70.9054//EN', zone: 'America/New_York' },
  { name: 'Apple', prodid: '-//Apple Inc.//macOS 15.0//EN', zone: 'America/New_York' },
  { name: 'Outlook', prodid: '-//Microsoft Corporation//Outlook 16.0 MIMEDIR//EN', zone: 'Eastern Standard Time' },
]
export const cal = (body: string, prodid = '-//Example//Made up calendar//EN') => `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:${prodid}\r\nX-WR-CALNAME:Made up team\r\n${body.replace(/\r?\n/g, '\r\n')}\r\nEND:VCALENDAR\r\n`
export const vevent = (body: string) => `BEGIN:VEVENT\n${body}\nEND:VEVENT`
export function weekly(zone: string, changed = false): string {
  const base = vevent(`UID:weekly@example.invalid
DTSTAMP:20261001T120000Z
LAST-MODIFIED:${changed ? '20261020' : '20261001'}T120000Z
SEQUENCE:${changed ? 2 : 1}
DTSTART;TZID=${zone}:20261102T090000
DTEND;TZID=${zone}:20261102T100000
RRULE:FREQ=WEEKLY;BYDAY=MO;UNTIL=20261214T150000Z
${changed ? `EXDATE;TZID=${zone}:20261130T090000\n` : ''}SUMMARY:Weekly review
LOCATION:Room A
ATTENDEE;CN=Test Linh:mailto:linh@example.invalid`)
  if (!changed) return base
  return base + '\n' + [
    vevent(`UID:weekly@example.invalid
RECURRENCE-ID;TZID=${zone}:20261109T090000
STATUS:CANCELLED
SEQUENCE:2
LAST-MODIFIED:20261020T120000Z`),
    vevent(`UID:weekly@example.invalid
RECURRENCE-ID;TZID=${zone}:20261116T090000
DTSTART;TZID=${zone}:20261117T120000
DTEND;TZID=${zone}:20261117T130000
SEQUENCE:2
SUMMARY:Weekly review`),
    vevent(`UID:weekly@example.invalid
RECURRENCE-ID;TZID=${zone}:20261123T090000
DTSTART;TZID=${zone}:20261123T090000
SEQUENCE:2
SUMMARY:Draft review`),
    vevent(`UID:weekly@example.invalid
RECURRENCE-ID;TZID=${zone}:20261207T090000
DTSTART;TZID=${zone}:20261128T090000
DTEND;TZID=${zone}:20261128T100000
SEQUENCE:2
SUMMARY:Moved into November`),
  ].join('\n')
}
export const customZone = `BEGIN:VTIMEZONE
TZID:Team/Clock
BEGIN:STANDARD
DTSTART:19700101T000000
TZOFFSETFROM:+0545
TZOFFSETTO:+0545
END:STANDARD
END:VTIMEZONE`
