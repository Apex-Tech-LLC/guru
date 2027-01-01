import { expect, it } from 'vitest'
import { readSentence } from '../../../src/engine/sentence'
import { isoDate, hhmm } from '../../../src/engine/dates'
import { bare, rows, sentenceCells, truthInput, nameInput } from './lines'

for (const group of ['a','b']) it.each(rows('fourth-'+group).slice(1))('fourth round: %s', (text,...want)=> {
  expect(sentenceCells(text,group==='a'?truthInput:nameInput)).toEqual(want)
})
it.each(rows('fourth-b').slice(1).map(row=>row[0]))('fourth-round twins: %s', text=> {
  const signature=(line:string)=>sentenceCells(line,nameInput).slice(0,6).map((s,i)=>i===0||i===5?bare(s).toLowerCase():s)
  expect(signature(bare(text))).toEqual(signature(text))
  expect(signature(bare(text).toLowerCase())).toEqual(signature(text))
})
it('keeps a said day and frame when its remaining time is full',()=> {
  for(const text of ['call this morning','gym before work today','call sáng nay']) {
    const r=readSentence(text,truthInput)
    expect(isoDate(r.start)).toBe('2027-01-07')
    expect(r.said.time).toBe(false)
    expect(hhmm(r.start)).toBe('07:00')
  }
  const r=readSentence('call this afternoon',{...truthInput,busy:[{start:new Date(2027,0,7),end:new Date(2027,0,8)}]})
  expect(isoDate(r.start)).toBe('2027-01-07')
  expect(hhmm(r.start)).toBe('13:00')
  expect(r.said.time).toBe(false)
})

it('takes the first free hour of an explicitly said part today',()=> {
  const r=readSentence('call this afternoon',{...truthInput,windows:[{start:new Date(2027,0,7,16),end:new Date(2027,0,7,17),kind:'best'}],busy:[{start:new Date(2027,0,7,14),end:new Date(2027,0,7,14,30)}]})
  expect(hhmm(r.start)).toBe('14:30')
  expect(r.said.time).toBe(false)
  expect(readSentence('C++ review tomorrow 3pm',truthInput).title).toBe('C++ review')
})

it('keeps shorthand weeks and complete numbered places',()=> {
  expect(isoDate(readSentence('review next wk',truthInput).start)).toBe('2027-01-11')
  expect(isoDate(readSentence('review next wknd',truthInput).start)).toBe('2027-01-16')
  const room=readSentence('review at suite 5B discuss agenda tomorrow 3pm',truthInput)
  expect([room.place,room.title]).toEqual(['suite 5B','review discuss agenda'])
  for(const text of ['họp ở 128 Nguyễn Trãi 9h sáng mai','hop o 128 nguyen trai 9h sang mai']) {
    const r=readSentence(text,nameInput)
    expect(bare(r.place).toLowerCase()).toBe('128 nguyen trai')
    expect(isoDate(r.start)).toBe('2027-01-08')
    expect(hhmm(r.start)).toBe('09:00')
  }
})
