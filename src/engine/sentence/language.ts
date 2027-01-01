import { english, vietnamese, fold, lexicons } from './words'
import type { Word, Piece } from './pieces'

const open = new Set(english.syntax.openWords)
const onsets = vietnamese.syntax.onsets!
const rimes = new Set(vietnamese.syntax.rimes)
const nativeSingles = new Map(lexicons[1].singles)
for (const table of [vietnamese.units, vietnamese.numbers, vietnamese.parts, vietnamese.relative])
  for (const term of Object.keys(table)) if (!term.includes(' ')) nativeSingles.set(fold(term), term)
const calendarForms = Object.keys(vietnamese.parts).flatMap(part=>Object.keys(vietnamese.weekdays).map(day=>(part+' '+day).split(' ').map(fold)))
const weekdayForms = Object.keys(vietnamese.weekdays).map(day=>day.split(' ').map(fold))
const nativeForms = [...lexicons[1].terms, ...Object.keys(vietnamese.parts).flatMap(part => Object.keys(vietnamese.weekdays).map(day => part + ' ' + day))]
  .filter(term => term.includes(' ') && (!/\d/.test(term) || Object.keys(vietnamese.parts).some(part => term.startsWith(part + ' '))))
  .map(term => term.split(' ').map(fold))
const nativeIndex = new Map<string, string[][]>()
for (const form of nativeForms) { const group = nativeIndex.get(form[0]) ?? []; group.push(form); nativeIndex.set(form[0], group) }
const englishForms = [...Object.keys(english.weekdays), ...Object.keys(english.months), ...Object.keys(english.relative).filter(term => english.relative[term] === 1)].filter(term => term.length >= 6 && !term.includes(' '))
const neutral = new Set([...english.names, ...vietnamese.names, ...english.syntax.abbreviations!].map(fold))
const prompts = new Set([...english.with, ...vietnamese.with].map(fold))

function syllable(word: string): boolean {
  return onsets.some(onset => word.startsWith(onset) && rimes.has(word.slice(onset.length)))
}
function misspelling(typed: string, word: string): boolean {
  if (Math.abs(typed.length - word.length) > 1) return false
  if (typed.length === word.length && typed.replace(/(.)\1/g, '$1') === word.replace(/(.)\1/g, '$1')) return true
  if (typed.length < word.length)
    return [...word].some((_, i) => word.slice(0, i) + word.slice(i + 1) === typed)
  if (typed.length > word.length)
    return [...typed].some((letter, i) => letter === typed[i - 1] && typed.slice(0, i) + typed.slice(i + 1) === word)
  return [...typed].some((_, i) => i + 1 < typed.length && typed.slice(0, i) + typed[i + 1] + typed[i] + typed.slice(i + 2) === word)
}
function evidence(w: Word[], names: Piece[]): (number | null)[] {
  const sure = w.map((word, i) => {
    const k = word.folded
    if (vietnamese.syntax.abbreviations?.includes(k)) return 1
    if (word.opaque || !/^\p{L}+$/u.test(k) || neutral.has(k) ||
      names.some(name => i >= name.a && i < name.b) || prompts.has(w[i - 1]?.folded) ||
      (i > 0 && /^\p{Lu}/u.test(word.text))) return null
    if (word.raw !== k) return 1
    return open.has(k) ? null : lexicons[0].singles.has(k) ? 0 : lexicons[1].singles.has(k) || syllable(k) ? 1 : 0
  })
  for (let i = 0; i < w.length; i++) {
    for (const form of nativeIndex.get(w[i].folded) ?? []) {
      if (!form.every((part, n) => w[i + n]?.folded === part)) continue
      form.forEach((_, n) => { if (!neutral.has(w[i + n].folded)) sure[i + n] = 1 })
    }
  }
  for (let i = 0; i < w.length; i++) {
    if (!vietnamese.syntax.rangeStart?.some(term => fold(term) === w[i].folded) || !/^\d+$/.test(w[i + 1]?.raw ?? '')) continue
    if (w.slice(i + 2, i + 7).some(word => vietnamese.syntax.rangeJoin?.some(term => fold(term) === word.folded))) sure[i] = 1
  }
  calendarEvidence(w,names,sure)
  return sure
}
export function language(w: Word[], names: Piece[] = []): void {
  const sure = evidence(w, names)
  const majority = sure.reduce<number>((sum, v) => sum + (v === 1 ? 1 : v === 0 ? -1 : 0), 0) > 0 ? 1 : 0
  for (let i = 0; i < w.length; i++) {
    let chosen = sure[i]
    for (let distance = 1; chosen === null && distance < w.length; distance++) {
      const left = sure[i - distance], right = sure[i + distance]
      if (left != null || right != null) chosen = left != null && right != null && left !== right ? majority : left ?? right
    }
    const word = w[i]
    word.locale = chosen ?? 0
    word.key = word.raw
    if (word.locale && word.raw === word.folded && !english.syntax.abbreviations!.includes(word.raw) && !([vietnamese.with, vietnamese.and, vietnamese.verbs].flat().includes(word.raw) || Object.hasOwn(vietnamese.suffixDays, word.raw))) word.key = nativeSingles.get(word.raw) ?? word.raw
    if (!word.locale && word.raw.length >= 6 && !lexicons[0].terms.has(word.raw))
      word.key = englishForms.find(form => misspelling(word.raw, form)) ?? word.key
  }
}

function calendarEvidence(w: Word[], names: Piece[], sure: (number|null)[]): void {
  const matches=(i:number,form:string[])=>form.every((word,n)=>w[i+n]?.folded===word)
  const mark=(a:number,b:number)=> { for(let i=a;i<b;i++) if(!names.some(p=>i>=p.a&&i<p.b)) sure[i]=1 }
  const days: {a:number;b:number}[]=[]
  for(let i=0;i<w.length;i++) {
    for(const form of calendarForms) if(matches(i,form)) mark(i,i+form.length)
    const form=weekdayForms.find(form=>matches(i,form))
    if(form) days.push({a:i,b:i+form.length})
  }
  for(const first of days) for(const next of days) {
    const join=w.slice(first.b,next.a)
    if(next.a<first.b || join.length>1) continue
    if(join.length && ![...vietnamese.and,...(vietnamese.syntax.rangeJoin??[])].some(term=>fold(term)===join[0].folded)) continue
    mark(first.a,next.b)
    if(vietnamese.syntax.rangeStart?.some(term=>fold(term)===w[first.a-1]?.folded)) mark(first.a-1,first.a)
  }
}
