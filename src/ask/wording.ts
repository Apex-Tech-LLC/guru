// The questions that GURU offers: the next ones under an answer, and what a line may have meant when it was not understood.
// They are written here and nowhere else. So every meaning has one wording, and `understand` is tested with exactly these.
import type { Situation } from '../content/people'
import { isoDate, parseIsoDate } from '../engine/dates'
import { callName, possessive } from '../engine/names'
import { formatOf } from '../lib/format'
import { listOf } from '../screens/me/say'
import type { AppData, Purpose } from '../types'
import { momentOf, spanWords } from './phrase'
import { WRITE_INTENTS, type Intent, type Span, type Understood } from './types'

/** A meaning, as far as the words of its question need it. `again`: the other usual wording, for right after an answer ("How is that day?" for "How is Sunday?"). */
export type Question = Partial<Understood> & { intent: Intent; again?: true }

/** A chip is one short line. What needs more words is not offered. */
const LONGEST = 60

const HELP: Record<string, string> = {
  all: 'What else can you do?', about: 'Is astrology real?', language: 'Which languages do you know?',
  'add-person': 'How do I add a person?', contacts: 'How do I bring in my contacts?', 'change-meeting': 'How do I change a meeting?',
  calendar: 'How do I connect my calendar?', 'calendar-in': 'How do I import my calendar?', reminders: 'Can you remind me?', mornings: 'How do I get a morning note?',
  'my-birthday': 'How do I change my birthday?', 'birth-time': 'How do I find my birth time?', hours: 'How do I change my hours?', where: 'How do I change my city?', look: 'How do I get dark mode?',
  backup: 'How do I save a backup?', delete: 'How do I delete everything?', install: 'How do I put GURU on my home screen?',
  ai: 'Do you use AI?', privacy: 'Who can see what I write?', server: 'How do I use my own server?',
}
const CHARTS: Record<string, string> = { western: 'What is my rising sign?', tuvi: 'Show my Tử Vi', bazi: 'Show my BaZi', places: 'Where in the world would I do well?' }
const PERSON: Record<Situation | 'any', (name: string) => string> = {
  any: name => `What is ${name} like?`,
  ask: name => `How does ${name} like to be asked?`,
  'bad-news': name => `How do I give ${name} bad news?`,
  cares: name => `What does ${name} care about?`,
  disagree: name => `What if ${name} says no?`,
  thanks: name => `How do I thank ${name}?`,
  quiet: name => `What if ${name} goes quiet?`,
}
/** `to` is " Dana" or nothing. */
const SAY: Record<NonNullable<Understood['message']>, (to: string) => string> = {
  birthday: to => `Write a birthday message${to && ` for${to}`}`,
  late: to => to ? `Tell${to} I will be late` : 'Say that I will be late',
  later: to => to ? `Tell${to} I need another day` : 'Say that I need another day',
  no: to => `Help me say no${to && ` to${to}`}`,
  sorry: to => `Help me say sorry${to && ` to${to}`}`,
  thanks: to => `Write a thank-you message${to && ` for${to}`}`,
  'bad-news': to => `Help me write bad news${to && ` to${to}`}`,
  ask: to => to ? `Help me write to${to} to ask for something` : 'Help me write to ask for something',
  congrats: to => to ? `Write a message to congratulate${to}` : 'Write a message to congratulate someone',
  comfort: to => `Write a kind message${to && ` for${to}`}`,
  'check-in': to => `Write a short hello${to && ` to${to}`}`,
}

/** "a long walk" and "signing the lease" stand after "for", "call Mom" and "sign the lease" after "should I". */
const isThing = (text: string): boolean => /^(?:an?|the|my|our|this|that|some)\s/i.test(text) || (/^\p{L}{2,}ing\b/iu.test(text) && !/^(?:bring|ring|sing|swing|string|spring)\b/i.test(text))

/** What a time is for, inside a sentence: "Your best time **to ask Linh** is …", "**for a hard talk with Priya**", "**with Mom**". */
export function purposeWords(purpose: Purpose, name?: string): string {
  switch (purpose) {
    case 'ask': return name ? `to ask ${name}` : 'to ask'
    case 'together': return name ? `with ${name}` : 'for time together'
    case 'hard-talk': return `for a hard talk${name ? ` with ${name}` : ''}`
    case 'first-meeting': return `for a first meeting${name ? ` with ${name}` : ''}`
    case 'finish': return 'to finish it'
    default: return `to ${purpose}${name ? ` with ${name}` : ''}`
  }
}

/** The same in a question, which has to stand alone: "Which day is best **to see Linh**?" */
function aim({ text, purpose }: Question, name: string): string {
  if (text) return `${isThing(text) ? 'for' : 'to'} ${text}`
  if (purpose === 'together' && name) return `to see ${name}`
  if (purpose === 'start' || purpose === 'finish') return `to ${purpose} something${name && ` with ${name}`}`
  return purpose ? purposeWords(purpose, name) : name && `to talk to ${name}`
}

/** Only what this user can get an answer to: hours and years need a birthday, the next birthday needs people, lunar days the lunar calendar, and getting ready a meeting that is not over yet. */
function answerable(q: Question, data: AppData, now: Date): boolean {
  const born = !!data.profile.birth, anybody = data.people.length > 0
  switch (q.intent) {
    case 'best-time': case 'good-time': case 'year': case 'life': case 'worked': case 'charts': return born
    case 'day': return born || q.pick !== 'worst'
    case 'match': return born || (q.people?.length ?? 0) > 1
    case 'birthday': return q.what === 'mine' ? born : anybody
    case 'reach': return anybody
    case 'prep': return !!q.when || data.meetings.some(m => !m.cancelled && +new Date(m.start) + m.minutes * 60_000 > +now && (q.people ?? []).every(id => m.attendeeIds.includes(id)))
    case 'when-is': return data.settings.lunar || q.topic === 'full-moon' || !!q.text
    default: return true
  }
}

/** One meaning as the question a user would type, or null when GURU does not offer it. */
export function questionFor(q: Question, data: AppData, now: Date): string | null {
  const words = question(q, data, now)
  return words !== null && words.length <= LONGEST ? words : null
}

function question(q: Question, data: AppData, now: Date): string | null {
  if (!answerable(q, data, now)) return null
  const today = isoDate(now), over = !!q.when && q.when.to < today
  const names = (q.people ?? []).flatMap(id => data.people.filter(p => p.id === id).map(p => callName(data.people, p))), who = listOf(names)
  /** "on Monday", "this week", "tomorrow at 3 pm" */
  const time = (span: Span) => spanWords(span, data, now)
  /** "Monday", "this week", "February": the time as the subject. A time without such words has no question. */
  const subject = (span: Span) => /^(?:from|around) /.test(time(span)) ? null : time(span).replace(/^(?:on|in) /, '')
  /** "4 pm tomorrow", "Monday afternoon", "Sunday" */
  const moment = (span: Span) => {
    const at = momentOf(span), format = formatOf(data.settings)
    return at ? `${format.time(at)} ${format.relative(at, now)}` : subject(span)
  }
  const day: Span = { kind: 'day', from: today, to: today }
  const withWhen = q.when ? ` ${time({ ...q.when, at: undefined, minutes: undefined })}` : ''

  switch (q.intent) {
    case 'day': {
      const span = q.when ?? day, one = span.kind === 'day'
      if (span.at) return question({ ...q, intent: 'good-time' }, data, now)
      if (q.topic || q.pick === 'worst') return over ? null : q.topic === 'skip' ? `What should I avoid ${time(span)}?` : q.topic === 'do' ? `What matters most ${time(span)}?` : one ? null : `What is my worst day ${time(span)}?`
      if (over) return one ? `How was ${subject(span)}?` : null
      return q.again && one ? 'How is that day?' : subject(span) && `How is ${subject(span)}?`
    }
    case 'best-time': {
      if (over) return null
      if (q.pick === 'worst') return `When is my worst hour${withWhen || ' today'}?`
      if (q.unit === 'day') return `Which day${withWhen} is best ${q.again ? 'for that' : aim(q, who) || 'for me'}?`
      if (q.text) return isThing(q.text) ? `When is a good time for ${q.text}${withWhen}?` : `When should I ${q.text}${withWhen}?`
      if (who && (!q.purpose || ['ask', 'hard-talk', 'together'].includes(q.purpose))) {
        const act = q.purpose === 'ask' ? `ask ${who}` : q.purpose === 'hard-talk' ? `have the hard talk with ${who}` : q.purpose === 'together' ? `see ${who}` : `talk to ${who}`
        return `When should I ${act}${withWhen}?`
      }
      return q.purpose ? `When is a good time ${aim(q, who)}${withWhen}?` : `When is my best hour${withWhen || ' today'}?`
    }
    case 'good-time': {
      if (over) return null
      if (!q.when || q.when.kind !== 'day') return question({ ...q, intent: 'best-time', ...(q.when ? { unit: 'day' as const } : {}) }, data, now)
      const asked = moment(q.when), hour = !!(q.when.at ?? q.when.part)
      if (!asked) return null
      if (q.again) return `Is ${asked} better?`
      if (q.text && isThing(q.text)) return `Is ${asked} good for ${q.text}?`
      const what = aim(q, who)
      return what ? `Is ${asked} a good ${hour ? 'time' : 'day'} ${what}?` : hour ? `Is ${asked} a good time?` : `How is ${asked}?`
    }
    case 'agenda':
      if (over) return `What did I have ${time(q.when!)}?`
      if (q.next || (who && !q.when)) return `When is my next meeting${who && ` with ${who}`}?`
      if (!q.when) return 'What is coming up?'
      return /^(?:today|tomorrow)$/.test(time(q.when)) ? `What is planned ${time(q.when)}?` : `What do I have ${time(q.when)}?`
    case 'free': return !q.when || over ? null : `Am I free ${time(q.when)}?`
    case 'year': {
      const span = q.when ?? { ...day, kind: 'year' as const }
      if (over || span.kind !== 'year' || q.topic === 'choice') return null
      return q.topic ? `How is ${subject(span)} for ${q.topic === 'home' ? 'my home' : q.topic}?` : `What is ${subject(span)} about?`
    }
    case 'life': return q.topic ? null : 'What is this time of my life about?'
    case 'when-is':
      if (q.topic === 'full-moon') return q.when ? `When is the full moon ${time(q.when)}?` : 'When is the next full moon?'
      if (q.topic === 'tet' || q.topic === 'mid-autumn') return `When is ${q.topic === 'tet' ? 'Tết' : 'Mid-Autumn'}${q.when ? ` ${time(q.when)}` : ''}?`
      if (q.text) return `When is ${q.text}?`
      if (!q.when || q.lunar || q.when.kind !== 'day') return null
      return q.when.from === today ? "What is today's lunar date?" : `What is ${subject(q.when)} in the lunar calendar?`

    case 'person': return names.length === 1 ? PERSON[q.situation ?? 'any'](who) : null
    case 'match': return !who || q.topic ? null : names.length === 1 ? `How do ${who} and I get on?` : `How do ${who} get on?`
    case 'prep': {
      if (over) return null
      const at = q.when && momentOf(q.when)
      if (at) return `Get me ready for my ${formatOf(data.settings).time(at)}${time({ ...q.when!, at: undefined }) === 'today' ? '' : ` ${time({ ...q.when!, at: undefined })}`}`
      if (q.when) return `Get me ready for my meeting${who && ` with ${who}`}${withWhen}`
      return !who ? 'Get me ready for my next meeting' : q.again || q.next ? `Get me ready for my meeting with ${who}` : `What do I say to ${who} first?`
    }
    case 'open': return who ? `What is open with ${who}?` : 'What is still open?'
    case 'birthday': return names.length === 1 ? `When is ${possessive(who)} birthday?` : q.what === 'mine' ? 'How long until my birthday?' : 'Whose birthday is next?'
    case 'reach': return 'Who should I write to?'

    case 'back': {
      if (!q.when) return who ? `When did I last meet ${who}?` : null
      if (q.when.kind === 'day') return null
      const [year, month] = today.split('-').map(Number), before = parseIsoDate(q.when.from)
      const last = q.when.kind === 'year' && before.getFullYear() === year - 1 ? 'last year' : q.when.kind === 'month' && (year - before.getFullYear()) * 12 + month - 1 - before.getMonth() === 1 ? 'last month' : null
      if (who) return `How often did I meet ${who} ${last ?? time(q.when)}?`
      return last || subject(q.when) ? `How was ${last ?? subject(q.when)}?` : null
    }
    case 'known': return who ? `What did I write about ${who}?` : q.topic === 'family' ? 'Who is in my family?' : q.text ? `Search my notes for ${q.text}` : 'What do you know about me?'
    case 'worked': return q.topic === 'hours' ? 'Which hours work best for me?' : 'Has my timing worked?'
    case 'goals':
      if (over || q.done) return null
      return q.horizon === 'life' ? 'What are my life goals?' : q.horizon === 'month' || q.horizon === 'year' ? `How are my goals this ${q.horizon}?` : 'What are my goals this week?'
    case 'charts': return q.again ? 'Show my chart' : CHARTS[q.topic ?? 'western'] ?? null
    case 'help': return HELP[q.topic ?? 'all'] ?? null

    case 'say': return q.message ? SAY[q.message](who && ` ${who}`) : null
    case 'change': {
      // With an hour: another hour on the day of the draft. Without one: another day at the same hour.
      const at = q.when && momentOf(q.when), to = at ? formatOf(data.settings).time(at) : q.when && subject(q.when)
      return to ? `Make it ${to}` : q.minutes ? `Make it ${q.minutes} minutes` : q.tone ? `Make it ${q.tone === 'soft' ? 'softer' : 'shorter'}` : null
    }
    case 'save': return q.of === 'best-time' || q.of === 'good-time' ? 'Add it to my calendar' : 'Save it'
    case 'why': return q.again && q.of === 'best-time' ? 'Why is that my best hour?' : 'Why?'
    case 'other': return q.of === 'reach' ? 'Who else?' : q.unit === 'day' ? 'Another day' : 'Another time'

    // Something to write down: the user's own line behind words that leave no doubt.
    case 'note': return q.text ? `Note${names.length === 1 ? ` on ${who}` : ''}: ${q.text}` : null
    case 'follow-up': return q.text ? `Remind me: ${q.text}` : null
    case 'meeting': return q.text ? `Put in my calendar: ${q.text}` : null
    case 'goal': return q.text ? `My goal: ${q.text}` : null
    case 'date': return q.text ? `Keep this date: ${q.text}` : null
    case 'new-person': return q.unknown?.[0] ? `Add ${q.unknown[0]} to my people` : null
    case 'rate': return q.pick && !q.when ? `Today was ${q.pick === 'best' ? 'great' : 'hard'}` : null
    default: return null
  }
}

/** These three go on with the answer before, so they may come again. */
const GOES_ON = new Set(['Another time', 'Another day', 'Who else?'])

/** At most three next questions, in this order: none twice, and none that asks again what was just asked. A name alone stands there as it is. */
export function nextQuestions(candidates: (Question | string | null | undefined | false)[], asked: Understood, data: AppData, now: Date): string[] {
  const usual = (q: Question) => questionFor({ ...q, again: undefined }, data, now), taken = new Set([usual(asked)]), next: string[] = []
  for (const candidate of candidates) {
    if (!candidate) continue
    const words = typeof candidate === 'string' ? candidate : questionFor(candidate, data, now), key = typeof candidate === 'string' ? candidate : usual(candidate) ?? words
    if (!words || (taken.has(key) && !(GOES_ON.has(words) && !next.includes(words)))) continue
    taken.add(key)
    next.push(words)
  }
  return next.slice(0, 3)
}

/** What a line that was not understood may have meant, the likeliest first. The user's own line stands only in what would be written down. */
export function guessedQuestions(u: Understood, data: AppData, now: Date): string[] {
  const line = u.text?.trim().replace(/[\s.!?]+$/, '')
  return nextQuestions((u.near ?? []).map(guess => ({
    ...guess, people: u.people, unknown: u.unknown, when: u.when, text: (WRITE_INTENTS as readonly Intent[]).includes(guess.intent) ? line : undefined,
  })), u, data, now)
}
