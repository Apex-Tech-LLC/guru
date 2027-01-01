import * as grammar from './words'
import * as confidence from './pieces'
import { dictionary, months, weekdays, parts, units, is, terms } from './words'
import { key, textOf, lookup, phrase, piece, type Piece, type Word } from './pieces'

const placeWords = dictionary('places')
const relatives = dictionary('relative'),
  spans = dictionary('spans')
const online = Object.fromEntries(terms(grammar.online).map((term) => [term, true]))
const capital = (text: string) => /^\p{Lu}/u.test(text)
const number = (w: Word[], i: number) => /^\d+$/.test(key(w, i))

export function timeBoundary(w: Word[], i: number): boolean {
  if (['workEnd', 'weekEnd', 'monthEnd', 'pastCount', 'withinCount'].some((group) => phrase(w, i, group))) return true
  const beginning = phrase(w, i, 'periodStart')
  if (
    beginning &&
    (lookup(w, beginning, dictionary('calendarUnits')) || lookup(w, beginning, grammar.english.directions))
  )
    return true
  if (lookup(w, i, dictionary('seasons')) || lookup(w, i, dictionary('partFrames'))) return true
  if (lookup(w, i, dictionary('repeats')) || phrase(w, i, grammar.every)) return true
  if (phrase(w, i, grammar.weekFrom) || (is(key(w, i), grammar.article) && timeBoundary(w, i + 1))) return true
  if (lookup(w, i, weekdays) || lookup(w, i, spans) || phrase(w, i, grammar.now)) return true
  const relative = lookup(w, i, relatives)
  if (relative && !(capital(w[i].text) && w[i].locale > 0 && relative.end === i + 1)) return true
  if (lookup(w, i, months)) return true
  if (number(w, i)) {
    const next = key(w, i + 1)
    return (
      is(next, grammar.ordinal) ||
      (units[next] !== undefined && !is(next, grammar.dateDay)) ||
      [':', '/', '.', '-'].includes(next) ||
      is(next, grammar.clockUnits) ||
      is(next, grammar.am) ||
      is(next, grammar.pm) ||
      !!lookup(w, i + 1, months)
    )
  }
  if (is(key(w, i), grammar.dateMarkers) && timeBoundary(w, i + 1)) return true
  if (phrase(w, i, grammar.clockMarkers)) return number(w, i + 1)
  const part = lookup(w, i, parts)
  return !!part && (timeBoundary(w, part.end) || is(key(w, part.end), grammar.datePrefix))
}
function placeEnd(w: Word[], first: number): number {
  let end = first
  while (end < w.length) {
    const token = key(w, end)
    if (
      end === first + 1 &&
      is(key(w, first), grammar.generalPlace) &&
      number(w, end) &&
      is(key(w, end + 1), grammar.ordinal) &&
      capital(w[end + 2]?.text ?? '')
    ) {
      end += 2
      continue
    }
    if (
      [',', ';', '(', ')', '[', ']', '{', '}', '!', '?', '.'].includes(token) ||
      /\p{Extended_Pictographic}/u.test(w[end].text)
    )
      break
    if (
      end > first &&
      is(key(w, end - 1), 'numberedNouns') &&
      (number(w, end) || /^\d+[A-Za-z]$/.test(w[end].text)) &&
      !units[key(w, end + 1)]
    ) {
      end++
      if (!capital(w[end]?.text ?? '') && !phrase(w, end, 'placeHeads')) break
      continue
    }
    if (
      end > first &&
      capital(w[first].text) &&
      grammar.terms('fixedWeekdays').some(
        (form) =>
          w
            .slice(end - 1, end + 1)
            .map((word) => word.raw)
            .join(' ') === form,
      )
    ) {
      end++
      continue
    }
    if (end > first && number(w, end) && !timeBoundary(w, end) && !is(key(w, end + 1), 'companyTail')) {
      end++
      continue
    }
    if (
      end === w.length - 1 &&
      end > first &&
      is(key(w, end), grammar.bareTomorrow) &&
      phrase(w, first, 'placeHeads')
    ) {
      end++
      continue
    }
    if (
      end > first &&
      is(w[end].folded, 'ambiguousPlaceJoin') &&
      phrase(w, first, 'placeHeads') === end &&
      !phrase(w, end + 1, grammar.address)
    ) {
      end++
      continue
    }
    if (
      end > first &&
      (phrase(w, end, 'placeJoins') ||
        is(token, grammar.placeStop) ||
        phrase(w, end, 'placeActions') ||
        timeBoundary(w, end))
    )
      break
    end++
  }
  return end
}
function callLocation(w: Word[], i: number): boolean {
  return (
    w[i].locale > 0 && w.slice(0, i).some((word) => is(word.key, 'callWords')) && !phrase(w, i + 1, grammar.localPlace)
  )
}
function candidate(w: Word[], i: number): Piece<string> | null {
  const first = i + 1
  if (
    !w[first] ||
    w[first].opaque ||
    (number(w, first) &&
      (is(key(w, first + 1), grammar.am) ||
        is(key(w, first + 1), grammar.pm) ||
        key(w, first + 1) === ':' ||
        is(key(w, first + 1), grammar.clockUnits)))
  )
    return null
  const ordinalStreet =
    is(key(w, first), grammar.generalPlace) &&
    number(w, first + 1) &&
    is(key(w, first + 2), grammar.ordinal) &&
    capital(w[first + 3]?.text ?? '')
  if (
    (!ordinalStreet && timeBoundary(w, first)) ||
    is(key(w, first), grammar.noPlace) ||
    is(key(w, first), grammar.nonHours)
  )
    return null
  const video = lookup(w, first, online)
  if (video) {
    const end = is(key(w, video.end), 'onlineTail') ? video.end + 1 : video.end
    return piece('place', i, end, textOf(w, first, end), confidence.explicit)
  }
  if (is(key(w, i), grammar.onlinePlace) && !is(key(w, i), grammar.inWords)) return null
  if (callLocation(w, i)) return null
  const general = is(key(w, first), grammar.generalPlace)
  if (number(w, first) && Number(key(w, first)) > 23 && /^\d{3,4}$/.test(key(w, first)) && w[i].locale === 0)
    return null
  if (
    number(w, first) &&
    ((w[i].locale === 0 && !capital(w[first + 1]?.text ?? '')) || is(key(w, first + 1), grammar.clockSuffix))
  )
    return null
  if (
    general &&
    !ordinalStreet &&
    (lookup(w, first + 1, parts) || timeBoundary(w, first + 1) || is(key(w, first + 1), grammar.nonHours))
  )
    return null
  let end = placeEnd(w, first)
  if (general && end <= first + 1) return null
  if (end === first + 1 && number(w, first)) return null
  if (number(w, first) && !w.slice(first + 1, end).some((word) => /\p{L}/u.test(word.text))) return null
  if (
    w[i].locale === 0 &&
    !capital(w[first].text) &&
    !number(w, first) &&
    !general &&
    !phrase(w, first, 'placeHeads') &&
    !is(key(w, first), grammar.room) &&
    !is(key(w, first), grammar.simplePlace)
  )
    return null
  if (is(key(w, first), grammar.simplePlace) && !capital(w[first + 1]?.text ?? '') && !number(w, first + 1))
    end = first + 1
  if (end <= first) return null
  if (
    end === first + 1 &&
    phrase(w, first, 'placeHeads') &&
    w.slice(end).some((word) => is(word.key, 'placeContinuation'))
  )
    return null
  return piece('place', i, end, textOf(w, first, end), confidence.explicit)
}
export function readPlaces(w: Word[], guards: Piece[] = []): Piece<string>[] {
  const found: Piece<string>[] = []
  for (let i = 0; i < w.length; i++) {
    if (/^https?:/.test(w[i].text)) {
      found.push(piece('place', i, i + 1, w[i].text, confidence.explicit))
      continue
    }
    if (guards.some((p) => i >= p.a && i < p.b)) continue
    if (i > 0 && w[i - 1].b === w[i].a && key(w, i - 1) === '-') continue
    if (key(w, i - 1) === ',' && is(key(w, i), grammar.room) && /^\d/.test(w[i + 1]?.text ?? '')) {
      found.push(piece('place', i, i + 2, textOf(w, i, i + 2), confidence.explicit))
      i++
      continue
    }
    if (!placeWords.includes(key(w, i)) || phrase(w, i, 'ordinaryPlaces')) continue
    const place = candidate(w, i)
    if (place) {
      found.push(place)
      i = place.b - 1
    }
  }
  return found
}
