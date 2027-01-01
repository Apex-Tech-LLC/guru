import * as grammar from './words'
import { terms, dictionary } from './words'
import { key, piece, cleanup, type Word, type Piece } from './pieces'
const isJoinPrompt = (word: string) => dictionary('with').includes(word)
/** The line's first letter was a capital, and what stood there has left the title: the title takes the capital over. */
export function asTitle(title: string, line: string): string {
  const first = title.split(/\s/, 1)[0]
  const typedSmall = /^\p{Ll}/u.test(line.trim()) || first !== first.toLowerCase()
  return typedSmall ? title : title.charAt(0).toUpperCase() + title.slice(1)
}
export function rest(
  text: string,
  w: Word[],
  pieces: Piece[],
  cleanJoins = true,
): string {
  const removed = new Set<number>()
  for (const p of pieces) if (!p.keep) for (let i = p.a; i < p.b; i++) removed.add(i)
  const joins = new Set([...terms(grammar.join), ',', ';', ':', '-', '–', '—', '/'])
  const protectedWord = (i: number) => pieces.some((p) => p.keep && i >= p.a && i < p.b)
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
      if (token === '/' && w[i - 1]?.b === w[i].a && !removed.has(i - 1) && isJoinPrompt(key(w, i - 1))) { previous = i; continue }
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
      if (['!', '?'].includes(token) && previous === i - 1 && !removed.has(i - 1) && (!['!', '?'].includes(key(w, i - 1)) || i > 1 && !removed.has(i - 2))) { previous = i; continue }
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
  return renderRest(text, w, removed, cleanJoins)
}
function renderRest(text: string, w: Word[], removed: Set<number>, cleanJoins: boolean): string {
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
  return runs.reduce((text, run, n) => {
    const gap = n && !(cleanJoins && /^[,;]/.test(run)) ? ' ' : ''
    return text + gap + run
  }, '').trim()
}
