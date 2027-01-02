import * as grammar from './words'
import * as confidence from './pieces'
import { firstName } from '../names'
import { dictionary, fold, normal, months, weekdays, ordinaryNames, roles, is, terms, pluralBase } from './words'
import { key, textOf, lookup, match, num, phrase, uncovered, piece, words, type Piece, type Word } from './pieces'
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
function withoutPossessive(word: Word): Word {
  const suffix = terms(grammar.possessiveSuffix).find((suffix) => word.raw.endsWith(suffix))
  return suffix
    ? { ...word, raw: word.raw.slice(0, -suffix.length), folded: word.folded.slice(0, -suffix.length) }
    : word
}
function sameName(typed: Word, target: Word): boolean {
  return typed.raw === typed.folded ? typed.folded === target.folded : nameKey(typed.raw) === nameKey(target.raw)
}
function motherAlias(tokens: Word[], index: number, target: Word[]): boolean {
  const typed = tokens[index]
  if (!target.length || !is(target[0].raw, 'motherAlias') || typed.raw !== typed.folded) return true
  const unmarked = tokens.every((word) => word.raw === word.folded)
  const prompted = grammar.terms('motherPrompt').some((term) => fold(term) === tokens[index - 1]?.folded)
  return unmarked && prompted
}
function countedUnit(tokens: Word[], index: number): boolean {
  if (num(tokens, index) === null) return false
  const unit = lookup(tokens, index + 1, dictionary('calendarUnits'))
  if (!unit) return false
  const end = phrase(tokens, unit.end, grammar.halfSuffix) || phrase(tokens, unit.end, grammar.andHalf) || unit.end
  return !!(
    phrase(tokens, end, grammar.delayAfter) ||
    phrase(tokens, end, grammar.fromNow) ||
    phrase(tokens, end, 'quantityFrom') ||
    phrase(tokens, index - 1, grammar.delayBefore)
  )
}
function temporal(tokens: Word[], index: number): boolean {
  if (index >= tokens.length) return true
  return !!(
    lookup(tokens, index, relatives) ||
    lookup(tokens, index, spans) ||
    lookup(tokens, index, weekdays) ||
    lookup(tokens, index, months) ||
    (phrase(tokens, index, grammar.clockMarkers) &&
      (/^\d+$/.test(key(tokens, index + 1)) || phrase(tokens, index + 1, grammar.noon))) ||
    phrase(tokens, index, grammar.now) ||
    /^\d+$/.test(key(tokens, index)) ||
    phrase(tokens, index, grammar.dateDay) ||
    phrase(tokens, index, grammar.weekFrom) ||
    lookup(tokens, index, dictionary('repeats')) ||
    (is(key(tokens, index), grammar.article) && /^\d+$/.test(key(tokens, index + 1)))
  )
}
const labelCache = new WeakMap<Person[], { stamp: string; labels: Map<string, { target: Word[]; id: string }[]> }>()
function nameLabels(people: Person[]) {
  const stamp = people.map((person) => person.id + ':' + person.name).join('|')
  let cached = labelCache.get(people)
  if (!cached || cached.stamp !== stamp) {
    const labels = new Map<string, { target: Word[]; id: string }[]>()
    for (const person of people) {
      const aliases = Object.entries(dictionary('nameAliases'))
        .filter(([name]) => fold(name) === fold(firstName(person.name)))
        .flatMap(([, aliases]) => aliases)
      for (const label of new Set([person.name, firstName(person.name), ...aliases])) {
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
  return cached.labels
}
interface NameRead extends Names {
  tokens: Word[]
  people: Person[]
  ask: boolean
  bootstrap: boolean
  guards: Piece[]
  labels: ReturnType<typeof nameLabels>
  allCapital: boolean
  linked: boolean
  chainStart: number
}
export function readNames(
  tokens: Word[],
  people: Person[],
  ask = false,
  bootstrap = false,
  guards: Piece[] = [],
): Names {
  const allCapital = tokens
    .filter((word) => /\p{L}/u.test(word.text))
    .every((word) => word.text === word.text.toUpperCase())
  const state: NameRead = {
    tokens,
    people,
    ask,
    bootstrap,
    guards,
    labels: nameLabels(people),
    allCapital,
    linked: false,
    chainStart: -1,
    pieces: [],
    reserved: [],
    attendeeIds: [],
    ambiguous: [],
    unknown: [],
  }
  const choice = phrase(tokens, 0, 'nameChoice')
  if (ask && choice) {
    const target = tokens.slice(choice).filter(token => /\p{L}/u.test(token.raw))
    const matches = people.filter(person => {
      const label = words(person.name, false)
      return label.some((_, i) => target.length > 0 && target.every((word, n) => label[i + n] && sameName(word, label[i + n])))
    }).map(person => person.id)
    if (matches.length) recordKnownName(state, choice, choice + target.length, matches, '')
    return state
  }
  for (let index = 0; index < tokens.length; index++) index = readNameAt(state, index)
  return state
}
function nameIdentity(
  tokens: Word[],
  people: Person[],
  labels: ReturnType<typeof nameLabels>,
  index: number,
  ids: string[],
  end: number,
) {
  const raw = tokens[index].raw
  const nativeAddress = grammar.vietnamese.syntax.address?.find(
    (term) => fold(term) === tokens[index].folded && (tokens[index].locale > 0 || !is(term, 'ambiguousAddress')),
  )
  const addressEnd = countedUnit(tokens, index)
    ? 0
    : tokens[index - 1] && /\d$/.test(tokens[index - 1].text) && tokens[index - 1].b === tokens[index].a
      ? 0
      : tokens[index].locale === 0 && is(raw, 'ambiguousAddress')
        ? 0
        : phrase(tokens, index, grammar.address) || (nativeAddress ? index + 1 : 0)
  let nameStart = addressEnd && !labels.has(tokens[index].folded) ? addressEnd : index
  if (addressEnd && key(tokens, nameStart) === '.') nameStart++
  const typed = tokens[nameStart]
  const suffix = terms(grammar.possessiveSuffix).find((suffix) => typed?.raw.endsWith(suffix))
  const possessive = !!suffix
  const base = suffix
    ? {
        ...typed,
        raw: typed.raw.slice(0, -suffix.length),
        folded: typed.folded.slice(0, -suffix.length),
      }
    : typed
  if (base) {
    for (const { target, id } of labels.get(base.folded) ?? []) {
      if (!motherAlias(tokens, nameStart, target)) continue
      if (
        !target.every(
          (word, offset) =>
            tokens[nameStart + offset] && sameName(offset ? withoutPossessive(tokens[nameStart + offset]) : base, word),
        )
      )
        continue
      let finish = nameStart + target.length
      if (
        target.length > 1 &&
        is(target[target.length - 1].raw, 'firstPerson') &&
        (phrase(tokens, finish, grammar.datePrefix) || /^\d/.test(key(tokens, finish)))
      )
        continue
      const initial = tokens[finish]?.folded
      if (
        target.length === 1 &&
        initial?.length === 1 &&
        (capital(tokens[finish].text) || key(tokens, finish + 1) === '.') &&
        people
          .find((p) => p.id === id)
          ?.name.split(' ')
          .slice(1)
          .some((part) => fold(part).startsWith(initial))
      )
        finish++
      if (finish > end) {
        end = finish
        ids = []
      }
      if (finish === end && !ids.includes(id)) ids.push(id)
    }
  }
  return { ids, end, addressEnd, nameStart, typed, possessive, base }
}
function clockedNameChain(state: NameRead, index: number, end: number): boolean {
  const { tokens, labels, reserved } = state
  let joined =
    reserved.some((p) => p.b === index - 1) &&
    (connectors.includes(key(tokens, index - 1)) || [',', '&'].includes(key(tokens, index - 1)))
  let cursor = end
  while (connectors.includes(key(tokens, cursor)) || [',', '&'].includes(key(tokens, cursor))) {
    const entries = labels.get(tokens[cursor + 1]?.folded ?? '') ?? []
    const next = entries
      .filter((entry) =>
        entry.target.every((word, n) => tokens[cursor + 1 + n] && sameName(tokens[cursor + 1 + n], word)),
      )
      .sort((a, b) => b.target.length - a.target.length)[0]
    if (!next) break
    cursor += next.target.length + 1
    joined = true
  }
  if (!joined || num(tokens, cursor) === null) return false
  return (
    is(key(tokens, cursor + 1), grammar.am) ||
    is(key(tokens, cursor + 1), grammar.pm) ||
    is(key(tokens, cursor + 1), grammar.clockUnits) ||
    key(tokens, cursor + 1) === ':'
  )
}
function nameContext(
  state: NameRead,
  index: number,
  found: ReturnType<typeof nameIdentity>,
  role: { end: number; value: string } | null,
) {
  const { tokens, ask, linked, reserved } = state
  const { end, addressEnd, nameStart, base } = found
  const k = key(tokens, index),
    previous = key(tokens, index - 1)
  const firstWord = index === 0
  const clockChain = !!found.ids.length && clockedNameChain(state, index, found.end)
  const ordinary = end === nameStart + 1 && ordinaryNames.has(base?.folded ?? '')
  const calendar = !!(lookup(tokens, index, weekdays) || lookup(tokens, index, months) || pluralBase(k) !== undefined)
  const longerTemporal =
    (lookup(tokens, index, spans)?.end ?? 0) > index + 1 ||
    (lookup(tokens, index, weekdays)?.end ?? 0) > index + 1 ||
    (lookup(tokens, index, relatives)?.end ?? 0) > index + 1
  const contact =
    rawPrompts.has(tokens[index - 1]?.raw ?? '') ||
    verbs.includes(previous) ||
    is(previous, grammar.nameVerb) ||
    (linked && (connectors.includes(previous) || prompts.includes(previous) || [',', '/'].includes(previous))) ||
    ((connectors.includes(previous) || previous === ',') && reserved.length > 0)
  const following =
    temporal(tokens, end) ||
    is(key(tokens, end), grammar.nameAfter) ||
    connectors.includes(key(tokens, end)) ||
    prompts.includes(key(tokens, end)) ||
    [',', '/', '&', ''].includes(key(tokens, end))
  const accentedName = !!base && base.raw !== base.folded
  const initialClock =
    (!ask && end === tokens.length) ||
    is(key(tokens, end), grammar.clockMarkers) ||
    (!!lookup(tokens, index, months) &&
      (is(key(tokens, end + 1), grammar.am) || is(key(tokens, end + 1), grammar.pm) || key(tokens, end + 1) === ':'))
  const initialPosition = following && (!calendar || initialClock || clockChain)
  const thinking = ask && (is(key(tokens, end), grammar.nameThinking) || is(key(tokens, end), 'personPredicate'))
  const full = end > nameStart + 1
  const possession = found.possessive && (ask || !!phrase(tokens, end, grammar.celebration))
  const celebrated =
    !!phrase(tokens, end, grammar.celebration) ||
    Array.from({ length: index }, (_, a) => a).some((a) => phrase(tokens, a, grammar.celebration) === index)
  const acceptable =
    clockChain ||
    full ||
    possession ||
    celebrated ||
    !ordinary ||
    addressEnd ||
    role ||
    thinking ||
    (!firstWord && (capital(tokens[index].text) || accentedName)) ||
    (firstWord && initialPosition) ||
    (contact &&
      (following || (linked && connectors.includes(previous)) || nativePrompts.has(tokens[index - 1]?.folded ?? '')))
  const blocked = nameBlocked(state, index, found, {
    full,
    contact,
    ordinary,
    calendar,
    thinking,
    longerTemporal,
    firstWord,
    initialClock,
    celebrated,
    possession,
    role: !!role,
  })
  return { acceptable, blocked: blocked && !clockChain, calendar, longerTemporal }
}
interface NamePosition {
  full: boolean
  contact: boolean
  ordinary: boolean
  calendar: boolean
  thinking: boolean
  longerTemporal: boolean
  firstWord: boolean
  initialClock: boolean
  celebrated: boolean
  possession: boolean
  role: boolean
}
function nameBlocked(state: NameRead, index: number, found: ReturnType<typeof nameIdentity>, position: NamePosition) {
  const { tokens, ask, bootstrap } = state
  const { end, ids, addressEnd, nameStart } = found
  const {
    full,
    contact,
    ordinary,
    calendar,
    thinking,
    longerTemporal,
    firstWord,
    initialClock,
    celebrated,
    possession,
    role,
  } = position
  const raw = tokens[index].raw
  const k = key(tokens, index)
  const previous = key(tokens, index - 1)
  const nativeContact = bootstrap && nativePrompts.has(tokens[index - 1]?.raw ?? '')
  const calendarName = lookup(tokens, nameStart, weekdays)
  const blocked =
    (!full && index === 0 && tokens.every(word => word.raw === word.folded) && !!phrase(tokens, index, 'selfClause')) ||
    (!full && is(raw, 'modalNames') && is(key(tokens, end), 'modalSubject') && !is(previous, grammar.nameVerb)) ||
    (!full && !contact && !!phrase(tokens, index, 'few') && !!lookup(tokens, end, dictionary('calendarUnits'))) ||
    (!full && countedUnit(tokens, index - 1)) ||
    (!full &&
      !contact &&
      is(raw, grammar.queryCurrent) &&
      (temporal(tokens, end) || !!lookup(tokens, end, dictionary('parts')))) ||
    (!ask && found.possessive && !celebrated) ||
    (!full &&
      !possession &&
      !celebrated &&
      !role &&
      ((end === nameStart + 1 && !!calendarName && calendarName.end > end) ||
        pluralBase(k) !== undefined ||
        (lookup(tokens, index, months) &&
          /^\d+$/.test(key(tokens, end)) &&
          !rawPrompts.has(tokens[index - 1]?.raw ?? '') &&
          !verbs.includes(previous) &&
          !prompts.includes(previous) &&
          !(firstWord && initialClock)) ||
        is(previous, grammar.nameBlock) ||
        (tokens[index].locale === 0 &&
          is(raw, grammar.pronoun) &&
          !nativeContact &&
          !(grammar.terms('capitalNames').includes(tokens[index].text) && ids.length)) ||
        (longerTemporal && !contact) ||
        (ordinary &&
          (!ask || !contact) &&
          !thinking &&
          !addressEnd &&
          !capital(tokens[index].text) &&
          ((!!phrase(tokens, index, 'nameDescriptions') && !temporal(tokens, end)) ||
            !!lookup(tokens, index, months))) ||
        (ordinary &&
          firstWord &&
          !!lookup(tokens, index, dictionary('parts')) &&
          !!(lookup(tokens, end, weekdays) || lookup(tokens, end, relatives))) ||
        (ordinary && firstWord && !addressEnd && verbs.includes(key(tokens, end))) ||
        (calendar && !contact && !thinking && !(firstWord && initialClock)) ||
        (is(raw, grammar.bareTomorrow) && !capital(tokens[index].text) && !addressEnd && !contact && !thinking)))
  return blocked
}
function recordKnownName(state: NameRead, index: number, end: number, ids: string[], previous: string): number {
  const { tokens, reserved, ambiguous, attendeeIds, linked, pieces } = state
  const name = textOf(tokens, index, end)
  reserved.push(piece('person', index, end, ids, confidence.explicit, true))
  if (ids.length > 1) ambiguous.push({ name, ids })
  else {
    if (!attendeeIds.includes(ids[0])) attendeeIds.push(ids[0])
    let start = index
    if (linked) {
      if (prompts.includes(previous) || connectors.includes(previous) || previous === ',') start--
      else if (previous === '/' && prompts.includes(key(tokens, index - 2))) start -= 2
      if (key(tokens, start - 1) === ',' && connectors.includes(previous)) start--
    }
    pieces.push(piece('person', start, end, ids, confidence.explicit, !linked))
  }
  return end - 1
}
function recordUnknownName(
  state: NameRead,
  index: number,
  found: ReturnType<typeof nameIdentity>,
  context: ReturnType<typeof nameContext>,
  previous: string,
  k: string,
): number | null {
  const { tokens, linked, allCapital, pieces, reserved, unknown, chainStart } = state
  const { typed, nameStart, possessive, ids } = found
  const { calendar, longerTemporal, blocked } = context
  let end = found.end
  const newPerson = is(previous, 'unknownVerb') && tokens.some((_, n) => n > index && !!phrase(tokens, n, 'newPersonTail'))
  if (
    (linked ||
      verbs.includes(previous) ||
      is(previous, 'unknownVerb') ||
      (state.ask &&
        index === 0 &&
        !is(k, 'queryHeads') &&
        !temporal(tokens, nameStart) &&
        is(key(tokens, index + 1), 'personPredicate'))) &&
    typed &&
    (!allCapital || newPerson) &&
    (capital(typed.text) || newPerson) &&
    (!acronym(typed.text) || newPerson) &&
    (!calendar || (rawPrompts.has(tokens[index - 1]?.raw ?? '') && !!lookup(tokens, index, months))) &&
    !longerTemporal &&
    !is(k, grammar.noUnknown) &&
    !possessive &&
    !blocked &&
    !ids.length &&
    !/\d/.test(typed.text) &&
    !is(key(tokens, nameStart + 1), 'companyTail') &&
    !is(typed.folded, grammar.online) &&
    !phrase(tokens, nameStart, 'products') &&
    !(found.addressEnd && !!lookup(tokens, nameStart, weekdays)) &&
    !groupName(tokens, nameStart)
  ) {
    end = nameStart + 1
    while (
      end < tokens.length &&
      (capital(tokens[end].text) || (newPerson && /^\p{L}+$/u.test(tokens[end].text))) &&
      !phrase(tokens, end, 'newPersonTail') &&
      !tokens[end].opaque &&
      !lookup(tokens, end, months) &&
      !lookup(tokens, end, weekdays) &&
      !acronym(tokens[end].text)
    )
      end++
    unknown.push(textOf(tokens, index, end))
    reserved.push(piece('person', index, end, null, confidence.explicit, true))
    if (linked && chainStart >= 0) {
      const first = pieces.find((p) => p.a === chainStart)
      if (first) {
        first.a = phrase(tokens, chainStart, grammar.namePrompt) || chainStart + 1
        pieces.push(piece('join', chainStart, first.a, null, confidence.explicit, true))
      }
      if (connectors.includes(previous) && pieces.some((p) => p.kind === 'person' && !p.keep))
        pieces.push(piece('join', index - 1, index, null, confidence.explicit))
    }
    return end - 1
  }
  return null
}
function readNameAt(state: NameRead, index: number): number {
  const { tokens, guards, labels, people, ambiguous, pieces } = state
  if (tokens[index].opaque || guards.some((p) => index >= p.a && index < p.b)) return index
  const repeat = lookup(tokens, index, dictionary('repeats'))
  if (repeat) {
    state.linked = false
    return repeat.end - 1
  }
  const meal = lookup(tokens, index, dictionary('meals'))
  if (meal) {
    index = meal.end - 1
    state.linked = false
    return index
  }
  const k = key(tokens, index),
    previous = key(tokens, index - 1)
  if (groupName(tokens, index) || phrase(tokens, index, 'products')) {
    state.linked = false
    return index
  }
  const promptEnd = Math.max(0, ...prompts.map((prompt) => match(tokens, index, prompt)))
  if (promptEnd) {
    state.linked = true
    state.chainStart = index
    index = promptEnd - 1
    return index
  }
  if (connectors.includes(k) || [',', '/', '<', '>'].includes(k)) return index
  const parentEnd = phrase(tokens, index, grammar.parents)
  if (parentEnd) {
    index = parentEnd - 1
    state.linked = false
    return index
  }
  const roleCandidate = lookup(tokens, index, roles)
  const role = roleCandidate && !labels.has(tokens[roleCandidate.end]?.folded) ? roleCandidate : null
  let ids: string[] = [],
    end = index
  if (role && !labels.has(tokens[role.end]?.folded)) {
    ids = people.filter((person) => person.role === role.value).map((person) => person.id)
    if (ids.length !== 1) {
      if (ids.length > 1)
        ambiguous.push({
          name: textOf(tokens, index, role.end),
          ids,
        })
      index = role.end - 1
      state.linked = false
      return index
    }
    end = role.end
  }
  const found = nameIdentity(tokens, people, labels, index, ids, end)
  ids = found.ids
  end = found.end
  const context = nameContext(state, index, found, role)
  const { acceptable, blocked } = context
  if (ids.length && acceptable && !blocked) return recordKnownName(state, index, end, ids, previous)
  const unknownEnd = recordUnknownName(state, index, found, context, previous, k)
  if (unknownEnd !== null) return unknownEnd
  if (state.linked && state.chainStart >= 0 && connectors.includes(previous) && !temporal(tokens, index)) {
    const first = pieces.find((p) => p.a === state.chainStart)
    if (first) {
      first.a = phrase(tokens, state.chainStart, grammar.namePrompt) || state.chainStart + 1
      pieces.push(piece('join', state.chainStart, first.a, null, confidence.explicit, true))
    }
    if (connectors.includes(previous)) pieces.push(piece('join', index - 1, index, null, confidence.explicit))
  }
  state.linked = false
  return index
}
export function protectedNames(names: ReturnType<typeof readNames>, places: Piece[]): Piece[] {
  return uncovered(names.reserved, places)
}
export { readPlaces } from './places'

function groupName(tokens: Word[], index: number): boolean {
  if (!capital(tokens[index]?.text ?? '')) return false
  let end = index + 1
  while (end < tokens.length) {
    if (capital(tokens[end].text)) {
      end++
      continue
    }
    if ((connectors.includes(key(tokens, end)) || key(tokens, end) === ',') && capital(tokens[end + 1]?.text ?? '')) {
      end++
      continue
    }
    break
  }
  return is(key(tokens, end), 'companyTail')
}
