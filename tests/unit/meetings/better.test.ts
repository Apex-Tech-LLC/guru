import { describe, expect, it } from 'vitest'
import { better, endAt } from '../../../src/screens/meetings/better'
const at=(hour:number,minute=0)=>new Date(2027,0,8,hour,minute)
const input={start:at(14,30),minutes:30,kind:'even' as const,now:at(10),hours:[9,17] as [number,number],windows:[{start:at(15),end:at(16,20),kind:'good' as const}],busy:[]}
describe('a better hour',()=>{
  it('offers a real improvement that fits the meeting',()=>expect(better(input)?.start).toEqual(at(15)))
  it('skips occupied time and keeps the full length',()=>{expect(better({...input,busy:[{start:at(15),end:at(15,30)}]})?.start).toEqual(at(15,30));expect(better({...input,minutes:90})).toBeNull()})
  it('does not move into the past, another day or outside chosen hours',()=>{
    expect(better({...input,now:at(16)})).toBeNull();expect(better({...input,hours:[9,15]})).toBeNull()
    expect(better({...input,windows:[{start:new Date(2027,0,9,15),end:new Date(2027,0,9,16),kind:'best'}]})).toBeNull()
  })
  it('does not offer the same or a worse kind',()=>expect(better({...input,kind:'good'})).toBeNull())
  it('uses calendar fields for the end of a meeting',()=>{const start=new Date(2027,2,14,1,30);expect(endAt(start,90).getHours()).toBe(3);expect(endAt(start,90).getMinutes()).toBe(0)})
})
