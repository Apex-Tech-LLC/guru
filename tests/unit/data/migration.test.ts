import { readFileSync } from 'node:fs'
import { describe, it, expect } from 'vitest'
import { classify, createStore, DATA_KEY, LEGACY_KEY } from '../../../src/state/store'
import { MemoryStorage } from './helpers'
const fixture = (name: string) => readFileSync(new URL(`./fixtures/${name}.json`, import.meta.url), 'utf8')
describe('real version 1 storage fixtures', () => {
  it('moves intact and damaged files repeatedly without changing one old byte', () => {
    for (const name of ['v1-small', 'v1-large', ...Array.from({length:10},(_,i)=>`v1-damaged-${i+1}`)]) {
      const s = new MemoryStorage(), raw = fixture(name); s.values.set(LEGACY_KEY, raw)
      const first = createStore(s), written = s.getItem(DATA_KEY)
      expect(first.getData().profile.birth?.zone).toBe(Intl.DateTimeFormat().resolvedOptions().timeZone);
      expect(first.getHealth().read, name).toBe('ok'); expect(first.getData().people.length, name).toBe(name==='v1-large'?300:2)
      expect(first.commit(d => { d.profile.name = 'Ari Example' }).ok, name).toBe(true)
      const saved = s.getItem(DATA_KEY); expect(createStore(s).getData()).toEqual(first.getData()); expect(s.getItem(DATA_KEY)).toBe(saved)
      expect(s.getItem(LEGACY_KEY), name).toBe(raw); expect(written).not.toBeNull()
      if(name==='v1-large') { expect(first.getData().people.flatMap(p=>p.notes)).toHaveLength(2000); expect(first.getData().chat).toHaveLength(200) }
    }
  })
  it('keeps half-written and future files unchanged until recovery is chosen', () => {
    for(const name of ['half-written','future']) for(const key of [LEGACY_KEY,DATA_KEY]) {
      const s=new MemoryStorage(),raw=fixture(name);s.values.set(key,raw)
      const store=createStore(s);expect(store.commit(d=>{d.profile.name='Ari'}).ok).toBe(false);expect(s.getItem(key)).toBe(raw);expect(s.writes).toBe(0)
      expect(classify(raw).kind).toBe(name==='future'?'newer':'unreadable')
      expect(store.recover({...createStore(new MemoryStorage()).getData(),profile:{name:'Ari'}}).ok).toBe(true)
      expect([...s.values].some(([k,v])=>k.startsWith('guru.recovery.')&&v===raw)).toBe(true)
    }
  })
  it('reports sizes and one load/commit time for the large fixture', () => {
    const raw=fixture('v1-large'),s=new MemoryStorage();s.values.set(LEGACY_KEY,raw)
    const start=performance.now(),store=createStore(s),loaded=performance.now();store.commit(d=>{d.people[0].name='Ari Example'});const finished=performance.now()
    console.log(JSON.stringify({fixtureBytes:Buffer.byteLength(raw),v2Bytes:Buffer.byteLength(s.getItem(DATA_KEY)!),loadMs:+(loaded-start).toFixed(2),commitMs:+(finished-loaded).toFixed(2)}))
  })
})
