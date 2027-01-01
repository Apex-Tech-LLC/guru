import * as en from 'chrono-node/en'
import type { Person } from '../types'
import { addDays, isoDate } from './dates'
import { firstName } from './names'

type Busy = { start: Date; end: Date; kind?: string }
type Span = { a: number; b: number; remove: boolean }
type Parsed = ReturnType<typeof en.parse>[number]
export interface SentenceInput {
  now: Date; people: Pick<Person, 'id' | 'name'>[]; dayFirst: boolean
  waking: [number, number]; workHours: [number, number]; workdays?: number[]
  busy?: Busy[]; windows?: Busy[]
}
export interface Sentence {
  title: string; attendeeIds: string[]; start: Date; minutes: number; place: string
  said: { title: boolean; people: boolean; day: boolean; time: boolean; minutes: boolean; place: boolean }
  ambiguous: { name: string; ids: string[] }[]; unknown: string[]; suggested: boolean; repeats: boolean
}
const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/[đĐ]/g, 'd').toLowerCase().replace(/\.$/, '')
const calendarWord = /^(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?|mon(?:day)?|tue(?:sday)?|wed(?:nesday)?|thu(?:rsday)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)\.?$/i
const notName = /^(?:the|my|a|an|our|his|her|their|your|its)$/i
const honorific = /^(?:dr|mr|mrs|ms|prof)\.?$/i
const tokens = (text: string) => [...text.matchAll(/[\p{L}\p{M}]+(?:['’\-][\p{L}\p{M}]+)*\.?/gu)]
const occupied = (spans: Span[], a: number, b: number) => spans.some(s => a < s.b && b > s.a)
const mask = (text: string, spans: Span[]) => text.split('').map((c,i) => occupied(spans,i,i+1) ? ' ' : c).join('')
const atHour = (day: Date, hour: number) => new Date(day.getFullYear(),day.getMonth(),day.getDate(),Math.floor(hour),Math.round(hour%1*60))
const endAt = (d: Date, minutes: number) => new Date(d.getFullYear(),d.getMonth(),d.getDate(),d.getHours(),d.getMinutes()+minutes)
const free = (at: Date, minutes: number, busy: Busy[]) => !busy.some(b => b.start < endAt(at,minutes) && b.end > at)
function personCalendarWord(text: string, a: number, b: number): boolean {
  const before = text.slice(0,a), after = text.slice(b)
  return !/\d\s*$/.test(before) && !/^\s*\d/.test(after)
    && (before.trim() === '' || /\b(?:with|and|call|meet)\s*$/i.test(before))
}
function temporalStart(text: string, a: number): number {
  const prefix = text.slice(0,a).match(/\b(?:on|at|in|by|for|every)(?:\s+the)?\s+$/i)
  return prefix ? a-prefix[0].length : a
}

/** Normalisation keeps original offsets, so only understood spans leave the title. */
function normalise(text: string, hidden: Span[], now: Date) {
  let value = mask(text,hidden)
  const offsets = Array.from({length:text.length},(_,i) => ({a:i,b:i+1}))
  const changes: { a: number; b: number; value: string }[] = []
  const replace = (pattern: RegExp, make: (m: RegExpMatchArray) => string) => {
    for (const m of value.matchAll(pattern)) changes.push({a:m.index!,b:m.index!+m[0].length,value:make(m)})
  }
  replace(/\b(\d{1,2})h(\d{2})?\b/gi,m => `${m[1]}:${m[2] ?? '00'}`)
  replace(/\b(tonight|evening)\s+(\d{1,2})(?::(\d{2}))?\b/gi,m => `${m[1]} at ${m[2]}:${m[3] ?? '00'}`)
  replace(/\b(mon|tue|wed|thu|fri|sat|sun)\s+(\d{1,2})(?![\d:])\b/gi,m => `${m[1]} at ${m[2]}`)
  replace(/\bhalf\s+past\s+(\d{1,2})\b/gi,m => `${m[1]}:30`)
  replace(/\bquarter\s+past\s+(\d{1,2})\b/gi,m => `${m[1]}:15`)
  replace(/\bquarter\s+to\s+(\d{1,2})\b/gi,m => `${(Number(m[1])+23)%24}:45`)
  replace(/(?<![\d:./-])([0-2]?\d)\s*-\s*([0-2]?\d)(?![\d:./-]|\s*(?:am|pm)\b)/gi,m => `${m[1]}:00-${m[2]}:00`)
  replace(/\b(\d{1,2})\.(\d{1,2})\.(?=\s|$)/g,m => {
    let day = new Date(now.getFullYear(),Number(m[2])-1,Number(m[1]),23,59)
    if (day < now) day.setFullYear(day.getFullYear()+1)
    return isoDate(day)
  })
  replace(/\bon\s+(?:the\s+)?(\d{1,2})(?:st|nd|rd|th)\b/gi,m => {
    const day = new Date(now.getFullYear(),now.getMonth(),Number(m[1]),23,59)
    if (day < now) day.setMonth(day.getMonth()+1)
    return isoDate(day)
  })
  const kept: typeof changes = []
  for (const change of changes.sort((a,b) => a.a-b.a || b.b-a.b)) if (!kept.some(c => change.a < c.b && change.b > c.a)) kept.push(change)
  for (const {a,b,value:replacement} of kept.reverse()) {
    offsets.splice(a,b-a,...Array.from({length:replacement.length},() => ({a,b})))
    value = value.slice(0,a)+replacement+value.slice(b)
  }
  return {value, range:(r: Parsed) => ({a:offsets[r.index].a,b:offsets[r.index+r.text.length-1].b})}
}

function lengthOf(text: string, spans: Span[]) {
  const pattern = /\b(?:for\s+)?(?:(an?\s+hour\s+and\s+a\s+half)|(half\s+an?\s+hour)|(an?\s+hour)|(\d+(?:\.\d+)?)\s*(hours?|hrs?|h)(?:\s*(\d+)\s*(?:minutes?|mins?|m))?|(\d+)\s*(?:minutes?|mins?))\b/gi
  for (const m of text.matchAll(pattern)) {
    const a=m.index!, b=a+m[0].length
    if (occupied(spans,a,b) || /\bin\s+$/i.test(text.slice(0,a))) continue
    if (m[5]?.toLowerCase()==='h' && Number(m[4])>4 && !/^for\b/i.test(m[0])) continue
    const minutes=m[1]?90:m[2]?30:m[3]?60:m[4]?Number(m[4])*60+Number(m[6]??0):Number(m[7])
    if (minutes>0) { spans.push({a,b,remove:true}); return minutes }
  }
  return null
}

function readPeople(text: string, spans: Span[], people: SentenceInput['people']) {
  const words=tokens(mask(text,spans)), attendeeIds:string[]=[], unknown:string[]=[], ambiguous:Sentence['ambiguous']=[]
  let previous: { b: number; withClause: boolean }={b:-1,withClause:false}
  for (let i=0;i<words.length;i++) {
    const a=words[i].index!, word=words[i][0]
    if (notName.test(word)) continue
    const before=mask(text,spans).slice(0,a)
    const connected:boolean=previous.b>=0 && /^\s*(?:,|and)\s*$/i.test(text.slice(previous.b,a))
    const withClause:boolean=/\bwith\s+$/i.test(before) || !!(connected && previous.withClause)
    const prompted=withClause || !!connected || /\b(?:call|meet|visit|ask|email|text)\s+$/i.test(before)
    if (calendarWord.test(word) && !personCalendarWord(text,a,a+word.length)) continue
    let found: typeof people=[], last=i
    for (let j=Math.min(i+5,words.length-1);j>=i;j--) {
      const b=words[j].index!+words[j][0].length
      if (occupied(spans,a,b) || !/^[\p{L}\p{M}\s.'’\-]+$/u.test(text.slice(a,b))) continue
      const name=fold(text.slice(a,b))
      found=people.filter(p => fold(p.name)===name || j===i && fold(firstName(p.name))===name)
      if(found.length) {last=j;break}
    }
    if (!found.length && prompted && /^\p{Lu}/u.test(word)) {
      for(let j=i+1;j<words.length;j++) {
        const b=words[j].index!+words[j][0].length, gap=text.slice(words[j-1].index!+words[j-1][0].length,words[j].index!)
        if(occupied(spans,a,b) || !/^\s+$/.test(gap) || !/^\p{Lu}/u.test(words[j][0]) || calendarWord.test(words[j][0]) || notName.test(words[j][0])) break
        last=j
      }
      if(honorific.test(word) && last===i) continue
      const b=words[last].index!+words[last][0].length
      unknown.push(text.slice(a,b));spans.push({a,b,remove:false});previous={b,withClause};i=last
    } else if(found.length) {
      const b=words[last].index!+words[last][0].length
      if(found.length>1) ambiguous.push({name:text.slice(a,b),ids:found.map(p=>p.id)})
      else attendeeIds.push(found[0].id)
      spans.push({a,b,remove:found.length===1 && withClause});previous={b,withClause};i=last
    }
  }
  return {attendeeIds:[...new Set(attendeeIds)],unknown:[...new Set(unknown)],ambiguous}
}

function placeOf(text: string, spans: Span[]): string {
  const left=mask(text,spans)
  for(const m of left.matchAll(/\b(?:at|in)\s+/gi)) {
    const a=m.index!, content=a+m[0].length
    const next=spans.filter(s=>s.a>=content).sort((x,y)=>x.a-y.a)[0]?.a ?? text.length
    const remaining=text.slice(content,next), stop=remaining.search(/\b(?:with|on|for|about|next)\b/i)
    const place=remaining.slice(0,stop<0?remaining.length:stop).replace(/[\s,;]+$/g,'').trim()
    if(!place) continue
    spans.push({a,b:content+remaining.indexOf(place)+place.length,remove:true})
    return place
  }
  return ''
}

function tidy(text: string, spans: Span[]): string {
  let title=mask(text,spans.filter(s=>s.remove)).replace(/\s+/g,' ').replace(/\s*,\s*/g,', ').replace(/(?:,\s*){2,}/g,', ')
  const join='(?:on|at|in|by|for|with|and|every)'
  title=title.replace(/\bwith\s+and\b/gi,'with').replace(/\bwith\s+(?=about\b|for\b|to\b)/gi,'').replace(new RegExp(`\\b${join}\\s*(?=,)`,'gi'),'')
  for(let i=0;i<3;i++) title=title.replace(new RegExp(`^(?:[\\s,;]+|${join}\\b\\s*)|(?:[\\s,;]+|\\s+\\b${join})$`,'gi'),'').trim()
  return title.replace(/\s+,/g,',').replace(/\s+/g,' ').trim()
}

const insideHours = (hour: number, hours: [number,number]) => hours[1]>hours[0] ? hour>=hours[0]&&hour<hours[1] : hour>=hours[0]||hour<hours[1]
const hoursSpan = (day: Date, hours: [number,number]) => ({start:atHour(day,hours[0]),end:atHour(day,hours[1]+(hours[1]<hours[0]?24:0))})
function chooseHour(day: Date, minutes: number, input: SentenceInput, fixed: boolean, part: [number,number] | null, past: boolean): Date {
  const {now,workHours,waking}=input
  const slotsFor=(d:Date)=>{
    const awake=hoursSpan(d,waking)
    const clip=(slot:Busy,rank:number)=>({start:new Date(Math.max(+slot.start,+awake.start)),end:new Date(Math.min(+slot.end,+awake.end)),rank})
    const partSpan=part?hoursSpan(d,part):awake
    const bounds={start:new Date(Math.max(+awake.start,+partSpan.start)),end:new Date(Math.min(+awake.end,+partSpan.end))}
    const within=(slot:Busy,rank:number)=>clip({start:new Date(Math.max(+slot.start,+bounds.start)),end:new Date(Math.min(+slot.end,+bounds.end))},rank)
    const windows=(input.windows??[]).filter(w=>w.kind!=='careful').map(w=>within(w,w.kind==='best'?0:1))
    const work=[-1,0,1].map(offset=>within(hoursSpan(addDays(d,offset),workHours),2))
    return [...windows,...work,{...bounds,rank:3}]
  }
  const pick=(days:Date[])=>{
    const slots=days.flatMap(slotsFor).sort((a,b)=>a.rank-b.rank||+a.start-+b.start)
    for(const slot of slots) {
      const at=new Date(past?+slot.start:Math.max(+slot.start,+now));at.setSeconds(0,0)
      if(!past&&at<=now) at.setMinutes(at.getMinutes()+1)
      at.setMinutes(Math.ceil(at.getMinutes()/5)*5)
      for(;endAt(at,minutes)<=slot.end;at.setMinutes(at.getMinutes()+5)) if(free(at,minutes,input.busy??[])) return new Date(at)
    }
    return null
  }
  const result=pick(fixed?[day]:[addDays(now,-1),now,addDays(now,1)])
  if(result) return result
  // Continue through future days when the requested span is full.
  for(let offset=1;offset<=366;offset++) {const next=pick([addDays(day,offset)]);if(next) return next}
  return atHour(addDays(day,367),waking[0])
}

export function readSentence(text: string, input: SentenceInput): Sentence {
  const {now,waking,workHours}=input, spans:Span[]=[]
  for(const m of text.matchAll(/"[^"]*"|(?<![\p{L}\p{N}])'[^']*'(?![\p{L}\p{N}])/gu)) spans.push({a:m.index!,b:m.index!+m[0].length,remove:false})
  const length=lengthOf(text,spans)
  const hidden=[...spans]
  for(const m of tokens(mask(text,spans))) {
    const a=m.index!, name=m[0], known=input.people.some(p=>fold(p.name)===fold(name)||fold(firstName(p.name))===fold(name))
    const prompted=/\b(?:with|and|call|meet)\s*$/i.test(text.slice(0,a))&&/^\p{Lu}/u.test(name)
    if(calendarWord.test(name)&&personCalendarWord(text,a,a+name.length)&&(known||prompted)) hidden.push({a,b:a+name.length,remove:false})
  }
  // An address's number is not an hour; the place itself is read after temporal spans.
  for(const m of mask(text,spans).matchAll(/\b(?:at|in)\s+\d+\s+[\p{L}\p{M}][\p{L}\p{M}\s.'’\-]*\b(?:street|st|road|rd|avenue|ave|lane|ln|drive|dr)\b/giu)) hidden.push({a:m.index!,b:m.index!+m[0].length,remove:false})
  const normal=normalise(text,hidden,now), parser=input.dayFirst?en.GB:en
  const past=/\b(?:yesterday|last\s+(?:week|month|year|mon\w*|tue\w*|wed\w*|thu\w*|fri\w*|sat\w*|sun\w*))\b/i.test(normal.value)
  const results=parser.parse(normal.value,now,{forwardDate:!past}).filter(r=>{
    const range=normal.range(r), monthOnly=r.start.isCertain('month')&&!r.start.isCertain('day')&&!r.start.isCertain('weekday')
    if(monthOnly && !/\b(?:in|next|this|last)\s*$/i.test(text.slice(0,range.a))) return false
    return !hidden.some(s=>range.a<s.b&&range.b>s.a)
  })
  for(const r of results) {const {a,b}=normal.range(r);spans.push({a:temporalStart(text,a),b,remove:true})}
  const partMatch=mask(text,hidden).match(/\b(?:(?:in\s+the|this|tomorrow|yesterday)\s+)?(morning|afternoon|evening|tonight)\b/i)
  const part: [number,number] | null=partMatch ? /morning/i.test(partMatch[1])?[0,12]:/afternoon/i.test(partMatch[1])?[12,17]:[17,waking[1]] : null
  if(partMatch) spans.push({a:temporalStart(text,partMatch.index!),b:partMatch.index!+partMatch[0].length,remove:true})
  const repeats=/\bevery\s+(?:mon|tue|wed|thu|fri|sat|sun)/i.test(mask(text,hidden))
  const date=results.find(r=>r.start.isCertain('weekday')) ?? results.find(r=>r.start.isCertain('day'))
  const clock=results.find(r=>r.start.isCertain('hour'))
  const month=results.find(r=>r.start.isCertain('month')&&!r.start.isCertain('day'))
  const daySaid=!!date || !!partMatch&&/\b(?:this|today|tomorrow|yesterday)\b/i.test(partMatch[0])
  let day=date?.start.date() ?? now
  if(!date && month) {
    const selected=month.start.date(), workdays=input.workdays?.length?input.workdays:[1,2,3,4,5]
    const firstWorking=(year:number)=>{
      let first=new Date(year,selected.getMonth(),1)
      while(!workdays.includes(first.getDay())) first=addDays(first,1)
      return first
    }
    day=firstWorking(selected.getFullYear())
    if(isoDate(day)<isoDate(now)) day=firstWorking(day.getFullYear()+1)
  }
  const weekday=date?.start.isCertain('weekday')&&!/\bnext\b/i.test(date.text)&&!past?date.start.get('weekday'):null
  if(weekday!==null&&weekday!==undefined) day=addDays(now,(weekday-now.getDay()+7)%7)
  let minutes=length??30, start:Date
  if(clock) {
    let hour=clock.start.get('hour')!, minute=clock.start.get('minute')??0
    if(!clock.start.isCertain('meridiem') && hour>0 && hour<12 && !/\b(?:noon|midnight|0\d:\d\d)\b/i.test(clock.text)) {
      const pm=!!part&&part[0]>=12 || /\b(?:dinner|drinks)\b/i.test(text)
      const choices=[hour,hour+12].filter(h=>insideHours(h+minute/60,waking))
      const rangeToNoon=!!clock.end&&/\bnoon\b/i.test(clock.text)
      hour=pm?hour+12:!daySaid&&!month&&!rangeToNoon?(choices.find(h=>atHour(now,h+minute/60)>now)??choices[0]??hour):choices.find(h=>insideHours(h+minute/60,workHours))??choices[0]??hour
    }
    start=new Date(day.getFullYear(),day.getMonth(),day.getDate(),hour,minute)
    if(start<now && !past && !daySaid && !month) start=addDays(start,1)
    if(start<now && weekday!==null&&weekday!==undefined) start=addDays(start,7)
    if(clock.end?.isCertain('hour') && length===null) {
      let endHour=clock.end.get('hour')!, endMinute=clock.end.get('minute')??0
      if(!clock.end.isCertain('meridiem')&&endHour<12&&hour>=12) endHour+=12
      minutes=(endHour*60+endMinute-hour*60-minute+1440)%1440||30
    }
  } else start=chooseHour(day,minutes,input,daySaid||!!month,part,past)
  const people=readPeople(text,spans,input.people), place=placeOf(text,spans), title=tidy(text,spans)
  return {title,...people,start,minutes,place,said:{title:!!title,people:!!people.attendeeIds.length,day:daySaid,time:!!clock,minutes:length!==null||!!clock?.end?.isCertain('hour'),place:!!place},suggested:!clock,repeats}
}
