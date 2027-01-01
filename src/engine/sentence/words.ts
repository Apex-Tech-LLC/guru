import { english } from './english'
import { vietnamese } from './vietnamese'
export { english, vietnamese }
// Each language supplies calendar values (weekdays, months, relative, spans), clock values (parts, units, numbers,
// halves, meals), and word groups (syntax, with, and, places, verbs, repeats, counts, names, roles).
// Missing syntax groups are empty. Syntax tags name a grammatical position.
// Names lists everyday words needing a person context; roles maps phrases to stored roles.
// Numeric syntax tags keep repeated metadata out of the phone bundle.
export const fold = (s: string): string =>
  s.normalize('NFD').replace(/\p{M}/gu, '').replace(/[đĐ]/g, 'd').toLowerCase()
export const nonHours = 'nonHours'
export const possessiveSuffix = 'possessiveSuffix'
export const clockOnlyMarkers = 'clockOnlyMarkers'
export const compactHour = 'compactHour'
export const shortMinute = 'shortMinute'
export const bareTomorrow = 'bareTomorrow'
export const pluralSuffix = 'pluralSuffix'
export const dateMarkers = 'dateMarkers'
export const clockMarkers = 'clockMarkers'
export const clockUnits = 'clockUnits'
export const halfSuffix = 'halfSuffix'
export const rangeStart = 'rangeStart'
export const rangeJoin = 'rangeJoin'
export const rangeEnd = 'rangeEnd'
export const delayBefore = 'delayBefore'
export const delayAfter = 'delayAfter'
export const every = 'every'
export const partBeforeDay = 'partBeforeDay'
export const monthEnd = 'monthEnd'
export const weekFrom = 'weekFrom'
export const nextWeekSuffix = 'nextWeekSuffix'
export const localPlace = 'localPlace'
export const beforeLunch = 'beforeLunch'
export const afterLunch = 'afterLunch'
export const beforeWork = 'beforeWork'
export const afterWork = 'afterWork'
export const article = 'article'
export const next = 'next'
export const last = 'last'
export const current = 'current'
export const of = 'of'
export const fromNow = 'fromNow'
export const ordinal = 'ordinal'
export const inWords = 'inWords'
export const on = 'on'
export const forWords = 'forWords'
export const to = 'to'
export const numberArticles = 'numberArticles'
export const andHalf = 'andHalf'
export const half = 'half'
export const quarter = 'quarter'
export const past = 'past'
export const untilHour = 'untilHour'
export const now = 'now'
export const allDay = 'allDay'
export const clockSuffix = 'clockSuffix'
export const am = 'am'
export const pm = 'pm'
export const dottedMinute = 'dottedMinute'
export const noon = 'noon'
export const midnight = 'midnight'
export const workEnd = 'workEnd'
export const halfHour = 'halfHour'
export const minusMinutes = 'minusMinutes'
export const datePrefix = 'datePrefix'
export const partPrefix = 'partPrefix'
export const todayPart = 'todayPart'
export const daySuffix = 'daySuffix'
export const coming = 'coming'
export const nextMonth = 'nextMonth'
export const everyMonth = 'everyMonth'
export const weekEnd = 'weekEnd'
export const dateDay = 'dateDay'
export const rangeDay = 'rangeDay'
export const between = 'between'
export const by = 'by'
export const before = 'before'
export const queryCurrent = 'queryCurrent'
export const spanUnit = 'spanUnit'
export const nextCount = 'nextCount'
export const onlinePlace = 'onlinePlace'
export const room = 'room'
export const generalPlace = 'generalPlace'
export const simplePlace = 'simplePlace'
export const placeTail = 'placeTail'
export const noPlace = 'noPlace'
export const street = 'street'
export const online = 'online'
export const placeStop = 'placeStop'
export const nameBlock = 'nameBlock'
export const pronoun = 'pronoun'
export const nameAfter = 'nameAfter'
export const namePrompt = 'namePrompt'
export const nameVerb = 'nameVerb'
export const nameThinking = 'nameThinking'
export const noUnknown = 'noUnknown'
export const address = 'address'
export const parents = 'parents'
export const celebration = 'celebration'
export const join = 'join'
export const repeatKeep = 'repeatKeep'
export const lunar = 'lunar'
export const lunarPrefix = 'lunarPrefix'
export const lunarMonth = 'lunarMonth'
export const lunarDay = 'lunarDay'
export const lunarStart = 'lunarStart'
export type Syntax = string
export type Table = {
  syntax: Partial<Record<Syntax, string[]>>
  suffixDays: Record<string, number>
  clockH: boolean
  dayFirst: boolean
  weekdays: Record<string, number>
  months: Record<string, number>
  relative: Record<string, number>
  parts: Record<string, 'morning' | 'midday' | 'afternoon' | 'evening'>
  units: Record<string, number>
  numbers: Record<string, number>
  with: string[]
  and: string[]
  places: string[]
  verbs: string[]
  repeats: Record<string, string>
  halves: Record<string, number>
  counts: string[]
  meals: Record<string, [number, number]>
  spans: Record<string, string>
  spanUnits: Record<string, 'week' | 'month' | 'year'>
  lunarMonths: Record<string, number>
  markers: string[]
  names: string[]
  roles: Record<string, string>
  positions: Record<string, 'start' | 'middle' | 'end'>
  partBounds: Record<string, [number, number]>
  frames: Record<string, 'workTail' | 'workStart' | 'midday' | 'afterWork' | 'beforeWork' | 'afterLunch' | 'beforeLunch'>
}
export const languages = [english, vietnamese]
export function dictionary<K extends Exclude<keyof Table, 'syntax' | 'clockH' | 'dayFirst'>>(
  name: K,
): Table[K] {
  const entries = languages.map((language) => language[name])
  return (Array.isArray(entries[0]) ? entries.flat() : Object.assign({}, ...entries)) as Table[K]
}
export const weekdays = dictionary('weekdays'),
  months = dictionary('months'),
  units = dictionary('units')
export const numbers = dictionary('numbers'),
  parts = dictionary('parts'),
  halves = dictionary('halves'),
  meals = dictionary('meals')
export const roles = dictionary('roles')
const syntaxWords = Object.fromEntries(
  Array.from(new Set(languages.flatMap((language) => Object.keys(language.syntax)))).map((name) => [
    name,
    languages.flatMap((language) => language.syntax[name as Syntax] ?? []),
  ]),
) as Record<Syntax, string[]>
export const terms = (name: Syntax): string[] => syntaxWords[name] ?? []
export const is = (word: string, name: Syntax): boolean => terms(name).includes(word)
export const ordinaryNames = new Set(
  languages
    .flatMap((language) => [
      ...language.names,
      ...Object.keys(language.weekdays),
      ...Object.keys(language.months),
      ...Object.keys(language.numbers),
      ...Object.keys(language.parts),
      ...language.verbs,
    ])
    .map(fold),
)
export const normal = (text: string): string => text.normalize('NFC').toLowerCase()
const entries = (table: Table): string[] =>
  Object.entries(table).flatMap(([key, value]) => {
    if (key === 'names') return []
    if (Array.isArray(value)) return value
    if (key === 'syntax') return Object.entries(value as Record<string, string[]>).filter(([group]) => !['onsets', 'rimes', 'openWords', 'abbreviations'].includes(group)).flatMap(([, terms]) => terms)
    return typeof value === 'object' ? Object.keys(value) : []
  })
type PartDay = [Table['parts'][string], number, number]
export const lexicons = languages.map((table, index) => {
  const pairs = Object.fromEntries(
    Object.entries(table.parts).flatMap(([word, part]) =>
      Object.entries(table.suffixDays).map(([suffix, days]) => [
        word + ' ' + suffix,
        [part, days, word.split(' ').length] as PartDay,
      ]),
    ),
  )
  const terms = new Set([...entries(table), ...Object.keys(pairs)])
  const singles = new Map(
    [...terms].filter((term) => !term.includes(' ')).map((term) => [fold(term), term]),
  )
  return { table: table, index, terms: terms, singles: singles, pairs }
})
export const nativeLexicons = lexicons.slice(1)
export const partDays: Record<string, PartDay> = Object.assign(
  {},
  ...lexicons.map((lexicon) => lexicon.pairs),
)
export const contextualForms = new Set(
  nativeLexicons.flatMap((lexicon) =>
    Object.keys(lexicon.table.weekdays).filter((form) => /\d/.test(form)),
  ),
)
export const nativeTerms = new Set(nativeLexicons.flatMap((lexicon) => [...lexicon.terms]))
export const englishTerms = new Set([
  ...english.markers,
  ...english.with,
  ...english.and,
  ...english.verbs,
  ...Object.keys(english.weekdays),
  ...Object.keys(english.months),
  ...Object.keys(english.relative),
  ...Object.keys(english.meals),
  ...Object.keys(english.parts),
  ...Object.keys(english.numbers),
  ...Object.keys(english.units).filter((word) => word.length > 1),
  ...[nameBlock, clockMarkers, dateMarkers, next, last, current, pronoun].flatMap(
    (group) => english.syntax[group as Syntax] ?? [],
  ),
])
export function pluralBase(word: string): string | undefined {
  for (const table of languages)
    for (const suffix of table.syntax[pluralSuffix] ?? []) {
      if (
        word.endsWith(suffix) &&
        table.weekdays[word] === undefined &&
        table.weekdays[word.slice(0, -suffix.length)] !== undefined
      ) {
        return word.slice(0, -suffix.length)
      }
    }
}
export const zones: Record<string, string | number> = {
  pt: 'America/Los_Angeles',
  pst: -8,
  pdt: -7,
  mt: 'America/Denver',
  ct: 'America/Chicago',
  et: 'America/New_York',
  est: -5,
  edt: -4,
  gmt: 0,
  utc: 0,
  bst: 1,
  cet: 1,
  cest: 2,
  ict: 7,
  sgt: 8,
  jst: 9,
  kst: 9,
  ist: 5.5,
  aest: 10,
}

export const shortUnit = (value: number): boolean => value === 1 || value === 60
