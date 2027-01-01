import * as grammar from './words'
export const cleanup = 0,
  context = 20,
  named = 40,
  marked = 60,
  explicit = 80,
  certain = 90,
  composite = 100
import {
  fold,
  normal,
  numbers,
  terms,
  nativeTerms,
  contextualForms,
  lexicons,
  nativeLexicons,
  englishTerms,
  is,
} from './words'
export interface Word {
  _sentence_text: string
  _sentence_raw: string
  _sentence_folded: string
  _sentence_locale: number
  key: string
  a: number
  b: number
  _sentence_opaque: boolean
}
export type Kind =
  'day' | 'time' | 'minutes' | 'part' | 'repeat' | 'zone' | 'person' | 'place' | 'join' | 'title'
export interface Piece<T = unknown> {
  a: number
  b: number
  _sentence_kind: Kind
  _sentence_value: T
  _sentence_confidence: number
  _sentence_keep?: boolean
}
const tokenPattern =
  /https?:\/\/\S+|(?<!\d)[A-Za-z]\d+\b|"[^"]*"|“[^”]*”|'[^'\n]*'(?![\p{L}\p{N}])|[\p{L}\p{M}]+(?:['’][\p{L}\p{M}]+)*|\d+|\S/gu
export function words(text: string, detectLanguage = true): Word[] {
  const result: Word[] = []
  for (const m of text.matchAll(tokenPattern)) {
    const s = m[0],
      a = m.index!
    // An apostrophe inside a possessive is part of the word above.
    result.push({
      _sentence_text: s,
      _sentence_raw: normal(s),
      _sentence_folded: fold(s),
      _sentence_locale: 0,
      key: normal(s),
      a,
      b: a + s.length,
      _sentence_opaque: /^(?:https?:|["“'])/.test(s),
    })
  }
  if (detectLanguage) language(result)
  return result
}
export const textOf = (w: Word[], a: number, b: number): string =>
  w
    .slice(a, b)
    .map((word, n) => (n && w[a + n - 1].b !== word.a ? ' ' : '') + word._sentence_text)
    .join('')
export const key = (w: Word[], i: number): string => (w[i]?._sentence_opaque ? '' : (w[i]?.key ?? ''))
const phrases = new Map<string, string[]>()
function phraseKeys(phrase: string): string[] {
  let keys = phrases.get(phrase)
  if (!keys) {
    keys =
      phrase.match(/(?<!\d)[A-Za-z]\d+\b|[\p{L}\p{M}]+(?:['’][\p{L}\p{M}]+)*|\d+|[^\s]/gu)?.map(normal) ?? []
    phrases.set(phrase, keys)
  }
  return keys
}
const languagePhrases = lexicons.map((lexicon) => {
  const indexed = new Map<string, string[][]>()
  for (const term of lexicon._sentence_terms) {
    const keys = phraseKeys(term)
    if (keys.length < 2) continue
    for (const first of new Set([keys[0], fold(keys[0])])) {
      const values = indexed.get(first) ?? []
      values.push(keys)
      indexed.set(first, values)
    }
  }
  return indexed
})
function nativeMatch(w: Word[], start: number, keys: string[]): boolean {
  return keys.every((value, offset) => {
    const word = w[start + offset]
    return (
      word &&
      !word._sentence_opaque &&
      (word._sentence_raw === value ||
        (word._sentence_raw === word._sentence_folded && word._sentence_folded === fold(value)))
    )
  })
}
export function language(w: Word[], names: Piece[] = []): void {
  const known = (i: number) => names.some((name) => i >= name.a && i < name.b)
  let chosen = lexicons[0]
  for (const lexicon of nativeLexicons) {
    const covered = new Set<number>()
    let native = false
    for (let i = 0; i < w.length; i++) {
      if (known(i)) continue
      for (const keys of languagePhrases[lexicon.index].get(w[i]._sentence_raw) ?? []) {
        if (!nativeMatch(w, i, keys)) continue
        native ||=
          !contextualForms.has(keys.join(' ')) || keys.every((value, n) => w[i + n]._sentence_raw === value)
        keys.forEach((_, offset) => covered.add(i + offset))
      }
    }
    native ||= w.some(
      (word, i) =>
        !known(i) &&
        /^\d+$/.test(word._sentence_raw) &&
        (lexicon._sentence_table.syntax[grammar.clockUnits] ?? []).some(
          (unit) => unit.length > 1 && w[i + 1]?._sentence_raw === fold(unit),
        ),
    )
    const english = w.some(
      (word, i) =>
        !word._sentence_opaque && !known(i) && !covered.has(i) && englishTerms.has(word._sentence_raw),
    )
    native ||= w.some(
      (word, i) =>
        !word._sentence_opaque &&
        !known(i) &&
        ((lexicon._sentence_terms.has(word._sentence_raw) &&
          (word._sentence_raw !== word._sentence_folded ||
            !lexicons[0]._sentence_terms.has(word._sentence_raw))) ||
          [
            ...(lexicon._sentence_table.syntax[grammar.clockMarkers] ?? []),
            ...(lexicon._sentence_table.syntax[grammar.rangeStart] ?? []),
            ...(lexicon._sentence_table.syntax[grammar.rangeEnd] ?? []),
            ...(lexicon._sentence_table.syntax[grammar.dateDay] ?? []),
          ].some((term) => word._sentence_raw === fold(term) && /^\d+$/.test(w[i + 1]?._sentence_raw ?? ''))),
    )
    if (native && !english) {
      chosen = lexicon
      break
    }
  }
  for (const word of w) {
    word.key = word._sentence_raw
    word._sentence_locale = chosen.index
    if (
      chosen.index > 0 &&
      word._sentence_raw === word._sentence_folded &&
      !chosen._sentence_terms.has(word._sentence_raw)
    ) {
      word.key = chosen._sentence_singles.get(word._sentence_raw) ?? word._sentence_raw
    }
  }
}
export function match(w: Word[], i: number, phrase: string): number {
  const keys = phraseKeys(phrase)
  if (i < 0 || !keys.length || i + keys.length > w.length) return 0
  const native = nativeTerms.has(phrase)
  if (
    native &&
    keys.length === 1 &&
    phrase === fold(phrase) &&
    (w[i]?._sentence_locale ?? 0) === 0 &&
    !lexicons[0]._sentence_terms.has(phrase) &&
    !lexicons.some((lexicon) => lexicon._sentence_table.weekdays[phrase] !== undefined)
  )
    return 0
  const matches =
    native && ((keys.length > 1 && !contextualForms.has(phrase)) || (w[i]?._sentence_locale ?? 0) > 0)
      ? nativeMatch(w, i, keys)
      : keys.every(
          (value, offset) => !w[i + offset]?._sentence_opaque && w[i + offset]?._sentence_raw === value,
        )
  return matches ? i + keys.length : 0
}
const tables = new WeakMap<object, Map<string, [string, unknown][]>>()
export function lookup<T>(
  w: Word[],
  i: number,
  table: Record<string, T>,
): { _sentence_end: number; _sentence_value: T } | null {
  if (!w[i] || w[i]._sentence_opaque) return null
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
  let found: { _sentence_end: number; _sentence_value: T } | null = null
  for (const [phrase, value] of indexed.get(w[i]._sentence_raw) ?? []) {
    const end = match(w, i, phrase)
    if (end && (!found || end > found._sentence_end))
      found = { _sentence_end: end, _sentence_value: value as T }
  }
  return found
}
export const phrase = (w: Word[], i: number, name: Parameters<typeof terms>[0]): number =>
  Math.max(0, ...terms(name).map((term) => match(w, i, term)))
export const num = (w: Word[], i: number): number | null =>
  /^\d+$/.test(key(w, i)) ? Number(key(w, i)) : (lookup(w, i, numbers)?._sentence_value ?? null)
export const overlaps = (a: Pick<Piece, 'a' | 'b'>, b: Pick<Piece, 'a' | 'b'>): boolean =>
  a.a < b.b && a.b > b.a
export const uncovered = <T extends Piece>(list: T[], guards: Piece[]): T[] =>
  list.filter((candidate) => !guards.some((guard) => overlaps(candidate, guard)))
export function select(pieces: Piece[], guards: Piece[] = []): Piece[] {
  const used: Piece[] = []
  for (const p of pieces.sort(
    (a, b) => b._sentence_confidence - a._sentence_confidence || b.b - b.a - (a.b - a.a) || a.a - b.a,
  )) {
    if (
      used.some((q) => q._sentence_kind === p._sentence_kind || overlaps(p, q)) ||
      guards.some((q) => overlaps(p, q))
    )
      continue
    used.push(p)
  }
  return used
}
export function prefix(
  w: Word[],
  a: number,
  choices = [...terms(grammar.dateMarkers), ...terms(grammar.clockMarkers)],
): number {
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
export const piece = <T>(
  kind: Kind,
  a: number,
  b: number,
  value: T,
  confidence: number,
  keep = false,
): Piece<T> => ({
  _sentence_kind: kind,
  a,
  b,
  _sentence_value: value,
  _sentence_confidence: confidence,
  _sentence_keep: keep,
})
export function rest(
  text: string,
  w: Word[],
  pieces: Piece[],
  capitalise = false,
  cleanJoins = true,
): string {
  const removed = new Set<number>()
  for (const p of pieces) if (!p._sentence_keep) for (let i = p.a; i < p.b; i++) removed.add(i)
  const joins = new Set([...terms(grammar.join), ',', ';', ':', '-', '–', '—', '/'])
  const protectedWord = (i: number) => pieces.some((p) => p._sentence_keep && i >= p.a && i < p.b)
  // Punctuation belongs between surviving runs. Discard only the excess at a cut or at an edge.
  if (cleanJoins) {
    let previous = -1
    for (let i = 0; i < w.length; i++) {
      if (removed.has(i)) continue
      const token = key(w, i)
      if (protectedWord(i)) {
        previous = i
        continue
      }
      const punctuation = joins.has(token) || ['?', '!', '.'].includes(token)
      const attachedPeriod =
        token === '.' &&
        i > 0 &&
        i + 1 < w.length &&
        !removed.has(i - 1) &&
        !removed.has(i + 1) &&
        w[i - 1].b === w[i].a
      if (attachedPeriod) {
        previous = i
        continue
      }
      if (!punctuation) {
        previous = i
        continue
      }
      const next = w.findIndex((_, n) => n > i && !removed.has(n) && !joins.has(key(w, n)))
      const attachedHyphen =
        token === '-' &&
        i > 0 &&
        i + 1 < w.length &&
        w[i - 1].b === w[i].a &&
        w[i].b === w[i + 1].a &&
        !removed.has(i - 1) &&
        !removed.has(i + 1)
      const discard =
        !attachedHyphen &&
        (previous < 0 ||
          next < 0 ||
          (['?', '!', '.'].includes(token) && removed.size > 0) ||
          joins.has(key(w, previous)))
      if (discard) {
        removed.add(i)
        pieces.push(piece('join', i, i + 1, null, cleanup))
      } else previous = i
    }
    for (let i = 0; i < w.length; i++) {
      const closing = { '(': ')', '[': ']', '{': '}' }[key(w, i)]
      if (!closing) continue
      let end = i + 1
      while (removed.has(end)) end++
      if (key(w, end) !== closing) continue
      removed.add(i)
      removed.add(end)
      pieces.push(piece('join', i, end + 1, null, cleanup))
    }
  }
  const runs: string[] = []
  let i = 0
  while (i < w.length) {
    if (removed.has(i)) {
      i++
      continue
    }
    const first = i
    while (i + 1 < w.length && !removed.has(i + 1)) i++
    runs.push(text.slice(w[first].a, w[i].b))
    i++
  }
  let value = runs.join(' ').trim()
  if (cleanJoins) value = value.replace(/\s+([,;])/g, '$1')
  if (capitalise && removed.has(0) && /^\p{Lu}/u.test(text) && /^\p{Ll}/u.test(value))
    value = value[0].toUpperCase() + value.slice(1)
  return value
}
