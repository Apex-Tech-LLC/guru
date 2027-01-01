import type { HourKind } from '../../reading/shared'
import { addDays } from '../../engine/dates'

export interface Slot { start: Date; end: Date; kind: HourKind }
const rank: Record<HourKind, number> = { careful: 0, even: 1, good: 2, best: 3 }
export const endAt = (start: Date, minutes: number) => new Date(start.getFullYear(), start.getMonth(), start.getDate(), start.getHours(), start.getMinutes() + minutes, start.getSeconds())
export const overlaps = (start: Date, end: Date, busy: { start: Date; end: Date }[]) => busy.some(b => b.start < end && b.end > start)

/** Only suggest an improvement that fits the whole meeting. */
export function better(input: { start: Date; minutes: number; kind: HourKind; now: Date; hours: [number, number]; windows: Slot[]; busy: { start: Date; end: Date }[] }): Slot | null {
  const { start, minutes, kind, now, hours, windows, busy } = input
  const anchor = new Date(start.getFullYear(), start.getMonth(), start.getDate())
  if(hours[1]<hours[0] && start.getHours()+start.getMinutes()/60<hours[1]) anchor.setDate(anchor.getDate()-1)
  const bound=(hour:number)=>new Date(anchor.getFullYear(),anchor.getMonth(),anchor.getDate(),Math.floor(hour),Math.round((hour%1)*60))
  const lower=bound(hours[0]),limit=hours[1]<hours[0]?addDays(bound(hours[1]),1):bound(hours[1])
  const candidates = windows.flatMap(w => {
    if (rank[w.kind] <= rank[kind]) return []
    const first = new Date(Math.max(+w.start, +now, +start, +lower))
    first.setSeconds(0, 0)
    if (first <= now) first.setMinutes(first.getMinutes() + 1)
    first.setMinutes(Math.ceil(first.getMinutes()/5)*5)
    for (let at = first; endAt(at, minutes) <= w.end && endAt(at, minutes) <= limit; at = endAt(at, 5)) {
      if (!overlaps(at, endAt(at, minutes), busy)) return [{ start: at, end: w.end < limit ? w.end : limit, kind: w.kind }]
    }
    return []
  })
  return candidates.sort((a, b) => +a.start - +b.start || rank[b.kind] - rank[a.kind])[0] ?? null
}
