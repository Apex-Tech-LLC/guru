import { describe, expect, it } from 'vitest'
import { readSentence, type SentenceInput } from '../../../src/engine/sentence'
import { hhmm, isoDate } from '../../../src/engine/dates'

const now = new Date(2027, 0, 7, 14, 8)
const people = [ ['minh','Minh Tran'],['dana','Dana Wells'],['mom','Mom'],['hoa','Hoà Nguyễn'],['linh','Nguyễn Linh'],['may','May'],['mark','Mark'],['will','Will'],['sun','Sun'],['march','March'] ].map(([id,name]) => ({id,name}))
const input: SentenceInput = { now, people, dayFirst: true, waking:[7,22],workHours:[9,17] }
const cases: [string, string, string, string, number, string[]?, string?][] = [
  ['Budget review with Minh tomorrow 2:30pm for 30 min','Budget review','2027-01-08','14:30',30,['minh']],
  ['meeting Minh tomorrow 9h','meeting Minh','2027-01-08','09:00',30,['minh']],
  ['lunch Dana Fri 12','lunch Dana','2027-01-08','12:00',30,['dana']],
  ['call mom tonight 8','call mom','2027-01-07','20:00',30,['mom']],
  ['Call Mom at 6','Call Mom','2027-01-07','18:00',30,['mom']],
  ['Review tomorrow at 14:30','Review','2027-01-08','14:30',30],
  ['Review tomorrow 14h30','Review','2027-01-08','14:30',30],
  ['Review tomorrow at 3','Review','2027-01-08','15:00',30],
  ['Lunch tomorrow noon','Lunch','2027-01-08','12:00',30],
  ['Review tomorrow from 2 to 3:30','Review','2027-01-08','14:00',90],
  ['Review in an hour','Review','2027-01-07','15:08',30],
  ['Review tomorrow 2pm for 45 min','Review','2027-01-08','14:00',45],
  ['Review tomorrow 2pm 1h','Review','2027-01-08','14:00',60],
  ['Review tomorrow 2pm an hour and a half','Review','2027-01-08','14:00',90],
  ['Review tomorrow 2pm for an hour','Review','2027-01-08','14:00',60],
  ['Review yesterday at 3','Review','2027-01-06','15:00',30],
  ['Coffee with Hoà tomorrow 9am','Coffee','2027-01-08','09:00',30,['hoa']],
  ['Coffee with Hoa tomorrow 9am','Coffee','2027-01-08','09:00',30,['hoa']],
  ['Coffee with HOA tomorrow 9am','Coffee','2027-01-08','09:00',30,['hoa']],
  ['Meet with Nguyễn Linh tomorrow 9am','Meet','2027-01-08','09:00',30,['linh']],
  ['Meet with Nguyen Linh tomorrow 9am','Meet','2027-01-08','09:00',30,['linh']],
  ['Coffee with Linh tomorrow 9am','Coffee','2027-01-08','09:00',30,['linh']],
  ['Call with May tomorrow 9am','Call','2027-01-08','09:00',30,['may']],
  ['Call with Mark tomorrow 9am','Call','2027-01-08','09:00',30,['mark']],
  ['Call with Will tomorrow 9am','Call','2027-01-08','09:00',30,['will']],
  ['Call with Sun tomorrow 9am','Call','2027-01-08','09:00',30,['sun']],
  ['Call with March tomorrow 9am','Call','2027-01-08','09:00',30,['march']],
  ['Will review tomorrow 9am','Will review','2027-01-08','09:00',30,['will']],
  ['Review at room 4 tomorrow 9am','Review','2027-01-08','09:00',30,[],'room 4'],
  ['Review tomorrow 9am in room 4','Review','2027-01-08','09:00',30,[],'room 4'],
  ['Coffee with Kim tomorrow 9am','Coffee with Kim','2027-01-08','09:00',30],
  ['Coffee with Kim Ngo tomorrow 9am','Coffee with Kim Ngo','2027-01-08','09:00',30],
  ['Review "March 3" tomorrow 9am','Review "March 3"','2027-01-08','09:00',30],
  ['Review tomorrow at 09:15','Review','2027-01-08','09:15',30],
  ['Review tomorrow 16:45','Review','2027-01-08','16:45',30],
  ['Review tomorrow 7am','Review','2027-01-08','07:00',30],
  ['Review tomorrow 7pm','Review','2027-01-08','19:00',30],
  ['Review tomorrow 12am','Review','2027-01-08','00:00',30],
  ['Review tomorrow 12pm','Review','2027-01-08','12:00',30],
  ['Review tomorrow midnight','Review','2027-01-08','00:00',30],
  ['Dinner tomorrow at 7','Dinner','2027-01-08','19:00',30],
  ['Drinks tomorrow at 8','Drinks','2027-01-08','20:00',30],
  ['Review tomorrow evening at 6','Review','2027-01-08','18:00',30],
  ['Review today at 4pm','Review','2027-01-07','16:00',30],
  ['Review at 9am','Review','2027-01-08','09:00',30],
  ['Review Friday 9am','Review','2027-01-08','09:00',30],
  ['Review Monday 9am','Review','2027-01-11','09:00',30],
  ['Review Saturday 9am','Review','2027-01-09','09:00',30],
  ['Review Sunday 9am','Review','2027-01-10','09:00',30],
  ['Review Tuesday 9am','Review','2027-01-12','09:00',30],
  ['Review Wednesday 9am','Review','2027-01-13','09:00',30],
  ['Review next week Monday 9am','Review','2027-01-11','09:00',30],
  ['Review 8 January 2027 9am','Review','2027-01-08','09:00',30],
  ['Review 2027-01-08 9am','Review','2027-01-08','09:00',30],
  ['Review 3/4 9am','Review','2027-04-03','09:00',30],
  ['Review tomorrow 9am for 15 minutes','Review','2027-01-08','09:00',15],
  ['Review tomorrow 9am for 2 hours','Review','2027-01-08','09:00',120],
  ['Review tomorrow 9am for 1.5 hours','Review','2027-01-08','09:00',90],
  ['Review tomorrow 9am for 1h 15min','Review','2027-01-08','09:00',75],
  ['Review tomorrow 9am for 90 mins','Review','2027-01-08','09:00',90],
  ['Discuss phase 2 with Dana tomorrow 3pm','Discuss phase 2','2027-01-08','15:00',30,['dana']],
  ['Budget v4 with Minh Tran tomorrow 3pm','Budget v4','2027-01-08','15:00',30,['minh']],
  ['Review tomorrow 9h30','Review','2027-01-08','09:30',30],
  ['Review tomorrow 18h','Review','2027-01-08','18:00',30],
  ['Review Thursday at 3','Review','2027-01-07','15:00',30],
  ['Review Thursday at 9','Review','2027-01-14','09:00',30],
  ['Budget with Minh and Dana tomorrow 3pm','Budget','2027-01-08','15:00',30,['minh','dana']],
]
describe('one typed line', () => {
  it.each(cases)('%s', (line,title,date,time,minutes,ids,place) => {
    const result = readSentence(line,input)
    expect({title:result.title,date:isoDate(result.start),time:hhmm(result.start),minutes:result.minutes}).toEqual({title,date,time,minutes})
    if(ids) expect(result.attendeeIds).toEqual(ids)
    if(place) expect(result.place).toBe(place)
  })
  it('uses the reader’s month-first order', () => { expect(isoDate(readSentence('Review 3/4 9am',{...input,dayFirst:false}).start)).toBe('2027-03-04') })
  it('asks which Minh and keeps the unconfirmed words', () => {
    const result = readSentence('Coffee with Minh tomorrow 9am',{...input,people:[...people,{id:'other',name:'Minh Le'}]})
    expect(result.ambiguous).toEqual([{name:'Minh',ids:['minh','other']}]); expect(result.attendeeIds).toEqual([]); expect(result.title).toBe('Coffee with Minh')
  })
  it('keeps unknown names until the user adds them', () => { expect(readSentence('Coffee with Kim tomorrow 9am',input).unknown).toEqual(['Kim']) })
  it('asks about an unknown call name without losing the title',()=>{const result=readSentence('Call Kim tomorrow 9am',input);expect(result.unknown).toEqual(['Kim']);expect(result.title).toBe('Call Kim')})
  it('keeps a day without inventing a spoken time',()=>{const result=readSentence('Review tomorrow',input);expect(result.title).toBe('Review');expect(isoDate(result.start)).toBe('2027-01-08');expect(result.said).toMatchObject({day:true,time:false});expect(result.minutes).toBe(30)})
  it('still finds an hour ahead when the working day is over',()=>{const late=new Date(2027,0,7,20);const result=readSentence('Call Mom today',{...input,now:late});expect(result.start>late).toBe(true);expect(isoDate(result.start)).toBe('2027-01-07');expect(result.said.time).toBe(false)})
  it('chooses a free future hour, without claiming the user said it', () => {
    const start = new Date(2027,0,7,15)
    const result = readSentence('Coffee with Dana',{...input,windows:[{start,end:new Date(2027,0,7,17),kind:'best'}],busy:[{start,end:new Date(2027,0,7,16)}]})
    expect(result.start).toEqual(new Date(2027,0,7,16)); expect(result.said.time).toBe(false); expect(result.said.day).toBe(false)
  })
  it.each([[2027,2,13,14,'2027-03-14'],[2027,10,6,14,'2027-11-07'],[2027,11,31,14,'2028-01-01']])('keeps calendar days across clock changes and year end %s/%s/%s', (y,m,d,h,date) => {
    const result=readSentence('Review tomorrow 9am',{...input,now:new Date(Number(y),Number(m),Number(d),Number(h))}); expect(isoDate(result.start)).toBe(date);expect(hhmm(result.start)).toBe('09:00')
  })
})
