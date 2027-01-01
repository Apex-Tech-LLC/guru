import { describe, expect, it } from 'vitest'
import { anglesAt, birthJd, bodyAt, resolveOffset, SIGNS, signOf, type SignName } from '../../src/engine/astro'
import { answer, applyMilestones, candidates, createDiscovery, nextQuestion, result, undo, type DiscoveryBirth, type DiscoveryState, type Milestone } from '../../src/engine/discovery'
import { DISCOVERY_BOTH, DISCOVERY_PROMPTS, DISCOVERY_RESULTS, type DiscoveryPart } from '../../src/content/discovery'
import { vietnamClockNote } from '../../src/engine/lunar'

const place = { lat: 10.78, lon: 106.7, tz: 'Asia/Ho_Chi_Minh' }
const birth: DiscoveryBirth = { date: '2024-01-01', place }
const jdEpoch = 2440587.5
const minutes = (clock: string) => { const [h, m] = clock.split(':').map(Number); return h * 60 + m }
const width = (from: string, to: string) => (minutes(to) - minutes(from) + 1440) % 1440 || 1440
const inside = (time: string, from: string, to: string) => (minutes(time) - minutes(from) + 1440) % 1440 < width(from, to)

function finish(initial: DiscoveryState, choose: (state: DiscoveryState) => string): DiscoveryState {
  let state = initial
  while (nextQuestion(state)) {
    const question = nextQuestion(state)!
    expect(question.options.length).toBeGreaterThanOrEqual(2)
    expect(question.options.length).toBeLessThanOrEqual(4)
    expect(state.answers.length).toBeLessThan(7)
    state = answer(state, question.id, choose(state))
  }
  return state
}

function chooseSign(state: DiscoveryState, sign: SignName, part: DiscoveryPart): string {
  const question = nextQuestion(state)!
  const prompt = DISCOVERY_PROMPTS.find(p => question.id.startsWith(`${p.id}-`))!
  if (prompt.part !== part) return 'both'
  const id = prompt.options[sign].id
  return question.options.some(o => o.id === id) ? id : 'both'
}

function random(seed: number): () => number {
  let state = seed >>> 0
  return () => { state = (Math.imul(state, 1664525) + 1013904223) >>> 0; return state / 4294967296 }
}

describe('Find my chart: answer, reload, Back and choose an honest result', () => {
  it('lets each possible Rising sign win within seven blind questions', () => {
    const initial = createDiscovery(birth)
    expect(new Set(initial.candidates.map(c => c.rising)).size).toBe(12)
    expect(initial.candidates).toHaveLength(12)
    expect(new Set(initial.candidates.map(c => c.moon)).size).toBe(1)
    let won = 0
    for (const { name } of SIGNS) {
      const state = finish(initial, s => chooseSign(s, name, 'rising'))
      const outcome = result(state)
      expect(outcome.ranked[0].rising, name).toBe(name)
      expect(['clear', 'leaning'], name).toContain(outcome.confidence)
      expect(state.answers.length).toBeLessThanOrEqual(7)
      won++
    }
    console.info(`Discovery Rising choices: ${won}/12 (${won / 12 * 100}%)`)
  })

  it('keeps a Moon-only boundary separate and lets either answer win without a place', () => {
    // 2024-01-03 crosses from Virgo to Libra in UTC; no invented Rising or angles.
    const initial = createDiscovery({ date: '2024-01-03', utcOffset: 0 })
    expect(initial.candidates).toHaveLength(2)
    expect(initial.candidates.every(c => c.rising === null)).toBe(true)
    expect(initial.candidates.map(c => c.moon)).toEqual(['Virgo', 'Libra'])
    for (const c of initial.candidates) {
      const state = finish(initial, s => chooseSign(s, c.moon, 'moon'))
      expect(state.answers.every(a => a.questionId.startsWith('d04-') || a.questionId.startsWith('d05-'))).toBe(true)
      expect(result(state).ranked[0].moon).toBe(c.moon)
      expect(result(state).confidence).toBe('leaning')
    }
  })

  it('distinguishes every Moon sign when it differs, without any Rising questions', () => {
    const tested = new Set<SignName>()
    let won = 0
    // A real lunar month contains each sign boundary. No invented candidate signs.
    for (let i = 0; i < 30; i++) {
      const date = new Date(Date.UTC(2024, 0, 1 + i)).toISOString().slice(0, 10)
      const start = birthJd({ date, time: '00:00', utcOffset: 0 })
      if (signOf(bodyAt('Moon', start).lon).name === signOf(bodyAt('Moon', start + 1436 / 1440).lon).name) continue
      const state = createDiscovery({ date, utcOffset: 0 })
      expect(state.candidates).toHaveLength(2)
      for (const c of state.candidates) {
        const done = finish(state, s => chooseSign(s, c.moon, 'moon'))
        expect(result(done).ranked[0].moon).toBe(c.moon)
        expect(['clear', 'leaning']).toContain(result(done).confidence)
        tested.add(c.moon)
        won++
      }
    }
    expect(tested.size).toBe(12)
    console.info(`Discovery Moon choices: ${won}/${won} (100%), all ${tested.size} signs on real boundary dates`)
  })

  it('leaves shares alone for Both, restores exactly on Back, and resumes after JSON reload', () => {
    const initial = createDiscovery(birth)
    const question = nextQuestion(initial)!
    const after = answer(initial, question.id, question.options[0].id)
    expect(undo(after)).toEqual(initial)
    const second = nextQuestion(after)!
    const afterSecond = answer(after, second.id, second.options[0].id)
    expect(undo(afterSecond)).toEqual(after)
    const saved = JSON.parse(JSON.stringify(afterSecond)) as DiscoveryState
    expect(nextQuestion(saved)).toEqual(nextQuestion(afterSecond))
    expect(result(saved)).toEqual(result(afterSecond))
    expect(nextQuestion(createDiscovery(birth))).toEqual(question)
    expect(answer(initial, 'stale-question', 'p17')).toBe(initial)
    expect(answer(initial, question.id, 'missing-option')).toBe(initial)
    const skipped = finish(initial, () => 'both')
    expect(skipped.answers.length).toBeGreaterThan(0)
    expect(skipped.candidates).toEqual(initial.candidates)
    expect(result(skipped).confidence).toBe('open')
    expect(result(skipped).text).toContain('did not settle it')
    expect(initial.answers).toEqual([])
  })

  it('shows only differences, never repeats a line as fresh evidence, and stops with nothing to compare', () => {
    const initial = createDiscovery(birth, { from: '06:00', to: '10:00' })
    const seen = new Set<string>()
    finish(initial, state => {
      const question = nextQuestion(state)!
      for (const option of question.options) {
        expect(seen.has(option.id)).toBe(false)
        seen.add(option.id)
      }
      return question.options[0].id
    })
    const single = createDiscovery({ date: '2024-01-01', utcOffset: 0 })
    expect(single.candidates).toHaveLength(1)
    expect(nextQuestion(single)).toBeNull()
    expect(result(single).confidence).toBe('open')
  })

  it('gives fewer than 15% clear results for 500 seeded random answers, including binary windows', () => {
    const initial = createDiscovery(birth)
    const four = { ...initial, candidates: initial.candidates.slice(0, 4) }
    const two = { ...initial, candidates: initial.candidates.slice(0, 2) }
    const inputs = [initial, two, four, createDiscovery({ date: '2024-01-03', utcOffset: 0 })]
    const counts = { clear: 0, leaning: 0, open: 0 }
    for (let i = 0; i < 500; i++) {
      const rng = random(i + 1)
      const state = finish(inputs[i % inputs.length], s => {
        const options = nextQuestion(s)!.options
        return options[Math.floor(rng() * options.length)].id
      })
      counts[result(state).confidence]++
    }
    console.info(`Discovery random clear: ${counts.clear}/500 (${counts.clear / 5}%), leaning: ${counts.leaning}/500 (${counts.leaning / 5}%), open: ${counts.open}/500 (${counts.open / 5}%)`)
    expect(counts.clear).toBeLessThan(75)
  })

  it('can be clear with three distinct answers, but treats three binary answers as only a leaning', () => {
    const initial = createDiscovery(birth)
    const four = { ...initial, candidates: initial.candidates.slice(0, 4) }
    const target = four.candidates[0].rising!
    const decisive = finish(four, s => chooseSign(s, target, 'rising'))
    expect(decisive.answers).toHaveLength(3)
    expect(result(decisive).confidence).toBe('clear')
    const two = { ...initial, candidates: initial.candidates.slice(0, 2) }
    expect(result(finish(two, s => chooseSign(s, target, 'rising'))).confidence).toBe('leaning')
    const first = nextQuestion(four)!
    expect(result(answer(four, first.id, first.options[0].id)).confidence).toBe('open')
  })

  it('brings the three group winners together after a full-day first round', () => {
    let state = createDiscovery(birth)
    const winners: SignName[] = []
    for (let i = 0; i < 3; i++) {
      const q = nextQuestion(state)!
      expect(q.id).toBe(`d01-${i + 1}`)
      const selected = q.options[0].id
      const sign = SIGNS.find(s => DISCOVERY_PROMPTS[0].options[s.name].id === selected)!.name
      winners.push(sign)
      state = answer(state, q.id, selected)
    }
    const final = nextQuestion(state)!
    expect(final.options).toHaveLength(3)
    expect(new Set(final.options.map(o => o.id))).toEqual(new Set(winners.map(s => DISCOVERY_PROMPTS[1].options[s].id)))
  })
})

describe('Find my chart: birth clocks, real boundaries and speed', () => {
  it('retains a Moon-only change even when the Rising stays the same', () => {
    const options = candidates({ date: '2024-01-03', place: { lat: 0, lon: 0 }, utcOffset: 0 })
    const change = options.find((c, i) => i > 0 && c.moon !== options[i - 1].moon && c.rising === options[i - 1].rising)
    expect(change).toBeDefined()
    expect(options.reduce((sum, c) => sum + c.share, 0)).toBeCloseTo(1, 12)
    for (const c of options) {
      expect(inside(c.mid, c.from, c.to)).toBe(true)
      const jd = birthJd({ date: '2024-01-03', time: c.mid, utcOffset: 0 })
      expect(signOf(bodyAt('Moon', jd).lon).name).toBe(c.moon)
    }
  })

  it('keeps every real combination when a full day needs more than twelve windows', () => {
    const options = candidates({ date: '1990-01-01', place })
    expect(options).toHaveLength(14)
    expect(new Set(options.map(c => c.rising)).size).toBe(12)
    expect(new Set(options.map(c => c.moon)).size).toBe(2)
    expect(options.reduce((sum, c) => sum + width(c.from, c.to), 0)).toBe(1440)
    expect(options.reduce((sum, c) => sum + c.share, 0)).toBeCloseTo(1, 12)
  })

  it('sweeps both parts of night on the same birth date and accounts for every minute', () => {
    const options = candidates(birth, { from: '22:00', to: '05:00' })
    expect(options.reduce((sum, c) => sum + width(c.from, c.to), 0)).toBe(420)
    expect(options.reduce((sum, c) => sum + c.share, 0)).toBeCloseTo(1, 12)
    for (const c of options) {
      expect(inside(c.mid, '22:00', '05:00')).toBe(true)
      const b = { date: birth.date, time: c.mid, lat: place.lat, lon: place.lon, tz: place.tz }
      const jd = birthJd(b)
      expect(signOf(bodyAt('Moon', jd).lon).name).toBe(c.moon)
      expect(signOf(anglesAt(new Date((jd - jdEpoch) * 86400000), place.lat, place.lon).asc).name).toBe(c.rising)
    }
  })

  it('handles Oslo in June, Ushuaia and polar jumps with bounded four-minute sweeps', () => {
    for (const p of [{ lat: 59.91, lon: 10.75, tz: 'Europe/Oslo' }, { lat: -54.8, lon: -68.3, tz: 'America/Argentina/Ushuaia' }, { lat: 89, lon: 15, tz: 'UTC' }]) {
      const options = candidates({ date: '2000-06-21', place: p })
      expect(options.length).toBeGreaterThan(0)
      expect(options.length).toBeLessThanOrEqual(360)
      expect(options.every(c => Number.isFinite(c.share) && c.share > 0 && inside(c.mid, c.from, c.to))).toBe(true)
      expect(options.reduce((sum, c) => sum + c.share, 0)).toBeCloseTo(1, 12)
    }
  })

  it('uses Saigon historical clocks, northern clocks and an explicit manual offset', () => {
    for (const date of ['1968-05-01', '1976-05-01']) {
      const b = { date, place }
      const historical = vietnamClockNote(date, 'south').offset
      expect(resolveOffset({ date, time: '12:00', tz: place.tz })).toBe(historical)
      expect(candidates(b)).toEqual(candidates({ ...b, utcOffset: historical }))
      expect(candidates({ ...b, utcOffset: 6 })).toEqual(candidates({ date, place: { ...place, tz: 'UTC' }, utcOffset: 6 }))
    }
    const north = { ...place, lat: 21.03, lon: 105.85, tz: 'Asia/Bangkok' }
    expect(candidates({ date: '1968-05-01', place: north })).toEqual(candidates({ date: '1968-05-01', place: north, utcOffset: 7 }))
  })

  it('uses the saved zone without a place and gives the same candidates on two device zones', () => {
    const original = process.env.TZ
    const clocks: DiscoveryBirth[] = [
      { date: '2024-01-03' },
      { date: '2024-01-03', zone: 'America/New_York' },
      { date: '2024-01-03', zone: 'Asia/Kolkata' },
      { date: '2024-01-03', zone: 'America/New_York', utcOffset: 0 },
      { date: '2024-01-03', place: { lat: 0, lon: 0 } },
    ]
    const devices = ['Pacific/Honolulu', 'Europe/Helsinki']
    const observed = new Set<string>()
    const results = []
    try {
      for (const zone of devices) {
        process.env.TZ = zone
        observed.add(Intl.DateTimeFormat().resolvedOptions().timeZone)
        results.push(clocks.map(b => candidates(b)))
      }
      expect(observed.size).toBe(2)
      expect(results[0]).toEqual(results[1])
      expect(results[0][0]).toEqual(candidates({ date: '2024-01-03', utcOffset: 7 }))
      expect(results[0][1]).toEqual(candidates({ date: '2024-01-03', utcOffset: -5 }))
      expect(results[0][2]).toEqual(candidates({ date: '2024-01-03', utcOffset: 5.5 }))
      expect(results[0][3]).toEqual(candidates({ date: '2024-01-03', utcOffset: 0 }))
      expect(results[0][4]).toEqual(candidates({ ...clocks[4], utcOffset: 0 }))
      expect(results[0][0]).not.toEqual(results[0][3])
      expect(candidates({ ...birth, zone: 'America/New_York' })).toEqual(candidates(birth))
    } finally {
      if (original === undefined) delete process.env.TZ
      else process.env.TZ = original
    }
  })

  it('uses each side of a spring clock change and excludes clocks that did not occur', () => {
    const p = { lat: 40.71, lon: -74.01, tz: 'America/New_York' }
    const b = { date: '2024-03-10', place: p }
    expect(candidates(b, { from: '00:00', to: '02:00' })).toEqual(candidates({ ...b, utcOffset: -5 }, { from: '00:00', to: '02:00' }))
    expect(candidates(b, { from: '03:00', to: '05:00' })).toEqual(candidates({ ...b, utcOffset: -4 }, { from: '03:00', to: '05:00' }))
    const options = candidates(b)
    expect(options.reduce((sum, c) => sum + width(c.from, c.to), 0)).toBe(1380)
    expect(candidates(b, { from: '02:00', to: '03:00' })).toEqual([])
    expect(candidates({ ...b, utcOffset: -5 }).reduce((sum, c) => sum + width(c.from, c.to), 0)).toBe(1440)
  })

  it('returns a full day plus the first question within the 300 ms budget (3x test ceiling)', () => {
    const start = performance.now()
    const state = createDiscovery(birth)
    expect(nextQuestion(state)).not.toBeNull()
    const elapsed = performance.now() - start
    console.info(`Discovery full day + first question: ${elapsed.toFixed(1)} ms (budget 300 ms)`)
    expect(elapsed).toBeLessThan(900)
  })

  it('applies optional years once, keeps answers and Undo, and samples eight years within budget', () => {
    const fullDay = createDiscovery(birth)
    const initial = { ...fullDay, candidates: fullDay.candidates.slice(0, 4) }
    const target = initial.candidates[0].rising!
    const first = nextQuestion(initial)!
    const once = answer(initial, first.id, chooseSign(initial, target, 'rising'))
    const second = nextQuestion(once)!
    const answered = answer(once, second.id, chooseSign(once, target, 'rising'))
    const order = result(answered).ranked
    expect(order[0].score - order[1].score).toBeGreaterThan(2)
    expect(result(once).confidence).toBe('open')
    expect(result(answered).confidence).toBe('leaning')
    const years: Milestone[] = Array.from({ length: 8 }, (_, i) => ({ year: 2030 + i, kind: 'home' }))
    const start = performance.now()
    const fullYears = applyMilestones(fullDay, years)
    const elapsed = performance.now() - start
    console.info(`Discovery milestones: 8 years, ${fullYears.candidates.length} candidates, ${elapsed.toFixed(1)} ms (budget 200 ms)`)
    expect(elapsed).toBeLessThan(600)
    const state = applyMilestones(answered, years)
    expect(state.answers).toEqual(answered.answers)
    expect(state.candidates.every((c, i) => c.score >= answered.candidates[i].score && c.score <= answered.candidates[i].score + 2)).toBe(true)
    expect(state.candidates.some((c, i) => c.score > answered.candidates[i].score)).toBe(true)
    expect(result(state).ranked[0].id).toBe(order[0].id)
    expect(fullYears.candidates.every(c => c.score >= 0 && c.score <= 2)).toBe(true)
    expect(result(fullYears).confidence).toBe('open')
    const oneYear = applyMilestones(fullDay, [years[0]])
    const hit = oneYear.candidates.find(c => c.score === 2)!
    const missed = oneYear.candidates.find(c => c.score === 0)!
    expect(hit).toBeDefined()
    expect(missed).toBeDefined()
    // Even a full two-point lead from optional years alone is still open.
    expect(result({ ...oneYear, candidates: [hit, missed] }).confidence).toBe('open')
    expect(result(applyMilestones(once, years)).confidence).toBe('open')
    expect(applyMilestones(state, [...years, years[0]])).toEqual(state)
    expect(applyMilestones(state, [])).toEqual(answered)
    expect(undo(state)).toEqual(applyMilestones(once, years))
    const next = nextQuestion(state)!
    expect(undo(answer(state, next.id, next.options[0].id))).toEqual(state)
    expect(applyMilestones(createDiscovery({ date: '2024-01-03', utcOffset: 0 }), years).candidates.every(c => c.score === 0)).toBe(true)
  })
})

describe('Find my chart: blind, concrete, balanced wording', () => {
  it('provides 60 unique lines with opaque ids and no banned or revealing words', () => {
    expect(DISCOVERY_PROMPTS.filter(p => p.part === 'rising')).toHaveLength(3)
    expect(DISCOVERY_PROMPTS.filter(p => p.part === 'moon')).toHaveLength(2)
    const lines = DISCOVERY_PROMPTS.flatMap(p => Object.values(p.options))
    expect(lines).toHaveLength(60)
    expect(new Set(lines.map(l => l.id)).size).toBe(60)
    expect(new Set(lines.map(l => l.text)).size).toBe(60)
    // The supplied p22 uses "house" literally, and p63 uses "asks" as a verb.
    const banned = /\b(?:energy|energies|vibe|universe|cosmic|align|journey|embrace|navigate|unlock|harness|manifest|elevate|empower|tapestry|delve|destiny|fate|doom|curse|consider|chart|planet|sign|aspect|transit|retrograde)\b|\b(?:first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|eleventh|twelfth|\d+(?:st|nd|rd|th)) house\b|lean into|hold space|show up as|remember that|perfect time to|now is the time|trust the process|bad luck|bring receipts|big swing|low-hanging|circle back|touch base|move the needle|on the same page|ballpark|bandwidth|\b(?:your|our|the|many|big|bigger|small|smaller) asks\b|\bpitch\b|double down|bite the bullet|piece of cake|sit still|get a grip|[!—]/i
    const revealing = new RegExp(`\\b(?:${[...SIGNS.map(s => s.name), 'Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto'].join('|')})\\b`, 'i')
    for (const prompt of DISCOVERY_PROMPTS) {
      expect(Object.keys(prompt.options)).toHaveLength(12)
      for (const line of Object.values(prompt.options)) {
        expect(line.text.length, line.text).toBeGreaterThanOrEqual(55)
        expect(line.text.length, line.text).toBeLessThanOrEqual(95)
        expect(line.text).toMatch(/^You\b/)
      }
    }
    for (const line of [...lines, ...DISCOVERY_PROMPTS, DISCOVERY_BOTH, ...Object.values(DISCOVERY_RESULTS)]) {
      expect(line.text, line.text).not.toMatch(banned)
      expect(line.text, line.text).not.toMatch(revealing)
      expect(line.id).not.toMatch(revealing)
    }
    expect(DISCOVERY_RESULTS.open.text).toContain('did not settle it')
    expect(DISCOVERY_RESULTS.clear.text).toContain('best guess')
  })
})
