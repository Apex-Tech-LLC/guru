import * as grammar from './words'
import * as confidence from './pieces'
import { firstName } from '../names'
import {
  dictionary,
  fold,
  normal,
  months,
  weekdays,
  units,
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
  _sentence_pieces: Piece[]
  _sentence_reserved: Piece[]
  _sentence_attendeeIds: string[]
  _sentence_ambiguous: { name: string; ids: string[] }[]
  _sentence_unknown: string[]
}
const connectors = dictionary('and'),
  prompts = dictionary('with'),
  verbs = dictionary('verbs')
const relatives = dictionary('relative'),
  spans = dictionary('spans')
const rawPrompts = new Set([...prompts, ...verbs].map(fold))
const nativePrompts = new Set(
  grammar.nativeLexicons.flatMap(({ _sentence_table: table }) => [...table.with, ...table.verbs]).map(fold),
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
  return typed._sentence_raw === typed._sentence_folded
    ? typed._sentence_folded === target._sentence_folded
    : nameKey(typed._sentence_raw) === nameKey(target._sentence_raw)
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
export function readNames(w: Word[], people: Person[], ask = false, bootstrap = false): Names {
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
          first = target[0]?._sentence_folded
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
    .filter((word) => /\p{L}/u.test(word._sentence_text))
    .every((word) => word._sentence_text === word._sentence_text.toUpperCase())
  let linked = false,
    chainStart = -1
  for (let i = 0; i < w.length; i++) {
    if (w[i]._sentence_opaque) continue
    const raw = w[i]._sentence_raw,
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
    const role = lookup(w, i, roles)
    let ids: string[] = [],
      end = i
    if (role) {
      ids = people.filter((person) => person.role === role._sentence_value).map((person) => person.id)
      if (ids.length !== 1) {
        if (ids.length > 1)
          ambiguous.push({
            name: textOf(w, i, role._sentence_end),
            ids,
          })
        i = role._sentence_end - 1
        linked = false
        continue
      }
      end = role._sentence_end
    }
    const addressEnd = phrase(w, i, grammar.address)
    let nameStart = addressEnd && !labels.has(w[i]._sentence_folded) ? addressEnd : i
    if (addressEnd && key(w, nameStart) === '.') nameStart++
    const typed = w[nameStart]
    const suffix = terms(grammar.possessiveSuffix).find((suffix) => typed?._sentence_raw.endsWith(suffix))
    const possessive = !!suffix
    const base = suffix
      ? {
          ...typed,
          _sentence_raw: typed._sentence_raw.slice(0, -suffix.length),
          _sentence_folded: typed._sentence_folded.slice(0, -suffix.length),
        }
      : typed
    if (base && (!possessive || phrase(w, nameStart + 1, grammar.celebration))) {
      for (const { target, id } of labels.get(base._sentence_folded) ?? []) {
        if (
          !target.every(
            (word, offset) => w[nameStart + offset] && sameName(offset ? w[nameStart + offset] : base, word),
          )
        )
          continue
        const finish = nameStart + target.length
        if (finish > end) {
          end = finish
          ids = []
        }
        if (finish === end && !ids.includes(id)) ids.push(id)
      }
    }
    const firstWord = i === 0
    const ordinary = end === nameStart + 1 && ordinaryNames.has(base?._sentence_folded ?? '')
    const calendar = !!(lookup(w, i, weekdays) || lookup(w, i, months) || pluralBase(k) !== undefined)
    const longerTemporal =
      (lookup(w, i, spans)?._sentence_end ?? 0) > i + 1 ||
      (lookup(w, i, weekdays)?._sentence_end ?? 0) > i + 1 ||
      (lookup(w, i, relatives)?._sentence_end ?? 0) > i + 1
    const contact =
      rawPrompts.has(w[i - 1]?._sentence_raw ?? '') ||
      verbs.includes(previous) ||
      is(previous, grammar.nameVerb) ||
      (linked &&
        (connectors.includes(previous) || prompts.includes(previous) || [',', '/'].includes(previous))) ||
      (connectors.includes(previous) && reserved.length > 0)
    const following =
      temporal(w, end) ||
      is(key(w, end), grammar.nameAfter) ||
      connectors.includes(key(w, end)) ||
      prompts.includes(key(w, end)) ||
      [',', '/', '&', ''].includes(key(w, end))
    const accentedName = !!base && base._sentence_raw !== base._sentence_folded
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
      (!firstWord && (capital(w[i]._sentence_text) || accentedName)) ||
      (firstWord && initialPosition) ||
      (contact && following)
    const nativeContact = bootstrap && nativePrompts.has(w[i - 1]?._sentence_raw ?? '')
    const blocked =
      !role &&
      (pluralBase(k) !== undefined ||
        (lookup(w, i, months) &&
          /^\d+$/.test(key(w, end)) &&
          !rawPrompts.has(w[i - 1]?._sentence_raw ?? '') &&
          !verbs.includes(previous) &&
          !prompts.includes(previous) &&
          !(firstWord && initialClock)) ||
        is(previous, grammar.nameBlock) ||
        (w[i]._sentence_locale === 0 && is(raw, grammar.pronoun) && !nativeContact) ||
        (longerTemporal && !contact) ||
        (ordinary && firstWord && verbs.includes(key(w, end))) ||
        (calendar && !contact && !thinking && !(firstWord && initialClock)) ||
        (is(raw, grammar.bareTomorrow) && !capital(w[i]._sentence_text) && !addressEnd))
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
      capital(typed._sentence_text) &&
      !acronym(typed._sentence_text) &&
      !calendar &&
      !longerTemporal &&
      !is(k, grammar.noUnknown) &&
      !possessive &&
      !blocked &&
      !ids.length
    ) {
      end = nameStart + 1
      while (
        end < w.length &&
        capital(w[end]._sentence_text) &&
        !w[end]._sentence_opaque &&
        !lookup(w, end, months) &&
        !lookup(w, end, weekdays) &&
        !acronym(w[end]._sentence_text)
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
        if (connectors.includes(previous)) pieces.push(piece('join', i - 1, i, null, confidence.explicit))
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
    _sentence_pieces: pieces,
    _sentence_reserved: reserved,
    _sentence_attendeeIds: attendeeIds,
    _sentence_ambiguous: ambiguous,
    _sentence_unknown: unknown,
  }
}
const placeWords = dictionary('places')
const street = new Set(terms(grammar.street))
const online = new Set(terms(grammar.online))
const hourMark = (w: Word[], i: number): boolean =>
  is(key(w, i), grammar.am) ||
  is(key(w, i), grammar.pm) ||
  is(key(w, i), grammar.clockUnits) ||
  [':', '-'].includes(key(w, i))
export function readPlaces(w: Word[]): Piece<string>[] {
  const found: Piece<string>[] = []
  for (let i = 0; i < w.length; i++) {
    const marker = key(w, i)
    if (/^https?:/.test(w[i]._sentence_text)) {
      found.push(piece('place', i, i + 1, w[i]._sentence_text, confidence.explicit))
      continue
    }
    if (!placeWords.includes(marker)) continue
    const first = i + 1,
      word = key(w, first),
      general = is(word, grammar.generalPlace),
      address = /^\d+$/.test(word)
    if (is(marker, grammar.onlinePlace) && !online.has(word)) continue
    if (is(word, grammar.noPlace) || (is(word, grammar.article) && lookup(w, first + 1, dictionary('parts'))))
      continue
    let end = first
    if (is(word, grammar.simplePlace)) end++
    else if (is(word, grammar.room)) {
      end++
      if (/^[a-z]?\d/i.test(key(w, end))) end++
    } else if (phrase(w, first, grammar.localPlace)) end = phrase(w, first, grammar.localPlace)
    else if (
      general ||
      address ||
      (w[first] && capital(w[first]._sentence_text) && !w[first]._sentence_opaque)
    ) {
      if (lookup(w, first, months) || lookup(w, first, weekdays)) continue
      if (
        general &&
        temporal(w, first + 1) &&
        !(is(key(w, first + 2), grammar.ordinal) && capital(w[first + 3]?._sentence_text ?? ''))
      )
        continue
      end = first + (general || address ? 1 : 0)
      let numbered = address
      while (end < w.length && (!general || end < first + 6)) {
        const token = key(w, end),
          numeric = /^\d+$/.test(token)
        const ordinalStreet =
          numeric && is(key(w, end + 1), grammar.ordinal) && capital(w[end + 2]?._sentence_text ?? '')
        if (is(token, grammar.placeStop) || lookup(w, end, weekdays) || lookup(w, end, months)) break
        if (numeric) {
          if (
            general
              ? !ordinalStreet
              : numbered ||
                hourMark(w, end + 1) ||
                is(key(w, end + 1), grammar.ordinal) ||
                grammar.shortUnit(units[key(w, end + 1)]) ||
                lookup(w, end + 1, months)
          )
            break
          numbered = true
        } else if (
          general
            ? !/^[\p{L}]/u.test(token) || temporal(w, end)
            : !(capital(w[end]._sentence_text) || street.has(token) || is(token, grammar.placeTail))
        )
          break
        end++
      }
      if (address) {
        const streetEnd = w.slice(first, end).some((word) => street.has(word.key))
        const otherHour = w.some(
          (word, n) =>
            (n < first || n >= end) &&
            /^\d+$/.test(word.key) &&
            (is(key(w, n + 1), grammar.am) ||
              is(key(w, n + 1), grammar.pm) ||
              key(w, n + 1) === ':' ||
              (is(key(w, n + 1), grammar.clockUnits) && Number(word.key) > 4) ||
              (is(key(w, n - 1), grammar.clockMarkers) && !capital(w[n + 1]?._sentence_text ?? ''))),
        )
        if (end === first + 1 || (!streetEnd && !otherHour)) continue
      }
    }
    if (end <= first || (general && end <= first + 1)) continue
    const place = textOf(w, first, end)
    found.push(piece('place', i, end, place, confidence.explicit))
    i = end - 1
  }
  return found
}
export function protectedNames(names: ReturnType<typeof readNames>, places: Piece[]): Piece[] {
  return uncovered(names._sentence_reserved, places)
}
