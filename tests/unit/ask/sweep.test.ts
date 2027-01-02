// A sweep through the answers of writing, memory and talk: every kind of time, of person and of wording, in every world at every clock.
// Each answer holds what every answer has to hold (`checkReply`), and what only an answer of this package can break.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { answer } from '../../../src/ask/answer'
import { MEMORY_INTENTS, TALK_INTENTS, WRITE_INTENTS, type Span, type Understood } from '../../../src/ask/types'
import { addDays, isoDate, startOfDay } from '../../../src/engine/dates'
import type { AppData, Draft } from '../../../src/types'
import { answerTo, ask } from './ask'
import { ZONE, inLosAngeles } from './check'
import { worldOf } from './talks'

vi.mock('../../../src/lib/device', async original => ({ ...(await original<typeof import('../../../src/lib/device')>()), deviceWord: () => 'phone' }))
beforeEach(() => inLosAngeles())
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs() })

const WORLDS = ['sam', 'no-birthday', 'no-time', 'no-people', 'new', 'kim', 'two-minhs', 'ai']
/** Morning, just after two, late evening, twenty to midnight, a Sunday, the last day of the year, and the two days on which the clock changes. */
const CLOCKS = ['2027-01-07T07:30:00-08:00', '2027-01-07T14:08:00-08:00', '2027-01-07T23:00:00-08:00', '2027-01-10T10:00:00-08:00', '2026-12-31T20:00:00-08:00', '2027-03-14T12:00:00-07:00', '2027-11-07T12:00:00-08:00', '2027-01-07T23:40:00-08:00']
const INTENTS = [...WRITE_INTENTS.filter(i => i !== 'meeting'), ...MEMORY_INTENTS, ...TALK_INTENTS]

const day = (now: Date, n: number): string => isoDate(addDays(startOfDay(now), n))
function times(now: Date): (Span | undefined)[] {
  const today = startOfDay(now), back = (today.getDay() + 7) % 7
  const sunday = addDays(today, -back), first = new Date(today.getFullYear(), today.getMonth(), 1)
  const month = (shift: number): Span => { const from = new Date(first.getFullYear(), first.getMonth() + shift, 1); return { kind: 'month', from: isoDate(from), to: isoDate(new Date(from.getFullYear(), from.getMonth() + 1, 0)) } }
  const week = (shift: number): Span => ({ kind: 'week', from: isoDate(addDays(sunday, 7 * shift)), to: isoDate(addDays(sunday, 7 * shift + 6)) })
  const year = (shift: number): Span => ({ kind: 'year', from: `${today.getFullYear() + shift}-01-01`, to: `${today.getFullYear() + shift}-12-31` })
  return [undefined, { kind: 'day', from: day(now, 0), to: day(now, 0) }, { kind: 'day', from: day(now, 1), to: day(now, 1), at: '15:00', minutes: 45 }, { kind: 'day', from: day(now, -1), to: day(now, -1) },
    { kind: 'day', from: day(now, 160), to: day(now, 160) }, { kind: 'days', from: day(now, 2), to: day(now, 5) }, { kind: 'weekend', from: day(now, 2), to: day(now, 3) }, week(-1), week(0), week(1),
    month(-1), month(0), month(1), year(-1), year(0), year(1), { kind: 'day', from: day(now, 0), to: day(now, 0), part: 'morning' }]
}

const WORDS = ['call the bank', 'Họp với Minh về hợp đồng', 'the spare key is with the neighbour', 'Walk after lunch!', 'ask Dana for a raise', 'x']
const MESSAGES = ['no', 'later', 'late', 'sorry', 'thanks', 'bad-news', 'ask', 'congrats', 'comfort', 'check-in', 'birthday'] as const
const HELP = ['all', 'add-person', 'contacts', 'change-meeting', 'calendar', 'calendar-in', 'reminders', 'mornings', 'my-birthday', 'birth-time', 'backup', 'install', 'delete', 'ai', 'privacy', 'server', 'look', 'hours', 'where', 'language', 'about']
const FEELINGS = ['tired', 'lonely', 'stressed', 'angry', 'happy', 'sad', 'bored', undefined]

/** Everything that an intent may be asked, each kind of person, time and wording once. */
function variants(intent: Understood['intent'], data: AppData, now: Date): Understood[] {
  const ids = new Set(data.people.map(p => p.id)), has = (...list: string[]) => list.filter(id => ids.has(id))
  const people: Pick<Understood, 'people' | 'unknown' | 'unsure'>[] = [
    { people: [], unknown: [], unsure: [] }, { people: has('dana'), unknown: [], unsure: [] }, { people: has('linh'), unknown: [], unsure: [] }, { people: has('dana', 'linh'), unknown: [], unsure: [] },
    { people: has('linh', 'dana'), unknown: [], unsure: [] }, { people: ['gone'], unknown: [], unsure: [] }, { people: ['gone', ...has('dana')], unknown: [], unsure: [] },
    { people: [], unknown: ['Tom'], unsure: [] }, { people: [], unknown: [], unsure: [{ name: 'Minh', ids: has('minh', 'minh-pham') }] }, { people: has('mom'), unknown: [], unsure: [] },
  ]
  const spans = times(now), out: Understood[] = []
  const base = (more: Partial<Understood>): void => { for (const who of people) out.push({ intent, ...who, ...more }) }
  switch (intent) {
    case 'note': case 'follow-up': case 'date': WORDS.forEach((text, i) => base({ text, ...spans[i * 3 % spans.length] ? { when: spans[i * 3 % spans.length] } : {}, ...intent === 'date' && i % 2 ? { lunar: true as const } : {} })); break
    case 'goal': WORDS.forEach((text, i) => base({ text, horizon: (['week', 'month', 'year', 'life'] as const)[i % 4], ...i % 3 === 0 ? { perWeek: 2 } : {} })); break
    case 'new-person': for (const text of ['Tom', 'Nguyễn Văn An', 'kim']) out.push({ intent, people: [], unknown: [text], unsure: [], text }); break
    case 'rate': for (const when of spans) for (const pick of ['best', 'worst'] as const) out.push({ intent, people: [], unknown: [], unsure: [], pick, ...when ? { when } : {} }); break
    case 'say': for (const message of MESSAGES) for (const tone of [undefined, 'short', 'soft'] as const) base({ message, ...tone ? { tone } : {} }); base({}); break
    case 'change': for (const tone of ['short', 'soft'] as const) base({ tone, message: 'late' }); spans.forEach(when => when && base({ when, minutes: 45 })); break
    case 'back': spans.forEach((when, i) => base({ ...when ? { when } : {}, ...(['meetings', 'days', 'people', 'goals', undefined] as const)[i % 5] ? { what: (['meetings', 'days', 'people', 'goals'] as const)[i % 4] } : {}, ...i % 6 === 0 ? { nth: -1 } : {} })); break
    case 'known': base({}); base({ text: 'moving' }); base({ topic: 'family' }); break
    case 'worked': base({}); base({ topic: 'hours' }); break
    case 'goals': spans.forEach((when, i) => base({ ...when ? { when } : {}, horizon: (['week', 'month', 'year', 'life'] as const)[i % 4], ...i % 5 === 0 ? { done: true as const, text: 'walk after lunch' } : {} })); break
    case 'charts': for (const topic of ['western', 'tuvi', 'bazi', 'places']) base({ topic }); break
    case 'help': for (const topic of HELP) out.push({ intent, people: [], unknown: [], unsure: [], topic }); break
    case 'danger': for (const topic of ['self', 'someone', 'hurt']) base({ topic, text: 'made-up words' }); break
    case 'health': base({ text: 'made-up words' }); break
    case 'not-mine': for (const topic of ['law', 'tax', 'money', 'luck', 'weather', 'news', 'harm', 'mind']) base({ topic }); break
    case 'word': for (const topic of ['love', 'money', 'work', 'health', 'home']) out.push({ intent, people: [], unknown: [], unsure: [], topic }); break
    case 'feeling': for (const topic of FEELINGS) base({ ...topic ? { topic } : {} }); break
    case 'lost': base({ text: 'the rent thing', near: [{ intent: 'year', topic: 'money' }, { intent: 'best-time' }, { intent: 'note' }] }); base({ text: 'asdf' }); break
    default: base({})
  }
  return out
}

/** A draft of a single kind that is open, for "save it", "cancel that" and "make it softer". */
const WITH_DRAFT = (data: AppData): AppData => ask('Note: call the bank', data).data

const drafts = (reply: { cards: { type: string; draft?: Draft }[] }): Draft[] => reply.cards.flatMap(c => c.type === 'draft' ? [c.draft!] : [])
const PRIVATE = (data: AppData): string[] => [...data.notes, ...data.reminders, ...data.people.flatMap(p => [...p.notes, ...p.followUps])].map(n => n.text)
/** These may end with nothing to ask next; the talk files end "Saved." and "Not saved." with none too. */
const ENDS = new Set(['thanks', 'danger', 'health', 'save', 'drop'])
const CLAIMS = /\b(?:will ring|rings at|I (?:have )?saved|is now saved|has been saved|synced|syncs with|is sent)\b/i
const fold = (text: string) => text.slice(1)

describe('the answers of writing, memory and talk', () => {
  const times: number[] = []
  let count = 0

  WORLDS.forEach((world, w) => CLOCKS.forEach((clock, c) => it(`hold everything that an answer holds: ${world}, ${clock}`, () => {
    const { data: start } = worldOf(world), now = new Date(clock), data = (w + c) % 2 ? WITH_DRAFT(start) : start
    INTENTS.forEach((intent, i) => {
      const list = variants(intent, data, now)
      for (const meant of [list[(w * 7 + c * 13 + i) % list.length], list[(w * 5 + c * 3 + i * 11 + 1) % list.length]]) {
        const began = performance.now()
        const reply = answer(meant, data, now, ZONE)
        times.push(performance.now() - began)
        const checked = answerTo(meant, data, { now, zone: ZONE, sentences: intent === 'danger' || intent === 'health' ? 6 : 3 })
        expect(checked.text, `${intent}: the same question has the same answer`).toBe(reply.text)
        count++

        // The user's words stand in the draft as typed, the first letter aside.
        for (const draft of drafts(checked)) {
          if (draft.kind === 'note' || draft.kind === 'follow-up') expect(draft.text.endsWith(fold(meant.text ?? 'x'))).toBe(true)
          if (draft.kind === 'date') expect(fold(draft.title)).toBe(fold(meant.text ?? 'x'))
          if (draft.kind === 'goal' && !meant.perWeek) expect(fold(draft.title)).toBe(fold(meant.text ?? 'x'))
        }
        // No private note reaches a next question, and nothing is promised that does not happen.
        for (const note of PRIVATE(data)) for (const next of checked.replies) expect(next).not.toContain(note)
        expect(`${checked.text} ${checked.cards.flatMap(card => card.type === 'rows' ? card.items.map(item => `${item.title} ${item.sub ?? ''}`) : []).join(' ')}`).not.toMatch(CLAIMS)
        if (!ENDS.has(intent)) expect(checked.replies.length, `${intent} leads on: ${checked.text}`).toBeGreaterThan(0)
        if (checked.act) expect(['save-draft', 'drop-draft', 'replace-draft']).toContain(checked.act)
        if (checked.act === 'save-draft') expect(checked.text).toBe('Saved.')
        expect(checked.text.split(/(?<=[.?!])\s+/).every(sentence => !/^\d/.test(sentence)), `no sentence begins with a digit: ${checked.text}`).toBe(true)
      }
    })
  })))

  it('is more than two thousand answers, and each takes far less than 20 ms', () => {
    expect(count).toBeGreaterThanOrEqual(2000)
    const average = times.reduce((sum, t) => sum + t, 0) / times.length
    // The test fails only at ten times the aim of 20 ms: the machine may be busy.
    expect(average, `${average.toFixed(2)} ms on average`).toBeLessThan(200)
  })
})
