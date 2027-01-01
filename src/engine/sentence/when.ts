import { addDays, isoDate } from '../dates'
import { dictionary, months, units, weekdays, parts, is, suffixDays } from './words'
import { key, lookup, match, num, phrase, overlaps, piece, prefix, type Piece, type Word } from './pieces'
export interface Day {
  from: Date; to: Date; span: 'day'|'weekend'|'week'|'month'|'year'; certain: boolean
  weekdays?: number[]; weekday?: number; past?: boolean; range?: boolean
}
export interface CalendarInput { now: Date; dayFirst: boolean; workdays?: number[]; weekStart?: number }
export const midnight = (d: Date) => new Date(d.getFullYear(),d.getMonth(),d.getDate())
const monthEnd = (d: Date) => new Date(d.getFullYear(),d.getMonth()+1,0)
const isBefore = (a: Date,b: Date) => isoDate(a)<isoDate(b)
export function weekdayDate(now: Date, weekday: number, next=false, past=false): Date {
  if(next) return addDays(now,-((now.getDay()+6)%7)+7+(weekday+6)%7)
  if(past) return addDays(now,-((now.getDay()-weekday+7)%7 || 7))
  return addDays(now,(weekday-now.getDay()+7)%7)
}
function date(now: Date, day: number, month: number, year?: number): Date | null {
  if(day<1 || day>31 || month<1 || month>12) return null
  for(let y=year??now.getFullYear();y<=(year??now.getFullYear()+8);y++) {
    const d=new Date(y,month-1,day)
    if(d.getMonth()===month-1 && d.getDate()===day && (year!==undefined || !isBefore(d,now))) return d
  }
  return null
}
function ordinal(now: Date, day: number): Date | null {
  if(day<1 || day>31) return null
  for(let n=0;n<24;n++) {
    const d=new Date(now.getFullYear(),now.getMonth()+n,day)
    if(d.getDate()===day && !isBefore(d,now)) return d
  }
  return null
}
export function readDays(w: Word[], input: CalendarInput, guards: Piece[], languageDayFirst: boolean, ask: boolean): Piece<Day>[] {
  const now=midnight(input.now), out: Piece<Day>[]=[]
  const add=(a:number,b:number,from:Date,to=from,span:Day['span']='day',certain=true,confidence=80,extra:Partial<Day>={})=>{
    if(!Number.isFinite(+from)) return
    out.push(piece('day',prefix(w,a),b,{from:midnight(from),to:midnight(to),span,certain,...extra},confidence,extra.range))
  }
  const relatives=dictionary('relative'), spans=dictionary('spans')
  for(let i=0;i<w.length;i++) {
    if(w[i].opaque || guards.some(g=>i>=g.a&&i<g.b)) continue
    const k=key(w,i), n=num(w,i)
    const rel=lookup(w,i,relatives)
    if(rel) add(i,rel.end,addDays(now,rel.value),undefined,undefined,true,90,{past:rel.value<0})
    const span=lookup(w,i,spans)
    if(span) {
      const [kind,offset]=span.value.split('+'), shift=Number(offset||0)
      let from=now,to=now
      if(kind==='week') {from=addDays(now,-((now.getDay()-(input.weekStart??1)+7)%7)+shift*7);to=addDays(from,6)}
      if(kind==='weekend') {from=weekdayDate(now,6);to=addDays(from,1)}
      if(kind==='month') {from=new Date(now.getFullYear(),now.getMonth()+shift,1);to=monthEnd(from)}
      if(kind==='year') {from=new Date(now.getFullYear()+shift,0,1);to=new Date(from.getFullYear(),11,31)}
      add(i,span.end,from,to,kind as Day['span'],false,75)
    }
    if(phrase(w,i,'monthEnd')) {
      const end=phrase(w,i,'monthEnd')
      add(i,end,monthEnd(now),undefined,undefined,true,95)
    }
    // Calendar-relative quantities never pass through millisecond arithmetic.
    if(k==='in' || n!==null && (units[key(w,i+1)]??0)>=1440) {
      const a=k==='in'?i+1:i, count=num(w,a), unit=units[key(w,a+1)]
      const end=match(w,a+2,'from now')
      if(count!==null && unit>=1440 && (k==='in'||end)) add(i,end||a+2,addDays(now,count*unit/1440),undefined,undefined,true,95)
    }
    if(phrase(w,i,'weekFrom')) {
      const wd=lookup(w,phrase(w,i,'weekFrom'),weekdays)
      if(wd) add(i,wd.end,addDays(weekdayDate(now,wd.value),7),undefined,undefined,true,96)
    }
    // ISO, slash and dotted dates consume only their own tokens.
    if(n!==null && /^\d+$/.test(k)) {
      let d: Date|null=null,end=i
      if(k.length===4 && key(w,i+1)==='-' && num(w,i+2)!==null && key(w,i+3)==='-' && num(w,i+4)!==null) {d=date(now,num(w,i+4)!,num(w,i+2)!,n);end=i+5}
      if(['/','.'].includes(key(w,i+1)) && num(w,i+2)!==null) {
        const other=num(w,i+2)!, dot=key(w,i+1)==='.' && key(w,i+3)==='.'
        if(key(w,i+1)==='/' || dot) {
          const dayFirst=dot || languageDayFirst || input.dayFirst || n>12
          const day=dayFirst?n:other,month=dayFirst?other:n
          const year=key(w,i+3)==='/' && /^\d{4}$/.test(key(w,i+4))?num(w,i+4)!:undefined
          d=date(now,other>12?n:day,other>12?other:month,year)
          // Only one possible order wins regardless of the region.
          if(other>12) d=date(now,other,n,year)
          end=i+(year?5:dot?4:3)
        }
      }
      if(d) add(i,end,d,undefined,undefined,true,110)
    }
    // A number next to a month is its day; a nearby weekday is descriptive.
    const mo=lookup(w,i,months)
    if(mo) {
      let day=num(w,i-1),a=i-1,b=mo.end
      if(day===null || day<1 || day>31) {day=num(w,mo.end);a=i;b=mo.end+1}
      if(day!==null && day>=1 && day<=31 && !(a>0 && ([':', '.', 'h'].includes(key(w,a-1)) || w[a-1].b===w[a].a && units[key(w,a-1)]!==undefined))) {
        if(['st','nd','rd','th'].includes(key(w,b))) b++
        if(key(w,b)===',') b++
        let year: number|undefined
        if(/^\d{4}$/.test(key(w,b))) {year=num(w,b)!;b++}
        const d=date(now,day,mo.value,year)
        if(d) {
          if(is(key(w,a-1),'dateMarkers')) a--
          const wd=lookup(w,a-1,weekdays)
          if(wd?.end===a) a--
          let range=false
          if(['-','to'].includes(key(w,a-1)) && num(w,a-2)!==null) {
            const first=date(now,num(w,a-2)!,mo.value,year)
            if(first) {a-=2;add(a,b,first,d,'day',true,120,{range:true});range=true}
          }
          if(!range) add(a,b,d,undefined,undefined,true,105)
          const after=key(w,b)==='to'?lookup(w,b+2,months):null
          if(after && num(w,b+1)!==null) {
            const last=date(now,num(w,b+1)!,after.value,year)
            if(last) add(key(w,a-1)==='from'?a-1:a,after.end,d,last,'day',true,125,{range:true})
          }
        }
      } else if(['in','by','before'].includes(key(w,i-1)) || ask) {
        let year=now.getFullYear(),first=new Date(year,mo.value-1,1)
        const workdays=input.workdays?.length?input.workdays:[1,2,3,4,5]
        let working=first
        while(!workdays.includes(working.getDay())) working=addDays(working,1)
        if(isBefore(working,now)) {year++;first=new Date(year,mo.value-1,1)}
        add(i,mo.end,first,monthEnd(first),'month',false,70)
      }
    }
    const wd=lookup(w,i,weekdays) || (k.endsWith('s') && weekdays[k.slice(0,-1)]!==undefined?{end:i+1,value:weekdays[k.slice(0,-1)]}:null)
    if(wd) {
      let a=i,b=wd.end,next=key(w,i-1)==='next',past=key(w,i-1)==='last'
      if(next||past||key(w,i-1)==='this') a--
      if(phrase(w,b,'nextWeekSuffix')) {next=true;b=phrase(w,b,'nextWeekSuffix')}
      if(match(w,a-2,'next week')) {next=true;a-=2}
      let d=weekdayDate(now,wd.value,next,past),number=num(w,b)
      const clearHour=w.some((_,j)=>j!==b && ((['am','pm',':'].includes(key(w,j+1)) || is(key(w,j+1),'clockUnits')) || ['at','@'].includes(key(w,j-1)) && num(w,j)!==null))
      if(number!==null && number>=1 && number<=31 && (number>=13 || clearHour) && !dictionary('counts').includes(key(w,b+1)) && ![':', 'h','am','pm','.','-','to'].includes(key(w,b+1))) {
        const upcoming=ordinal(now,number)
        if(upcoming?.getDay()===wd.value) {d=upcoming;b++}
      }
      add(a,b,d,undefined,undefined,true,80,{weekday:wd.value,past})
    }
    if((k==='the'||key(w,i-1)==='on') && num(w,i+1)!==null && ['st','nd','rd','th'].includes(key(w,i+2))) {
      const d=ordinal(now,num(w,i+1)!);if(d) add(i,i+3,d,undefined,undefined,true,93)
    }
    if(k==='the') {
      const rank=num(w,i+1), day=lookup(w,i+2,weekdays)
      if(rank!==null && day && key(w,day.end)==='of') {
        const month=lookup(w,day.end+1,months)
        if(month) {
          const first=date(now,1,month.value)!
          const d=rank<0?addDays(monthEnd(first),-((monthEnd(first).getDay()-day.value+7)%7)):addDays(first,(day.value-first.getDay()+7)%7+(rank-1)*7)
          add(i,month.end,d,undefined,undefined,true,120)
        }
      }
    }
    if(ask && k==='in' && /^\d{4}$/.test(key(w,i+1))) {
      const year=num(w,i+1)!;add(i,i+2,new Date(year,0,1),new Date(year,11,31),'year',false,90)
    }
    const part = lookup(w,i,parts), suffix=part?key(w,part.end):''
    if(part && suffixDays[suffix]!==undefined) add(part.end,part.end+1,addDays(now,suffixDays[suffix]),undefined,undefined,true,90)

  }
  return out.filter(p=>!guards.some(g=>overlaps(p,g)))
}
export function meetingDay(day: Day, input: CalendarInput): Date {
  let d=day.from
  if(!day.certain) {
    if(isoDate(d)<isoDate(input.now)) d=midnight(input.now)
    if(day.span!=='weekend') {
      const workdays=input.workdays?.length?input.workdays:[1,2,3,4,5]
      while(!workdays.includes(d.getDay())) d=addDays(d,1)
    }
  }
  return d
}
