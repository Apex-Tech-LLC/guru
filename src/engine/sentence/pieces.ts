import { language } from './language'
export { language } from './language'
import * as grammar from './words'
export const cleanup = 0,
  context = 20,
  named = 40,
  marked = 60,
  explicit = 80,
  certain = 90,
  composite = 100
import { fold, normal, numbers, units, terms, nativeTerms, contextualForms, lexicons, is } from './words'
export interface Word {
  text: string
  raw: string
  folded: string
  locale: number
  key: string
  a: number
  b: number
  opaque: boolean
}
export type Kind = 'day' | 'time' | 'minutes' | 'part' | 'repeat' | 'zone' | 'person' | 'place' | 'join' | 'title'
export interface Piece<T = unknown> {
  a: number
  b: number
  kind: Kind
  value: T
  confidence: number
  keep?: boolean
}
const tokenPattern =
  /https?:\/\/\S+|(?<!\d)[A-Za-z]\d+\b|"[^"]*"|“[^”]*”|'[^'\n]*'(?![\p{L}\p{N}])|[\p{L}\p{M}]+(?:['’][\p{L}\p{M}]+)*|\d+[A-Z]\b|\d+|\S/gu
export function words(text: string, detectLanguage = true): Word[] {
  const result: Word[] = []
  for (const m of text.matchAll(tokenPattern)) {
    const s = m[0],
      a = m.index!
    // An apostrophe inside a possessive is part of the word above.
    result.push({
      text: s,
      raw: normal(s),
      folded: fold(s),
      locale: 0,
      key: normal(s),
      a,
      b: a + s.length,
      opaque: /^(?:https?:|["“'])/.test(s) || /^\d+[A-Z]$/.test(s),
    })
  }
  if (detectLanguage) language(result)
  return result
}
export const textOf = (w: Word[], a: number, b: number): string =>
  w
    .slice(a, b)
    .map((word, n) => (n && w[a + n - 1].b !== word.a ? ' ' : '') + word.text)
    .join('')
/** A counted half belongs to the number, even before the unit. */
export function quantity(tokens: Word[], index: number): { n: number; end: number } | null {
  const number = lookup(tokens, index, grammar.numbers)
  let n = num(tokens, index),
    end = number?.end ?? index + 1
  if (n === null) return null
  if (key(tokens, end) === '.' && /^\d+$/.test(key(tokens, end + 1))) {
    n += Number('0.' + key(tokens, end + 1))
    end += 2
  }
  if (n === 0.5 && phrase(tokens, end, grammar.numberArticles)) end++
  const half = phrase(tokens, end, grammar.andHalf)
  if (half) {
    n += 0.5
    end = half
  }
  return { n, end }
}
export const key = (w: Word[], i: number): string => (w[i]?.opaque ? '' : (w[i]?.key ?? ''))
const phrases = new Map<string, string[]>()
function phraseKeys(phrase: string): string[] {
  let keys = phrases.get(phrase)
  if (!keys) {
    keys = phrase.match(/(?<!\d)[A-Za-z]\d+\b|[\p{L}\p{M}]+(?:['’][\p{L}\p{M}]+)*|\d+|[^\s]/gu)?.map(normal) ?? []
    phrases.set(phrase, keys)
  }
  return keys
}
function nativeMatch(w: Word[], start: number, keys: string[]): boolean {
  return keys.every((value, offset) => {
    const word = w[start + offset]
    return (
      word &&
      !word.opaque &&
      (word.key === value || word.raw === value || (word.raw === word.folded && word.folded === fold(value)))
    )
  })
}
export function match(w: Word[], i: number, phrase: string): number {
  const keys = phraseKeys(phrase)
  if (i < 0 || !keys.length || i + keys.length > w.length) return 0
  if (
    keys.length === 1 &&
    grammar.english.months[phrase] !== undefined &&
    w[i].locale > 0 &&
    is(w[i].raw, 'nativeMonthWords')
  )
    return 0
  const native = nativeTerms.has(phrase)
  if (native && grammar.vietnamese.parts[keys[0]] && literalPart(w, i)) return 0
  const end = i + keys.length
  if (
    contextualForms.has(phrase) &&
    ([':', '.'].includes(key(w, end)) ||
      is(key(w, end), grammar.am) ||
      is(key(w, end), grammar.pm) ||
      is(key(w, end), grammar.clockUnits) ||
      grammar.shortUnit(units[key(w, end)]))
  )
    return 0
  if (
    !native &&
    keys.length === 1 &&
    w[i]?.locale > 0 &&
    w[i]?.key !== w[i]?.raw &&
    grammar.english.weekdays[phrase] !== undefined
  )
    return 0
  if (
    native &&
    keys.length === 1 &&
    phrase === fold(phrase) &&
    (w[i]?.locale ?? 0) === 0 &&
    !lexicons[0].terms.has(phrase) &&
    !lexicons.some((lexicon) => lexicon.table.weekdays[phrase] !== undefined)
  )
    return 0
  if (
    native &&
    keys.length === 1 &&
    (w[i]?.locale ?? 0) === 0 &&
    !lexicons[0].terms.has(phrase) &&
    phrase !== fold(phrase) &&
    w[i]?.raw === w[i]?.folded
  )
    return 0
  const matches =
    native && ((keys.length > 1 && !contextualForms.has(phrase)) || (w[i]?.locale ?? 0) > 0)
      ? nativeMatch(w, i, keys)
      : keys.every(
          (value, offset) =>
            !w[i + offset]?.opaque &&
            (w[i + offset]?.raw === value || (w[i + offset]?.locale === 0 && w[i + offset]?.key === value)),
        )
  return matches ? i + keys.length : 0
}
const tables = new WeakMap<object, Map<string, [string, unknown][]>>()
export function lookup<T>(w: Word[], i: number, table: Record<string, T>): { end: number; value: T } | null {
  if (!w[i] || w[i].opaque) return null
  let indexed = tables.get(table)
  if (!indexed) {
    indexed = new Map()
    for (const [phrase, value] of Object.entries(table)) {
      const first = phraseKeys(phrase)[0]
      for (const token of new Set([first, ...(nativeTerms.has(phrase) ? [fold(first)] : [])])) {
        const list = indexed.get(token) ?? []
        list.push([phrase, value])
        indexed.set(token, list)
      }
    }
    tables.set(table, indexed)
  }
  let found: { end: number; value: T } | null = null
  for (const [phrase, value] of indexed.get(w[i].raw) ?? indexed.get(w[i].key) ?? []) {
    const end = match(w, i, phrase)
    if (end && (!found || end > found.end)) found = { end: end, value: value as T }
  }
  return found
}
const syntaxTables = new Map<string, Record<string, boolean>>()
export function phrase(w: Word[], i: number, name: Parameters<typeof terms>[0]): number {
  let table = syntaxTables.get(name)
  if (!table) {
    table = Object.fromEntries(terms(name).map((term) => [term, true]))
    syntaxTables.set(name, table)
  }
  return lookup(w, i, table)?.end ?? 0
}
export const num = (w: Word[], i: number): number | null =>
  /^\d+$/.test(key(w, i)) ? Number(key(w, i)) : (lookup(w, i, numbers)?.value ?? null)
export const overlaps = (a: Pick<Piece, 'a' | 'b'>, b: Pick<Piece, 'a' | 'b'>): boolean => a.a < b.b && a.b > b.a
export const uncovered = <T extends Piece>(list: T[], guards: Piece[]): T[] =>
  list.filter((candidate) => !guards.some((guard) => overlaps(candidate, guard)))
export function select(pieces: Piece[], guards: Piece[] = []): Piece[] {
  const used: Piece[] = []
  for (const p of pieces.sort((a, b) => b.confidence - a.confidence || b.b - b.a - (a.b - a.a) || a.a - b.a)) {
    if (used.some((q) => q.kind === p.kind || overlaps(p, q)) || guards.some((q) => overlaps(p, q))) continue
    used.push(p)
  }
  return used
}
export function moveContext(w: Word[], end: number): boolean {
  for (let i = 0; i < end; i++) if (phrase(w, i, 'moveVerb') && !phrase(w, i, 'ordinaryMoves')) return true
  return false
}
export function moveToAt(w: Word[], i: number): boolean {
  const word = w[i]
  if (!word || !moveContext(w, i) || !grammar.terms('moveTo').some((term) => fold(term) === word.folded))
    return false
  if (!grammar.vietnamese.parts[word.key] && !grammar.terms('literalPart').includes(word.raw)) return true
  if (word.raw !== word.folded || is(key(w, i - 1), grammar.rangeStart)) return false
  const weekdayBefore = lookup(w, i - 2, grammar.weekdays)?.end === i
  const afterClock =
    is(key(w, i - 1), grammar.clockUnits) ||
    is(key(w, i - 1), grammar.am) ||
    is(key(w, i - 1), grammar.pm) ||
    (/^\d+$/.test(key(w, i - 1)) && !weekdayBefore && !['/', '-'].includes(key(w, i - 2)))
  return !afterClock || /^\d+$/.test(key(w, i + 1)) || !!grammar.parts[key(w, i + 1)]
}
export function prefix(
  w: Word[],
  a: number,
  choices = [
    ...terms(grammar.dateMarkers),
    ...terms(grammar.clockMarkers).filter(
      (term) => !is(term, 'queryAfter') && !is(term, grammar.queryCurrent),
    ),
  ],
): number {
  if (a > 0 && moveToAt(w, a - 1)) return a - 1
  if (a > 1 && is(key(w, a - 2), 'queryHeads')) return a
  if (a > 1 && phrase(w, a - 2, 'titleLinks') === a) return a
  if (
    a > 0 &&
    choices.some((choice) => match(w, a - 1, choice) === a) &&
    !(a > 1 && key(w, a - 2) === '-' && w[a - 2].b === w[a - 1].a) &&
    !phrase(w, a - 2, grammar.allDay)
  )
    return a - 1
  if (is(key(w, a - 1), grammar.article) && choices.includes(key(w, a - 2))) return a - 2
  return a
}
export const piece = <T>(kind: Kind, a: number, b: number, value: T, confidence: number, keep = false): Piece<T> => ({
  kind: kind,
  a,
  b,
  value: value,
  confidence: confidence,
  keep: keep,
})
export { rest } from './title'

function literalPart(w: Word[], i: number): boolean {
  const word = w[i]
  if (is(word.raw, 'firstPerson')) return true
  if (word.raw === word.folded && is(word.raw, 'literalPart') && w.some((word) => word.raw !== word.folded))
    return true
  if (moveToAt(w, i)) return true
  if (
    word.raw === word.folded &&
    w[i - 1] &&
    grammar.terms('arrivalContext').some((term) => fold(term) === w[i - 1].folded)
  )
    return true
  const evening = grammar.vietnamese.parts[word.key] === 'evening'
  return evening && word.raw === word.folded && is(key(w, i - 1), 'dayPronoun') && !/^\d/.test(key(w, i + 1))
}
