import { describe, expect, it } from 'vitest'
import type { AppData, Person } from '../../../src/types'
import { SAMPLE_BIRTH, samplePeople, sampleMeetings } from '../../../src/engine/sample'
import { bodyAt, jdFromDate, signOf } from '../../../src/engine/astro'
import { addDays, isoDate, zoneOffsetForLocal } from '../../../src/engine/dates'
import { framingFor, hasRomanceWording, WORK_ROLES, PERSONAL_ROLES } from '../../../src/engine/framing'
import { personSigns } from '../../../src/engine/synastry'
import { verifyMatch } from '../../../src/engine/verify'
import { normalise } from '../../../src/state/store'
import { peopleRows, personReading, prepFor, reachFor, searchPeople, someoneToReach } from '../../../src/reading/people'
import { checkText, sampleData } from './check'

const now = new Date(2027, 0, 7, 14, 8)
const person = (extra: Partial<Person> = {}): Person => ({ id: 'p', name: 'Chris', role: 'friend', circle: 'inner', notes: [], manual: [], followUps: [], createdAt: now.toISOString(), ...extra })
function sample(): AppData { const d = sampleData(SAMPLE_BIRTH); d.people = samplePeople(now); d.meetings = sampleMeetings(now); return d }

describe('people before a conversation', () => {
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

  it('offers Linh, excludes meetings and contact today and quiet weeks, and sends birthday messages only today', () => {
    const data = sample()
    expect(reachFor(data, 'sample-dana', now)?.messages.every(t => t.includes('Send the revised dates'))).toBe(true)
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
    expect(personMs).toBeLessThan(180); expect(listMs).toBeLessThan(120)
    console.log(JSON.stringify({ personMs, list200Ms: listMs }))
  })
})
