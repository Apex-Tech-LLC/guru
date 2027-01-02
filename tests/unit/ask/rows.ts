import { readFileSync } from 'node:fs'
import { understand } from '../../../src/ask/understand'
import type { AskContext, Understood } from '../../../src/ask/types'
import { tableContext } from './check'

export interface Row { after: string; question: string; intent: string; people: string; when: string; purpose: string; text: string; more: string }
export function rows(file: string): Row[] {
  return readFileSync(`tests/unit/ask/${file}.tsv`, 'utf8').trim().split(/\r?\n/).slice(1).filter(Boolean).map(line => {
    const [after, question, intent, people, when, purpose, text, more] = line.split('\t')
    if ([after, question, intent, people, when, purpose, text, more].some(x => x === undefined)) throw Error(`Bad row: ${line}`)
    return { after, question, intent, people, when, purpose, text, more }
  })
}
export function before(cell: string, set: 'a' | 'b' | 'c' = 'a'): AskContext {
  const context = tableContext(set)
  if (cell === '-') return context
  if (cell.startsWith('@')) return { ...context, about: cell.slice(1) }
  const [question, extra = ''] = cell.split(' => '), last = understand(question, context)
  for (const entry of extra.split(' ').filter(Boolean)) {
    const [key, value] = entry.split('=')
    if (key === 'when') last.when = { kind: 'day', from: value, to: value }
    else if (key === 'people') last.people = value.split(',')
    else if (key === 'shown') last.shown = value.split(',')
    else if (key === 'offered') last.offered = value.split(',').map(x => { const [at, minutes] = x.split('+'); return { at: at.includes('T') ? new Date(at).toISOString() : at, minutes: Number(minutes) } })
    else throw Error(`Bad context: ${entry}`)
  }
  return { ...context, last }
}
const sorted = (cell: string) => cell.split(',').map(x => x.trim().toLowerCase()).sort().join(',')
const even = (text: string) => text.normalize('NFC').replace(/[\s\u00a0]+/g, ' ').replace(/^[\s"“'(:,-]+|[\s.!?"”'),:;-]+$/g, '').replace(/^./u, c => c.toLowerCase())
const anyOf = (cell: string, check: (one: string) => boolean) => cell.split('||').some(one => one.trim() === '*' || check(one.trim()))
export function whenCell(u: Understood): string {
  const w = u.when
  return w ? (w.from === w.to ? w.from : `${w.from}..${w.to}`) + (w.at ? `T${w.at}` : '') + (w.minutes ? `+${w.minutes}` : '') + (w.part && !w.at ? ` ${w.part}` : '') : '-'
}
export function wrong(row: Row, u: Understood): string[] {
  const got: Record<string, string> = {
    intent: u.intent, when: whenCell(u), purpose: u.purpose ?? '-', text: u.text ? even(u.text) : '-',
    people: [...u.people, ...u.unknown.map(x => `?${x}`), ...u.unsure.map(x => `~${x.name}`)].join(',') || '-',
  }
  const errors: string[] = []
  for (const key of ['intent', 'people', 'when', 'purpose', 'text'] as const) {
    if (!anyOf(row[key], one => key === 'people' ? sorted(one) === sorted(got[key]) : key === 'text' ? one === '-' ? got[key] === '-' : even(one) === got[key] : one === got[key] || (key === 'when' && one !== '-' && got[key].startsWith(`${one}+`)))) errors.push(`${key}: expected ${row[key]}, got ${got[key]}`)
  }
  if (!anyOf(row.more, one => one === '-' || one.split(';').every(pair => {
    const [key, value] = pair.trim().split('='); return String(u[key as keyof Understood] === true ? 1 : u[key as keyof Understood]) === value
  }))) errors.push(`fields: expected ${row.more}, got ${JSON.stringify(u)}`)
  return errors
}
