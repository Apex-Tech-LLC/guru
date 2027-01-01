import { addDays, hhmm, isoDate, zoneOffsetForLocal } from '../dates'
import { dictionary, halves, meals, units, parts, is, terms } from './words'
import { key, lookup, match, num, phrase, overlaps, piece, prefix, type Piece, type Word } from './pieces'
import type { Day } from './when'
export type Busy = { start: Date; end: Date; kind?: string }
export interface HourInput { now: Date; waking: [number,number]; workHours: [number,number]; busy?: Busy[]; windows?: Busy[] }
export interface Clock { hour: number; minute: number; meridiem?: number; exact?: boolean; end?: Clock; absolute?: Date }
export const atHour = (day: Date, hour: number) => new Date(day.getFullYear(),day.getMonth(),day.getDate(),Math.floor(hour),Math.round(hour%1*60))
const endAt = (d:Date,minutes:number)=>new Date(+d+minutes*60000)
export const inside = (hour:number,hours:[number,number]) => hours[1]>hours[0] ? hour>=hours[0]&&hour<hours[1] : hour>=hours[0]||hour<hours[1]
function quantity(w:Word[],i:number) {
  let n=num(w,i),end=i+1
  if(n===null) return null
  if(key(w,end)==='.' && /^\d+$/.test(key(w,end+1))) {n+=Number('0.'+key(w,end+1));end+=2}
  if(n===0.5 && ['a','an'].includes(key(w,end))) end++
  return {n,end}
}
export function lengths(w: Word[], clockH:boolean, day:Piece<Day>|undefined, guards:Piece[]): Piece<number>[] {
  const out:Piece<number>[]=[]
  for(let i=0;i<w.length;i++) {
    const q=quantity(w,i)
    if(!q) continue
    let {n,end}=q, unit=key(w,end),hyphen=unit==='-'
    if(hyphen) unit=key(w,++end)
    const factor=units[unit]
    if(!factor || factor>=1440 || is(key(w,i-1),'delayBefore') || is(key(w,i-1),'rangeEnd') || is(key(w,end+1),'delayAfter')) continue
    if(unit==='m' && ![5,10,15,20,25,30,40,45,50,60,75,90,120].includes(n)) continue
    if(unit==='h' && (clockH || n>4 || is(key(w,i-1),'clockMarkers') || day?.b===i && !w.some((_,j)=>j!==i && is(key(w,j-1),'clockMarkers') && num(w,j)!==null))) continue
    if(is(unit,'clockUnits') && unit!=='h') continue
    end++;let minutes=n*factor
    const next=quantity(w,end)
    if(factor===60 && next && units[key(w,next.end)]===1) {minutes+=next.n;end=next.end+1}
    else if(factor===60 && num(w,end)!==null && w[end-1].b===w[end].a) {minutes+=num(w,end)!;end++}
    if(match(w,end,'and a half')) {minutes+=30;end+=3}
    const a=key(w,i-1)==='for'?i-1:i
    out.push(piece('minutes',a,end,minutes,hyphen?99:85))
  }
  return out.filter(p=>!guards.some(g=>overlaps(g,p)))
}
function clock(w:Word[],i:number): {end:number;value:Clock;explicit:boolean}|null {
  const k=key(w,i)
  if(k==='noon'||k==='midnight') return {end:i+1,value:{hour:k==='noon'?12:0,minute:0,exact:true},explicit:true}
  const n=num(w,i)
  if(n===null || !/^\d+$/.test(k) || n>2359 || k.length===4 && !k.startsWith('0')) return null
  let hour=n,minute=0,end=i+1,explicit=false,exact=false
  if([':', '.', 'h'].includes(key(w,end)) && num(w,end+1)!==null && /^\d{1,2}$/.test(key(w,end+1)) && (key(w,end)!=='h'||w[end].b===w[end+1].a)) {
    minute=num(w,end+1)!;end+=2;explicit=true;exact=k.startsWith('0')||n>12
  } else if(is(key(w,end),'clockUnits')) {end++;explicit=true;exact=n>12}
  else if(k.length>=3) {hour=Math.floor(n/100);minute=n%100;exact=hour>12||k.startsWith('0')}
  if(hour>23||minute>59 || key(w,i+1)===':' && key(w,i+2).length!==2) return null
  if(is(key(w,end),'halfSuffix')) {minute=30;end++}
  let meridiem:number|undefined
  if(['am','pm'].includes(key(w,end))) {meridiem=key(w,end)==='pm'?12:0;end++;explicit=true}
  else if(['a','p'].includes(key(w,end)) && key(w,end+1)==='.' && key(w,end+2)==='m') {meridiem=key(w,end)==='p'?12:0;end+=3;if(key(w,end)==='.') end++;explicit=true}
  if(meridiem!==undefined && hour>12) return null
  if(key(w,end)==="o'clock") {end++;explicit=true}
  if(hour===0||hour>12) exact=true
  return {end,value:{hour,minute,meridiem,exact},explicit}
}
export function clocks(w:Word[], input:HourInput, day:Piece<Day>|undefined, guards:Piece[], names:Piece[], clockH:boolean): Piece<Clock>[] {
  const out:Piece<Clock>[]=[]
  const blocked=(a:number,b:number)=>guards.some(g=>overlaps(g,{a,b}))
  const counts=dictionary('counts')
  for(let i=0;i<w.length;i++) {
    if(w[i].opaque) continue
    const k=key(w,i)
    const minuteNow=new Date(input.now);minuteNow.setSeconds(0,0)
    if(k==='now') out.push(piece('time',i,i+1,{hour:input.now.getHours(),minute:input.now.getMinutes(),absolute:minuteNow},110))
    const q=quantity(w,is(k,'delayBefore')?i+1:i)
    if(q && (is(k,'delayBefore')||is(key(w,q.end+1),'delayAfter')) && [1,60].includes(units[key(w,q.end)])) {
      const absolute=endAt(minuteNow,q.n*units[key(w,q.end)])
      out.push(piece('time',i,q.end+(is(k,'delayBefore')?1:2),{hour:absolute.getHours(),minute:absolute.getMinutes(),absolute},110))
    }
    if(k==='all'&&key(w,i+1)==='day') out.push(piece('time',i,i+2,{hour:input.workHours[0],minute:0,exact:true,end:{hour:input.workHours[1],minute:0,exact:true}},110))
    if((k==='half'||k==='quarter') && ['past','to'].includes(key(w,i+1)) && num(w,i+2)!==null) {
      const delta=k==='half'?30:15,to=key(w,i+1)==='to',hour=num(w,i+2)!-(to?1:0)
      out.push(piece('time',prefix(w,i,[...terms('clockMarkers'),'in']),i+3,{hour:(hour+12)%12||12,minute:to?60-delta:delta},100))
    }
    const c=clock(w,i)
    if(!c || blocked(i,c.end) || counts.includes(key(w,c.end)) || ['%','$'].includes(key(w,i-1)) || key(w,c.end)==='%' || is(key(w,i-1),'rangeEnd')) continue
    if(key(w,i-1)==='-' || key(w,c.end)==='-' && /^\d{3,}$/.test(key(w,c.end+1))) continue
    if(key(w,i+1)==='.' && key(w,i+2)==='0') continue
    const connector=key(w,c.end)
    if(is(connector,'rangeJoin')) {
      const end=clock(w,c.end+1)
      if(end && !blocked(c.end+1,end.end)) {
        let a=prefix(w,i,[...terms('clockMarkers'),'in'])
        if(is(key(w,a-1),'rangeStart')) a--
        out.push(piece('time',a,end.end,{...c.value,end:end.value},105));continue
      }
    }
    const before=key(w,i-1), after=c.end===w.length || day?.a===c.end || parts[key(w,c.end)]!==undefined
    const personBefore=names.some(p=>p.b===i),mealBefore=Object.keys(meals).some(m=>match(w,i-m.split(' ').length,m)===i)
    const dayBefore=day?.b===i || day?.b===i-1 && key(w,i-1)===','
    const marked=is(before,'clockMarkers')
    if(!c.explicit && !marked && !dayBefore && !((personBefore||mealBefore)&&after)) continue
    // A short English h suffix is a length except in a clock position.
    if(key(w,i+1)==='h' && c.value.hour<=4 && !clockH && !marked && !dayBefore && c.end===i+2) continue
    out.push(piece('time',prefix(w,i,[...terms('clockMarkers'),'in']),c.end,c.value,c.explicit?95:65))
  }
  return out.filter(p=>!blocked(p.a,p.b))
}
export function resolveClock(c:Clock, day:Date, input:HourInput, fixed:boolean, hint:number|null):Date {
  if(c.absolute) return new Date(c.absolute)
  let hour=c.hour
  if(c.meridiem!==undefined) hour=hour%12+c.meridiem
  else if(!c.exact) {
    const base=hour%12,choices=[base,base+12],awake=choices.filter(h=>inside(h+c.minute/60,input.waking))
    if(hint!==null) hour=base+hint
    else if(c.end?.meridiem!==undefined) {
      const end=c.end.hour%12+c.end.meridiem
      hour=base+c.end.meridiem<end?base+c.end.meridiem:base
    } else if(c.end && c.end.hour===12) hour=base
    else if(!fixed) hour=awake.find(h=>atHour(day,h+c.minute/60)>input.now)??awake[0]??base
    else hour=awake.find(h=>inside(h+c.minute/60,input.workHours))??awake[0]??base
  }
  let start=atHour(day,hour+c.minute/60)
  if(!fixed && start<input.now) start=addDays(start,1)
  return start
}
export function rangeMinutes(c:Clock,start:Date):number|null {
  if(!c.end) return null
  const end=c.end,from=start.getHours()*60+start.getMinutes()
  const possibilities=end.meridiem!==undefined?[end.hour%12*60+end.meridiem*60+end.minute]:end.exact?[end.hour*60+end.minute]:[end.hour%12*60+end.minute,(end.hour%12+12)*60+end.minute]
  return Math.min(...possibilities.map(n=>(n-from+1440)%1440||1440))
}
const zones:Record<string,string|number>={pt:'America/Los_Angeles',pst:-8,pdt:-7,mt:'America/Denver',ct:'America/Chicago',et:'America/New_York',est:-5,edt:-4,gmt:0,utc:0,bst:1,cet:1,cest:2,ict:7,sgt:8,jst:9,kst:9,ist:5.5,aest:10}
export function zone(w:Word[],time:Piece<Clock>|undefined):Piece<string|number>|undefined {
  const k=time?key(w,time.b):''
  return time && zones[k]!==undefined?piece('zone',time.b,time.b+1,zones[k],100):undefined
}
export function inZone(start:Date,z:string|number):Date {
  const offset=typeof z==='number'?z:zoneOffsetForLocal(z,isoDate(start),hhmm(start))
  return offset===undefined?start:new Date(Date.UTC(start.getFullYear(),start.getMonth(),start.getDate(),start.getHours(),start.getMinutes())-offset*3600000)
}
export function frameOf(w:Word[],input:HourInput): {frame:[number,number]|null;hint:number|null} {
  let hint:number|null=null,frame:[number,number]|null=null
  for(let i=0;i<w.length;i++) {
    const meal=lookup(w,i,meals),half=lookup(w,i,halves)
    if(meal) frame=meal.value
    if(half) hint=half.value
  }
  for(let i=0;i<w.length;i++) {
    if(phrase(w,i,'beforeLunch')) frame=[9,12]
    if(phrase(w,i,'afterLunch')) frame=[13,17]
    if(phrase(w,i,'afterWork')) frame=[input.workHours[1],input.waking[1]]
    if(phrase(w,i,'beforeWork')) frame=[input.waking[0],input.workHours[0]]
  }
  if(!frame && hint!==null) frame=hint===12?[18,input.waking[1]]:[input.waking[0],12]
  return {hint,frame}
}
export const partFrame=(part:string,input:HourInput):[number,number] => part==='morning'?[input.waking[0],12]:part==='midday'?[11.5,14]:part==='afternoon'?[12,17]:[18,input.waking[1]]
const hoursSpan=(day:Date,hours:[number,number])=>({start:atHour(day,hours[0]),end:atHour(day,hours[1]+(hours[1]<hours[0]?24:0))})
export function chooseHour(day:Date,minutes:number,input:HourInput,fixed:boolean,part:[number,number]|null,past:boolean):Date {
  const {now,workHours,waking}=input
  const slotsFor=(d:Date)=>{
    const awake=hoursSpan(d,waking), partSpan=part?hoursSpan(d,part):awake
    const bounds={start:new Date(Math.max(+awake.start,+partSpan.start)),end:new Date(Math.min(+awake.end,+partSpan.end))}
    const within=(slot:Busy,rank:number)=>({start:new Date(Math.max(+slot.start,+bounds.start)),end:new Date(Math.min(+slot.end,+bounds.end)),rank})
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
      for(;endAt(at,minutes)<=slot.end;at.setMinutes(at.getMinutes()+5)) if(!(input.busy??[]).some(b=>b.start<endAt(at,minutes)&&b.end>at)) return new Date(at)
    }
    return null
  }
  const result=pick(fixed?[day]:[addDays(now,-1),now,addDays(now,1)])
  if(result) return result
  for(let offset=1;offset<=366;offset++) {const next=pick([addDays(day,offset)]);if(next) return next}
  return atHour(addDays(day,367),waking[0])
}
