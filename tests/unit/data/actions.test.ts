import { beforeEach, afterEach, describe, it, expect, vi } from 'vitest'
import { MemoryStorage, fakePerson } from './helpers'
let storage: MemoryStorage
beforeEach(()=>{vi.resetModules();storage=new MemoryStorage();vi.stubGlobal('localStorage',storage)})
afterEach(()=>vi.unstubAllGlobals())
async function setup() {const store=await import('../../../src/state/store');const actions=await import('../../../src/state/actions');return {store,actions}}
describe('data workflows',()=>{
  it('saves one debrief for three people atomically and does not treat a note as contact',async()=>{
    const {store,actions:a}=await setup()
    store.commit(d=>{d.people=['a','b','c'].map(fakePerson);d.meetings.push({id:'m',title:'Project review',start:'2026-03-01T12:00:00Z',minutes:30,attendeeIds:['a','b','c']})})
    a.addNote('a','A useful note');expect(store.getData().people[0].lastContact).toBeUndefined()
    const before=JSON.stringify(store.getData());storage.failAt=storage.writes+1
    const failed=a.saveDebrief({meetingId:'m',outcome:'well',personIds:['a','b','c'],note:'Agreed the date',followUp:{text:'Send a summary',due:'2026-03-03'}})
    console.log('FAILED_WRITE',JSON.stringify(failed));
    expect(failed.ok).toBe(false);expect(JSON.stringify(store.getData())).toBe(before)
    storage.failAt=Infinity
    const saved=a.saveDebrief({meetingId:'m',outcome:'well',said:'good',personIds:['a','b','c'],note:'Agreed the date',followUp:{text:'Send a summary',due:'2026-03-03'}})
    expect(saved.ok).toBe(true);expect(store.getData().meetings[0].outcome).toBe('well')
    for(const p of store.getData().people){expect(p.lastContact).toBeTruthy();expect(p.notes.find(n=>n.meetingId==='m')?.text).toBe('Agreed the date');expect(p.followUps).toHaveLength(1)}
    a.updatePerson('b',{phone:'5550102'});expect(saved.ok&&saved.undo?.().ok).toBe(true);expect(store.getData().people[1].phone).toBe('5550102');expect(store.getData().people.every(p=>!p.lastContact)).toBe(true)
  })
  it('edits one check-in per date, limits goals, and counts ticks per calendar week',async()=>{
    const {store,actions:a}=await setup(),{goalProgress}=await import('../../../src/engine/goals')
    a.saveCheckIn({date:'2026-03-08',rating:'spot_on',said:'strong'});a.saveCheckIn({date:'2026-03-08',rating:'mixed',note:'Changed my mind'})
    expect(store.getData().pulses).toHaveLength(1);expect(store.getData().pulses[0]).toMatchObject({rating:'mixed',said:'strong'})
    const goal=a.addGoal('week','Walk after lunch',undefined,3);a.addGoal('week','Read a chapter');a.addGoal('week','Call a friend')
    expect(a.addGoal('week','One too many')).toMatchObject({ok:false,why:'limit'})
    if(!goal.ok)throw Error('Goal missing')
    a.tickGoal(goal.value,'2026-03-08',true);a.tickGoal(goal.value,'2026-03-09',true);a.tickGoal(goal.value,'2026-03-09',true)
    const g=store.getData().goals[0];expect(g.ticks).toHaveLength(2);expect(goalProgress(g,new Date(2026,2,8),1).count).toBe(1);expect(goalProgress(g,new Date(2026,2,9),1).count).toBe(1)
    const archived=a.archiveGoal(goal.value);a.addGoal('month','Monthly goal');expect(archived.ok&&archived.undo?.().ok).toBe(true)
  })
  it('reports gone and puts a deleted person back into meetings with undo',async()=>{
    const {store,actions:a}=await setup();store.commit(d=>{d.people.push(fakePerson('a'),fakePerson('b'));d.meetings.push({id:'m',title:'Review',start:'2026-01-01T12:00:00Z',minutes:30,attendeeIds:['a']})})
    const removed=a.deletePerson('a');expect(a.updatePerson('a',{name:'Lost'})).toMatchObject({ok:false,why:'gone'})
    a.updateMeeting('m',{title:'Later title',attendeeIds:['b']});expect(removed.ok&&removed.undo?.().ok).toBe(true)
    expect(store.getData().meetings[0]).toMatchObject({title:'Later title',attendeeIds:['b','a']})
  })
  it('restores a backup and undoes it without discarding later edits',async()=>{
    const {store,actions:a}=await setup(),drafts=await import('../../../src/state/drafts')
    a.addPerson(fakePerson('a'));drafts.writeDraft('note',{text:'Still typing'});drafts.flushDrafts()
    const backup=store.previewBackup(store.exportJson());a.updatePerson('a',{name:'Before restore'})
    const saved=store.restoreBackup(backup);expect(store.getData().people[0].name).toBe('Ari Example')
    a.updatePerson('a',{phone:'5550101'});expect(saved.ok&&saved.undo?.().ok).toBe(true)
    expect(store.getData().people[0]).toMatchObject({name:'Before restore',phone:'5550101'})
    expect([...storage.values.keys()].some(k=>k.startsWith('guru.backup.'))).toBe(true)
    expect(drafts.openDrafts()).toContainEqual({key:'note',value:{text:'Still typing'}})
    expect(JSON.parse(store.exportJson()).data.settings.ai).toBeUndefined()
  })
  it('imports only chosen fields, preserves birthdays, and cancels rather than deletes',async()=>{
    const {store,actions:a}=await setup();a.addPerson({...fakePerson('a'),birth:{date:'1990-01-02'}})
    a.applyPeople([{id:'a',draft:{name:'Ari Example',birthDate:'1991-02-03',phone:'5550101'}}]);expect(store.getData().people[0].birth?.date).toBe('1990-01-02')
    a.applyPeople([{id:'a',birthday:'replace',draft:{name:'Ari Example',birthDate:'1991-02-03'}}]);expect(store.getData().people[0].birth?.date).toBe('1991-02-03')
    const entry={title:'Review',start:'2026-03-01T12:00:00Z',minutes:30,source:{calendar:'made-up',uid:'event-a'},people:[]}
    a.applyCalendar([{entry,attendeeIds:['a']}]);const id=store.getData().meetings[0].id;a.updateMeeting(id,{goal:'Agree the next step',title:'My title'})
    a.applyCalendar([{entry:{...entry,title:'Calendar title',minutes:45},id,take:['minutes']}],[id]);expect(store.getData().meetings).toHaveLength(1)
    expect(store.getData().meetings[0]).toMatchObject({title:'My title',minutes:45,goal:'Agree the next step',attendeeIds:['a'],cancelled:true})
  })
  it('clears all device data and push, keeping only the accepted invite',async()=>{
    const {store,actions:a}=await setup(),drafts=await import('../../../src/state/drafts');a.addPerson(fakePerson());store.setBeta({unlocked:true,at:'then',onboarded:true});drafts.writeDraft('form',{name:'Typed'});drafts.flushDrafts();storage.setItem('guru.mornings','[]');storage.setItem('other.app','keep')
    const unsubscribe=vi.fn(async()=>true);vi.stubGlobal('navigator',{serviceWorker:{getRegistrations:async()=>[{pushManager:{getSubscription:async()=>({unsubscribe})}}]}})
    expect((await a.deleteEverything()).ok).toBe(true);expect(unsubscribe).toHaveBeenCalledOnce()
    expect([...storage.values.keys()].filter(k=>k.startsWith('guru.'))).toEqual(['guru.beta']);expect(store.getData().people).toEqual([]);expect(drafts.openDrafts()).toEqual([]);expect(store.getBeta()).toEqual({unlocked:true});expect(storage.getItem('other.app')).toBe('keep')
  })
})

it('says in plain words what is wrong with a chosen file, and when a real backup was made',async()=>{
  const {store}=await setup(),made=Date.now()
  for(const wrong of ['','BEGIN:VCARD','{"data":'])expect(()=>store.previewBackup(wrong)).toThrow('This file cannot be read; choose a GURU backup.')
  for(const wrong of ['null','7','[]','{}','{"data":null}'])expect(()=>store.previewBackup(wrong)).toThrow('Choose a GURU backup to restore.')
  expect(()=>store.previewBackup(JSON.stringify({data:{...store.emptyData(),version:3}}))).toThrow('This backup needs a newer GURU; update the app before restoring it.')
  const own=store.previewBackup(store.exportJson());expect(Date.parse(own.exported!)).toBeGreaterThanOrEqual(made);expect(own.drafts).toEqual([])
  // A kept copy is the plain data, and an edited file may hold any words.
  expect(store.previewBackup(JSON.stringify(store.emptyData())).exported).toBeUndefined()
  expect(store.previewBackup(JSON.stringify({exported:'last week',data:store.emptyData()})).exported).toBeUndefined()
})
it('counts changes from the restored file on, also on a phone that is new',async()=>{
  const {store,actions:a}=await setup(),{changesSince}=await import('../../../src/lib/backup')
  // Saved after 412 changes, 11 of them since the backup before it.
  const made='2026-03-03T05:12:00.000Z',data={...store.emptyData(),rev:412,people:[fakePerson('a')]}
  data.settings.backup={at:'2026-02-01T12:00:00.000Z',rev:401}
  const file=JSON.stringify({app:'guru',exported:made,data}),marked=()=>store.getData().settings.backup
  const restored=store.restoreBackup(store.previewBackup(file));expect(restored.ok).toBe(true)
  expect(store.getData().rev).toBe(1);expect(marked()).toEqual({at:made,rev:1});expect(changesSince(store.getData())).toBe('Nothing changed since then.')
  a.updatePerson('a',{phone:'5550101'});expect(changesSince(store.getData())).toBe('1 change since then.')
  expect(restored.ok&&restored.undo?.().ok).toBe(true);expect(marked()).toBeUndefined()
  // A kept copy says nothing about its own day: what it knew still counts.
  expect(store.restoreBackup(store.previewBackup(JSON.stringify({data}))).ok).toBe(true)
  expect(marked()?.at).toBe('2026-02-01T12:00:00.000Z');expect(changesSince(store.getData())).toBe('11 changes since then.')
  // The same when the saved text cannot be read.
  for(const [text,says] of [[file,'Nothing changed since then.'],[JSON.stringify({data}),'11 changes since then.']]){
    storage.setItem('guru.data.v2','{"broken');vi.resetModules()
    const fresh=await import('../../../src/state/store');expect(fresh.getStorage().read).toBe('unreadable')
    expect(fresh.restoreBackup(fresh.previewBackup(text)).ok).toBe(true);expect(changesSince(fresh.getData())).toBe(says)
  }
  expect(store.normalise({...data,settings:{...data.settings,backup:{at:'last week',rev:3}}}).settings.backup).toBeUndefined()
})
// A repaired import keeps the supplied file as well as the previous saved data.
it('preserves damaged imported text before saving repaired rows', async () => {
  const {store}=await setup()
  const raw=JSON.stringify({app:'guru',data:{...store.emptyData(),people:[null,fakePerson()]}})
  const preview=store.previewBackup(raw);expect(store.restoreBackup(preview).ok).toBe(true)
  expect([...storage.values].some(([k,v])=>k.startsWith('guru.import.')&&v===raw)).toBe(true)
})
it('keeps the goal limit when undo would restore a fourth active goal', async()=>{
  const {store,actions:a}=await setup()
  const first=a.addGoal('week','One');a.addGoal('week','Two');a.addGoal('week','Three');if(!first.ok)throw Error('Missing goal')
  const archived=a.archiveGoal(first.value);a.addGoal('week','Four')
  expect(archived.ok&&archived.undo?.()).toMatchObject({ok:false,why:'limit'})
  expect(store.getData().goals.filter(g=>g.status==='active')).toHaveLength(3)
})
it('undoes imported drafts while keeping words typed after the restore',async()=>{
  const {store}=await setup(),d=await import('../../../src/state/drafts')
  d.writeDraft('edit',{text:'Before'});d.flushDrafts()
  const saved=store.restoreBackup({data:store.emptyData(),drafts:[{key:'edit',value:{text:'Imported'}},{key:'new',value:{text:'Imported new'}}]})
  d.writeDraft('edit',{text:'Typed later'});d.writeDraft('other',{text:'Also later'})
  expect(saved.ok&&saved.undo?.().ok).toBe(true)
  expect(d.openDrafts()).toContainEqual({key:'edit',value:{text:'Typed later'}});expect(d.openDrafts()).toContainEqual({key:'other',value:{text:'Also later'}})
  expect(d.openDrafts().some(x=>x.key==='new')).toBe(false)
})
it('can undo an erase while preserving a person added afterwards',async()=>{
  const {store,actions:a}=await setup(),d=await import('../../../src/state/drafts')
  const entered={unlocked:true,at:'2026-03-01T12:00:00Z',onboarded:true,code:'LOTUS-7'};store.setBeta(entered)
  a.addPerson(fakePerson('before'));d.writeDraft('edit',{text:'Before erase'});d.flushDrafts()
  const saved=await a.deleteEverything();expect(store.getBeta()).toEqual({unlocked:true})
  a.addPerson(fakePerson('later'));expect(saved.ok&&saved.undo?.().ok).toBe(true);expect(store.getBeta()).toEqual(entered)
  expect(store.getData().people.map(p=>p.id)).toEqual(['before','later']);expect(d.openDrafts()).toContainEqual({key:'edit',value:{text:'Before erase'}})
})
it('refuses invalid birth and form fields while keeping the last saved data',async()=>{
  const {store,actions:a}=await setup();a.addPerson(fakePerson('a'));const previous=JSON.stringify(store.getData())
  expect(a.updatePerson('a',{birth:{monthDay:'02-30'}})).toMatchObject({ok:false,why:'invalid'})
  expect(a.updateProfile({birth:{date:'2000-02-30',dateTier:'verified',timeTier:'not_public',placeTier:'not_public'}})).toMatchObject({ok:false,why:'invalid'})
  expect(a.addFollowUp('a',{text:'Follow up',due:'2026-02-30'})).toMatchObject({ok:false,why:'invalid'})
  expect(a.updateSettings({waking:[7,7]})).toMatchObject({ok:false,why:'invalid'})
  expect(JSON.stringify(store.getData())).toBe(previous)
})
it('keeps ratings made on the sample birthday out of a real chart and repaired backups',async()=>{
  const {store,actions:a}=await setup();a.loadSampleAt(new Date(2026,2,8,8));a.saveCheckIn({date:'2026-03-08',rating:'mixed'})
  expect(store.getData().pulses.find(p=>p.date==='2026-03-08')?.sample).toBe(true)
  const backup={...store.getData(),profile:{name:'Ari',birth:{date:'1985-01-02',dateTier:'verified' as const,timeTier:'not_public' as const,placeTier:'not_public' as const}}}
  expect(store.normalise(backup).pulses).toEqual([])
  a.updateProfile(backup.profile);expect(store.getData().pulses).toEqual([])
})
it('reports a full browser when the pre-restore backup cannot be written',async()=>{
  const {store,actions:a}=await setup(),d=await import('../../../src/state/drafts');a.addPerson(fakePerson('a'));d.writeDraft('edit',{text:'Keep these words'});d.flushDrafts();const before=JSON.stringify(store.getData())
  storage.mode='full';expect(store.restoreBackup(store.emptyData())).toMatchObject({ok:false,why:'full'});expect(store.getStorage().write).toBe('full');expect(JSON.stringify(store.getData())).toBe(before);expect(d.openDrafts()).toContainEqual({key:'edit',value:{text:'Keep these words'}})
})
