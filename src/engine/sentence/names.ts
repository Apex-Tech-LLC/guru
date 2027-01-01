import * as grammar from './words'
import * as confidence from './pieces'
import { firstName } from '../names'
import {
  dictionary,
  fold,
  normal,
  months,
  weekdays,
  ordinaryNames,
  roles,
  is,
  terms,
  pluralBase,
} from './words'
import { key, textOf, lookup, match, phrase, uncovered, piece, words, type Piece, type Word } from './pieces'
export interface Person {
  id: string
  name: string
  role?: string
}
interface Names {
  pieces: Piece[]
  reserved: Piece[]
  attendeeIds: string[]
  ambiguous: { name: string; ids: string[] }[]
  unknown: string[]
}
const connectors = dictionary('and'),
  prompts = dictionary('with'),
  verbs = dictionary('verbs')
const relatives = dictionary('relative'),
  spans = dictionary('spans')
const rawPrompts = new Set([...prompts, ...verbs].map(fold))
const nativePrompts = new Set(
  grammar.nativeLexicons.flatMap(({ table: table }) => [...table.with, ...table.verbs]).map(fold),
)
const capital = (text: string) => /^\p{Lu}/u.test(text)
const acronym = (text: string) => /^[A-Z]{2,4}$/.test(text)
function nameKey(text: string): string {
  // Moving a tone mark inside oa, oe or uy does not change the spelling of a name.
  return normal(text)
    .normalize('NFD')
    .replace(
      /([ou])([\u0300-\u036f]*)([aey])([\u0300-\u036f]*)/g,
      (_, first, marks, second, tail) => first + second + marks + tail,
    )
    .normalize('NFC')
}
function sameName(typed: Word, target: Word): boolean {
  return typed.raw === typed.folded
    ? typed.folded === target.folded
    : nameKey(typed.raw) === nameKey(target.raw)
}
function temporal(w: Word[], i: number): boolean {
  if (i >= w.length) return true
  return !!(
    lookup(w, i, relatives) ||
    lookup(w, i, spans) ||
    lookup(w, i, weekdays) ||
    lookup(w, i, months) ||
    (phrase(w, i, grammar.clockMarkers) && (/^\d+$/.test(key(w, i + 1)) || phrase(w, i + 1, grammar.noon))) ||
    phrase(w, i, grammar.now) ||
    /^\d+$/.test(key(w, i)) ||
    phrase(w, i, grammar.dateDay) ||
    phrase(w, i, grammar.weekFrom) ||
    lookup(w, i, dictionary('repeats')) ||
    (is(key(w, i), grammar.article) && /^\d+$/.test(key(w, i + 1)))
  )
}
const labelCache = new WeakMap<
  Person[],
  { stamp: string; labels: Map<string, { target: Word[]; id: string }[]> }
>()
export function readNames(w: Word[], people: Person[], ask = false, bootstrap = false, guards: Piece[] = []): Names {
  const pieces: Piece[] = [],
    reserved: Piece[] = []
  const attendeeIds: string[] = [],
    ambiguous: { name: string; ids: string[] }[] = [],
    unknown: string[] = []
  const stamp = people.map((person) => person.id + ':' + person.name).join('|')
  let cached = labelCache.get(people)
  if (!cached || cached.stamp !== stamp) {
    const labels = new Map<string, { target: Word[]; id: string }[]>()
    for (const person of people) {
      for (const label of new Set([person.name, firstName(person.name)])) {
        const target = words(label, false),
          first = target[0]?.folded
        if (!first) continue
        const entries = labels.get(first) ?? []
        entries.push({ target, id: person.id })
        labels.set(first, entries)
      }
    }
    cached = { stamp, labels }
    labelCache.set(people, cached)
  }
  const labels = cached.labels
  const allCapital = w
    .filter((word) => /\p{L}/u.test(word.text))
    .every((word) => word.text === word.text.toUpperCase())
  let linked = false,
    chainStart = -1
  for (let i = 0; i < w.length; i++) {
    if (w[i].opaque || guards.some(p => i >= p.a && i < p.b)) continue
    const meal = lookup(w, i, dictionary('meals'))
    if (meal) { i = meal.end - 1; linked = false; continue }
    const raw = w[i].raw,
      k = key(w, i),
      previous = key(w, i - 1)
    const promptEnd = Math.max(0, ...prompts.map((prompt) => match(w, i, prompt)))
    if (promptEnd) {
      linked = true
      chainStart = i
      i = promptEnd - 1
      continue
    }
    if (connectors.includes(k) || [',', '/', '<', '>'].includes(k)) continue
    const parentEnd = phrase(w, i, grammar.parents)
    if (parentEnd) {
      i = parentEnd - 1
      linked = false
      continue
    }
    const roleCandidate = lookup(w, i, roles)
    const role = roleCandidate && !labels.has(w[roleCandidate.end]?.folded) ? roleCandidate : null
    let ids: string[] = [],
      end = i
    if (role && !labels.has(w[role.end]?.folded)) {
      ids = people.filter((person) => person.role === role.value).map((person) => person.id)
      if (ids.length !== 1) {
        if (ids.length > 1)
          ambiguous.push({
            name: textOf(w, i, role.end),
            ids,
          })
        i = role.end - 1
        linked = false
        continue
      }
      end = role.end
    }
    const nativeAddress = grammar.vietnamese.syntax.address?.find(term => fold(term) === w[i].folded && (w[i].locale > 0 || !is(term, 'ambiguousAddress')))
    const addressEnd = w[i - 1] && /\d$/.test(w[i - 1].text) && w[i - 1].b === w[i].a ? 0 : w[i].locale === 0 && is(raw, 'ambiguousAddress') ? 0 : (phrase(w, i, grammar.address) || (nativeAddress ? i + 1 : 0))
    let nameStart = addressEnd && !labels.has(w[i].folded) ? addressEnd : i
    if (addressEnd && key(w, nameStart) === '.') nameStart++
    const typed = w[nameStart]
    const suffix = terms(grammar.possessiveSuffix).find((suffix) => typed?.raw.endsWith(suffix))
    const possessive = !!suffix
    const base = suffix
      ? {
          ...typed,
          raw: typed.raw.slice(0, -suffix.length),
          folded: typed.folded.slice(0, -suffix.length),
        }
      : typed
    if (base && (!possessive || phrase(w, nameStart + 1, grammar.celebration))) {
      for (const { target, id } of labels.get(base.folded) ?? []) {
        if (
          !target.every(
            (word, offset) => w[nameStart + offset] && sameName(offset ? w[nameStart + offset] : base, word),
          )
        )
          continue
        let finish = nameStart + target.length
        const initial = w[finish]?.folded
        if (target.length === 1 && initial?.length === 1 && (capital(w[finish].text) || key(w, finish + 1) === '.') && people.find(p => p.id === id)?.name.split(' ').slice(1).some(part => fold(part).startsWith(initial))) finish++
        if (finish > end) {
          end = finish
          ids = []
        }
        if (finish === end && !ids.includes(id)) ids.push(id)
      }
    }
    const firstWord = i === 0
    const ordinary = end === nameStart + 1 && ordinaryNames.has(base?.folded ?? '')
    const calendar = !!(lookup(w, i, weekdays) || lookup(w, i, months) || pluralBase(k) !== undefined)
    const longerTemporal =
      (lookup(w, i, spans)?.end ?? 0) > i + 1 ||
      (lookup(w, i, weekdays)?.end ?? 0) > i + 1 ||
      (lookup(w, i, relatives)?.end ?? 0) > i + 1
    const contact =
      rawPrompts.has(w[i - 1]?.raw ?? '') ||
      verbs.includes(previous) ||
      is(previous, grammar.nameVerb) ||
      (linked &&
        (connectors.includes(previous) || prompts.includes(previous) || [',', '/'].includes(previous))) ||
      ((connectors.includes(previous) || previous === ',') && reserved.length > 0)
    const following =
      temporal(w, end) ||
      is(key(w, end), grammar.nameAfter) ||
      connectors.includes(key(w, end)) ||
      prompts.includes(key(w, end)) ||
      [',', '/', '&', ''].includes(key(w, end))
    const accentedName = !!base && base.raw !== base.folded
    const initialClock =
      (!ask && end === w.length) ||
      is(key(w, end), grammar.clockMarkers) ||
      (lookup(w, i, months) &&
        (is(key(w, end + 1), grammar.am) || is(key(w, end + 1), grammar.pm) || key(w, end + 1) === ':'))
    const initialPosition = following && (!calendar || initialClock)
    const thinking = ask && is(key(w, end), grammar.nameThinking)
    const acceptable =
      !ordinary ||
      addressEnd ||
      role ||
      thinking ||
      (!firstWord && (capital(w[i].text) || accentedName)) ||
      (firstWord && initialPosition) ||
      (contact && (following || nativePrompts.has(w[i - 1]?.folded ?? '')))
    const nativeContact = bootstrap && nativePrompts.has(w[i - 1]?.raw ?? '')
    const calendarName = lookup(w, nameStart, weekdays)
    const blocked =
      !role &&
      (end === nameStart + 1 && !!calendarName && calendarName.end > end ||
        pluralBase(k) !== undefined ||
        (lookup(w, i, months) &&
          /^\d+$/.test(key(w, end)) &&
          !rawPrompts.has(w[i - 1]?.raw ?? '') &&
          !verbs.includes(previous) &&
          !prompts.includes(previous) &&
          !(firstWord && initialClock)) ||
        is(previous, grammar.nameBlock) ||
        (w[i].locale === 0 && is(raw, grammar.pronoun) && !nativeContact && !(w[i].text === 'Me' && ids.length)) ||
        (longerTemporal && !contact) ||
        (ordinary && !capital(w[i].text) && (!!phrase(w, i, 'nameDescriptions') && !temporal(w, end) || !!lookup(w, i, months))) ||
        (ordinary && firstWord && !!lookup(w, i, dictionary('parts')) && !!(lookup(w, end, weekdays) || lookup(w, end, relatives))) ||
        (ordinary && firstWord && !addressEnd && verbs.includes(key(w, end))) ||
        (calendar && !contact && !thinking && !(firstWord && initialClock)) ||
        (is(raw, grammar.bareTomorrow) && !capital(w[i].text) && !addressEnd && !contact))
    if (ids.length && acceptable && !blocked) {
      const name = textOf(w, i, end)
      reserved.push(piece('person', i, end, ids, confidence.explicit, true))
      if (ids.length > 1) ambiguous.push({ name, ids })
      else {
        if (!attendeeIds.includes(ids[0])) attendeeIds.push(ids[0])
        let start = i
        if (linked) {
          if (prompts.includes(previous) || connectors.includes(previous) || previous === ',') start--
          else if (previous === '/' && prompts.includes(key(w, i - 2))) start -= 2
          if (key(w, start - 1) === ',' && connectors.includes(previous)) start--
        }
        pieces.push(piece('person', start, end, ids, confidence.explicit, !linked))
      }
      i = end - 1
      continue
    }
    if (
      (linked || verbs.includes(previous)) &&
      typed &&
      !allCapital &&
      capital(typed.text) &&
      !acronym(typed.text) &&
      (!calendar || rawPrompts.has(w[i - 1]?.raw ?? '') && !!lookup(w, i, months)) &&
      !longerTemporal &&
      !is(k, grammar.noUnknown) &&
      !possessive &&
      !blocked &&
      !ids.length &&
      !/\d/.test(typed.text) &&
      !is(key(w, nameStart + 1), 'companyTail') &&
      !is(typed.folded, grammar.online)
    ) {
      end = nameStart + 1
      while (
        end < w.length &&
        capital(w[end].text) &&
        !w[end].opaque &&
        !lookup(w, end, months) &&
        !lookup(w, end, weekdays) &&
        !acronym(w[end].text)
      )
        end++
      unknown.push(textOf(w, i, end))
      reserved.push(piece('person', i, end, null, confidence.explicit, true))
      if (linked && chainStart >= 0) {
        const first = pieces.find((p) => p.a === chainStart)
        if (first) {
          first.a = phrase(w, chainStart, grammar.namePrompt) || chainStart + 1
          pieces.push(piece('join', chainStart, first.a, null, confidence.explicit, true))
        }
        if (connectors.includes(previous) && pieces.some(p => p.kind === 'person' && !p.keep)) pieces.push(piece('join', i - 1, i, null, confidence.explicit))
      }
      i = end - 1
      continue
    }
    if (linked && chainStart >= 0 && connectors.includes(previous) && !temporal(w, i)) {
      const first = pieces.find((p) => p.a === chainStart)
      if (first) {
        first.a = phrase(w, chainStart, grammar.namePrompt) || chainStart + 1
        pieces.push(piece('join', chainStart, first.a, null, confidence.explicit, true))
      }
      if (connectors.includes(previous)) pieces.push(piece('join', i - 1, i, null, confidence.explicit))
    }
    linked = false
  }
  return {
    pieces: pieces,
    reserved: reserved,
    attendeeIds: attendeeIds,
    ambiguous: ambiguous,
    unknown: unknown,
  }
}
export function protectedNames(names: ReturnType<typeof readNames>, places: Piece[]): Piece[] {
  return uncovered(names.reserved, places)
}
export { readPlaces } from './places'
