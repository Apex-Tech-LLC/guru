import * as grammar from './words'
import * as confidence from './pieces'
import { addDays } from '../dates'
import { dictionary, months, weekdays, partDays, is } from './words'
import { key, lookup, num, phrase, uncovered, piece, prefix, type Piece, type Word } from './pieces'
import { readDays, midnight, weekdayDate, type Day, type CalendarInput } from './when'
import { lunarMonthLength, solarToLunar } from '../lunar'
const monthEnd = (d: Date) => new Date(d.getFullYear(), d.getMonth() + 1, 0)
const digit = (w: Word[], i: number) => /^\d+$/.test(key(w,i)) ? Number(key(w,i)) : null
const units = dictionary('calendarUnits')
type Unit = (typeof units)[string]
interface Query { w: Word[]; input: CalendarInput; now: Date; out: Piece<Day>[] }
function add(c: Query, a: number, b: number, from: Date, to = from, span: Day['span'] = 'day', rank = 95, extra: Partial<Day> = {}) {
  if (!Number.isFinite(+from) || !Number.isFinite(+to)) return
  c.out.push(piece('day', prefix(c.w,a), b, { from: midnight(from), to: midnight(to), span, certain: span === 'day', ...extra },rank))
}
function weekStart(c: Query, d = c.now) { return addDays(d,-((d.getDay() - (c.input.weekStart ?? 1) + 7) % 7)) }
function direction(w: Word[], i: number, end: number) {
  let a = i, b = end, shift: number | undefined
  for (let n = 1; n <= 3; n++) {
    const before = lookup(w,i-n,grammar.english.directions)
    if (before?.end === i) { a = i-n; shift = before.value }
  }
  const suffix = lookup(w,end,grammar.vietnamese.directions)
  if (suffix) { b = suffix.end; shift = suffix.value }
  return { a, b, shift }
}
function shifted(d: Date, n: number, unit: Unit): Date {
  if (unit === 'month' || unit === 'quarter' || unit === 'year') {
    const months = n * (unit === 'year' ? 12 : unit === 'quarter' ? 3 : 1)
    const first = new Date(d.getFullYear(), d.getMonth()+months, 1)
    return new Date(first.getFullYear(), first.getMonth(),Math.min(d.getDate(),monthEnd(first).getDate()))
  }
  return addDays(d,n * (unit === 'day' ? 1 : 7))
}
function unitSpan(c: Query, unit: Unit, shift: number): [Date,Date,Day['span']] {
  const now = c.now
  if (unit === 'day') { const d = addDays(now,shift); return [d,d,'day'] }
  if (unit === 'week') { const d = addDays(weekStart(c),7*shift); return [d,addDays(d,6),'week'] }
  if (unit === 'weekend') {
    const d = addDays(weekStart(c),((6-(c.input.weekStart ?? 1)+7)%7)+7*shift)
    return [d,addDays(d,1),'weekend']
  }
  if (unit === 'year') { const y = now.getFullYear()+shift; return [new Date(y,0,1),new Date(y,11,31),'year'] }
  const m = unit === 'quarter' ? Math.floor(now.getMonth()/3)*3+shift*3 : now.getMonth()+shift
  const from = new Date(now.getFullYear(),m,1)
  return [from,new Date(from.getFullYear(),from.getMonth()+(unit === 'quarter' ? 3 : 1),0),unit === 'quarter' ? 'days' : 'month']
}
export function readQueryDays(w: Word[], input: CalendarInput, guards: Piece[], dayFirst: boolean): Piece<Day>[] {
  const out = readDays(w,input,guards,dayFirst).filter(p => p.value.span === 'day' && (p.value.weekday === undefined || w.slice(p.a,p.b).some(word=>is(word.key,grammar.ordinal))) && !p.value.weekdays)
  // Weekdays and spans have their own query grammar. Literal dates and lunar days stay shared.
  const c: Query = { w,input,now: midnight(input.now),out }
  for(const p of c.out) {
    const literal=p.value.certain && !lookup(w,p.a,dictionary('positions'))
    if(p.value.weekday!==undefined) delete p.value.weekday
    if(literal || p.confidence>=85 || phrase(w,p.a,grammar.weekFrom)) p.confidence=120
    if(phrase(w,p.a,grammar.monthEnd)===p.b && w[p.a].locale===0) p.confidence=120
    p.keep=false
    if(p.value.range) p.value.span='days'
  }
  for (let i=0;i<w.length;i++) {
    if (w[i].opaque || guards.some(p => i>=p.a && i<p.b)) continue
    queryWeekday(c,i)
    queryMonth(c,i)
    queryUnit(c,i)
    queryQuantity(c,i)
    querySeason(c,i)
    queryYear(c,i)
    queryLunarMonth(c,i)
  }
  queryPositions(c)
  queryWeeks(c)
  queryRanges(c)
  queryBoundaries(c)
  return uncovered(c.out,guards)
}
function queryWeekday(c: Query, i: number) {
  const { w,now,input } = c, wd = lookup(w,i,weekdays)
  if (!wd) return
  let { a,b,shift } = direction(w,i,wd.end)
  const suffixUnit = lookup(w,wd.end,units)
  let from: Date, past = input.back ?? false
  if (suffixUnit?.value === 'week') {
    const suffix = direction(w,wd.end,suffixUnit.end)
    if (suffix.shift !== undefined) {
      b = suffix.b
      const extra = phrase(w,b,grammar.delayAfter)
      if (extra && suffix.shift! > 0) { suffix.shift!++; b = extra }
      from = addDays(weekStart(c),suffix.shift!*7+((wd.value-(input.weekStart ?? 1)+7)%7))
      past = suffix.shift! < 0
    } else from = weekdayDate(now,wd.value,false,past)
  } else {
    past = shift === -1 || shift === undefined && past
    from = shift === 0 ? addDays(weekStart(c),(wd.value-(input.weekStart ?? 1)+7)%7) : weekdayDate(now,wd.value,shift === 1,past)
  }
  const counted = weekdayOffset(c,wd.end,wd.value)
  if (counted) { from=counted.from; b=counted.end; past=from<now }
  add(c,a,b,from,from,'day',counted ? 140 : 95,{weekday:wd.value,past})
}
function queryMonth(c: Query, i: number) {
  const { w,now,input } = c, month = lookup(w,i,months)
  if (!month || phrase(w,i,grammar.nextMonth) || phrase(w,month.end,grammar.lunar)) return
  const before = digit(w,i-1), after = digit(w,month.end)
  if (before !== null && before<=31 || after !== null && after<=31) return
  // A month with a day is already a literal date, including an ordinal before the month.
  if (is(key(w,i-1),grammar.ordinal) && digit(w,i-2) !== null) return
  const d = direction(w,i,month.end)
  let year = now.getFullYear(), end = d.b
  const yearWord = lookup(w,end,units)
  const yearAt = yearWord?.value === 'year' ? yearWord.end : end
  const explicit = digit(w,yearAt)
  if (explicit !== null && explicit>=1900 && explicit<=2100) { year=explicit; end=yearAt+1 }
  else if (d.shift === -1) year--
  else if (d.shift === 1 && month.value <= now.getMonth()+1) year++
  else if (d.shift === undefined && input.back && month.value > now.getMonth()+1) year--
  else if (d.shift === undefined && !input.back && month.value < now.getMonth()+1) year++
  const from = new Date(year,month.value-1,1)
  add(c,d.a,end,from,monthEnd(from),'month')
}
function queryUnit(c: Query, i: number) {
  const { w } = c, unit = lookup(w,i,units)
  if (!unit || lookup(w,i,months) && !lookup(w,unit.end,grammar.vietnamese.directions) || lookup(w,i,dictionary('lunarMonths'))) return
  const d = direction(w,i,unit.end)
  if (c.out.some(p=>p.a<i && p.b===i && p.value.certain)) return
  if (d.shift === undefined && unit.value !== 'weekend' || unit.value === 'day' && (d.shift === undefined || is(key(w,d.a),grammar.queryCurrent))) return
  let shift = d.shift ?? 0, end = d.b
  if (unit.value === 'week' && phrase(w,end,'weekAfterNext')) { shift=2; end=phrase(w,end,'weekAfterNext') }
  if (unit.value === 'week' && phrase(w,end,grammar.delayAfter)) { shift++; end=phrase(w,end,grammar.delayAfter) }
  const [from,to,span] = unitSpan(c,unit.value,shift)
  add(c,is(key(w,d.a),grammar.queryCurrent) ? i : d.a,end,from,to,span)
}
function queryQuantity(c: Query, i: number) {
  const { w,now } = c
  const head = phrase(w,i,grammar.nextCount), inHead = phrase(w,i,grammar.inWords)
  const first = head || inHead || i, few = phrase(w,first,'few'), n = few ? 3 : num(w,first)
  if (n === null || n<=0 || c.out.some(p=>p.a<i && p.b>i) || i>0 && (lookup(w,i-1,weekdays)?.end ?? 0)>i) return
  const unit = lookup(w,few || first+1,units)
  if (!unit) return
  const suffix = lookup(w,unit.end,grammar.vietnamese.directions), fromNow = phrase(w,unit.end,grammar.fromNow), ago = phrase(w,unit.end,'ago'), delay = phrase(w,unit.end,grammar.delayAfter)
  const forward = suffix?.value === 1
  if (!head && !inHead && !suffix && !fromNow && !ago && !delay) return
  const end = fromNow || ago || delay || suffix?.end || unit.end
  const target = shifted(now,n*(ago || suffix?.value === -1 ? -1 : 1),unit.value)
  if (head || forward || few) add(c,i,end,now,few ? addDays(now,3) : addDays(target,-1),'days',105)
  else add(c,i,end,target,target,'day',105,{past:!!ago || suffix?.value === -1})
}
function querySeason(c: Query, i: number) {
  const { w,now } = c, season = lookup(w,i,dictionary('seasons'))
  if (!season) return
  const d=direction(w,i,season.end)
  let year=now.getFullYear()-(season.value===12 && now.getMonth()<2 ? 1 : 0)
  const first=new Date(year,season.value-1,1), end=new Date(year,season.value+2,0)
  if(d.shift===-1 && end>=now) year--
  else if(d.shift===1 && first<=now || d.shift===undefined && end<now) year++
  const from=new Date(year,season.value-1,1)
  add(c,d.a,d.b,from,new Date(year,season.value+2,0),'days')
}
function queryYear(c: Query, i: number) {
  const year=digit(c.w,i)
  if (year===null || year<1900 || year>2100 || ['/', '-'].includes(key(c.w,i-1)) || key(c.w,i+1)==='-') return
  const a=lookup(c.w,i-1,units)?.value==='year' ? i-1 : i
  add(c,a,i+1,new Date(year,0,1),new Date(year,11,31),'year',confidence.marked)
}
function queryLunarMonth(c: Query, i: number) {
  const found=lookup(c.w,i,dictionary('lunarMonths'))
  if (!found || num(c.w,i-1)!==null || phrase(c.w,i-1,grammar.lunarDay) || is(key(c.w,i-1),'monthPosition')) return
  const day=c.out.find(p=>p.a===i && p.b===found.end)
  if (c.out.some(p=>p.a<i && p.b>=found.end && p.value.certain) || c.out.some(p=>p.a<i && p.b>=found.end && p.confidence>=85)) return
  if (!day) return
  const current=solarToLunar(c.now.getDate(),c.now.getMonth()+1,c.now.getFullYear())
  const from=current.month===found.value ? addDays(c.now,1-current.day) : day.value.from
  const lunar=solarToLunar(from.getDate(),from.getMonth()+1,from.getFullYear())
  const suffix=direction(c.w,i,found.end)
  add(c,i,suffix.b,from,addDays(from,lunarMonthLength(lunar.month,lunar.year,lunar.leap)-1),'days',125)
}
function queryPositions(c: Query) {
  const { w }=c
  for(let i=0;i<w.length;i++) {
    const pos=lookup(w,i,dictionary('positions'))
    if(!pos || lookup(w,i,units)?.value === 'weekend') continue
    const span=c.out.filter(p=>p.a===pos.end && ['week','month'].includes(p.value.span)).sort((a,b)=>b.b-a.b)[0]
    if(!span) continue
    const d=span.value
    const from=d.span==='month' ? new Date(d.from.getFullYear(),d.from.getMonth(),pos.value==='start'?1:pos.value==='middle'?11:21) : addDays(d.from,pos.value==='start'?0:pos.value==='middle'?2:3)
    const to=d.span==='month' ? pos.value==='end'?monthEnd(from):new Date(from.getFullYear(),from.getMonth(),pos.value==='start'?10:20) : addDays(from,1)
    add(c,i,span.b,from,to,'days',110)
  }
}
function queryWeeks(c: Query) {
  const { w }=c
  for(let i=0;i<w.length;i++) {
    const unit=lookup(w,i,units)
    const rankAt=unit?.value==='week' ? unit.end : i
    const position=lookup(w,rankAt,dictionary('positions'))
    const rank=position?.value==='start'?1:position?.value==='end'?-1:num(w,rankAt)
    const week=unit?.value==='week'?unit:lookup(w,rankAt+1,units)
    if(!week || week.value!=='week') continue
    let end=unit?.value==='week'?(position?.end ?? rankAt+1):week.end
    if(is(key(w,end),grammar.of)) end++
    const month=c.out.filter(p=>p.a===end && p.value.span==='month').sort((a,b)=>b.b-a.b)[0]
    if(rank!==null && month) {
      const first=month.value.from, last=month.value.to
      const from=rank===1?first:rank<0?weekStart(c,last):addDays(weekStart(c,first),7*(rank-1))
      add(c,i,month.b,from,addDays(from,6),'days',115)
    }
    const date=c.out.find(p=>p.a===end && p.value.span==='day' && !p.value.range)
    if(date && unit?.value==='week' && rank===null) {
      const from=weekStart(c,date.value.from)
      add(c,i,date.b,from,addDays(from,6),'week',140)
    }
  }
}
function queryRanges(c: Query) {
  const singles=c.out.filter(p=>!p.value.range)
  for(const first of singles) {
    const join=phrase(c.w,first.b,'queryJoin')
    if(!join) continue
    const next=singles.filter(p=>p.a===join && p.b>first.b).sort((a,b)=>b.confidence-a.confidence || b.b-a.b)[0]
    if(!next) continue
    let to=next.value.to
    if(to<first.value.from && next.value.weekday!==undefined) to=addDays(to,7)
    if(to<first.value.from) continue
    const a = is(key(c.w,first.a-1),grammar.between) || is(key(c.w,first.a-1),grammar.rangeStart) ? first.a-1 : first.a
    add(c,a,next.b,first.value.from,to,'days',130,{range:true})
  }
}
function queryBoundaries(c: Query) {
  const { w,now }=c
  for(const p of [...c.out]) {
    let marker=p.a-1
    if(is(key(w,p.a),'queryAfter') || is(key(w,p.a),grammar.before) || is(key(w,p.a),grammar.by) || !!phrase(w,p.a,'queryUntil')) marker=p.a
    const before=is(key(w,marker),grammar.before), by=is(key(w,marker),grammar.by), until=!!phrase(w,marker,'queryUntil') && !lookup(w,marker,partDays), after=!!phrase(w,marker,'queryAfter')
    const since=Array.from({length:marker},(_,a)=>a).find(a=>phrase(w,a,'sinceNow')===marker)
    if(before || by || until && (marker === 0 || since!==undefined)) {
      const to=before?addDays(p.value.from,-1):p.value.to
      if(to>=now) add(c,since??marker,p.b,now,to,'days',125,{range:true})
    } else if(after && p.value.span==='day' && !phrase(w,p.a,'lunarFestival')) {
      const from=addDays(p.value.from,1), to=p.value.weekday!==undefined?addDays(weekStart(c,p.value.from),6):monthEnd(from)
      add(c,marker,p.b,from,to,'days',125,{range:true})
    }
  }
}

function weekdayOffset(c: Query, i: number, weekday: number): { from: Date; end: number } | null {
  const start=phrase(c.w,i,grammar.inWords) || i, n=num(c.w,start)
  const unit=lookup(c.w,start+1,units)
  if(n===null || unit?.value!=='week') return null
  const ago=phrase(c.w,unit.end,'ago'), later=phrase(c.w,unit.end,grammar.delayAfter)
  if(start===i && !ago && !later) return null
  return { from:addDays(weekStart(c),n*7*(ago?-1:1)+(weekday-(c.input.weekStart??1)+7)%7),end:ago||later||unit.end }
}
