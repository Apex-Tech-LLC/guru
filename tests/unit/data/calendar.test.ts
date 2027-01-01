import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { describe, it, expect } from 'vitest'
import { keepBetween, nextKeep } from '../../../src/engine/keep'
import { solarToLunar, lunarToSolar, lunarMonthLength } from '../../../src/engine/lunar'
import { isoDate, addDays, parseIsoDate } from '../../../src/engine/dates'
import { resolveOffset } from '../../../src/engine/astro'
import { daysToBirthday, initials, whoNeedsYou } from '../../../src/engine/people'
import { samplePeople, sampleMeetings, sampleExtras } from '../../../src/engine/sample'
import { emptyData } from '../../../src/state/store'
import { MemoryStorage, fakePerson } from './helpers'
import type { KeepDate } from '../../../src/types'
const date=(month:number,day:number,calendar:'solar'|'lunar'='solar',leap=false):KeepDate=>({id:'remember',title:'Made up memorial',month,day,calendar,leap,createdAt:'2026-01-01T12:00:00Z'})
describe('calendar dates and stable charts',()=>{
  it('keeps charts fixed across three device zones, and drops a current city whose clock differs',()=>{
    const results=['America/Los_Angeles','Asia/Ho_Chi_Minh','Europe/Berlin'].map(TZ=>JSON.parse(execFileSync(process.execPath,[fileURLToPath(new URL('./zone-fixture.cjs',import.meta.url))],{env:{...process.env,TZ},encoding:'utf8'})))
    expect(results[0].charts).toEqual(results[1].charts);expect(results[1].charts).toEqual(results[2].charts)
    expect(results.map(r=>r.here)).toEqual([false,true,false]);expect(results[0].hours).toEqual([23,25]);expect(results[0].days).toEqual([1,1])
    expect(resolveOffset({date:'1990-03-14',tz:'Asia/Ho_Chi_Minh',utcOffset:4,utcOffsetManual:true})).toBe(4)
    expect(resolveOffset({date:'1990-03-14',tz:'Asia/Ho_Chi_Minh',utcOffset:4,utcOffsetManual:false})).toBe(7)
    expect(resolveOffset({date:'1990-03-14',tz:'Unknown/Zone',zone:'Asia/Ho_Chi_Minh'})).toBe(7)
    expect(resolveOffset({date:'1990-03-14'})).toBe(0)
  },15000)
  it('uses 28 February for birthdays and remembered dates outside leap years',()=>{
    const p={...fakePerson(),birth:{monthDay:'02-29'}}
    expect(daysToBirthday(p,new Date(2027,1,27))).toBe(1)
    expect(nextKeep(date(2,29),new Date(2027,1,28,20))).toBe('2027-02-28')
    expect(nextKeep(date(2,29),new Date(2028,1,28))).toBe('2028-02-29')
  })
  it('falls back from missing lunar leap months and short months, and crosses Tet',()=>{
    for(const year of [2023,2024,2025,2026,2027]) for(let month=1;month<=12;month++) {
      const first=lunarToSolar(1,month,year,false,7)!,from=new Date(first.year,first.month-1,first.day)
      const next=nextKeep(date(month,30,'lunar'),from)!,solar=parseIsoDate(next),back=solarToLunar(solar.getDate(),solar.getMonth()+1,solar.getFullYear(),7)
      expect(back).toMatchObject({month,year,day:lunarMonthLength(month,year,false,7),leap:false})
    }
    const leap=lunarToSolar(1,2,2023,true,7)!;expect(nextKeep(date(2,1,'lunar',true),new Date(2023,0,1))).toBe(isoDate(new Date(leap.year,leap.month-1,leap.day)))
    const ordinary=lunarToSolar(1,2,2024,false,7)!;expect(nextKeep(date(2,1,'lunar',true),new Date(2024,0,1))).toBe(isoDate(new Date(ordinary.year,ordinary.month-1,ordinary.day)))
    const tet=lunarToSolar(1,1,2027,false,7)!,tetDay=new Date(tet.year,tet.month-1,tet.day)
    expect(keepBetween([date(1,1,'lunar')],addDays(tetDay,-1),addDays(tetDay,1))).toEqual([{id:'remember',date:isoDate(tetDay)}])
    expect(nextKeep(date(12,29,'lunar'),new Date(2027,0,1))! < isoDate(tetDay)).toBe(true)
  })
  it('orders people by their reason and keeps Vietnamese and one-word initials',()=>{
    const now=new Date(2026,2,8,12),d=emptyData()
    d.people=['meeting','follow-up','birthday','cold','none'].map(id=>({...fakePerson(id),name:id}))
    d.meetings.push({id:'m',title:'Review',start:now.toISOString(),minutes:30,attendeeIds:['meeting']})
    d.people[1].followUps=[{id:'f',text:'Send a note',due:'2026-03-07',createdAt:now.toISOString()}]
    d.people[2].birth={monthDay:'03-14'};d.people[3].lastContact=new Date(2026,0,1).toISOString()
    expect(whoNeedsYou(d,now).map(x=>x.reason)).toEqual(['meeting','follow-up','birthday','cold',null])
    d.people[0].quietUntil='2026-03-15';expect(whoNeedsYou(d,now)[0].reason).toBe('meeting')
    expect(initials('Đặng Thị Ánh')).toBe('ĐÁ');expect(initials('Linh')).toBe('L');expect(initials('  ')).toBe('?')
  })
  it('has stable sample records for a day and removes sample readings when a real birthday is saved',async()=>{
    const morning=new Date(2026,2,8,8),evening=new Date(2026,2,8,20)
    expect(samplePeople(morning)).toEqual(samplePeople(evening));expect(sampleMeetings(morning)).toEqual(sampleMeetings(evening));expect(sampleExtras(morning)).toEqual(sampleExtras(evening))
    expect(samplePeople(morning)).toHaveLength(6);expect(sampleExtras(morning).pulses).toHaveLength(12);expect(sampleExtras(morning).pulses[0].date).toBe('2026-03-07');expect(sampleExtras(morning).pulses.some(p=>p.date==='2026-03-08')).toBe(false)
    expect(daysToBirthday(samplePeople(morning)[1],morning)).toBe(6)
    const {vi}=await import('vitest');vi.resetModules();vi.stubGlobal('localStorage',new MemoryStorage())
    try {const a=await import('../../../src/state/actions'),s=await import('../../../src/state/store');a.loadSampleAt(morning);expect(s.getData().pulses).toHaveLength(12)
      a.updateProfile({birth:{date:'1985-06-01',dateTier:'verified',timeTier:'not_public',placeTier:'not_public'}})
      expect(s.getData().pulses).toHaveLength(0);expect(s.getData().goals).toHaveLength(0);expect(s.getData().dates).toHaveLength(0)
      a.loadSampleAt(morning);expect(s.getData().pulses).toHaveLength(0)
    } finally {vi.unstubAllGlobals()}
  })
})
