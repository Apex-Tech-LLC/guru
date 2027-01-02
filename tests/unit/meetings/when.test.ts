import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { readWhen, readSentence, readPeople, wordOwners } from '../../../src/engine/sentence'
import { isoDate, hhmm, addDays } from '../../../src/engine/dates'
import { truthInput, doorInput, doorCells, rows, bare } from './lines'
const cases: [string, string | null, string | null, string | null, string | null, string | null, string][] = [
  ['how is tomorrow', 'day', '2027-01-08', '2027-01-08', null, null, 'how is'],
  ['and Monday?', 'day', '2027-01-11', '2027-01-11', null, null, 'and ?'],
  ['next week', 'week', '2027-01-11', '2027-01-17', null, null, ''],
  ['this week', 'week', '2027-01-04', '2027-01-10', null, null, ''],
  ['this weekend', 'weekend', '2027-01-09', '2027-01-10', null, null, ''],
  ['how does March look', 'month', '2027-03-01', '2027-03-31', null, null, 'how does look'],
  ['this year', 'year', '2027-01-01', '2027-12-31', null, null, ''],
  ['in 2028', 'year', '2028-01-01', '2028-12-31', null, null, ''],
  ['is Friday at 3 good for Dana', 'day', '2027-01-08', '2027-01-08', '15:00', null, 'is good for Dana'],
  ['best time tomorrow morning', 'day', '2027-01-08', '2027-01-08', null, 'morning', 'best time'],
  ['tonight', 'day', '2027-01-07', '2027-01-07', null, 'evening', ''],
  ['in two weeks', 'day', '2027-01-21', '2027-01-21', null, null, ''],
  ['20 January', 'day', '2027-01-20', '2027-01-20', null, null, ''],
  ['ngày mai thế nào', 'day', '2027-01-08', '2027-01-08', null, null, 'thế nào'],
  ['tuần sau', 'week', '2027-01-11', '2027-01-17', null, null, ''],
  ['tháng sau', 'month', '2027-02-01', '2027-02-28', null, null, ''],
  ['chiều nay', 'day', '2027-01-07', '2027-01-07', null, 'afternoon', ''],
  ['is 4 pm good', null, null, null, '16:00', null, 'is good'],
  ['no time here', null, null, null, null, null, 'no time here'],
  ['how are things', null, null, null, null, null, 'how are things'],
  ['with May', null, null, null, null, null, 'with May'],
  ['Call March', null, null, null, null, null, 'Call March'],
  ['Review "March 3"', null, null, null, null, null, 'Review "March 3"'],
  ['yesterday', 'day', '2027-01-06', '2027-01-06', null, null, ''],
  ['last Friday', 'day', '2027-01-01', '2027-01-01', null, null, ''],
  ['next Saturday', 'day', '2027-01-16', '2027-01-16', null, null, ''],
  ['next month', 'month', '2027-02-01', '2027-02-28', null, null, ''],
  ['February', 'month', '2027-02-01', '2027-02-28', null, null, ''],
  ['tomorrow 9-5', 'day', '2027-01-08', '2027-01-08', '09:00', null, ''],
  ['Friday night', 'day', '2027-01-08', '2027-01-08', null, 'evening', ''],
  ['T2 lúc 9h', 'day', '2027-01-11', '2027-01-11', '09:00', null, ''],
  ['ngày 12/1 lúc 14h', 'day', '2027-01-12', '2027-01-12', '14:00', null, ''],
  ['what about 20-25 January', 'days', '2027-01-20', '2027-01-25', null, null, 'what about'],
  ['this afternoon', 'day', '2027-01-07', '2027-01-07', null, 'afternoon', ''],
]
it.each(cases)('reads the time in a question: %s', (text, span, from, to, time, part, rest) => {
  const r = readWhen(text, { ...truthInput, people: [...truthInput.people, { id: 'march', name: 'March' }] })
  expect({
    span: r.span,
    from: r.from,
    to: r.to,
    time: r.start ? hhmm(r.start) : null,
    part: r.part,
    rest: r.rest,
  }).toEqual({ span, from, to, time, part, rest })
  expect(r.minutes).toBe(text === 'tomorrow 9-5' ? 480 : null)
})
it.each([0, 1, 6])('respects week start %s', (weekStart) => {
  const r = readWhen('this week', { ...truthInput, weekStart })
  expect(r.from).toBe(['2027-01-03', '2027-01-04', '', '', '', '', '2027-01-02'][weekStart])
})
it.each([
  [2027, 11, 31, '2028-01-01'],
  [2027, 1, 28, '2027-03-01'],
  [2028, 1, 28, '2028-02-29'],
  [2027, 2, 13, '2027-03-14'],
  [2027, 10, 6, '2027-11-07'],
  [2027, 0, 10, '2027-01-11'],
])('uses local calendar arithmetic at %s %s %s', (y, m, d, expected) => {
  const r = readSentence('tomorrow at 9am', { ...truthInput, now: new Date(Number(y), Number(m), Number(d), 23, 50) })
  expect(isoDate(r.start)).toBe(expected)
  expect(hhmm(r.start)).toBe('09:00')
})
it('keeps explicit repeat, length, and hour information separate', () => {
  const r = readWhen('every Monday at 9 for 45 minutes', truthInput)
  expect(r.repeats).toBe(true)
  expect(r.minutes).toBe(45)
  expect(r.rest).toBe('')
})

it('keeps the part of the day named by a repeat', () => {
  const r = readWhen('every morning', truthInput)
  expect(r.repeats).toBe(true)
  expect(r.part).toBe('morning')
  expect(r.rest).toBe('')
})

const revisedQueries = new Map([
  ['Can I launch in the spring', {
    reason: 'round five reads in the season as a season span',
    cells: ['days', '2027-03-01', '2027-05-31', '-', '-', 'Can I launch'],
  }],
])
it.each(
  readFileSync(new URL('./fresh-when.tsv', import.meta.url), 'utf8')
    .trim()
    .split(/\r?\n/)
    .map(row => ({ row, reason: revisedQueries.get(row.split('\t')[0])?.reason ?? '' })),
)('reviewer query: $row $reason', ({ row }) => {
  const [line, span, from, to, start, part, rest] = row.split('\t')
  const result = readWhen(line, truthInput)
  expect(
    [
      result.span ?? '-',
      result.from ?? '-',
      result.to ?? '-',
      result.start ? hhmm(result.start) : '-',
      result.part ?? '-',
      result.rest || '-',
    ],
    line,
  ).toEqual(revisedQueries.get(line)?.cells ?? [span, from, to, start, part, rest])
})

it.each([
  ['thang 3 ra sao', 'month', '2027-03-01', null, 'ra sao'],
  ['toi mai the nao', 'day', '2027-01-08', 'evening', 'the nao'],
])('reads unaccented compound forms even beside an English-looking word: %s', (line, span, from, part, rest) => {
  expect(readWhen(line!, truthInput)).toMatchObject({ span, from, part, rest })
})

const foldQuery = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').replace(/[đĐ]/g, 'd').toLowerCase()
it.each(readFileSync(new URL('./fresh-when.tsv', import.meta.url), 'utf8').trim().split(/\r?\n/).map(row => row.split('\t')[0]).filter(line => /[^\x00-\x7f]|\b(?:mot|tuan|thang|ngay|chieu|cuoi|giua|ram|buoi|hom)\b/i.test(line)))('keeps query meaning without marks and capitals: %s', line => {
  const signature = (text: string) => {
    const r = readWhen(text, truthInput)
    return { ...r, rest: foldQuery(r.rest) }
  }
  const unmarked = line.normalize('NFD').replace(/\p{M}/gu, '').replace(/[đĐ]/g, 'd')
  expect(signature(unmarked)).toEqual(signature(line))
  expect(signature(unmarked.toLowerCase())).toEqual(signature(line))
})

for(const [id,world,text,when,people] of rows('doors')) it(`doors ${id}: ${text}`,()=> {
  expect(doorCells(text,doorInput(world))).toEqual([when,people])
  const r=readWhen(text,doorInput(world))
  if(r.from!==r.to) expect(r.start).toBeNull()
})
it.each(rows('doors').filter(row=>row[1][0]==='b'))('query twins: %s',(id,world,text)=> {
  // Bare thu + a digit has no language evidence: the default remains English Thursday + hour.
  if(id==='p93') {
    expect(readWhen(bare(text),doorInput(world))).toMatchObject({from:'2026-12-31',to:'2026-12-31'})
    return
  }
  const signature=(line:string)=> {
    const r=readWhen(line,doorInput(world))
    return {...r,rest:bare(r.rest).toLowerCase()}
  }
  expect(signature(bare(text))).toEqual(signature(text))
  expect(signature(bare(text).toLowerCase())).toEqual(signature(text))
})

type CalendarUnit='day'|'weekday'|'weekend'|'week'|'month'|'year'|'quarter'
const clocks=[new Date(2027,0,7,14,8),new Date(2027,1,28,21),new Date(2027,11,31,23,30)]
const units: [CalendarUnit,string,string][]=[['day','day','ngày'],['week','week','tuần'],['weekend','weekend','cuối tuần'],['month','month','tháng'],['year','year','năm'],['quarter','quarter','quý']]
const day=(d:Date)=>new Date(d.getFullYear(),d.getMonth(),d.getDate())
function countSpan(now:Date,unit:CalendarUnit,n:number):[Date,Date] {
  const d=day(now), monday=addDays(d,-((d.getDay()+6)%7))
  if(unit==='day') {const f=addDays(d,n);return [f,f]}
  if(unit==='weekday') {const f=addDays(monday,4+7*n);return [f,f]}
  if(unit==='week') {const f=addDays(monday,7*n);return [f,addDays(f,6)]}
  if(unit==='weekend') {const f=addDays(monday,5+7*n);return [f,addDays(f,1)]}
  if(unit==='year') return [new Date(d.getFullYear()+n,0,1),new Date(d.getFullYear()+n,11,31)]
  const m=unit==='quarter'?Math.floor(d.getMonth()/3)*3+3*n:d.getMonth()+n
  return [new Date(d.getFullYear(),m,1),new Date(d.getFullYear(),m+(unit==='quarter'?3:1),0)]
}
function countPoint(now:Date,unit:CalendarUnit,n:number):Date {
  const d=day(now)
  if(['month','quarter','year'].includes(unit)) {
    const m=d.getMonth()+n*(unit==='year'?12:unit==='quarter'?3:1)
    const last=new Date(d.getFullYear(),m+1,0)
    return new Date(last.getFullYear(),last.getMonth(),Math.min(d.getDate(),last.getDate()))
  }
  return addDays(d,n*(unit==='day'?1:7))
}
it.each(clocks)('turns all calendar units in both languages at %s',now=> {
  const input={...truthInput,now}
  const check=(text:string,from:Date,to=from)=> {
    const r=readWhen(text,input)
    expect([r.from,r.to],text).toEqual([isoDate(from),isoDate(to)])
    expect(r.start,text).toBeNull()
  }
  for(const [unit,en,vi] of units) {
    for(const [direction,n] of [['this',0],['next',1],['last',-1]] as const) check(`${direction} ${en}`,...countSpan(now,unit,n))
    for(const [direction,n] of [['này',0],['tới',1],['sau',1],['trước',-1],['rồi',-1]] as const) check(`${vi} ${direction}`,...countSpan(now,unit,n))
    for(const n of [-2,2]) {
      const target=countPoint(now,unit,n)
      check(n<0?`two ${en}s ago`:`in two ${en}s`,target)
      check(`hai ${vi} ${n<0?'trước':'nữa'}`,target)
    }
  }
  check('this Friday',addDays(day(now),(5-now.getDay()+7)%7))
  check('next Friday',...countSpan(now,'weekday',1))
  check('last Friday',addDays(day(now),-((now.getDay()-5+7)%7||7)))
  for(const [direction,n] of [['này',0],['tới',1],['sau',1],['trước',-1],['rồi',-1]] as const) {
    const target=n<0?addDays(day(now),-((now.getDay()-5+7)%7||7)):n===0?addDays(day(now),(5-now.getDay()+7)%7):countSpan(now,'weekday',n)[0]
    check(`thứ 6 ${direction}`,target)
  }
  for(const n of [-2,2]) {
    const [target]=countSpan(now,'weekday',n)
    check(n<0?'Friday two weeks ago':'Friday in two weeks',target)
    check(`thứ 6 hai tuần ${n<0?'trước':'nữa'}`,target)
  }
})
it('names roles, complete names, possessives, and only asks about people',()=> {
  const input={...truthInput,people:[...truthInput.people,{id:'partner',name:'Jamie',role:'partner'},{id:'client',name:'Robin',role:'client'}].map(p=>({...p,role:p.id==='dana'?'boss':('role' in p?p.role:undefined)}))}
  for(const text of ['my wife','my husband','người yêu','bạn trai','bạn gái']) expect(readPeople(text,input).ids,text).toEqual(['partner'])
  for(const text of ['my client','khách hàng']) expect(readPeople(text,input).ids,text).toEqual(['client'])
  expect(readPeople('my boss',input).ids).toEqual(['dana'])
  expect(readPeople('my boss',{...input,people:[]})).toEqual({ids:[],unknown:[],ambiguous:[]})
  const ambiguous=readPeople('my boss',{...input,people:[...input.people,{id:'boss2',name:'Morgan',role:'boss'}]})
  expect(ambiguous.ids).toEqual([])
  expect(ambiguous.ambiguous).toEqual([{name:'my boss',ids:['dana','boss2']}])
  expect(readPeople("May Lee and Minh Tran's plans with Dana",input).ids).toEqual(['may','minh','dana'])
  expect(readPeople('meet with Google Calendar and Apple support',input).unknown).toEqual([])
})

it('keeps running seasons and lunar months around their year boundary',()=> {
  for(const [text,now,from,to] of [
    ['this winter',new Date(2027,0,7),'2026-12-01','2027-02-28'],
    ['next summer',new Date(2027,0,7),'2027-06-01','2027-08-31'],
    ['last summer',new Date(2027,11,31),'2027-06-01','2027-08-31'],
    ['tháng chạp này',new Date(2027,0,20),'2027-01-08','2027-02-05'],
  ] as const) expect(readWhen(text,{...truthInput,now})).toMatchObject({from,to,start:null})
})

it.each([
  ['từ giờ tới cuối tháng','2027-01-07','2027-01-31'],
  ['from now until the end of the month','2027-01-07','2027-01-31'],
  ['Christmas Eve 2028','2028-12-24','2028-12-24'],
  ['last Christmas','2026-12-25','2026-12-25'],
])('keeps named day boundaries: %s',(text,from,to)=> {
  expect(readWhen(text,truthInput)).toMatchObject({from,to,start:null})
})

it('keeps a concrete numbered day stronger than a containing month',()=> {
  expect(readWhen('day 15 this month',truthInput)).toMatchObject({from:'2027-01-15',to:'2027-01-15',start:null})
})

it('looks back to a numbered day without a month or year',()=> {
  for(const text of ['on the 5th','ngày 5']) expect(readWhen(text,{...truthInput,back:true})).toMatchObject({from:'2027-01-05',to:'2027-01-05',start:null})
})

it('leaves temporal statement heads out of unknown people',()=> {
  for(const text of ['Tomorrow is good','Today was great','Tonight is busy','Next week is full']) expect(readPeople(text,truthInput).unknown,text).toEqual([])
})

it('keeps an hour with a part but no day as the next moment without a span',()=> {
  const r=readWhen('8h tối',{...truthInput,now:new Date(2027,0,7,21)})
  expect(r).toMatchObject({span:null,from:null,to:null,part:'evening'})
  expect(r.start).toEqual(new Date(2027,0,8,20))
})

it('reads Ask command clauses, recipients, feelings, choices and capitals at the shared doors', () => {
  const input = { ...truthInput, people: [...truthInput.people, { id: 'minh-pham', name: 'Minh Pham' }, { id: 'son', name: 'Sơn Phạm' }] }
  expect(readPeople('I was born on 14 March 1990', input)).toMatchObject({ ids: [], unknown: [] })
  expect(readPeople('I am angry at Dana', input).ids).toEqual(['dana'])
  expect(readPeople('the one called Tran', input).ids).toEqual(['minh'])
  expect(readPeople('how do i tell will i need to move our lunch', input).ids).toEqual(['will'])
  expect(readPeople('will he leave his wife', input).ids).toEqual([])
  expect(readPeople('viet giup toi loi tu choi son cho kheo', input).ids).toEqual(['son'])
  for (const line of ['LINH HATES PHONE CALLS', 'linh hates phone calls']) expect(readPeople(line, input).ids).toEqual(['linh'])
  for (const line of ['LUNCH WITH LINH ON SATURDAY AT NOON', 'ăn trưa với Linh 12h mai'.toUpperCase()]) expect(readWhen(line, input).start?.getHours()).toBe(12)
  expect(readWhen('Thursday morning', input).daySaid).toBe(true)
  for (const line of ['add Tom Carter, my new coworker', 'add tom carter, my new coworker', 'ADD TOM CARTER, MY NEW COWORKER']) expect(readPeople(line, input).unknown.map(x => x.toLowerCase())).toEqual(['tom carter'])
  expect(readPeople('minh da di bo', input).ids).toEqual([])
  expect(readPeople('Minh đã đi bộ', input).ambiguous).toEqual([{ name: 'Minh', ids: ['minh', 'minh-pham'] }])
  expect(wordOwners('SEE DANA AT NOON', input, true).map(word => word.text).join(' ')).toBe('SEE DANA AT NOON')
})
