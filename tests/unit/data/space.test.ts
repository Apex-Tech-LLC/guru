import { describe, expect, it, vi } from 'vitest'
import { createStore, DATA_KEY, LEGACY_KEY, emptyData } from '../../../src/state/store'
import { keptCopies } from '../../../src/state/copies'
import { MemoryStorage } from './helpers'

class SizedStorage extends MemoryStorage {
  capacity = Infinity
  removed: string[] = []
  setItem(key: string, text: string) {
    const size = [...this.values].reduce((sum,[k,v])=>sum+(k===key?0:v.length),text.length)
    if (size > this.capacity) throw new DOMException('Full','QuotaExceededError')
    super.setItem(key,text)
  }
  removeItem(key: string) { this.removed.push(key); super.removeItem(key) }
  get used() { return [...this.values.values()].reduce((sum,text)=>sum+text.length,0) }
}
const raw = () => JSON.stringify(emptyData())
describe('a phone full of GURU copies', () => {
  it('gives imports back first then oldest, without touching unreadable or future copies', () => {
    const s = new SizedStorage(); s.values.set(DATA_KEY,raw())
    for (const [kind,at] of [['backup',1],['recovery',2],['import',3]] as const) s.values.set(`guru.${kind}.${at}.1`, raw())
    s.values.set('guru.recovery.0.1','{"version":2,')
    s.values.set('guru.backup.0.2','{"version":99,"words":"Keep"}')
    s.values.set('guru.import.0.3',JSON.stringify({version:99,data:emptyData(),words:'Future outer format'}))
    const store=createStore(s); s.capacity=s.used
    expect(store.commit(d=>{d.profile.name='a'.repeat(raw().length+50)}).ok).toBe(true)
    expect(s.removed).toEqual(['guru.import.3.1','guru.backup.1.1'])
    expect(s.getItem('guru.recovery.2.1')).not.toBeNull()
    expect(s.getItem('guru.recovery.0.1')).toBe('{"version":2,')
    expect(s.getItem('guru.backup.0.2')).toContain('Keep')
    expect(s.getItem('guru.import.0.3')).toContain('Future outer format')
    expect(store.getHealth().write).toBe('ok')
  })
  it('leaves the saved state alone when copies cannot make enough room', () => {
    const s=new MemoryStorage();s.values.set(DATA_KEY,raw());const store=createStore(s)
    s.mode='full'; const before=[...s.values]
    expect(store.commit(d=>{d.profile.name='Still a draft'})).toMatchObject({ok:false,why:'full'})
    expect([...s.values]).toEqual(before);expect(store.getData().profile.name).toBe('')
  })
  it('puts every copy back byte for byte when giving them back still cannot save the edit', () => {
    const s=new SizedStorage();s.values.set(DATA_KEY,raw())
    for (const [kind,at] of [['backup',1],['recovery',2],['import',3]] as const) {
      const data=emptyData();data.profile.name=kind
      s.values.set(`guru.${kind}.${at}.1`,JSON.stringify(data,null,at))
    }
    const store=createStore(s), before=new Map(s.values);s.capacity=s.used
    expect(store.commit(d=>{d.profile.name='x'.repeat(s.used+100)})).toMatchObject({ok:false,why:'full'})
    expect(s.removed).toEqual(['guru.import.3.1','guru.backup.1.1','guru.recovery.2.1'])
    expect(s.values).toEqual(before);expect(store.getData().profile.name).toBe('')
    s.removed=[];store.probe()
    expect(s.removed).toEqual([]);expect(s.values).toEqual(before);expect(store.getHealth().write).toBe('full')
  })
  it('keeps identical text once and removes only the new copy after a failed recovery', () => {
    const s=new MemoryStorage(), store=createStore(s)
    const first=store.preserve(raw(),'import')
    expect(store.preserve(raw(),'backup')).toBe(first);expect(keptCopies(s)).toHaveLength(1)
    const failedStorage = new MemoryStorage(); failedStorage.values.set(DATA_KEY,'{"version":2,')
    const failedStore = createStore(failedStorage), before=[...failedStorage.values]
    failedStorage.failAt=failedStorage.writes+2
    expect(failedStore.recover(emptyData())).toMatchObject({ok:false,why:'full'})
    expect([...failedStorage.values]).toEqual(before);expect(failedStore.getHealth().read).toBe('unreadable')
  })
  it('can start fresh on a full phone only after the original file was saved', () => {
    const s=new SizedStorage(), broken='{"version":2,"note":"'+'x'.repeat(1500)
    s.values.set(DATA_KEY,broken);s.capacity=s.used
    const store=createStore(s)
    expect(store.recover(emptyData())).toMatchObject({ok:false,why:'full',message:expect.stringContaining('Save the original file first')})
    expect(s.getItem(DATA_KEY)).toBe(broken);expect(keptCopies(s)).toHaveLength(0)
    store.originalSaved(broken)
    expect(store.recover(emptyData()).ok).toBe(true)
    expect(store.getHealth().read).toBe('ok');expect(keptCopies(s)).toHaveLength(0)
  })
  it('restores a file and its drafts on a full phone, or keeps the unreadable page when the drafts cannot fit', async () => {
    const s=new SizedStorage(), broken='{"version":2,"words":"'+'x'.repeat(1800)
    s.values.set(DATA_KEY,broken);s.capacity=s.used
    vi.resetModules();vi.stubGlobal('localStorage',s)
    try {
      const api=await import('../../../src/state/store'), restored=emptyData();restored.profile.name='Restored'
      api.rememberOriginalSaved(broken)
      expect(api.restoreBackup({data:restored,drafts:[{key:'restored',value:'z'.repeat(4000)}]})).toMatchObject({ok:false,why:'full'})
      expect(s.getItem(DATA_KEY)).toBe(broken);expect(api.getStorage().read).toBe('unreadable')
      expect(s.getItem('guru.draft.restored')).toBeNull();expect(keptCopies(s)).toHaveLength(0)
      expect(api.restoreBackup({data:restored,drafts:[{key:'restored',value:'Words from the backup'}]}).ok).toBe(true)
      expect(api.getData().profile.name).toBe('Restored')
      expect(JSON.parse(s.getItem('guru.draft.restored')!)).toBe('Words from the backup')
    } finally { vi.unstubAllGlobals();vi.resetModules() }
  })
  it('backs up the unreadable legacy file when the new key is empty', () => {
    const s=new MemoryStorage(), original='{"version":1,"precious":"Keep these bytes'
    s.values.set(DATA_KEY,'');s.values.set(LEGACY_KEY,original)
    const store=createStore(s)
    expect(store.getHealth().read).toBe('unreadable');expect(store.raw()).toBe(original)
    expect(store.recover(emptyData()).ok).toBe(true)
    expect(keptCopies(s).map(copy=>s.getItem(copy.key))).toContain(original)
    expect(s.getItem(LEGACY_KEY)).toBe(original)
  })
  it('undoes a restore from memory even after its copy has been given back', () => {
    const s=new SizedStorage(), before=emptyData();before.profile.name='Before'
    s.values.set(DATA_KEY,JSON.stringify(before));const store=createStore(s), after=emptyData();after.profile.name='After'
    const saved=store.recover(after);expect(saved.ok).toBe(true)
    s.capacity=s.used
    expect(store.commit(d=>{d.settings.seen.opened='x'.repeat(300)}).ok).toBe(true)
    expect(keptCopies(s)).toHaveLength(0)
    s.capacity=Infinity
    expect(saved.ok&&saved.undo?.().ok).toBe(true)
    expect(store.getData().profile.name).toBe('Before')
    expect(store.getData().settings.seen.opened).toHaveLength(300)
  })
  it('ends a failed-save banner with a small verified write and leaves no probe behind', () => {
    const s=new MemoryStorage();s.values.set(DATA_KEY,raw());const store=createStore(s)
    s.mode='full';store.commit(d=>{d.profile.name='Pending'});store.probe();expect(store.getHealth().write).toBe('full')
    s.mode='ok';store.probe();expect(store.getHealth().write).toBe('ok');expect([...s.values.keys()]).toEqual([DATA_KEY])
    expect(store.getData().profile.name).toBe('')
  })
})
