// The hour of a line that has none, when the good hours of its days are known: the best part of a good window that holds the whole meeting, else an ordinary hour.
import type { Busy } from './hour'

const MINUTE = 60000
type Span = { start: Date; end: Date }

/** The first five-minute mark after `now` that is not before `start`. */
export function markAfter(start: Date, now: Date): Date {
  const at = new Date(Math.max(+start, +now))
  at.setSeconds(0, 0)
  if (at <= now) at.setMinutes(at.getMinutes() + 1)
  at.setMinutes(Math.ceil(at.getMinutes() / 5) * 5)
  return at
}

const taken = (busy: Busy[], start: Date, minutes: number): boolean => busy.some(b => b.start < new Date(+start + minutes * MINUTE) && b.end > start)

/** A span with the meetings cut out of it. */
function without(span: Span, busy: Busy[]): Span[] {
  return busy.reduce<Span[]>((parts, b) => parts.flatMap(p => b.end <= p.start || b.start >= p.end ? [p]
    : [...(b.start > p.start ? [{ start: p.start, end: b.start }] : []), ...(b.end < p.end ? [{ start: b.end, end: p.end }] : [])]), [span])
}

/** What a part of a good window has to hold: half an hour (the whole meeting when it is shorter), and at least half of the meeting. */
const needed = (minutes: number): number => Math.max(Math.min(30, minutes), minutes / 2)

/** The start of the best good part: best before good, then the earlier. A part is cut at the hours of the activity, at meetings and at now; from its start the whole meeting has to be free, its end may run past. */
export function goodStart(days: Date[], minutes: number, now: Date, windows: Busy[], busy: Busy[], boundsOf: (day: Date) => Span): Date | null {
  let found: { at: Date; rank: number } | null = null
  for (const day of days) {
    const bounds = boundsOf(day)
    for (const w of windows.filter(w => w.kind !== 'careful')) {
      const cut = { start: new Date(Math.max(+w.start, +bounds.start)), end: new Date(Math.min(+w.end, +bounds.end)) }
      if (cut.start >= cut.end) continue
      for (const part of without(cut, busy)) {
        const at = markAfter(part.start, now), rank = w.kind === 'best' ? 0 : 1
        if ((+part.end - +at) / MINUTE < needed(minutes) || taken(busy, at, minutes)) continue
        if (!found || rank < found.rank || (rank === found.rank && at < found.at)) found = { at, rank }
      }
    }
  }
  return found?.at ?? null
}

/** An ordinary hour: the first of the slots (work hours before the whole frame) that leaves half an hour in the slot and has the whole meeting free; a slow hour only when nothing else is. */
export function ordinaryStart(slots: Span[], minutes: number, now: Date, windows: Busy[], busy: Busy[]): Date | null {
  const left = Math.min(30, minutes) * MINUTE, slow = windows.filter(w => w.kind === 'careful')
  for (const avoid of [true, false]) {
    for (const slot of slots) {
      for (const at = markAfter(slot.start, now); +slot.end - +at >= left; at.setMinutes(at.getMinutes() + 5)) {
        if (!taken(busy, at, minutes) && !(avoid && taken(slow, at, minutes))) return new Date(at)
      }
    }
  }
  return null
}
