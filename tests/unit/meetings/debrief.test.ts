import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fakePerson, MemoryStorage } from '../data/helpers'
beforeEach(()=>{vi.resetModules();vi.stubGlobal('localStorage',new MemoryStorage())})
afterEach(()=>vi.unstubAllGlobals())
async function setup(ids:string[]) {
  const store=await import('../../../src/state/store'),actions=await import('../../../src/state/actions')
  store.commit(d=>{d.people=['a','b','c'].map(fakePerson);d.meetings=[{id:'meeting',title:'Review',start:'2026-12-01T12:00:00Z',minutes:30,attendeeIds:ids}]})
  return {store,actions}
}
describe('saving what happened',()=>{
  it.each([['a'],['a','b','c'],[]])('saves the answer once for %j',async(...ids)=>{
    const {store,actions}=await setup(ids)
    expect(actions.saveDebrief({meetingId:'meeting',outcome:'well',said:'careful',personIds:ids,note:ids.length?'Agreed the table':'',followUp:ids.length?'Send it':''}).ok).toBe(true)
    expect(store.getData().meetings[0]).toMatchObject({outcome:'well',said:'careful'})
    expect(store.getData().people.filter(p=>p.notes.length)).toHaveLength(ids.length)
  })
  it('changes an existing debrief and removes cleared words without duplication',async()=>{
    const {store,actions}=await setup(['a'])
    const input={meetingId:'meeting',outcome:'well' as const,personIds:['a'],note:'First note',followUp:{text:'First promise',due:'2027-01-04'}}
    actions.saveDebrief(input);const noteId=store.getData().people[0].notes[0].id
    actions.saveDebrief({...input,note:'Changed note',followUp:{text:'Changed promise',due:'2027-01-05'}})
    expect(store.getData().people[0].notes).toHaveLength(1);expect(store.getData().people[0].notes[0]).toMatchObject({id:noteId,text:'Changed note'});expect(store.getData().people[0].followUps).toHaveLength(1)
    actions.saveDebrief({...input,note:'',followUp:''});expect(store.getData().people[0].notes).toEqual([]);expect(store.getData().people[0].followUps).toEqual([])
  })
  it('keeps the next step with one of three while every person gets the note',async()=>{
    const {store,actions}=await setup(['a','b','c'])
    const input={meetingId:'meeting',outcome:'mixed' as const,personIds:['a','b','c'],note:'The decision',followUp:'Send the table'}
    actions.saveDebrief(input)
    const saved=actions.saveDebrief({...input,followUpPersonIds:['b']})
    expect(saved.ok).toBe(true);expect(store.getData().people.map(p=>p.notes.length)).toEqual([1,1,1]);expect(store.getData().people.map(p=>p.followUps.length)).toEqual([0,1,0])
    expect(saved.ok&&saved.undo?.().ok).toBe(true);expect(store.getData().people.map(p=>p.followUps.length)).toEqual([1,1,1])
  })
  it('saves newly chosen attendees and refuses to discard a note without anyone',async()=>{
    const {store,actions}=await setup([])
    expect(actions.saveDebrief({meetingId:'meeting',outcome:'well',personIds:[],note:'Do not lose this'}).ok).toBe(false)
    expect(actions.saveDebrief({meetingId:'meeting',outcome:'well',personIds:['c'],note:'Keep this'}).ok).toBe(true)
    expect(store.getData().meetings[0].attendeeIds).toEqual(['c']);expect(store.getData().people[2].notes[0].text).toBe('Keep this')
  })
})
