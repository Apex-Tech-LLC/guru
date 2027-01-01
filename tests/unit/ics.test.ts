import { describe, expect, it } from 'vitest'
import { buildIcs, escapeText, foldLine } from '../../src/engine/ics'

const NOW = new Date('2026-11-26T08:00:00Z')

describe('calendar files', () => {
  const ics = buildIcs(
    [
      {
        uid: 'best-2026-11-26',
        start: new Date('2026-11-26T03:00:00Z'),
        end: new Date('2026-11-26T04:00:00Z'),
        title: 'Best window, strong day',
        description: 'Line one\nLine two; with a semicolon',
      },
      { uid: 'turn', start: new Date(2026, 11, 1), end: new Date(2026, 11, 2), title: 'Full moon', allDay: true },
    ],
    undefined,
    NOW,
  )
  const lines = ics.split('\r\n')

  it('is a valid calendar named GURU', () => {
    expect(lines[0]).toBe('BEGIN:VCALENDAR')
    expect(ics).toContain('VERSION:2.0')
    expect(ics).toContain('X-WR-CALNAME:GURU')
    expect(ics.trimEnd().endsWith('END:VCALENDAR')).toBe(true)
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2)
  })

  it('uses CRLF line ends and folds long lines at 75 bytes', () => {
    expect(ics).not.toMatch(/[^\r]\n/)
    for (const l of lines) expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75)
    const long = foldLine(`DESCRIPTION:${'x'.repeat(200)}`)
    expect(long.split('\r\n').every((l) => new TextEncoder().encode(l).length <= 75)).toBe(true)
  })

  it('shows events as free so they never block a meeting', () => {
    expect(ics.match(/TRANSP:TRANSPARENT/g)).toHaveLength(2)
    expect(ics.match(/CLASS:PRIVATE/g)).toHaveLength(2)
  })

  it('writes UTC times, all-day dates and stable ids', () => {
    expect(ics).toContain('DTSTART:20261126T030000Z')
    expect(ics).toMatch(/DTSTART;VALUE=DATE:20261201/)
    expect(ics).toContain('UID:best-2026-11-26@guru')
    expect(ics).toContain('DTSTAMP:20261126T080000Z')
  })

  it('escapes commas, semicolons and new lines', () => {
    expect(escapeText('a,b;c\nd')).toBe('a\\,b\\;c\\nd')
    expect(ics).toContain('SUMMARY:Best window\\, strong day')
  })
})
