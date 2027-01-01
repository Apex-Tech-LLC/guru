import { beforeEach, afterEach, describe, it, expect, expectTypeOf, vi } from 'vitest'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { MemoryStorage, fakePerson } from './helpers'
import type { AppData, Meeting, Place, CalendarEntry, CalendarPlan, PeoplePlan, MeetingField, PersonDraft } from '../../../src/types'
import type { CalendarPlan as ActionCalendarPlan, PeoplePlan as ActionPeoplePlan } from '../../../src/state/actions'
import type { CalendarPlan as ServiceCalendarPlan, PeoplePlan as ServicePeoplePlan } from '../../../src/services/importTypes'

class FaultStorage extends MemoryStorage {
  noRemove = new Set<string>(); noWrite = new Set<string>(); mismatch = new Set<string>(); trace: string[] = []
  override removeItem(key: string) { this.trace.push(`remove:${key}`); if (this.noRemove.has(key)) throw new DOMException('Blocked removal', 'SecurityError'); super.removeItem(key) }
  override setItem(key: string, value: string) { this.trace.push(`write:${key}`); if (this.noWrite.has(key)) throw new DOMException('Full', 'QuotaExceededError'); super.setItem(key, this.mismatch.has(key) ? 'different' : value) }
}
let disk: FaultStorage
beforeEach(() => { vi.resetModules(); disk = new FaultStorage(); vi.stubGlobal('localStorage', disk) })
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals() })
async function tab() { vi.resetModules(); return { s: await import('../../../src/state/store'), a: await import('../../../src/state/actions') } }
const copy = <T,>(x: T): T => JSON.parse(JSON.stringify(x))
const birth = { date: '1990-03-14', time: '08:30', dateTier: 'verified' as const, timeTier: 'verified' as const, placeTier: 'not_public' as const }
const meeting: Meeting = { id: 'm', title: 'Original meeting', start: '2026-03-10T12:00:00Z', minutes: 30, attendeeIds: ['a'] }
const city: Place = { name: 'Made up city', lat: 21, lon: 105, tz: 'Asia/Ho_Chi_Minh' }

describe('round 2: the nine data decisions', () => {
  it('1: three open forms save only their own nested changes and never revive a deleted person or meeting', async () => {
    const first = await tab(); first.a.addPerson({ ...fakePerson('a'), birth }); first.a.addMeeting(meeting)
    const second = await tab(), third = await tab()
    const opened = [first, second, third].map(t => copy(t.s.getData().people[0]))
    const edited = opened.map(copy); edited[0].birth!.time = '09:00'; edited[1].birth!.date = '1991-04-15'; edited[2].name = 'Changed name'
    expect(first.a.savePerson(edited[0], opened[0]).ok).toBe(true)
    expect(second.a.savePerson(edited[1], opened[1]).ok).toBe(true)
    expect(third.a.savePerson(edited[2], opened[2]).ok).toBe(true)
    expect(third.s.getData().people[0]).toMatchObject({ name: 'Changed name', birth: { time: '09:00', date: '1991-04-15' } })
    expect(third.a.updatePerson('a', { birth: { time: '08:00' } }).ok).toBe(true)
    expect(third.a.updateProfile({ birth: { time: '08:00' } }).ok).toBe(true)
    expect(third.a.updateSettings({ morning: { on: true } }).ok).toBe(true)
    expect(third.s.getData().settings.morning.kinds).toHaveLength(6)
    const patch = third.a.formPatch({ birth, phone: '5550101' }, { birth: { ...birth, time: '10:00' }, phone: undefined })
    expect(patch).toEqual({ birth: { time: '10:00' }, phone: undefined })
    third.a.updatePerson('a', {phone:'5550101'});third.a.updatePerson('a',{phone:undefined,birth:{time:undefined}});expect(third.s.getData().people[0]).not.toHaveProperty('phone');expect(third.s.getData().people[0].birth).not.toHaveProperty('time')
    first.a.deletePerson('a'); first.a.deleteMeeting('m')
    expect(second.a.savePerson(edited[1], opened[1])).toMatchObject({ ok: false, why: 'gone' })
    expect(third.a.saveMeeting({ ...meeting, title: 'Stale' }, meeting)).toMatchObject({ ok: false, why: 'gone' })
  })

  it('2: duplicate and colliding recovery ids become unique without moving references from the first record', async () => {
    const { s } = await tab(), raw = JSON.stringify({ ...s.emptyData(), people: [
      { ...fakePerson('same'), notes: [{ id: 'n', text: 'First note', at: meeting.start }, { id: 'n', text: 'Second note', at: meeting.start }], followUps: [{ id: 'f', text: 'First', createdAt: meeting.start }, { id: 'f', text: 'Second', createdAt: meeting.start }] },
      fakePerson('same'), { ...fakePerson('unused'), id: undefined }, fakePerson('recovered-2'),
    ], meetings: [{ ...meeting, attendeeIds: ['same'] }, { ...meeting, title: 'Second meeting' }] })
    disk.values.set(s.DATA_KEY, raw); const local = s.createStore(disk), data = local.getData()
    expect(new Set(data.people.map(p => p.id)).size).toBe(4)
    expect(new Set(data.meetings.map(m => m.id)).size).toBe(2)
    expect(new Set(data.people[0].notes.map(n => n.id)).size).toBe(2)
    expect(new Set(data.people[0].followUps.map(f => f.id)).size).toBe(2)
    expect(data.people[0].id).toBe('same'); expect(data.people[3].id).toBe('recovered-2'); expect(data.meetings[0].attendeeIds).toEqual(['same'])
    local.commit(d => { d.profile.name = 'Ari' })
    expect([...disk.values].some(([k, v]) => k.startsWith('guru.recovery.') && v === raw)).toBe(true)
    expect(s.normalise(data)).toEqual(data)
  })

  it('3: repeat imports keep local edits, apply only changed calendar fields, and count identical files as unchanged', async () => {
    const { s, a } = await tab(); a.addPerson(fakePerson('a'))
    const entry = { title: 'Calendar title', start: meeting.start, minutes: 30, place: 'Room A', source: { calendar: 'made-up', uid: 'one' }, people: [] }
    a.applyCalendar([{ entry, attendeeIds: ['a'] }]); const id = s.getData().meetings[0].id
    a.updateMeeting(id, { title: 'My title', goal: 'Keep my goal' }); const saved = copy(s.getData())
    const identical = a.applyCalendar([{ entry }]); expect(identical).toMatchObject({ ok: true, value: { added: 0, changed: 0 } })
    expect(s.getData()).toEqual(saved)
    expect(a.applyCalendar([{ entry: { ...entry, minutes: 45 } }])).toMatchObject({ ok: true, value: { added: 0, changed: 1 } })
    expect(s.getData().meetings[0]).toMatchObject({ title: 'My title', minutes: 45, goal: 'Keep my goal', attendeeIds: ['a'] })
    a.applyCalendar([{ entry, id, take: ['title'] }]); expect(s.getData().meetings[0].title).toBe('Calendar title')
  })

  it('4: erase succeeds with an empty main record when removal is blocked and never archives pending repairs', async () => {
    const first = await tab(); disk.values.set(first.s.DATA_KEY, JSON.stringify({ ...first.s.emptyData(), people: [fakePerson(), null] }))
    const { s, a } = await tab(); s.setBeta({ unlocked: true, onboarded: true }); disk.noRemove.add(s.DATA_KEY); disk.trace = []
    expect((await a.deleteEverything()).ok).toBe(true)
    expect(JSON.parse(disk.getItem(s.DATA_KEY)!)).toMatchObject({ profile: { name: '' }, people: [], chat: [] })
    expect(disk.trace.some(k => /guru\.(recovery|backup)\./.test(k))).toBe(false)
    expect([...disk.values.keys()].filter(k => k !== s.DATA_KEY)).toEqual(['guru.beta'])
    expect(s.getData().people).toEqual([])
  })
  it('4: erase empties removable-resistant auxiliary keys, or rolls back if their personal text cannot be cleared', async () => {
    const { s, a } = await tab(); a.addPerson(fakePerson('a')); s.setBeta({ unlocked: true })
    disk.setItem('guru.first', 'First personal text'); disk.setItem('guru.stuck', 'Private text'); disk.noRemove.add('guru.stuck'); disk.noWrite.add('guru.stuck')
    const before = copy(s.getData()), keys = new Map(disk.values)
    expect((await a.deleteEverything()).ok).toBe(false); expect(disk.values).toEqual(keys); expect(s.getData()).toEqual(before)
    disk.noWrite.clear(); expect((await a.deleteEverything()).ok).toBe(true); expect(disk.getItem('guru.stuck')).toBe('')
    expect([...disk.values].every(([k,v]) => k === 'guru.beta' || v === '')).toBe(true)
  })

  it('4: an already-empty saved record counts as erased even when both deletion and replacement are blocked', async () => {
    const first = await tab(); disk.values.set(first.s.DATA_KEY, JSON.stringify({...first.s.emptyData(),rev:8}));disk.values.set('guru.beta',JSON.stringify({unlocked:true}));
    const {s,a}=await tab();disk.noRemove.add(s.DATA_KEY);disk.noWrite.add(s.DATA_KEY);
    expect((await a.deleteEverything()).ok).toBe(true);expect(s.getData().people).toEqual([])
  })
  it('5: read-back mismatch or a later data failure rolls draft writes back', async()=>{
    const {s,a}=await tab(),d=await import('../../../src/state/drafts');a.addPerson(fakePerson('a'));d.writeDraft('edit',{text:'Keep my words'});d.flushDrafts();const original=disk.getItem('guru.draft.edit'),before=copy(s.getData());
    disk.mismatch.add('guru.draft.second');expect(s.restoreBackup({data:s.emptyData(),drafts:[{key:'edit',value:{text:'Imported'}},{key:'second',value:{text:'Also imported'}}]})).toMatchObject({ok:false,why:'blocked'});
    expect(disk.getItem('guru.draft.edit')).toBe(original);expect(disk.getItem('guru.draft.second')).toBeNull();expect(s.getData()).toEqual(before)
    disk.mismatch.clear();disk.noWrite.add(s.DATA_KEY);disk.trace=[];
    expect(s.restoreBackup({data:s.emptyData(),drafts:[{key:'edit',value:{text:'Imported'}}]})).toMatchObject({ok:false,why:'full'});expect(s.getData()).toEqual(before);expect(disk.getItem('guru.draft.edit')).toBe(original)
    expect(disk.trace.indexOf('write:guru.draft.edit')).toBeLessThan(disk.trace.indexOf(`write:${s.DATA_KEY}`));expect(d.openDrafts()).toEqual([{key:'edit',value:{text:'Keep my words'}}])
  })

  it('5: a failed draft restore rolls back earlier drafts and leaves saved data untouched', async () => {
    const { s, a } = await tab(), d = await import('../../../src/state/drafts'); a.addPerson(fakePerson('a')); d.writeDraft('edit', { text: 'Earlier draft' }); d.flushDrafts()
    const before = copy(s.getData()), raw = disk.getItem('guru.draft.edit'); disk.noWrite.add('guru.draft.second'); disk.trace = []
    const result = s.restoreBackup({ data: { ...s.emptyData(), profile: { name: 'Imported person' } }, drafts: [{ key: 'edit', value: { text: 'Imported draft' } }, { key: 'second', value: { text: 'Another imported draft' } }] })
    expect(result).toMatchObject({ ok: false, why: 'full' }); expect(s.getData()).toEqual(before); expect(disk.getItem('guru.draft.edit')).toBe(raw)
    expect(d.openDrafts()).toEqual([{ key: 'edit', value: { text: 'Earlier draft' } }]); expect(disk.trace.includes(`write:${s.DATA_KEY}`)).toBe(false)
  })

  it('6: invalid numeric and calendar fields never get written and memory is the parsed read-back', async () => {
    const { s, a } = await tab(); a.addPerson({ ...fakePerson('a'), birth }); a.addMeeting(meeting)
    const invalid = [() => a.updatePerson('a', { birth: { utcOffset: Infinity } }), () => a.updateProfile({ birth: { ...birth, utcOffset: 20 } }), () => a.updateProfile({ currentPlace: { ...city, lat: NaN } }), () => a.updatePerson('a', { birth: { place: { ...city, lon: 181 } } }), () => a.updateMeeting('m', { start: '2026-02-30T12:00:00Z' }), () => a.updateMeeting('m', { minutes: Infinity }), () => a.updateMeeting('m', { minutes: Number.MAX_VALUE }), () => a.updateMeeting('m', { minutes: -1 })]
    for (const attempt of invalid) { const before = JSON.stringify(s.getData()), writes = disk.writes; expect(attempt()).toMatchObject({ ok: false, why: 'invalid' }); expect(JSON.stringify(s.getData())).toBe(before); expect(disk.writes).toBe(writes) }
    const broken = {...s.getData(),profile:{...s.getData().profile,currentPlace:{...city,lat:NaN}}};const before=s.getData(),writes=disk.writes;expect(s.replaceData(broken)).toMatchObject({ok:false,why:'invalid'});expect(s.restoreBackup(broken)).toMatchObject({ok:false,why:'invalid'});expect(s.getData()).toBe(before);expect(disk.writes).toBe(writes)
    let retained!: AppData
    expect(s.commit(d => { retained = d; d.profile.email = undefined; d.profile.name = 'Saved name' }).ok).toBe(true)
    expect(s.getData()).toEqual(JSON.parse(disk.getItem(s.DATA_KEY)!)); retained.profile.name = 'Mutated afterwards'; expect(s.getData().profile.name).toBe('Saved name')
  })

  it('7: a new birth without place or offset pins one device zone, while adding a place takes precedence', async () => {
    const { s, a } = await tab(), original = new Intl.DateTimeFormat().resolvedOptions()
    const zone = vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockReturnValue({ ...original, timeZone: 'Asia/Ho_Chi_Minh' })
    a.addPerson({ ...fakePerson('a'), birth }); a.updateProfile({ birth })
    expect(birth).not.toHaveProperty('zone');
    expect(s.getData().people[0].birth?.zone).toBe('Asia/Ho_Chi_Minh'); expect(s.getData().profile.birth?.zone).toBe('Asia/Ho_Chi_Minh')
    zone.mockReturnValue({ ...original, timeZone: 'America/Los_Angeles' }); a.updatePerson('a', { birth: { time: '09:00' } }); a.updateProfile({ birth: { time: '09:00' } })
    expect(s.getData().people[0].birth?.zone).toBe('Asia/Ho_Chi_Minh'); expect(s.getData().profile.birth?.zone).toBe('Asia/Ho_Chi_Minh')
    a.updatePerson('a', { birth: { place: { name: 'Made up Chicago', lat: 41, lon: -87, tz: 'America/Chicago' } } })
    const astro = await import('../../../src/engine/astro'); expect(astro.resolveOffset(astro.birthInputFrom(s.getData().people[0].birth)!)).toBe(-6)
  })

  it('8: lives is repaired and backed up only when supplied, independently of birth place', async () => {
    const { s, a } = await tab(); a.addPerson({ ...fakePerson('a'), birth: { ...birth, place: city }, lives: { ...city, name: 'Current city' } })
    expect(s.getData().people[0].lives?.name).toBe('Current city'); a.updatePerson('a', { lives: { lat: 22 } }); expect(s.getData().people[0].lives).toMatchObject({ name: 'Current city', lat: 22, lon: 105 })
    expect(s.importJson(s.exportJson()).people[0].lives).toEqual(s.getData().people[0].lives)
    const repaired = s.normalise({ ...s.getData(), people: [{ ...s.getData().people[0], lives: { name: 'Broken', lat: Infinity, lon: 0 } }, fakePerson('b')] })
    expect(repaired.people[0].lives).toBeUndefined(); expect(repaired.people[1].lives).toBeUndefined()
  })

  it('9: the supplied sample schedule uses workdays, Saturday dinner and yesterday-first check-ins in three zones', () => {
    for (const TZ of ['America/Los_Angeles', 'Asia/Ho_Chi_Minh', 'Europe/Berlin']) {
      const runs = JSON.parse(execFileSync(process.execPath, [fileURLToPath(new URL('./sample-fixture.cjs', import.meta.url))], { env: { ...process.env, TZ }, encoding: 'utf8' }))
      for (const run of runs) {
        expect(run.workWeekends, `${TZ} ${run.day}`).toEqual([]); expect(run.dinnerDays).toEqual([6]); expect(run.firstHour).toBe(15)
        expect(run.todayRated).toBe(false); expect(run.firstPulse).toBe(run.yesterday); expect(run.historySpan).toBeGreaterThanOrEqual(35)
      }
    }
  }, 15000)
})
it('3 and 7: an unchanged calendar import does not pin unrelated existing birth data',async()=>{
  const first=await tab(),entry={title:meeting.title,start:meeting.start,minutes:meeting.minutes,source:{calendar:'made-up',uid:'one'},people:[]};
  const data={...first.s.emptyData(),profile:{name:'Ari',birth},people:[{...fakePerson('a'),birth}],meetings:[{...meeting,source:{...entry.source,seen:{title:entry.title,start:entry.start,minutes:entry.minutes}}}]};
  disk.values.set(first.s.DATA_KEY,JSON.stringify(data));const {s,a}=await tab(),raw=disk.getItem(s.DATA_KEY),writes=disk.writes;
  expect(a.applyCalendar([{entry}])).toMatchObject({ok:true,value:{added:0,changed:0}});expect(disk.getItem(s.DATA_KEY)).toBe(raw);expect(disk.writes).toBe(writes);expect(s.getData().rev).toBe(0)
})

it('round 3: recording an old meeting uses its end, preserves newer contacts and restores earlier values on undo', async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  try {
    vi.setSystemTime(new Date('2027-01-08T12:00:00Z'))
    const { s, a } = await tab(), earlier = '2027-01-01T10:00:00Z', newer = '2027-01-07T10:00:00Z'
    expect(s.commit(d => {
      d.people = [{ ...fakePerson('a'), lastContact: earlier }, { ...fakePerson('b'), lastContact: newer }, fakePerson('c')]
      d.meetings = [{ ...meeting, start: '2027-01-04T12:00:00Z', minutes: 45, attendeeIds: ['a', 'b', 'c'] }]
    }).ok).toBe(true)
    const saved = a.saveDebrief({ meetingId: 'm', outcome: 'well', personIds: ['a', 'b', 'c'], note: 'Agreed the next step' })
    expect(saved.ok).toBe(true)
    expect(s.getData().people.map(p => p.lastContact)).toEqual(['2027-01-04T12:45:00.000Z', newer, '2027-01-04T12:45:00.000Z'])
    expect(s.getData().meetings[0].debriefAt).toBe('2027-01-08T12:00:00.000Z')
    expect(s.getData().people[0].notes[0].at).toBe('2027-01-08T12:00:00.000Z')
    expect(saved.ok && saved.undo?.().ok).toBe(true)
    expect(s.getData().people.map(p => p.lastContact)).toEqual([earlier, newer, undefined])
    const contacted = a.markContacted('a', '2027-01-06T10:00:00Z')
    expect(contacted.ok).toBe(true)
    expect(a.markContacted('a', '2027-01-05T10:00:00Z').ok).toBe(true)
    expect(a.markContacted('a', '2027-02-30T10:00:00Z')).toMatchObject({ ok: false, why: 'invalid' })
    expect(s.getData().people[0].lastContact).toBe('2027-01-06T10:00:00Z')
    expect(contacted.ok && contacted.undo?.().ok).toBe(true)
    expect(s.getData().people[0].lastContact).toBe(earlier)
    expect(a.updateMeeting('m', { start: '2027-01-08T13:00:00Z' }).ok).toBe(true)
    const future = a.saveDebrief({ meetingId: 'm', outcome: 'mixed', personIds: ['c'] })
    expect(future.ok).toBe(true)
    expect(s.getData().people[2].lastContact).toBe('2027-01-08T12:00:00.000Z')
    expect(future.ok && future.undo?.().ok).toBe(true)
    expect(s.getData().people[2].lastContact).toBeUndefined()
  } finally { vi.useRealTimers() }
})


describe('round 4: imports and failed storage writes', () => {
  it('2: one shared import contract takes file previews through both save actions', async () => {
    expectTypeOf<ActionCalendarPlan>().toEqualTypeOf<CalendarPlan>()
    expectTypeOf<ServiceCalendarPlan>().toEqualTypeOf<CalendarPlan>()
    expectTypeOf<ActionPeoplePlan>().toEqualTypeOf<PeoplePlan>()
    expectTypeOf<ServicePeoplePlan>().toEqualTypeOf<PeoplePlan>()
    const { s, a } = await tab()
    const person: PersonDraft = { name: 'Test Ari', email: 'ari@example.invalid' }
    const people: PeoplePlan = { added: [person], changed: [], questions: [], same: 0, skipped: [] }
    expect(a.applyPeople(people.added.map(draft => ({ draft }))).ok).toBe(true)
    const fields: MeetingField[] = ['title'], entry: CalendarEntry = { title: 'Test conversation', start: meeting.start, minutes: 30, people: [], source: { calendar: 'test', uid: 'shared' } }
    const calendar: CalendarPlan = { file: 'Test calendar', range: { from: '2026-03-01', to: '2026-04-01' }, added: [entry], changed: [], conflicts: [], cancelled: [], checkTime: [], birthdays: [], skipped: [] }
    expect(a.applyCalendar(calendar.added.map(entry => ({ entry }))).ok).toBe(true)
    calendar.changed.push({ id: s.getData().meetings[0].id, entry: { ...entry, title: 'Changed title' }, fields })
    expect(a.applyCalendar(calendar.changed.map(change => ({ ...change, take: change.fields }))).ok).toBe(true)
    expect(s.getData().people[0].name).toBe(person.name)
    expect(s.getData().meetings[0].title).toBe('Changed title')
  })

  it('3: an unconfirmed write restores the earlier text for edits, restore, recovery and erase, or removes a new key', async () => {
    for (const operation of ['commit', 'restore', 'recover', 'erase', 'new-key']) for (const mode of ['throw', 'mismatch']) {
      vi.restoreAllMocks(); disk = new FaultStorage(); vi.stubGlobal('localStorage', disk)
      const { s, a } = await tab(); a.addPerson(fakePerson('a')); s.setBeta({ unlocked: true })
      const raw = disk.getItem(s.DATA_KEY), before = copy(s.getData())
      if (operation === 'erase') disk.noRemove.add(s.DATA_KEY)
      const originalGet = disk.getItem.bind(disk), originalSet = disk.setItem.bind(disk)
      let confirmation = false, tripped = false, keyWritten = ''
      const target = (key: string) => operation === 'new-key' ? key.startsWith('guru.test.') : key === s.DATA_KEY
      vi.spyOn(disk, 'setItem').mockImplementation((key, text) => { originalSet(key, text); if (target(key) && !tripped) { confirmation = true; keyWritten = key } })
      vi.spyOn(disk, 'getItem').mockImplementation(key => {
        if (target(key) && confirmation) { confirmation = false; tripped = true; if (mode === 'throw') throw new DOMException('Read blocked', 'SecurityError'); return 'a different read-back' }
        return originalGet(key)
      })
      if (operation === 'new-key') {
        expect(() => s.preserveData('Sensitive backup text', 'test')).toThrow()
        expect(originalGet(keyWritten)).toBeNull()
      } else {
        const result = operation === 'commit' ? s.commit(d => { d.profile.name = 'Changed name' }) : operation === 'restore' ? s.restoreBackup(s.emptyData()) : operation === 'recover' ? s.recoverData(s.emptyData()) : await a.deleteEverything()
        expect(result, `${operation} ${mode}`).toMatchObject({ ok: false, why: 'blocked' })
        expect(originalGet(s.DATA_KEY), `${operation} ${mode}`).toBe(raw)
        expect(s.getData()).toEqual(before)
      }
    }
  })

  it('4: old draft words survive a failed rollback in the form, exported backup and next successful flush', async () => {
    const { s } = await tab(), drafts = await import('../../../src/state/drafts'), old = { text: 'Earlier words only stored on disk' }
    disk.setItem('guru.draft.edit', JSON.stringify(old))
    const set = disk.setItem.bind(disk); let editWrites = 0
    vi.spyOn(disk, 'setItem').mockImplementation((key, text) => {
      if (key === 'guru.draft.second' || (key === 'guru.draft.edit' && ++editWrites > 1)) throw new DOMException('Full', 'QuotaExceededError')
      set(key, text)
    })
    expect(s.restoreBackup({ data: s.emptyData(), drafts: [{ key: 'edit', value: { text: 'Imported words' } }, { key: 'second', value: { text: 'Another draft' } }] })).toMatchObject({ ok: false, why: 'full' })
    expect(drafts.readDraft('edit', { text: '' })).toEqual(old)
    expect(drafts.openDrafts()).toContainEqual({ key: 'edit', value: old })
    expect(JSON.parse(s.exportJson()).drafts).toContainEqual({ key: 'edit', value: old })
    vi.restoreAllMocks(); drafts.flushDrafts()
    expect(JSON.parse(disk.getItem('guru.draft.edit')!)).toEqual(old)
  })

  it('5: undoing delete everything restores the latest contact saved by another tab', async () => {
    const first = await tab(); first.a.addPerson(fakePerson('a')); first.s.setBeta({ unlocked: true })
    const second = await tab(); second.a.updatePerson('a', { name: 'Latest name', phone: '5550103' })
    expect(first.s.getData().people[0].name).toBe('Ari Example')
    const erased = await first.a.deleteEverything()
    expect(erased.ok).toBe(true); expect(first.s.getData().people).toEqual([])
    expect(erased.ok && erased.undo?.().ok).toBe(true)
    expect(first.s.getData().people[0]).toMatchObject({ name: 'Latest name', phone: '5550103' })
  })

  it('6: an automatic calendar update preserves conflicting local fields, remembers seen values and obeys explicit choices', async () => {
    const { s, a } = await tab(), entry: CalendarEntry = { title: 'Calendar title', start: meeting.start, minutes: 30, place: 'Room A', people: [], source: { calendar: 'test', uid: 'conflict' } }
    a.applyCalendar([{ entry }]); const id = s.getData().meetings[0].id
    const local = { title: 'My title', start: '2026-03-10T14:00:00Z', minutes: 50, place: 'My room' }
    a.updateMeeting(id, local)
    const incoming = { ...entry, title: 'Calendar changed', start: '2026-03-10T15:00:00Z', minutes: 60, place: 'Room B' }
    expect(a.applyCalendar([{ entry: incoming }]).ok).toBe(true)
    expect(s.getData().meetings[0]).toMatchObject(local)
    expect(s.getData().meetings[0].source?.seen).toEqual({ title: incoming.title, start: incoming.start, minutes: incoming.minutes, place: incoming.place })
    const raw = disk.getItem(s.DATA_KEY), writes = disk.writes
    expect(a.applyCalendar([{ entry: incoming }])).toMatchObject({ ok: true, value: { added: 0, changed: 0 } })
    expect(disk.getItem(s.DATA_KEY)).toBe(raw); expect(disk.writes).toBe(writes)
    expect(a.applyCalendar([{ entry: incoming, take: ['title'] }]).ok).toBe(true)
    expect(s.getData().meetings[0]).toMatchObject({ ...local, title: incoming.title })
    const other = { ...entry, source: { ...entry.source, uid: 'no-conflict' } }
    a.applyCalendar([{ entry: other }]); const otherId = s.getData().meetings[1].id
    a.updateMeeting(otherId, { title: 'Keep another title' })
    a.applyCalendar([{ entry: { ...other, minutes: 45 } }])
    expect(s.getData().meetings[1]).toMatchObject({ title: 'Keep another title', minutes: 45 })
  })
})
