import { beforeEach, afterEach, describe, it, expect, vi } from 'vitest'
import { MemoryStorage } from './helpers'
beforeEach(()=>{vi.resetModules();vi.useFakeTimers();vi.stubGlobal('localStorage',new MemoryStorage());vi.stubGlobal('window',new EventTarget());vi.stubGlobal('document',new EventTarget())})
afterEach(()=>{vi.useRealTimers();vi.unstubAllGlobals()})
describe('unfinished forms',()=>{
  it('keeps the latest words within 300 ms, flushes both page events, and backs up failed writes',async()=>{
    const d=await import('../../../src/state/drafts'),s=localStorage as unknown as MemoryStorage
    d.writeDraft('person',{name:'Ar'});d.writeDraft('person',{name:'Ari'});expect(s.getItem('guru.draft.person')).toBeNull()
    vi.advanceTimersByTime(299);expect(JSON.parse(s.getItem('guru.draft.person')!)).toEqual({name:'Ari'})
    d.writeDraft('person',{name:'Ari Example'});document.dispatchEvent(new Event('visibilitychange'));expect(d.readDraft('person',{})).toEqual({name:'Ari Example'})
    d.writeDraft('debrief',{note:'Agreed a date'});window.dispatchEvent(new Event('pagehide'));expect(s.getItem('guru.draft.debrief')).toContain('Agreed a date')
    s.mode='full';d.writeDraft('person',{name:'Not saved yet'});vi.advanceTimersByTime(300)
    expect(d.openDrafts()).toContainEqual({key:'person',value:{name:'Not saved yet'}})
    s.mode='ok';d.flushDrafts();vi.resetModules();const reloaded=await import('../../../src/state/drafts');expect(reloaded.readDraft('person',{})).toEqual({name:'Not saved yet'})
    reloaded.dropDraft('person');expect(s.getItem('guru.draft.person')).toBeNull()
  })
  it('knows whether a form was really started earlier',async()=>{
    const d=await import('../../../src/state/drafts'),empty={name:'',role:'friend'}
    expect(d.hasDraft('person',empty)).toBe(false)
    d.writeDraft('person',{...empty});expect(d.hasDraft('person',empty)).toBe(false)
    d.writeDraft('person',{...empty,name:'Kim'});expect(d.hasDraft('person',empty)).toBe(true)
    d.dropDraft('person');expect(d.hasDraft('person',empty)).toBe(false)
  })
})
