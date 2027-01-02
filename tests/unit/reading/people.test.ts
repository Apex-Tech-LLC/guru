import { describe, expect, it } from 'vitest'
import type { AppData, Person } from '../../../src/types'
import { SAMPLE_BIRTH, samplePeople, sampleMeetings } from '../../../src/engine/sample'
import { bodyAt, jdFromDate, signOf } from '../../../src/engine/astro'
import { addDays, isoDate, zoneOffsetForLocal } from '../../../src/engine/dates'
import { framingFor, hasRomanceWording, WORK_ROLES, PERSONAL_ROLES } from '../../../src/engine/framing'
import { firstName, possessive } from '../../../src/engine/names'
import { initials } from '../../../src/engine/people'
import { certainChart, crossAspects, personChart, personSigns } from '../../../src/engine/synastry'
import { PAIR_THEMES } from '../../../src/content/prep'
import type { PairPoint } from '../../../src/content/people'
import { clockAtPlace } from '../../../src/engine/sky'
import { verifyMatch } from '../../../src/engine/verify'
import { normalise } from '../../../src/state/store'
import { meetingRows, peopleRows, personReading, prepFor, reachFor, searchPeople, shared, someoneToReach } from '../../../src/reading/people'
import { readerOf } from '../../../src/reading/shared'
import { checkText, sampleData } from './check'
import { NOW, sam } from '../ask/check'
import { withDeviceZone } from '../../fixtures/leaf/chart'

const now = new Date(2027, 0, 7, 14, 8)
const person = (extra: Partial<Person> = {}): Person => ({ id: 'p', name: 'Chris', role: 'friend', circle: 'inner', notes: [], manual: [], followUps: [], createdAt: now.toISOString(), ...extra })
function sample(): AppData { const d = sampleData(SAMPLE_BIRTH); d.people = samplePeople(now); d.meetings = sampleMeetings(now); return d }

describe('people before a conversation', () => {
  it('opens all daily activity candidates without applying the other person’s home clock', () => withDeviceZone('America/Los_Angeles', () => {
    const data = sam(d => { d.settings.workdays = [] })
    for (const id of ['linh', 'dana']) {
      const p = data.people.find(p => p.id === id)!, chart = certainChart(personChart(p)!, p.birth!)
      p.lives = { name: 'Tokyo', lat: 35.68, lon: 139.69, tz: 'Asia/Tokyo' }
      const windows = shared(p, chart, readerOf(data, NOW), NOW, 8, [], Infinity, [11.5, 14], true)
      expect(windows.length).toBeGreaterThan(3)
      expect(windows.every(w => w.start.getHours() + w.start.getMinutes() / 60 >= 11.5 && w.end.getHours() <= 14)).toBe(true)
      if (id === 'dana') expect(windows.every(w => [1, 2, 3, 4, 5].includes(w.start.getDay()))).toBe(true)
      else expect(windows.some(w => [0, 6].includes(w.start.getDay()))).toBe(true)
      expect(shared(p, chart, readerOf(data, NOW), NOW, 8, [], 5, [11.5, 14], true)).toHaveLength(5)
      expect(shared(p, chart, readerOf(data, NOW), NOW, 8, [], 0, [11.5, 14], true)).toEqual([])
    }
  }))
  it('reads every role and sign at all three birthday levels, without guessing pronouns or using romance at work', () => {
    const data = sampleData(SAMPLE_BIRTH)
    for (const role of [...WORK_ROLES, ...PERSONAL_ROLES]) for (let month = 1; month <= 12; month++) for (const kind of ['full', 'partial', 'none']) {
      const md = `${String(month).padStart(2, '0')}-10`
      const p = person({ role, birth: kind === 'full' ? { ...SAMPLE_BIRTH, date: `1990-${md}` } : kind === 'partial' ? { monthDay: md, dateTier: 'estimated' } : undefined })
      data.people = [p]
      data.meetings = [{ id: 'm', title: 'Review', start: new Date(2027, 0, 8, 10).toISOString(), minutes: 30, attendeeIds: [p.id] }]
      const page = personReading(data, p.id, now)!, reach = reachFor(data, p.id, now)!
      const traits = [...page.rows, ...page.more, ...page.pair.easy, ...page.pair.hard]
      const block = prepFor(data, 'm', now)!.blocks[0]
      const text = [page.sub, page.countdown, page.today, ...traits.flatMap(x => [x.title, x.text]), ...reach.messages, reach.line, ...block.openers, ...block.do, ...block.skip, ...(page.keep ? [page.keep] : [])]
      text.forEach(t => checkText(t))
      expect(text.join(' ')).not.toMatch(/\b(he|she|him|her|his|hers)\b/i)
      expect(new Set([page.today, ...traits.map(x => x.text)]).size).toBe(1 + traits.length)
      if (framingFor(role) === 'workplace') {
        expect(hasRomanceWording(text.join(' '))).toBe(false)
        expect(page.lens).toBe('work')
      }
      if (kind === 'none') {
        expect(page.key).toBe('blank'); expect(page.numeral).toBeNull(); expect(page.rows).toEqual([])
        expect(page.signs.sun).toBeNull(); expect(page.facts.map(x => x.id)).toEqual(['birthday'])
      }
      if (kind === 'partial') {
        expect(page.key).toBe('blank'); expect(page.numeral).toBe(10); expect(page.shared).toEqual([])
        expect(page.pair).toEqual({ easy: [], hard: [] }); expect(page.signs.moon).toBeNull(); expect(page.signs.rising).toBeNull()
      }
      if (role === 'family') expect([...page.pair.easy, ...page.pair.hard].some(t => /first meeting/i.test(t.text))).toBe(false)
    }
  }, 30000)

  it('keeps birth certainty the same on the person page and in Verify Match, including cusp dates and leap days', () => {
    const data = sampleData()
    for (const md of ['03-14', '03-20', '03-21', '06-21', '09-23', '12-22', '02-29']) {
      const p = person({ birth: { monthDay: md, dateTier: 'estimated' } }); data.people = [p]
      const page = personReading(data, p.id, now)!, verified = verifyMatch({ name: p.name, role: p.role, monthDay: md, source: 'self' }, now)
      const sun = verified.facts.find(f => f.label === 'Sun sign')!
      expect(page.signs.sun).toBe(sun.tier === 'not_public' ? null : sun.value)
      if (md === '03-21') expect(page.signs.sun).toBeNull()
      if (md === '03-14') expect(page.signs.sun).toBe('Pisces')
    }
    const leap = person({ birth: { monthDay: '02-29' } }); data.people = [leap]
    expect(personReading(data, leap.id, new Date(2027, 1, 28, 12))!.countdown).toBe('Birthday today')
    for (const place of [undefined, SAMPLE_BIRTH.place]) for (let day = 1; day < 15; day++) {
      const date = `1990-03-${String(day).padStart(2, '0')}`, birth = { date, dateTier: 'verified' as const, place }
      const p = person({ birth }); data.people = [p]
      const signs = personSigns(p), from = Date.parse(`${date}T00:00:00Z`) - (place ? zoneOffsetForLocal(place.tz!, date, '00:00')! : 14) * 3600000
      const end = Date.parse(`${date}T00:00:00Z`) + 86400000 - (place ? zoneOffsetForLocal(place.tz!, date, '23:59')! : -12) * 3600000 - 1
      const a = signOf(bodyAt('Moon', jdFromDate(new Date(from))).lon).name, b = signOf(bodyAt('Moon', jdFromDate(new Date(end))).lon).name
      expect(signs.moon?.sign.name ?? null).toBe(a === b ? a : null)
      expect(signs.rising).toBeUndefined()
      const verify = verifyMatch({ name: p.name, role: p.role, date, place, source: 'self' }, now)
      expect(verify.facts.find(f => f.label === 'Moon sign')?.tier === 'not_public').toBe(!signs.moon)
    }
  })

  it('uses notes and contact without a birthday, and preserves the first word of names and readable initials', () => {
    const data = sampleData(); delete data.profile.birth
    for (const name of ['Minh Tran', 'Mom', 'Ánh Lê', 'J. Smith', 'Jean-Luc', '🌻', '👩🏽‍💻 Bay']) {
      const p = person({ name, manual: ['Ask about the move.'], lastContact: addDays(now, -35).toISOString(), notes: [{ id: 'n', text: 'Moving flats next month.', at: now.toISOString() }] }); data.people = [p]
      const page = personReading(data, p.id, now)!
      expect(page.first).toBe(name.split(' ')[0]); expect(page.initials).not.toBe('')
      expect(page.initials).not.toMatch(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])/u)
      expect(page.rows[0].text).toBe('Ask about the move.'); expect(page.notes[0].text).toBe('Moving flats next month.')
      expect(page.countdown).toBe('You talked 35 days ago'); checkText(page.today)
    }
  })

  it('does not name somebody only because a reminder is late: that stands in "To do today". A birthday still counts', () => {
    const data = sampleData(SAMPLE_BIRTH), friend = person({ id: 'late', name: 'Dana', lastContact: now.toISOString(), followUps: [{ id: 'f', text: 'Send the dates', due: '2027-01-05', createdAt: now.toISOString() }] })
    data.people = [friend]
    expect(someoneToReach(data, now)).toBeNull()
    expect(reachFor(data, 'late', now)?.reason).toBe('follow-up')
    data.people = [{ ...friend, lastContact: undefined, birth: { monthDay: '01-07', dateTier: 'estimated' } }]
    expect(someoneToReach(data, now)).toMatchObject({ first: 'Dana', reason: 'birthday' })
    data.people = []
    expect(someoneToReach(data, now)).toBeNull()
  })

  it('offers Linh, excludes meetings and contact today and quiet weeks, and sends birthday messages only today', () => {
    const data = sample()
    expect(reachFor(data, 'sample-dana', now)?.messages.every(t => !t.includes('Send the revised dates'))).toBe(true)
    expect(reachFor(data, 'sample-dana', now)?.line).toBe('“Send the revised dates” was due on Tuesday.')
    expect(someoneToReach(data, now)?.first).toBe('Linh')
    const linh = data.people.find(p => p.id === 'sample-linh')!
    expect(someoneToReach(data, now)?.note).toContain('Moving flats')
    linh.lastContact = now.toISOString(); expect(someoneToReach(data, now)).toBeNull()
    linh.lastContact = addDays(now, -35).toISOString(); linh.quietUntil = isoDate(addDays(now, 7)); expect(someoneToReach(data, now)).toBeNull()
    delete linh.quietUntil
    data.meetings.push({ id: 'late', title: 'Dinner', start: new Date(2027, 0, 7, 23, 30).toISOString(), minutes: 120, attendeeIds: [linh.id] })
    expect(someoneToReach(data, now)).toBeNull()
    data.meetings = []
    const dana = data.people[0]
    expect(reachFor(data, dana.id, now)?.messages.join(' ')).not.toMatch(/birthday/i)
    expect(reachFor(data, dana.id, addDays(now, 1))?.messages.every(t => /birthday/i.test(t))).toBe(true)
    data.people = [linh]; data.meetings = []
    expect(someoneToReach(data, new Date(2027, 0, 8, 0, 15))?.first).toBe('Linh')
  })

  it('keeps the report role when saved data is read back, with a workplace lens and no guessed facts', () => {
    const data = sampleData(), p = person({ role: 'report', birth: { ...SAMPLE_BIRTH, dateTier: 'not_public' } }); data.people = [p]
    const restored = normalise(JSON.parse(JSON.stringify(data)))
    expect(restored.people[0].role).toBe('report')
    const page = personReading(restored, p.id, now)!
    expect(page.sub).toBe('On your team'); expect(page.lens).toBe('work')
    expect(page.signs.sun).toBeNull(); expect(page.signs.moon).toBeNull(); expect(page.signs.rising).toBeNull()
    expect(page.keep).toBe('Chris is on your team, so GURU keeps this to work.')
  })

  it('counts contact by calendar day across the spring clock change, and makes a possessive from the written name', () => {
    const data = sampleData(), clock = new Date(2027, 2, 15, 0, 15)
    const p = person({ name: 'Chris', lastContact: new Date(2027, 2, 13, 23, 55).toISOString(), birth: { monthDay: '08-10', dateTier: 'estimated' } })
    data.people = [p]
    expect(reachFor(data, p.id, clock)!.line).toBe('2 days since you talked.')
    const page = personReading(data, p.id, clock)!
    expect([...page.rows, ...page.more].map(r => r.text).join(' ')).not.toContain("Chris's")
    data.settings.readingStyle = 'astro'
    const astro = personReading(data, p.id, clock)!
    expect([...astro.rows, ...astro.more].every(r => !!r.term)).toBe(true)
    data.settings.readingStyle = 'plain'
    expect([...personReading(data, p.id, clock)!.rows].every(r => !('term' in r))).toBe(true)
  })

  it('sorts urgency by dates and finds names, notes, titles and organizations without accents', () => {
    const data = sample(), list = peopleRows(data, now)
    expect(list[0].first).toBe('Dana')
    expect(list.find(p => p.first === 'Minh')!.live).toBe('Birthday in 6 days')
    const p = person({ id: 'anh', name: 'Ánh Đỗ', org: 'Cà Phê', title: 'Giám đốc', notes: [{ id: 'n', at: now.toISOString(), text: 'Đang chuyển nhà.' }] }); data.people.push(p)
    for (const query of ['anh do', 'ca phe', 'giam doc', 'dang chuyen']) expect(searchPeople(data, query).has(p.id)).toBe(true)
    const earlier = person({ id: 'z', name: 'Zed', followUps: [{ id: 'z-f', text: 'Send the dates', due: '2027-01-05', createdAt: now.toISOString() }] })
    const later = person({ id: 'a', name: 'Ana', followUps: [{ id: 'a-f', text: 'Send the number', due: '2027-01-06', createdAt: now.toISOString() }] })
    data.people = [later, earlier]; data.meetings = []
    expect(peopleRows(data, now).map(p => p.id)).toEqual(['z', 'a'])
  })

  it('says whom a meeting is with only when neither its title nor the page has said it', () => {
    const data = sampleData(SAMPLE_BIRTH)
    data.people = [person({ id: 'dana', name: 'Dana Whitfield', role: 'boss' }), person({ id: 'minh', name: 'Minh Tran', role: 'client' }), person({ id: 'an', name: 'An Le', role: 'coworker' })]
    data.meetings = ['One to one with Dana', 'Pricing call', 'Plan for DANA’s team'].map((title, i) => ({ id: `m${i}`, title, start: new Date(2027, 0, 8, 9 + i).toISOString(), minutes: 30, attendeeIds: i ? ['dana', 'minh', 'an'] : ['dana'] }))
    expect(meetingRows(data, '2027-01-08', now).map(m => m.with)).toEqual([null, 'Dana, Minh and An', 'Minh and An'])
    expect(meetingRows(data, '2027-01-08', now).map(m => m.time)).toEqual(['9\u00a0to\u00a09:30\u00a0am', '10\u00a0to\u00a010:30\u00a0am', '11\u00a0to\u00a011:30\u00a0am'])
    expect(personReading(data, 'minh', now)!.next!.with).toBe('Dana and An')
  })

  it('offers private shared times in both evenings and days off and invalidates when settings or a place change', () => {
    const data = sample(), p = data.people.find(p => p.id === 'sample-linh')!
    const page = personReading(data, p.id, now)!
    expect(page.shared).toHaveLength(3)
    expect(new Set(page.shared.map(w => isoDate(w.start))).size).toBe(3)
    for (const w of page.shared) {
      expect(w.start >= now).toBe(true)
      expect(w.start.getHours()).toBeGreaterThanOrEqual(data.settings.workdays.includes(w.start.getDay()) ? 18 : 9)
      expect(w.end.getHours()).toBeLessThanOrEqual(21)
    }
    data.settings.workdays = [0, 1, 2, 3, 4, 5, 6]
    expect(personReading(data, p.id, now)!.shared.every(w => w.start.getHours() >= 18)).toBe(true)
    p.lives = { name: 'Sài Gòn', lat: 10.8, lon: 106.6, tz: 'Asia/Ho_Chi_Minh' }
    for (const w of personReading(data, p.id, now)!.shared) {
      const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: p.lives.tz, hour: 'numeric', hourCycle: 'h23' }).format(w.start))
      expect(hour).toBeGreaterThanOrEqual(8); expect(hour).toBeLessThan(21)
    }
  })

  it('keeps cold person and 200-person list work within the slice ceilings', () => {
    const data = sample(); data.profile.birth = { ...SAMPLE_BIRTH, date: '1989-04-15' }
    const start = performance.now(); const page = personReading(data, 'sample-linh', now)!
    const personMs = performance.now() - start
    data.people = Array.from({ length: 200 }, (_, i) => person({ id: `p-${i}`, name: `Person ${i}`, birth: { monthDay: '02-29' } }))
    const listStart = performance.now(), list = peopleRows(data, now), listMs = performance.now() - listStart
    expect(page.shared.length).toBeGreaterThan(0); expect(list).toHaveLength(200)
    console.log(JSON.stringify({ personMs, list200Ms: listMs }))
    expect(personMs).toBeLessThan(600); expect(listMs).toBeLessThan(400)
  })

  it.each([
    ['Dr. Ana Ruiz', 'Ana'], ['Dr. Lee', 'Dr. Lee'], ['Mr Ana Ruiz', 'Ana'], ['Mrs. Ada Jones', 'Ada'],
    ['Ms. Ada Jones', 'Ada'], ['Miss Ada Jones', 'Ada'], ['Mx. Ada Jones', 'Ada'], ['Prof Ada Jones', 'Ada'],
    ['Professor Ada Jones', 'Ada'], ['Sir Ada Jones', 'Ada'], ['Madam Ada Jones', 'Ada'], ['dR. ANA RUIZ', 'ANA'],
    ['Anh Minh', 'Anh Minh'], ['Cô Nguyễn Thị Hoa', 'Cô Hoa'], ['Uncle Bob Smith', 'Uncle Bob'], ['Anh Nguyen', 'Anh'],
    ['Chị Trần Thị Mai', 'Chị Mai'], ['Bác Phạm Văn Long', 'Bác Long'], ['Auntie Ada Jones', 'Auntie Ada'],
    ['Nguyễn Văn Minh', 'Minh'], ['Tran Mai', 'Mai'], ['Minh Tran', 'Minh'], ['Hoang Nguyen', 'Hoang'],
    ['Lê Minh', 'Minh'], ['Ly Johnson', 'Ly'], ['Le Van Minh', 'Minh'], ['Le Minh', 'Le'], ['Vũ Mai', 'Mai'],
    ['Đỗ Văn An', 'An'], ['Jean-Luc Martin', 'Jean-Luc'], ['J. Smith', 'J.'], ['  Ana   Ruiz  ', 'Ana'],
    ['👩🏽‍💻 Bay', '👩🏽‍💻'], ['A\u0301nh Le', 'A\u0301nh'], ['Nguyễn Văn Mi\u0301nh', 'Mi\u0301nh'], ['', 'Someone'], ['   ', 'Someone'],
  ])('uses the name people call %j: %j', (name, expected) => {
    expect(firstName(name)).toBe(expected)
    const data = sampleData(); data.people = [person({ name })]
    const page = personReading(data, 'p', now)!
    expect(page.first).toBe(expected)
    expect(reachFor(data, 'p', now)!.messages.join(' ')).toContain(expected)
    expect(page.initials).not.toMatch(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])/u)
  })

  it('makes possessives and complete initials without a leading title', () => {
    expect(possessive('Dana')).toBe("Dana's"); expect(possessive('James')).toBe("James'")
    expect(initials('Dr. Ana Ruiz')).toBe('AR'); expect(initials('Dr. Lee')).toBe('L')
    expect(initials('👩🏽‍💻 Bay')).toBe('👩🏽‍💻B'); expect(initials('A\u0301nh Le')).toBe('ÁL')
  })

  it('never includes private notes, follow-ups, goals or meeting titles in a drafted message for any reason', () => {
    const data = sampleData()
    for (const role of ['boss', 'friend'] as const) for (const reason of ['birthday', 'follow-up', 'cold'] as const) {
      const p = person({ role, name: 'Dana', birth: { monthDay: reason === 'birthday' ? '01-07' : '06-10' }, lastContact: addDays(now, -40).toISOString(),
        manual: ['Private manual line'], notes: [{ id: 'n', text: 'Find out why Dana is upset', at: now.toISOString() }],
        followUps: [{ id: 'f', text: 'Ask about the secret project', due: reason === 'cold' ? '2027-02-01' : '2027-01-05', createdAt: now.toISOString() }] })
      data.people = [p]; data.meetings = [{ id: 'm', title: 'Private meeting title', goal: 'Private meeting goal', start: now.toISOString(), minutes: 30, attendeeIds: [p.id] }]
      const reach = reachFor(data, p.id, now)!
      expect(reach.reason).toBe(reason); expect(new Set(reach.messages).size).toBe(3)
      for (const text of [p.notes[0].text, p.followUps[0].text, p.manual[0], data.meetings[0].title, data.meetings[0].goal!]) expect(reach.messages.join(' ')).not.toContain(text)
      expect(reach.note).toBe(p.notes[0].text)
      if (reason === 'follow-up') expect(reach.line).toBe('“Ask about the secret project” was due on Tuesday.')
    }
  })

  it('preserves all the user’s own words, including duplicates, before adding distinct advice', () => {
    const data = sampleData(), text = '  We talked about our passion for bikes.  '
    const p = person({ role: 'boss', title: 'Head of Love', org: 'Passion & Co', birthSource: '  Love told me in person.  ',
      birth: { ...SAMPLE_BIRTH, place: { ...SAMPLE_BIRTH.place!, name: 'Love City' } },
      manual: [text, text], notes: ['n1', 'n2'].map(id => ({ id, text, at: now.toISOString() })),
      followUps: ['f1', 'f2'].map(id => ({ id, text, createdAt: now.toISOString() })) })
    data.people = [p]
    const page = personReading(data, p.id, now)!
    expect(page.open.map(f => f.text)).toEqual([text, text]); expect(page.notes.map(n => n.text)).toEqual([text, text])
    expect([...page.rows, ...page.more].slice(0, 2).map(r => [r.id, r.text])).toEqual([['manual-0', text], ['manual-1', text]])
    expect(page.sub).toBe('Your boss, Head of Love at Passion & Co'); expect(peopleRows(data, now)[0].sub).toBe('Your boss, Head of Love')
    expect(page.facts.find(f => f.id === 'place')!.title).toBe('Love City')
    expect(page.facts.find(f => f.id === 'birthday')!.sub).toBe(`Birthday. ${p.birthSource}`)
    const generated = page.today; p.manual = [`  ${generated}  `]; p.notes = []; p.followUps = []
    const again = personReading(data, p.id, now)!
    expect(again.rows[0].text).toBe(`  ${generated}  `); expect(again.today).not.toBe(generated)
  })

  it('guards templates before inserting names, including literal replacement characters', () => {
    const data = sampleData(SAMPLE_BIRTH)
    for (const name of ['Love', 'Passion', '$&', '$`', "$'", 'James']) {
      const p = person({ name, role: 'boss', birth: { ...SAMPLE_BIRTH } }); data.people = [p]
      data.meetings = [{ id: 'm', title: 'Review', start: now.toISOString(), minutes: 30, attendeeIds: [p.id] }]
      const page = personReading(data, p.id, now)!
      expect(page.today).toContain(name); expect(page.today).not.toContain('clear asks')
      expect(page.keep).toBe(`${name} is your boss, so GURU keeps this to work.`)
      expect(reachFor(data, p.id, now)!.messages.every(text => text.includes(name))).toBe(true)
      expect(prepFor(data, 'm', now)!.blocks[0].openers).toHaveLength(4)
      expect(JSON.stringify(page)).not.toMatch(/\{(?:name|they|them|their)/)
    }
    data.people[0].birth = undefined
    expect(personReading(data, 'p', now)!.signs.missing).toBe('Add a birthday to read more about James.')
    data.people[0].birth = { monthDay: '01-13' }
    expect(personReading(data, 'p', now)!.signs.missing).toBe('Add the birth year to read more about James.')
    data.people[0].birth = { ...SAMPLE_BIRTH, time: undefined }
    expect(personReading(data, 'p', now)!.signs.missing).toBe('Add the birth time and city to see how James comes across.')
  })

  it('asks for what is missing once, in the place of the traits or beside the fact', () => {
    const data = sampleData(SAMPLE_BIRTH), cusp = { ...SAMPLE_BIRTH, date: '1990-04-20', time: undefined, place: undefined }
    for (const birth of [undefined, { monthDay: '01-13' }, { monthDay: '04-20' }, { ...SAMPLE_BIRTH, time: undefined }, cusp]) {
      data.people = [person({ name: 'James', role: 'boss', birth })]
      const page = personReading(data, 'p', now)!, asks = page.facts.filter(f => f.sub === page.signs.missing).length
      expect(page.facts.some(f => f.tag === 'Not known')).toBe(true)
      expect(asks).toBe(page.rows.length ? 1 : 0)
    }
  })

  it('uses the closer aspect once when the same pair theme has easy and hard links', () => {
    const data = sample(), p = data.people[0], page = personReading(data, p.id, now)!
    const all = [...page.pair.easy, ...page.pair.hard]
    expect(all.length).toBeGreaterThan(1); expect(new Set(all.map(r => r.title)).size).toBe(all.length)
    const aspects = crossAspects(certainChart(personChart({ birth: data.profile.birth })!, data.profile.birth!), certainChart(personChart(p)!, p.birth!))
    for (const row of all) {
      const theme = Object.keys(PAIR_THEMES).find(k => PAIR_THEMES[k as PairPoint] === row.title.toLowerCase()) as PairPoint
      expect(theme).toBeTruthy()
      const closest = aspects.find(a => (['Sun', 'Moon'].includes(a.mine) ? a.theirs : a.mine) === theme)!
      expect(page.pair[closest.feel < 0 ? 'hard' : 'easy']).toContainEqual(row)
    }
    expect(all.map(r => r.title)).not.toEqual(expect.arrayContaining(['Help with pace', 'Care with pace']))
  })

  it('repairs unknown saved zones while keeping browser-supported aliases', () => {
    const data = sampleData(SAMPLE_BIRTH), p = person({ birth: { ...SAMPLE_BIRTH }, lives: { name: 'Sài Gòn', lat: 10.82, lon: 106.63, tz: 'Saigon' } })
    data.people = [p]
    const restored = normalise(data)
    expect(restored.people[0].lives!.tz).toBeUndefined()
    expect(() => personReading(restored, p.id, now)).not.toThrow()
    for (const tz of ['Asia/Saigon', 'US/Pacific', 'UTC']) {
      p.lives!.tz = tz
      expect(normalise(data).people[0].lives!.tz).toBe(tz)
    }
  })

  it('keeps an Auckland boss inside the saved work hours and workdays', () => withDeviceZone('America/Los_Angeles', () => {
    const data = sample(), p = data.people[0]
    data.settings.workHours = [8, 16]; data.settings.workdays = [1, 2, 3, 4, 5]
    p.lives = { name: 'Auckland', lat: -36.85, lon: 174.76, tz: 'Pacific/Auckland' }
    const windows = personReading(data, p.id, now)!.shared
    expect(windows.length).toBeGreaterThan(0)
    for (const window of windows) for (const t of [window.start, window.end]) {
      const clock = clockAtPlace(t, p.lives)
      expect(clock.minute).toBeGreaterThanOrEqual(480); expect(clock.minute).toBeLessThanOrEqual(960)
      expect(data.settings.workdays).toContain(new Date(Date.UTC(clock.year, clock.month - 1, clock.day)).getUTCDay())
    }
  }))

  it.each([
    ['she', 'she wants', 'she does', 'her'], ['he', 'he wants', 'he does', 'his'], ['they', 'they want', 'they do', 'their'],
  ] as const)('carries the saved %s pronoun through the person page, today and prep', (pronoun, wants, does, possessive) => {
    const data = sampleData(), p = person({ name: 'Mom', role: 'family', pronoun, birth: { monthDay: '07-19' } })
    delete data.profile.birth
    data.people = [p]; data.meetings = [{ id: 'm', title: 'Lunch', start: now.toISOString(), minutes: 60, attendeeIds: [p.id] }]
    const page = personReading(data, p.id, now)!, rows = [...page.rows, ...page.more]
    expect(rows.find(r => r.id === 'quiet')!.text).toBe(`Ask Mom whether ${wants} company or a little quiet.`)
    expect(rows.find(r => r.id === 'thanks')!.text).toBe(`Thank Mom for the small things ${does} without being asked.`)
    const advice = new Set<string>(), todays = new Set<string>()
    for (let i = 0; i < 30; i++) {
      const day = addDays(now, i)
      data.meetings[0].start = day.toISOString()
      const block = prepFor(data, 'm', day)!.blocks[0]
      ;[...block.openers, ...block.do, ...block.skip].forEach(text => { advice.add(text); expect(text).not.toMatch(/[{}]/) })
      todays.add(personReading(data, p.id, day)!.today)
    }
    expect(advice.has(`Ask if ${wants} advice before offering it.`)).toBe(true)
    expect(todays.has(`Ask Mom about the thing ${pronoun} last mentioned.`)).toBe(true)
    expect(todays.has(`Ask Mom how ${possessive} week is going.`)).toBe(true)
  })
})


it('keeps the five person pages identical when the new shared search options are omitted', () => {
  withDeviceZone('America/Los_Angeles', () => {
    const data = sam(), expected = {"dana":[["2027-01-07T23:10:00.000Z","2027-01-08T00:10:00.000Z",65.35582673],["2027-01-12T22:50:00.000Z","2027-01-12T23:50:00.000Z",70.3375819],["2027-01-13T23:10:00.000Z","2027-01-14T00:10:00.000Z",69.80891198]],"priya":[["2027-01-11T17:00:00.000Z","2027-01-11T18:00:00.000Z",62.99921894],["2027-01-12T22:50:00.000Z","2027-01-12T23:50:00.000Z",50.01335795],["2027-01-14T23:00:00.000Z","2027-01-15T00:00:00.000Z",49.58409065]],"alex":[["2027-01-08T23:50:00.000Z","2027-01-09T00:50:00.000Z",64.22043663],["2027-01-11T22:40:00.000Z","2027-01-11T23:40:00.000Z",63.84560548],["2027-01-13T23:10:00.000Z","2027-01-14T00:10:00.000Z",55.14934095]],"linh":[["2027-01-13T04:00:00.000Z","2027-01-13T05:00:00.000Z",59.63063593],["2027-01-14T02:20:00.000Z","2027-01-14T03:20:00.000Z",52.65924615],["2027-01-15T03:20:00.000Z","2027-01-15T04:20:00.000Z",54.69880255]],"mom":[["2027-01-09T03:10:00.000Z","2027-01-09T04:10:00.000Z",60.03715915],["2027-01-14T02:50:00.000Z","2027-01-14T03:50:00.000Z",63.42174916],["2027-01-15T03:30:00.000Z","2027-01-15T04:30:00.000Z",56.9565621]]}
    for (const [id, windows] of Object.entries(expected)) {
      const actual = personReading(data, id, NOW)!.shared
      expect(actual.map(w => [w.start.toISOString(), w.end.toISOString(), Number(w.level.toFixed(8))])).toEqual(windows)
      expect(actual.every(w => Number.isFinite(w.mine) && Number.isFinite(w.theirs))).toBe(true)
    }
  })
})
