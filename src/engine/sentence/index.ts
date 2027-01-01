import { addDays, isoDate } from '../dates'
import { english, languages, dictionary, fold, parts, weekdays, meals, is, suffixDays } from './words'
import { key, lookup, match, overlaps, piece, rest, select, words, type Piece, type Word, type Kind } from './pieces'
import { readNames, readPlaces, protectedNames, type Person } from './names'
import { readDays, meetingDay, weekdayDate, type Day } from './when'
import { chooseHour, clocks, frameOf, inZone, lengths, partFrame, rangeMinutes, resolveClock, zone, type Busy, type Clock } from './hour'
export interface SentenceInput {
  now: Date; people: Person[]; dayFirst: boolean; waking: [number,number]; workHours: [number,number]
  workdays?: number[]; weekStart?: number; busy?: Busy[]; windows?: Busy[]
}
export interface Sentence {
  title: string; attendeeIds: string[]; start: Date; minutes: number; place: string
  said: {title:boolean;people:boolean;day:boolean;time:boolean;minutes:boolean;place:boolean}
  ambiguous: {name:string;ids:string[]}[]; unknown: string[]; suggested:boolean; repeats:boolean
}
export interface When {
  span: 'day'|'weekend'|'week'|'month'|'year'|null
  from: string|null; to: string|null; start:Date|null; minutes:number|null
  part: 'morning'|'midday'|'afternoon'|'evening'|null; repeats:boolean; rest:string
}
const repeatWords=dictionary('repeats')
const datePrefixes=new Set(['today','tomorrow','yesterday','this','tonight',...Object.keys(suffixDays)])
function language(w:Word[],names:Piece[]) {
  const known=(i:number)=>names.some(p=>i>=p.a&&i<p.b)
  for(const table of languages) {
    if(w.some((t,i)=>!known(i) && table.excludes.includes(t.key))) continue
    const native=w.some((t,i)=>!known(i) && (
      table.markers.some(m=>fold(m)===t.key && fold(t.text)!==t.text.toLowerCase()) ||
      Object.keys(table.relative).some(p=>p.includes(' ') && match(w,i,p)) ||
      table.syntax.clockUnits.some(unit=>unit!=='h' && fold(unit)===t.key && /^\d+$/.test(key(w,i-1))) ||
      Object.keys(table.weekdays).some(p=>p.includes(' ') && match(w,i,p)) ||
      lookup(w,i,table.parts) && table.suffixDays[key(w,lookup(w,i,table.parts)!.end)]!==undefined ||
      names.some(p=>p.a===i && !p.keep && table.with.map(fold).includes(t.key))
    ))
    if(native) return table
  }
  return english
}
function readParts(w:Word[],day:Piece<Day>|undefined,time:Piece<Clock>|undefined):Piece<When['part']>[] {
  const result:Piece<When['part']>[]=[]
  for(let i=0;i<w.length;i++) {
    const found=lookup(w,i,parts)
    if(!found || Object.keys(meals).some(m=>match(w,i-m.split(' ').length+1,m)===found.end)) continue
    const k=key(w,i),prev=key(w,i-1),next=key(w,found.end)
    const contextual=k==='tonight'||datePrefixes.has(prev)||day?.b===i||day?.a===found.end && is(k,'partBeforeDay')||suffixDays[next]!==undefined||time?.b===i||['in','at'].includes(prev)||i>=2 && match(w,i-2,'in the')===i
    if(!contextual) continue
    const a=i>=2 && match(w,i-2,'in the')===i?i-2:['at','this'].includes(prev)?i-1:i
    result.push(piece('part',a,found.end,found.value,85))
  }
  return result
}
function parse(text:string,input:SentenceInput,ask=false) {
  const w=words(text), places=readPlaces(w), allPlaces=places, place=places[0]
  const names=readNames(w,input.people)
  const guards=[...protectedNames(names,allPlaces),...allPlaces]
  const locale=language(w,names.pieces)
  const dayCandidates=readDays(w,input,guards,locale.dayFirst,ask)
  let repeats=false
  const repeatsPieces:Piece[]=[]
  for(let i=0;i<w.length;i++) {
    if(guards.some(p=>i>=p.a&&i<p.b)) continue
    const k=key(w,i), repeat=lookup(w,i,repeatWords)
    if(repeat) {
      repeats=true
      repeatsPieces.push(piece('repeat',i,repeat.end,repeat.value,90,i===0&&['daily','weekly'].includes(k)))
      if(repeat.value==='weekday') {
        let d=input.now
        const workdays=input.workdays?.length?input.workdays:[1,2,3,4,5]
        while(!workdays.includes(d.getDay())) d=addDays(d,1)
        dayCandidates.push(piece('day',repeat.end,repeat.end,{from:d,to:d,span:'day',certain:false,weekdays:workdays},85))
      }
    }
    const wd=lookup(w,i,weekdays)
    const plural=k.endsWith('s')&&weekdays[k.slice(0,-1)]!==undefined
    const prior=is(key(w,i-1),'every')
    if(plural || wd&&prior) {
      repeats=true
      if(prior) repeatsPieces.push(piece('repeat',i-1,i,'weekday',90))
      let end=wd?.end??i+1, values=[wd?.value??weekdays[k.slice(0,-1)]]
      while([...dictionary('and'),','].includes(key(w,end))) {
        const next=lookup(w,end+1,weekdays)
        if(!next) break
        values.push(next.value);end=next.end
      }
      if(end>(wd?.end??i+1)) {
        const dates=values.map(n=>weekdayDate(input.now,n)).sort((a,b)=>+a-+b),d=dates[0]
        dayCandidates.push(piece('day',i,end,{from:d,to:d,span:'day',certain:true,weekday:d.getDay(),weekdays:values},100))
      }
    }
    if(is(k,'every')) repeats=true
  }
  const day=select(dayCandidates)[0] as Piece<Day>|undefined
  if(day && ask) day.keep=false
  const durations=lengths(w,locale.clockH,day,guards)
  const duration=select(durations,day?[day]:[])[0] as Piece<number>|undefined
  const temporalGuards=[...guards,...(day?[day]:[]),...(duration?[duration]:[])]
  const time=select(clocks(w,input,day,temporalGuards,names.reserved,locale.clockH))[0] as Piece<Clock>|undefined
  const part=select(readParts(w,day,time),guards)[0] as Piece<When['part']>|undefined
  let dayValue=day?.value
  if(!dayValue && (part && key(w,part.a)==='this'||time?.value.absolute)) {
    const from=time?.value.absolute??input.now
    dayValue={from,to:from,span:'day',certain:true}
  }
  if(part && key(w,part.a)==='tonight' && !dayValue) dayValue={from:input.now,to:input.now,span:'day',certain:true}
  const fixed=!!dayValue
  const chosen=dayValue?meetingDay(dayValue,input):input.now
  const frame=frameOf(w,input)
  if(part) frame.hint=part.value==='morning'?0:part.value==='midday'?null:12
  const timeZone=zone(w,time)
  const wall=time?resolveClock(time.value,chosen,input,fixed,frame.hint):null
  const minutes=duration?.value??(time&&wall?rangeMinutes(time.value,wall):null)
  let start=wall && timeZone?inZone(wall,timeZone.value):wall
  if(time && dayValue?.weekdays) {
    const upcoming=dayValue.weekdays.map(wd=>{
      let s=resolveClock(time.value,weekdayDate(input.now,wd),input,true,frame.hint)
      if(timeZone) s=inZone(s,timeZone.value)
      if(s<input.now) s=addDays(s,7)
      return s
    }).sort((a,b)=>+a-+b)
    start=upcoming[0]
    dayValue={...dayValue,from:start,to:start}
  }
  if(start && dayValue?.weekday!==undefined && !dayValue.past && start<input.now) start=addDays(start,7)
  if(start && !fixed && timeZone && start<input.now) start=addDays(start,1)
  const selected:Piece[]=[]
  for(const p of [day,duration,time,part,timeZone,...repeatsPieces]) if(p && !selected.some(q=>overlaps(p,q))) selected.push(p)
  // People remain visible unless introduced by 'with'; a place owns all of its own words.
  const peoplePieces=names.pieces.filter(p=>!allPlaces.some(q=>overlaps(p,q)))
  const peopleIds=peoplePieces.flatMap(p=>p.value as string[])
  if(!ask) selected.push(...peoplePieces,...(place?[place]:[]))
  const title=rest(text,w,selected,!ask,!ask)
  const repeatingPart=repeatsPieces.find(p=>['morning','midday','afternoon','evening'].includes(p.value as string))?.value as When['part']|undefined
  return {w,selected,title,dayValue,start,minutes,part:part?.value??repeatingPart??null,repeats,chosen,frame:part?partFrame(part.value!,input):frame.frame,
    attendeeIds:names.attendeeIds.filter(id=>peopleIds.includes(id)),ambiguous:names.ambiguous,unknown:names.unknown,place:place?.value??'',time:!!time}
}
export function readSentence(text:string,input:SentenceInput):Sentence {
  const p=parse(text,input),minutes=p.minutes??30
  const start=p.start??chooseHour(p.chosen,minutes,input,!!p.dayValue,p.frame,!!p.dayValue?.past)
  return {title:p.title,attendeeIds:p.attendeeIds,start,minutes,place:p.place,ambiguous:p.ambiguous,unknown:p.unknown,repeats:p.repeats,
    suggested:!p.time,said:{title:!!p.title,people:!!p.attendeeIds.length,day:!!p.dayValue?.certain,time:p.time,minutes:p.minutes!==null,place:!!p.place}}
}
export function readWhen(text:string,input:SentenceInput):When {
  const p=parse(text,input,true),day=p.dayValue
  return {span:day?.span??null,from:day?isoDate(day.from):null,to:day?isoDate(day.to):null,start:p.start,minutes:p.minutes,part:p.part,repeats:p.repeats,rest:p.title}
}
export function wordOwners(text:string,input:SentenceInput,ask=false):{text:string;from:number;to:number;owner:Kind;kept:boolean}[] {
  const p=parse(text,input,ask)
  return p.w.map((w,i)=>{
    const owner=p.selected.find(s=>i>=s.a&&i<s.b)
    return {text:w.text,from:w.a,to:w.b,owner:owner?.kind??'title',kept:!owner||!!owner.keep}
  })
}
