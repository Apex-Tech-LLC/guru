// An offline comparison of guesses, never a verification of someone's birth time.
import type { Place } from '../types'
import { anglesAt, birthJd, bodyAt, norm, resolveOffset, separation, signOf, type BirthInput, type SignName } from './astro'
import { zoneOffsetAt } from './dates'
import { DISCOVERY_PROMPTS, DISCOVERY_RESULTS, type DiscoveryPart } from '../content/discovery'

export interface DiscoveryBirth { date: string; place?: Pick<Place, 'lat' | 'lon' | 'tz'>; utcOffset?: number; zone?: string }
export interface DiscoveryWindow { from: string; to: string }
export interface Candidate {
  id: string
  from: string
  to: string
  mid: string
  rising: SignName | null
  moon: SignName
  score: number
  /** Fraction of the original window, not a probability inferred from answers. */
  share: number
}
export interface QuestionOption { id: string; text: string }
export interface Question { id: string; text: string; options: QuestionOption[] }
export interface DiscoveryAnswer { questionId: string; optionId: string; shown: SignName[] }
export interface Milestone { year: number; kind: 'home' | 'work' | 'partner' | 'child' | 'loss' | 'health' }
export interface DiscoveryState {
  birth: DiscoveryBirth
  candidates: Candidate[]
  answers: DiscoveryAnswer[]
  milestones: Milestone[]
}
export type DiscoveryConfidence = 'clear' | 'leaning' | 'open'

const MAX_QUESTIONS = 7
const JD_EPOCH = 2440587.5
const SLOW = ['Saturn', 'Uranus', 'Neptune', 'Pluto', 'Jupiter'] as const

function clock(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
}

function minute(time: string): number {
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$|^24:00$/.test(time)) throw new RangeError('Use a time from 00:00 to 24:00')
  const [h, m] = time.split(':').map(Number)
  return h * 60 + m
}

function input(birth: DiscoveryBirth, time: string): BirthInput {
  // Only a caller supplying no place, zone or manual offset gets the UTC+7 default.
  // Always pass a zone, so resolveOffset never reads the device zone.
  const tz = birth.place ? birth.place.tz ?? 'UTC' : birth.zone ?? 'UTC'
  const utcOffset = birth.utcOffset ?? (!birth.place && birth.zone === undefined ? 7 : undefined)
  return { date: birth.date, time, lat: birth.place?.lat, lon: birth.place?.lon, tz, utcOffset }
}

function instant(birth: DiscoveryBirth, time: string): Date {
  return new Date((birthJd(input(birth, time)) - JD_EPOCH) * 86400000)
}

/** Four-minute wall-clock bins; end times are exclusive. Midnight stays on the birth date.
 * A day can have 13+ distinct groups after a Moon change. Keep them all:
 * truncating to twelve would discard genuine possibilities or merge unlike signs.
 */
export function candidates(birth: DiscoveryBirth, window?: DiscoveryWindow): Candidate[] {
  const date = new Date(`${birth.date}T12:00:00Z`)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birth.date) || !Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== birth.date)
    throw new RangeError('Use a valid birth date')
  const from = window ? minute(window.from) : 0
  const to = window ? minute(window.to) : 1440
  const ranges = from < to ? [[from, to]] : from > to ? [[0, to], [from, 1440]] : [[0, 1440]]
  const groups: Candidate[] = []
  let total = 0
  for (const [start, end] of ranges) {
    let group: Candidate | undefined
    for (let m = start; m < end; m += 4) {
      const b = input(birth, clock(m))
      const offset = resolveOffset(b)
      const jd = birthJd(b, offset)
      const at = new Date((jd - JD_EPOCH) * 86400000)
      // The rest of the app resolves a repeated hour to one occurrence. Match that;
      // skip nonexistent spring-forward clocks rather than counting them twice.
      if (b.utcOffset === undefined && b.tz) {
        try {
          if (Math.abs(zoneOffsetAt(b.tz, Math.round(at.getTime() / 1000) * 1000) - offset) > 0.001) {
            group = undefined
            continue
          }
        } catch { /* resolveOffset already supplies the app's fallback for an unknown zone. */ }
      }
      const moon = signOf(bodyAt('Moon', jd).lon).name
      let rising: SignName | null = null
      if (birth.place && Number.isFinite(birth.place.lat) && Number.isFinite(birth.place.lon)) {
        const asc = anglesAt(at, birth.place.lat, birth.place.lon).asc
        if (Number.isFinite(asc)) rising = signOf(asc).name
      }
      const next = Math.min(m + 4, end)
      const width = next - m
      if (!group || group.rising !== rising || group.moon !== moon) {
        group = { id: `c${String(groups.length + 1).padStart(2, '0')}`, from: clock(m), to: clock(next), mid: clock(m), rising, moon, score: 0, share: 0 }
        groups.push(group)
      }
      group.to = clock(next)
      group.share += width
      group.mid = clock(Math.floor((minute(group.from) + next) / 2))
      total += width
    }
  }
  // The same group at both ends is one wrapped window, never a next-day birth.
  // This also keeps an ordinary full-day sweep to twelve candidates.
  const first = groups[0]
  const last = groups.at(-1)
  if (groups.length > 1 && first.from === '00:00' && last?.to === '24:00' && first.rising === last.rising && first.moon === last.moon) {
    const width = 1440 - minute(last.from) + minute(first.to)
    groups[0] = { ...first, from: last.from, mid: clock((minute(last.from) + Math.floor(width / 2)) % 1440), share: first.share + last.share }
    groups.pop()
  }
  return groups.map(c => ({ ...c, share: c.share / total }))
}

/** A complete JSON value suitable for Welcome's existing progress storage. */
export function createDiscovery(birth: DiscoveryBirth, window?: DiscoveryWindow): DiscoveryState {
  return { birth: { ...birth, ...(birth.place ? { place: { ...birth.place } } : {}) }, candidates: candidates(birth, window), answers: [], milestones: [] }
}

function seed(text: string): number {
  let value = 2166136261
  for (const char of text) value = Math.imul(value ^ char.charCodeAt(0), 16777619)
  return value >>> 0
}

function shuffled<T>(items: readonly T[], key: string): T[] {
  const out = [...items]
  let value = seed(key)
  for (let i = out.length - 1; i > 0; i--) {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0
    const j = value % (i + 1)
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

function ranked(state: DiscoveryState): Candidate[] {
  // Share only breaks ties; no confidence or evidence comes from a wider window.
  return [...state.candidates].sort((a, b) => b.score - a.score || b.share - a.share || a.id.localeCompare(b.id))
}

interface PlannedQuestion { question: Question; part: DiscoveryPart; signs: SignName[]; promptId: string }

function makeQuestion(state: DiscoveryState, promptId: string, signs: SignName[]): PlannedQuestion {
  const prompt = DISCOVERY_PROMPTS.find(p => p.id === promptId)!
  const options = shuffled(signs.map(s => prompt.options[s]), `${state.birth.date}:${state.answers.length}:${promptId}`)
  return { part: prompt.part, signs, promptId, question: { id: `${promptId}-${state.answers.length + 1}`, text: prompt.text, options } }
}

function choiceSign(plan: PlannedQuestion, optionId: string): SignName | undefined {
  const prompt = DISCOVERY_PROMPTS.find(p => p.id === plan.promptId)!
  return plan.signs.find(s => prompt.options[s].id === optionId)
}

function previousUses(state: DiscoveryState): Set<string> {
  const used = new Set<string>()
  // Keep the displayed choices: optional milestone years can change later leaders.
  for (const a of state.answers) {
    const p = DISCOVERY_PROMPTS.find(p => a.questionId.startsWith(`${p.id}-`))
    if (!p) continue
    for (const s of a.shown) used.add(`${p.id}:${s}`)
  }
  return used
}

function planQuestion(state: DiscoveryState): PlannedQuestion | null {
  if (state.answers.length >= MAX_QUESTIONS || state.candidates.length < 2) return null
  const ordered = ranked(state)
  const rising = [...new Set(state.candidates.flatMap(c => c.rising ? [c.rising] : []))]
  let finalists = ordered
  if (rising.length > 4) {
    const count = Math.ceil(rising.length / 4)
    if (state.answers.length < count) {
      const all = shuffled(rising, state.birth.date)
      // Balanced groups avoid a one-option last round (e.g. 9 = 3 + 3 + 3).
      const size = Math.floor(all.length / count)
      const extra = all.length % count
      const round = state.answers.length
      const start = round * size + Math.min(round, extra)
      return makeQuestion(state, 'd01', all.slice(start, start + size + Number(round < extra)))
    }
    const firstPrompt = DISCOVERY_PROMPTS.find(p => p.id === 'd01')!
    const winners = new Set(state.answers.slice(0, count).flatMap(a => a.optionId === 'both'
      ? a.shown : a.shown.filter(s => firstPrompt.options[s].id === a.optionId)))
    // A skipped group has no loser. Otherwise its chosen sign meets the other winners.
    finalists = ordered.filter(c => c.rising && winners.has(c.rising))
  }
  const remaining = MAX_QUESTIONS - state.answers.length
  if (ordered[0].score - ordered[1].score > remaining * 2.5) return null

  const used = previousUses(state)
  let best: { plan: PlannedQuestion; split: number } | undefined
  for (const part of ['rising', 'moon'] as const) {
    const signs = [...new Set(finalists.flatMap(c => c[part] ? [c[part] as SignName] : []))].slice(0, 4)
    if (signs.length < 2) continue
    for (const prompt of DISCOVERY_PROMPTS.filter(p => p.part === part)) {
      if (signs.some(s => used.has(`${prompt.id}:${s}`))) continue
      // Weighted pair separation favours questions splitting the closest leaders.
      // Candidate aliases of one sign do not get extra options or extra votes.
      const leaders = finalists.filter(c => c[part] && signs.includes(c[part]!)).slice(0, 8)
      let split = 0
      for (let i = 0; i < leaders.length; i++) for (let j = i + 1; j < leaders.length; j++) {
        if (leaders[i][part] !== leaders[j][part]) split += Math.exp((leaders[i].score + leaders[j].score - 2 * ordered[0].score) / 2.5)
      }
      if (!best || split > best.split) best = { plan: makeQuestion(state, prompt.id, signs), split }
    }
  }
  return best?.plan ?? null
}

export function nextQuestion(state: DiscoveryState): Question | null {
  return planQuestion(state)?.question ?? null
}

function replay(state: DiscoveryState, answers: DiscoveryAnswer[]): DiscoveryState {
  let rebuilt: DiscoveryState = { ...state, candidates: state.candidates.map(c => ({ ...c, score: 0 })), answers: [] }
  for (const a of answers) {
    const prompt = DISCOVERY_PROMPTS.find(p => a.questionId === `${p.id}-${rebuilt.answers.length + 1}`)
    if (!prompt || a.shown.length < 2 || a.shown.length > 4 || new Set(a.shown).size !== a.shown.length || a.shown.some(s => !prompt.options[s])) break
    // Replay the choices actually shown, rather than changing history when optional
    // years alter the leaders. New answers are validated against nextQuestion below.
    const plan: PlannedQuestion = { promptId: prompt.id, part: prompt.part, signs: a.shown, question: { id: a.questionId, text: prompt.text, options: a.shown.map(s => prompt.options[s]) } }
    const chosen = choiceSign(plan, a.optionId)
    if (a.optionId !== 'both' && !chosen) break
    rebuilt = {
      ...rebuilt,
      candidates: rebuilt.candidates.map(c => {
        const sign = c[plan.part]
        return { ...c, score: c.score + (chosen && sign && plan.signs.includes(sign) ? sign === chosen ? 2 : -0.5 : 0) }
      }),
      answers: [...rebuilt.answers, { questionId: a.questionId, optionId: a.optionId, shown: [...plan.signs] }],
    }
  }
  // Milestones are an independent, replaceable contribution, never compounded.
  return withMilestones(rebuilt, state.milestones)
}

export function answer(state: DiscoveryState, questionId: string, optionId: string | 'both'): DiscoveryState {
  const plan = planQuestion(state)
  if (!plan || plan.question.id !== questionId || (optionId !== 'both' && !choiceSign(plan, optionId))) return state
  return replay(state, [...state.answers, { questionId, optionId, shown: [...plan.signs] }])
}

/** Back removes the last answer and reconstructs exactly the earlier scores and order. */
export function undo(state: DiscoveryState): DiscoveryState {
  return replay(state, state.answers.slice(0, -1))
}

function normalMilestones(years: readonly Milestone[]): Milestone[] {
  const kinds = ['home', 'work', 'partner', 'child', 'loss', 'health']
  return years.filter((m, i) => Number.isInteger(m.year) && m.year >= 1600 && m.year <= 2500 && kinds.includes(m.kind)
    && years.findIndex(x => x.year === m.year && x.kind === m.kind) === i).map(m => ({ ...m }))
}

function withMilestones(state: DiscoveryState, years: readonly Milestone[]): DiscoveryState {
  if (!state.birth.place || !years.length) return state
  const samples = new Map<number, number[]>()
  for (const { year } of years) {
    if (samples.has(year)) continue
    const positions: number[] = []
    // 36 shared samples per year, not a whole chart per candidate per day.
    for (let month = 1; month <= 12; month++) for (const day of [1, 11, 21]) {
      const jd = birthJd({ date: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`, time: '12:00', utcOffset: 0 })
      for (const body of SLOW) positions.push(bodyAt(body, jd).lon)
    }
    samples.set(year, positions)
  }
  const { lat, lon } = state.birth.place
  const scored = state.candidates.map(c => {
    if (c.rising === null) return c
    const { asc, mc } = anglesAt(instant(state.birth, c.mid), lat, lon)
    let hits = 0
    for (const m of years) {
      const angles = m.kind === 'home' ? [mc, norm(mc + 180)]
        : m.kind === 'work' ? [mc, asc]
          : m.kind === 'partner' ? [asc, norm(asc + 180)]
            : m.kind === 'child' ? [mc, norm(mc + 180), asc, norm(asc + 180)]
              : m.kind === 'health' ? [asc, norm(asc + 180)] : [mc, norm(mc + 180), asc, norm(asc + 180)]
      // One hit per reported year/kind, regardless of the number of passes.
      if (samples.get(m.year)!.some(p => angles.some(a => separation(p, a) <= 1.5))) hits++
    }
    // Weak evidence across all years: even all hits together cannot add more than two.
    const bonus = 2 * hits / years.length
    return { ...c, score: c.score + bonus }
  })
  return { ...state, candidates: scored }
}

export function applyMilestones(state: DiscoveryState, years: Milestone[]): DiscoveryState {
  const milestones = normalMilestones(years)
  return replay({ ...state, milestones }, state.answers)
}

export function result(state: DiscoveryState): { ranked: Candidate[]; confidence: DiscoveryConfidence; text: string } {
  const order = ranked(state)
  const lead = order.length > 1 ? order[0].score - order[1].score : 0
  let supporting = 0
  let chance = 1
  let contradicted = false
  const used = new Set<string>()
  for (let i = 0; i < state.answers.length; i++) {
    const a = state.answers[i]
    const prompt = DISCOVERY_PROMPTS.find(p => a.questionId.startsWith(`${p.id}-`))
    if (!prompt || a.optionId === 'both' || !order.length) continue
    const plan: PlannedQuestion = { question: { id: a.questionId, text: prompt.text, options: a.shown.map(s => prompt.options[s]) }, part: prompt.part, signs: a.shown, promptId: prompt.id }
    const sign = order[0][plan.part]
    const chosen = choiceSign(plan, a.optionId)
    if (!sign || !plan.signs.includes(sign)) continue
    if (chosen !== sign) contradicted = true
    else if (!used.has(`${plan.promptId}:${sign}`)) {
      supporting++
      chance /= plan.signs.length
      used.add(`${plan.promptId}:${sign}`)
    }
  }
  // A conservative comparison safeguard, not a measured probability of a birth time.
  // Three binary choices alone agree by chance too often to call them clear.
  const distinct = new Set(order.map(c => `${c.rising}:${c.moon}`)).size
  const confidence: DiscoveryConfidence = lead >= 3 && supporting >= 3 && !contradicted && chance * distinct <= 0.1
    ? 'clear' : lead >= 1.5 && supporting >= 2 ? 'leaning' : 'open'
  return { ranked: order, confidence, text: DISCOVERY_RESULTS[confidence].text }
}
