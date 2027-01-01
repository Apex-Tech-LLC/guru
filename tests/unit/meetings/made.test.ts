import { expect, it } from 'vitest'
import { readSentence, wordOwners } from '../../../src/engine/sentence'
import { hhmm, isoDate } from '../../../src/engine/dates'
import { lines, truthInput } from './lines'

it('reads 5,000 independently composed English and Vietnamese meeting forms',()=>{
  let seed=0x51e17
  const pick=<T>(values:T[]):T=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return values[Math.floor(seed/4294967296*values.length)]}
  const enDays=[['tomorrow','2027-01-08'],['Friday','2027-01-08'],['next Monday','2027-01-11'],['20 January','2027-01-20'],['2027-02-03','2027-02-03'],['on 13/1','2027-01-13']]
  const viDays=[['ngày mai','2027-01-08'],['thứ sáu','2027-01-08'],['thứ hai tuần sau','2027-01-11'],['ngày 20 tháng 1','2027-01-20'],['T2','2027-01-11'],['ngày 12/1','2027-01-12']]
  const errors:string[]=[], distinct=new Set<string>()
  for(let n=0;n<5000;n++) {
    const vi=n%2===0
    const title=pick(vi?['Họp ngân sách','Giai đoạn 2','Xem "thứ hai"','Bản 2.0','Họp "tháng 3"']:['Phase 2 review','March launch','Top 5 ideas','Version 2.0','Review "Friday at 5"','Q1 review'])
    const people=pick([['Dana','dana'],['Minh Tran','minh'],['Linh','linh'],['Priya and Alex','priya,alex'],['Dana Whitfield','dana'],['May','may']])
    const name=vi?people[0].replace(' and ',' và '):people[0]
    const [day,date]=pick(vi?viDays:enDays)
    const [hour,time]=pick(vi?[['lúc 14h30','14:30'],['lúc 9h','09:00'],['lúc 15 giờ','15:00'],['lúc 10 giờ rưỡi','10:30']]:[['at 3pm','15:00'],['at 09:15','09:15'],['at 14:30','14:30'],['at 10am','10:00'],['at 9h30','09:30']])
    const [length,minutes]=pick(vi?[['45 phút','45'],['2 tiếng','120'],['30 phút','30']]:[['for 45 min','45'],['for 2 hours','120'],['30min','30'],['1h15','75']])
    const [location,place]=pick(vi?[['ở Google','Google'],['tại Phở 24','Phở 24'],['ở văn phòng','văn phòng']]:[['at Uchi','Uchi'],['in the office','the office'],['in room 204','room 204'],['at Mountain View','Mountain View']])
    const withName=(vi?'với ':'with ')+name
    const line=pick([
      [title,withName,day,hour,length,location],
      [day,hour,title,location,withName,length],
      [title,location,length,withName,day,hour],
      [title,hour,day,length,withName,location],
      [length,title,withName,location,day,hour],
    ]).join(' ')
    distinct.add(line)
    const result=readSentence(line,truthInput)
    const actual={title:result.title,people:result.attendeeIds,date:isoDate(result.start),time:hhmm(result.start),minutes:result.minutes,place:result.place,unknown:result.unknown}
    const expected={title,people:people[1].split(','),date,time,minutes:Number(minutes),place,unknown:[]}
    if(JSON.stringify(actual)!==JSON.stringify(expected)) {errors.push(line+'\n'+JSON.stringify(actual)+'\n'+JSON.stringify(expected));continue}

    const owned=wordOwners(line,truthInput)
    // The token ledger must account for every non-space character in the original.
    expect(owned.map(t=>t.text).join('').replace(/\s/gu,''),line).toBe(line.replace(/\s/gu,''))
    for(const token of owned) {
      expect(line.slice(token.from,token.to),line).toBe(token.text)
      if(token.owner==='title') expect(result.title.toLowerCase(),line).toContain(token.text.toLowerCase())
    }
  }
  expect(distinct.size).toBeGreaterThan(4000)
  expect(errors.slice(0,20)).toEqual([])
},20000)

it('keeps inferred hours within the meaning of the activity',()=>{
  for(const [line,,,day,time] of lines) {
    if(time!=='-') continue
    const r=readSentence(line,truthInput),hour=r.start.getHours()+r.start.getMinutes()/60
    expect(isoDate(r.start),line).toBe(day)
    const t=line.toLowerCase()
    if(/dinner|supper|ăn tối/u.test(t)) expect(hour,line).toBeGreaterThanOrEqual(18)
    else if(/breakfast|ăn sáng/u.test(t)) expect(hour,line).toBeLessThan(10)
    else if(/lunch|ăn trưa/u.test(t) && !/after|before/.test(t)) {expect(hour,line).toBeGreaterThanOrEqual(11.5);expect(hour+0.5,line).toBeLessThanOrEqual(14)}
    else if(/morning|sáng/u.test(t)) expect(hour+0.5,line).toBeLessThanOrEqual(12)
    else if(/afternoon|chiều/u.test(t)) {expect(hour,line).toBeGreaterThanOrEqual(12);expect(hour+0.5,line).toBeLessThanOrEqual(17)}
  }
})

it('reads 2,000 lines in under the generous CI budget',()=>{
  const started=performance.now()
  for(let n=0;n<2000;n++) readSentence(lines[n%lines.length][0],truthInput)
  expect((performance.now()-started)/2000).toBeLessThan(10)
})
