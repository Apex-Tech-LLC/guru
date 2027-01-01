import * as en from 'chrono-node/en'
import type { Person } from '../types'
import { addDays, isoDate } from './dates'
import { firstName } from './names'

type Span = { start: Date; end: Date; kind?: string }
export interface SentenceInput {
  now: Date; people: Pick<Person, 'id' | 'name'>[]; dayFirst: boolean
  waking: [number, number]; workHours: [number, number]
  busy?: Span[]; windows?: Span[]
}
export interface Sentence {
  title: string; attendeeIds: string[]; start: Date; minutes: number; place: string
  said: { title: boolean; people: boolean; day: boolean; time: boolean; minutes: boolean; place: boolean }
  ambiguous: { name: string; ids: string[] }[]; unknown: string[]; suggested: boolean
}
const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/[đĐ]/g, 'd').toLowerCase()
const endAt = (d: Date, m: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes() + m)
const free = (at: Date, minutes: number, busy: Span[]) => !busy.some(b => b.start < endAt(at, minutes) && b.end > at)

/** Dates are chrono's job; names and the words left behind belong to GURU. */
export function readSentence(text: string, input: SentenceInput): Sentence {
  const { now, people, waking, workHours } = input
  const remove: [number, number][] = [], protect: [number, number][] = []
  const attendeeIds: string[] = [], ambiguous: Sentence['ambiguous'] = [], unknown: string[] = []
  const words = [...text.matchAll(/[\p{L}\p{M}]+(?:['’-][\p{L}\p{M}]+)*/gu)]
  const used = new Set<number>()
  for (let i = 0; i < words.length; i++) {
    if (used.has(i)) continue
    let found: typeof people = [], last = i
    for (let j = Math.min(words.length - 1, i + 5); j >= i; j--) {
      const candidate = fold(text.slice(words[i].index!, words[j].index! + words[j][0].length))
      found = people.filter(p => fold(p.name) === candidate || j === i && fold(firstName(p.name)) === candidate)
      if (found.length) { last = j; break }
    }
    if (!found.length) continue
    const a = words[i].index!, b = words[last].index! + words[last][0].length
    for (let j = i; j <= last; j++) used.add(j)
    protect.push([a, b])
    if (found.length > 1) ambiguous.push({ name: text.slice(a, b), ids: found.map(p => p.id) })
    else {
      attendeeIds.push(found[0].id)
      const before = text.slice(0, a).match(/\bwith\s+$/i)
      if (before) remove.push([a - before[0].length, b])
      else {
        const previous = remove.find(([x,y]) => /\bwith\b/i.test(text.slice(x,y)) && /^\s*(?:,\s*)?(?:and\s+)?$/i.test(text.slice(y,a)))
        if (previous) previous[1] = b
      }
    }
  }
  for (const m of text.matchAll(/\bwith\s+([\p{L}\p{M}]+(?:\s+[\p{Lu}][\p{L}\p{M}]+)*)/gu)) {
    const a = m.index! + m[0].indexOf(m[1])
    if (!protect.some(([x, y]) => a >= x && a < y)) { unknown.push(m[1]); protect.push([a, a + m[1].length]) }
  }
  for (const m of text.matchAll(/\b(?:meet|meeting|call|coffee|lunch|dinner)\s+([\p{L}\p{M}]+(?:\s+[\p{Lu}][\p{L}\p{M}]+)*)/giu)) {
    const name = m[1].match(/^[\p{L}\p{M}]+(?:\s+[\p{Lu}][\p{L}\p{M}]+)*/u)![0]
    const a = m.index! + m[0].indexOf(m[1])
    if (!/^(?:with|my|our|the|a|an|tomorrow|today|tonight|yesterday|at|in|on|for|next|last|review|planning|team|project|budget)$/i.test(name) && /^\p{Lu}/u.test(name) && !protect.some(([x,y]) => a >= x && a < y)) {
      unknown.push(name); protect.push([a,a+name.length])
    }
  }
  // Quoted project names and dates are title text, not scheduling instructions.
  for (const m of text.matchAll(/"[^"]*"|'[^']*'/g)) protect.push([m.index!, m.index! + m[0].length])
  let minutes = 30, lengthSaid = false
  const length = /\b(?:for\s+)?(?:(an?\s+hour\s+and\s+a\s+half)|(an?\s+hour)|(\d+(?:\.\d+)?)\s*(hours?|hrs?|h)(?:\s*(\d+)\s*(?:minutes?|mins?|m))?|(\d+)\s*(?:minutes?|mins?))\b/gi
  const duration = [...text.matchAll(length)].find(m => !/\bin\s+$/i.test(text.slice(0,m.index)) && !protect.some(([a,b]) => m.index! >= a && m.index! < b) && !(m[4]?.toLowerCase() === 'h' && Number(m[3]) > 4 && !/^for\b/i.test(m[0])))
  if (duration && !protect.some(([a,b]) => duration.index! >= a && duration.index! < b)) {
    minutes = duration[1] ? 90 : duration[2] ? 60 : duration[3] ? Number(duration[3]) * 60 + Number(duration[5] ?? 0) : Number(duration[6])
    if (minutes > 0) { lengthSaid = true; remove.push([duration.index!, duration.index! + duration[0].length]) } else minutes = 30
  }
  let place = ''
  const location = text.match(/\b(?:at|in)\s+((?:room\s+\d+|[\p{L}\p{M}][\p{L}\p{M}\d'’ -]*?))(?=\s+(?:tomorrow|today|yesterday|on\b|at\s+\d|for\s+\d)|$)/iu)
  if (location && !/^(?:noon|midnight|the\s+(?:morning|evening|afternoon)|an?\s+hour)$/i.test(location[1]) && !protect.some(([a,b]) => location.index! >= a && location.index! < b)) {
    place = location[1].trim(); remove.push([location.index!, location.index! + location[0].length])
  }
  let working = text.split('').map((c, i) => [...protect, ...remove].some(([a,b]) => i >= a && i < b) ? ' ' : c).join('')
  const map = Array.from({ length: working.length }, (_, i) => i)
  // Chrono speaks 09:30; retain a map to the user's exact original characters.
  const fixes = [...working.matchAll(/\b(\d{1,2})h(\d{2})?\b/gi)].map(m => ({at:m.index!,old:m[0],replacement:`${m[1]}:${m[2] ?? '00'}`}))
  for (const m of working.matchAll(/\b(tonight|evening)\s+(\d{1,2})(?::(\d{2}))?\b/gi)) fixes.push({at:m.index!,old:m[0],replacement:`${m[1]} at ${m[2]}${m[3] ? ':'+m[3] : ''}`})
  fixes.sort((a,b) => b.at - a.at)
  for (const m of fixes) {
    const {replacement,at,old} = m
    map.splice(at, old.length, ...Array.from({length:replacement.length}, (_, i) => at + Math.min(i, old.length - 1)))
    working = working.slice(0, at) + replacement + working.slice(at + old.length)
  }
  const parser = input.dayFirst ? en.GB : en
  const past = /\b(yesterday|last\s+(?:week|month|year|mon\w*|tue\w*|wed\w*|thu\w*|fri\w*|sat\w*|sun\w*))\b/i.test(working)
  const parsed = parser.parse(working, now, { forwardDate: !past })
  const dateResult = parsed.find(r => r.start.isCertain('weekday')) ?? parsed.find(r => r.start.isCertain('day'))
  const timeResult = parsed.find(r => r.start.isCertain('hour'))
  let start = (dateResult ?? timeResult)?.start.date() ?? new Date(now)
  const daySaid = !!dateResult, timeSaid = !!timeResult
  const weekday = dateResult?.start.isCertain('weekday') && !past && !/\bnext\b/i.test(dateResult.text) ? dateResult.start.get('weekday') : null
  if (weekday !== null && weekday !== undefined) start = addDays(now,(weekday-now.getDay()+7)%7)
  if (timeResult) {
    let h = timeResult.start.get('hour')!, m = timeResult.start.get('minute') ?? 0
    if (!timeResult.start.isCertain('meridiem') && h > 0 && h < 12 && !/\b(?:noon|midnight|0\d:\d\d)\b/i.test(timeResult.text)) {
      const pm = /\b(dinner|drinks|evening|tonight)\b/i.test(text)
      const options = [h, h + 12].filter(x => x >= waking[0] && x < waking[1])
      h = pm ? h + 12 : options.find(x => x >= workHours[0] && x < workHours[1]) ?? options[0] ?? h
    }
    const day = daySaid ? start : now
    start = new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m)
    if (weekday !== null && weekday !== undefined && start < now) start = addDays(start,7)
    if (!daySaid && !past && start < now) start = addDays(start, 1)
    const end = timeResult.end
    if (end?.isCertain('hour') && !lengthSaid) {
      let eh = end.get('hour')!, em = end.get('minute') ?? 0
      if (!end.isCertain('meridiem') && eh < 12 && h >= 12) eh += 12
      minutes = (eh * 60 + em - (h * 60 + m) + 1440) % 1440 || 30
      lengthSaid = true
    }
  } else {
    const days = daySaid ? [start] : [now, addDays(now, 1)], busy = input.busy ?? []
    const slots = days.flatMap(d => {
      const matching = (input.windows ?? []).filter(w => isoDate(w.start) === isoDate(d) && w.kind !== 'careful')
      return matching.map(w => ({ at: w.start, until: w.end, rank: w.kind === 'best' ? 0 : 1 }))
        .concat([{ at: new Date(d.getFullYear(), d.getMonth(), d.getDate(), workHours[0],(workHours[0]%1)*60), until: new Date(d.getFullYear(), d.getMonth(), d.getDate(), workHours[1],(workHours[1]%1)*60), rank: 2 }])
        .concat([{ at: new Date(d.getFullYear(), d.getMonth(), d.getDate(), waking[0],(waking[0]%1)*60), until: new Date(d.getFullYear(), d.getMonth(), d.getDate(), waking[1],(waking[1]%1)*60), rank: 3 }])
    }).sort((a,b) => a.rank - b.rank || +a.at - +b.at)
    let picked: Date | undefined
    for (const s of slots) {
      const at = new Date(Math.max(+s.at, +now)); at.setSeconds(0,0)
      if (at <= now) at.setMinutes(at.getMinutes() + 1)
      at.setMinutes(Math.ceil(at.getMinutes() / 5) * 5)
      for (; endAt(at, minutes) <= s.until; at.setMinutes(at.getMinutes() + 5)) {
        if (free(at, minutes, busy)) { picked = new Date(at); break }
      }
      if (picked) break
    }
    start = picked ?? new Date(start.getFullYear(), start.getMonth(), start.getDate(), waking[0])
  }
  for (const r of parsed) {
    if (!r.start.isCertain('day') && !r.start.isCertain('weekday') && !r.start.isCertain('hour')) continue
    remove.push([map[r.index], map[r.index + r.text.length - 1] + 1])
  }
  const title = text.split('').map((c,i) => remove.some(([a,b]) => i >= a && i < b) ? ' ' : c).join('').replace(/\s+/g,' ').replace(/^[\s,;]+|[\s,;]+$/g,'').trim()
  return { title, attendeeIds: [...new Set(attendeeIds)], start, minutes, place, said: { title: !!title, people: !!attendeeIds.length, day: daySaid, time: timeSaid, minutes: lengthSaid, place: !!place }, ambiguous, unknown, suggested: !timeSaid }
}
