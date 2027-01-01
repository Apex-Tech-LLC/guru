import { fold, numbers, terms } from './words'
export interface Word { text: string; key: string; a: number; b: number; opaque: boolean }
export type Kind = 'day'|'time'|'minutes'|'part'|'repeat'|'zone'|'person'|'place'|'join'|'title'
export interface Piece<T = unknown> { a: number; b: number; kind: Kind; value: T; confidence: number; keep?: boolean }
export function words(text: string): Word[] {
  const result: Word[] = []
  const pattern = /https?:\/\/[^\s]+|(?<!\d)[A-Za-z]\d+\b|"[^"]*"|“[^”]*”|'[^'\n]*'(?![\p{L}\p{N}])|(?:[tT][2-7]\b|[\p{L}\p{M}]+)(?:['’][\p{L}\p{M}]+)*|\d+|[^\s]/gu
  for (const m of text.matchAll(pattern)) {
    const s = m[0], a = m.index!
    // An apostrophe inside a possessive is part of the word above.
    result.push({text:s,key:fold(s),a,b:a+s.length,opaque:/^(?:https?:|["“'])/.test(s)})
  }
  return result
}
export const key = (w: Word[], i: number): string => w[i]?.opaque ? '' : w[i]?.key ?? ''
const phrases = new Map<string,string[]>()
export function match(w: Word[], i: number, phrase: string): number {
  let keys=phrases.get(phrase)
  if(!keys) {keys=words(phrase).map(w=>w.key);phrases.set(phrase,keys)}
  return keys.every((k,n) => key(w,i+n) === k) ? i+keys.length : 0
}
export function lookup<T>(w: Word[], i: number, table: Record<string,T>): {end:number;value:T} | null {
  let found: {end:number;value:T} | null = null
  for (const [phrase,value] of Object.entries(table)) { const end=match(w,i,phrase); if(end && (!found || end>found.end)) found={end,value} }
  return found
}
export const phrase = (w:Word[],i:number,name:Parameters<typeof terms>[0]):number => Math.max(0,...terms(name).map(p=>match(w,i,p)))
export const num = (w: Word[], i: number): number | null => /^\d+$/.test(key(w,i)) ? Number(key(w,i)) : numbers[key(w,i)] ?? null
export const overlaps = (a: Pick<Piece,'a'|'b'>, b: Pick<Piece,'a'|'b'>): boolean => a.a < b.b && a.b > b.a
export function select(pieces: Piece[], guards: Piece[] = []): Piece[] {
  const used: Piece[] = []
  for (const p of pieces.sort((a,b) => b.confidence-a.confidence || (b.b-b.a)-(a.b-a.a) || a.a-b.a)) {
    if (used.some(q => q.kind===p.kind || overlaps(p,q)) || guards.some(q => overlaps(p,q))) continue
    used.push(p)
  }
  return used
}
export function prefix(w: Word[], a: number, choices = [...terms('dateMarkers'),...terms('clockMarkers')]): number {
  if(choices.map(fold).includes(key(w,a-1))) return a-1
  if(key(w,a-1)==='the' && choices.includes(key(w,a-2))) return a-2
  return a
}
export const piece = <T>(kind: Kind,a: number,b: number,value: T,confidence: number,keep=false): Piece<T> => ({kind,a,b,value,confidence,keep})
export function rest(text: string, w: Word[], pieces: Piece[], capitalise = false, cleanJoins = true): string {
  const removed = new Set<number>()
  for(const p of pieces) if(!p.keep) for(let i=p.a;i<p.b;i++) removed.add(i)
  const joins = new Set(['and','&','with','w','và','với',',',';'])
  // Only clean joins at a cut, preserving punctuation and spacing inside untouched runs.
  for(let i=0;cleanJoins && removed.size>0 && i<w.length;i++) if(!pieces.some(p=>p.keep && i>=p.a&&i<p.b) && !removed.has(i) && joins.has(key(w,i)) && (i===0 || i===w.length-1 || removed.has(i-1) || removed.has(i+1))) {
    if(key(w,i)===',' && i>0 && !removed.has(i-1) && w.some((_,j)=>j>i && !removed.has(j) && key(w,j)!==',')) continue
    removed.add(i);pieces.push(piece('join',i,i+1,null,1))
  }
  const runs: string[] = []
  let i=0
  while(i<w.length) {
    if(removed.has(i)) {i++;continue}
    const first=i
    while(i+1<w.length && !removed.has(i+1)) i++
    runs.push(text.slice(w[first].a,w[i].b));i++
  }
  let value = runs.join(' ').trim()
  if(capitalise && removed.has(0) && /^\p{Lu}/u.test(text) && /^\p{Ll}/u.test(value)) value=value[0].toUpperCase()+value.slice(1)
  return value
}
