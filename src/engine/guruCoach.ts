// The offline coach. Answers from what GURU already knows (your chart, your
// people and notes, goals, reviews, pulses and today's sky) with fixed
// rules, so Chat works with no server and no AI key.
import type { AppData, ChatCard, ChatMessage, Person, ReadingStyle } from '../types'
import { point, signOf } from './astro'
import { addDays, hhmm, isoDate, longDate, shortDate, uid } from './dates'
import { baZi, tuVi } from './eastern'
import { ROLE_LABEL, framingFor, guardText, pronouns } from './framing'
import { HORIZON_LABEL, activeGoals } from './goals'
import { solarToLunar, describeLunar } from './lunar'
import { birthdayWhen, daysToBirthday, isGoingCold } from './people'
import { firstName, herePlace, myChart } from './profile'
import { howTheyTick, lastNote, nextMove, reading } from './synastry'
import { PURPOSE_LABEL, QUALITY_LABEL, dayWindows, morningGuidance, pickDates, readDay, type Purpose } from './timing'

export interface CoachReply {
  text: string
  cards?: ChatCard[]
  replies?: string[]
}

export const STARTER_PROMPTS = [
  'Give me my morning brief',
  'When is a good day for a hard conversation?',
  'How do I work with my boss?',
  'Convert a Vietnamese birth date',
  'What do you know about me?',
]

function fold(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
}

/** Finds a person named in the message, by full name, first name or role. */
export function findPersonIn(text: string, people: Person[]): Person | undefined {
  const t = ` ${fold(text).replace(/[^a-z0-9' ]+/g, ' ')} `
  const byName = people.find((p) => t.includes(` ${fold(p.name)} `))
  if (byName) return byName
  const byFirst = people.find((p) => {
    const f = fold(p.name.split(' ')[0])
    return f.length > 1 && (t.includes(` ${f} `) || t.includes(` ${f}'s `))
  })
  if (byFirst) return byFirst
  for (const role of ['boss', 'client', 'investor', 'coworker', 'co-founder', 'cofounder'] as const) {
    if (t.includes(` ${role} `) || t.includes(` my ${role}`)) return people.find((p) => p.role === (role === 'cofounder' ? 'co-founder' : role))
  }
  return undefined
}

function purposeIn(t: string): Purpose | null {
  if (/\b(raise|pay|salary|ask for|promotion|pitch)\b/.test(t)) return 'ask'
  if (/\b(sign|contract|agreement|deal)\b/.test(t)) return 'sign'
  if (/\b(launch|announce|release|ship)\b/.test(t)) return 'launch'
  if (/\b(travel|trip|flight|fly|move house|moving)\b/.test(t)) return 'travel'
  if (/\b(hard|difficult|feedback|conversation|talk|confront)\b/.test(t)) return 'hard-talk'
  if (/\b(first meeting|first date|interview|meet)\b/.test(t)) return 'first-meeting'
  return null
}

const ROMANCE_ASK = /\b(love|romance|romantic|date|dating|attract|chemistry|compatib|crush|kiss|marry|soulmate)/

function astro(style: ReadingStyle, plain: string, terms: string): string {
  return style === 'astro' ? terms : plain
}

export function coachReply(message: string, data: AppData, now = new Date()): CoachReply {
  const raw = message.trim()
  const t = fold(raw)
  const style = data.settings.readingStyle
  const chart = myChart(data.profile)
  const place = herePlace(data.profile)
  const name = firstName(data.profile)
  const person = findPersonIn(raw, data.people)

  if (!raw) return { text: 'Ask me anything about your day, your plans or the people around you.', replies: STARTER_PROMPTS.slice(0, 3) }

  // Lunar and Vietnamese birth records.
  if (/(lunar|am lich|vietnam|tet\b|birth record|giay khai sinh|convert)/.test(t)) {
    const dm = raw.match(/(\d{4})-(\d{1,2})-(\d{1,2})/)
    let extra = ''
    if (dm) {
      const l = solarToLunar(Number(dm[3]), Number(dm[2]), Number(dm[1]), 7)
      extra = ` ${dm[0]} on the Western calendar is ${describeLunar(l)} on the Vietnamese lunar calendar.`
    }
    return {
      text: `I can turn a lunar date into a Western one and back.${extra} If the record is from the South between 1960 and mid-1975, the clock was UTC+8, one hour ahead of today’s Vietnam time. Use the helper below.`,
      cards: [{ type: 'lunar', data: {} }],
      replies: ['What do you know about me?', 'Give me my morning brief'],
    }
  }

  if (!chart && !person && /(brief|today|my day|best (hour|time)|when|what do you know|chart|sign)/.test(t)) {
    return {
      text: 'I need your birthday first. Add it in Me and I can read your days, hours and year. A birth time makes the hours sharper.',
      replies: ['Convert a Vietnamese birth date'],
    }
  }

  // Morning brief.
  if (/(brief|my day|today|this morning|plan my day)/.test(t) && chart) {
    const day = readDay(chart, now)
    const w = dayWindows(chart, now, place, style)
    const g = morningGuidance(day, w, style)
    const todays = data.meetings
      .filter((m) => isoDate(new Date(m.start)) === isoDate(now) && new Date(m.start) >= new Date(now.getTime() - 3600000))
      .sort((a, b) => a.start.localeCompare(b.start))
    const meet = todays.length
      ? ` You have ${todays.length === 1 ? 'one meeting' : `${todays.length} meetings`}: ${todays.map((m) => `${m.title} at ${hhmm(new Date(m.start))}`).join(', ')}.`
      : ''
    return {
      text: `${QUALITY_LABEL[day.quality]}, ${name}. ${g.headline}${meet}`,
      cards: [{ type: 'brief', data: { date: isoDate(now) } }],
      replies: todays[0]?.attendeeIds[0] ? [`Prep me for ${todays[0].title}`, 'When is my best hour?'] : ['When is my best hour?', 'What should I focus on this week?'],
    }
  }

  // Meeting prep.
  if (/\bprep\b/.test(t)) {
    const m =
      data.meetings.find((x) => fold(raw).includes(fold(x.title))) ??
      data.meetings.filter((x) => new Date(x.start) >= new Date(now.getTime() - 1800000)).sort((a, b) => a.start.localeCompare(b.start))[0]
    if (m) {
      const who = m.attendeeIds.map((id) => data.people.find((p) => p.id === id)).filter(Boolean) as Person[]
      const lines = who.map((p) => {
        const f = framingFor(p.role)
        const note = lastNote(p)
        return guardText(
          `${p.name.split(' ')[0]}: ${howTheyTick(p, style)[0] ?? 'no notes yet'}${note ? ` Last note: ${note}` : ''} Your move: ${nextMove(p)}`,
          f,
        )
      })
      return {
        text: `Prep for ${m.title} at ${hhmm(new Date(m.start))}. ${lines.join(' ')}`,
        replies: ['When is my best hour?'],
      }
    }
  }

  // Best hour today.
  if (/(best (hour|time)|what time|when today)/.test(t) && chart) {
    const w = dayWindows(chart, now, place, style)
    return {
      text: w.best
        ? `Your best hour today is ${w.best.label}. ${w.best.why}${w.careful ? ` Go slowly between ${w.careful.label}: ${w.careful.why}` : ''}`
        : 'No hour stands out today. Do the steady work.',
      replies: ['When is a good day for a hard conversation?', 'Give me my morning brief'],
    }
  }

  // Pick a date.
  const purpose = purposeIn(t)
  if (purpose && /(when|good day|best day|pick a date|which day|date for|schedule)/.test(t) && chart) {
    const picks = pickDates(chart, purpose, now, 21, place, style)
    const first = picks[0]
    return {
      text: `For ${PURPOSE_LABEL[purpose].toLowerCase()}, these are your three best days in the next three weeks.${first ? ` The first is ${shortDate(new Date(first.date + 'T12:00'))}${first.window ? `, best at ${first.window.label}` : ''}.` : ''}`,
      cards: [{ type: 'pick-date', data: { purpose, picks } }],
      replies: ['Add the first one to my calendar', 'Give me my morning brief'],
    }
  }

  // About a person.
  if (person) {
    const f = framingFor(person.role)
    const first = person.name.split(' ')[0]
    if (f === 'workplace' && ROMANCE_ASK.test(t)) {
      return {
        text: `${first} is your ${ROLE_LABEL[person.role].toLowerCase()}, so I keep this to work. Here is how to work well together: ${nextMove(person)}`,
        cards: [{ type: 'person', data: { personId: person.id } }],
        replies: [`Prep me for my next meeting with ${first}`],
      }
    }
    if (/birthday/.test(t)) {
      const n = daysToBirthday(person, now)
      const idea =
        f === 'workplace'
          ? 'Keep it simple and professional: a short card or a team message.'
          : f === 'family'
            ? 'A call and a small, personal gift beats something big.'
            : 'Plan something you can do together.'
      return {
        text: n === null ? `I don't know ${first}'s birthday yet. Add it on ${pronouns(person.pronoun).poss} page.` : `${first}'s birthday is ${birthdayWhen(n)}. ${idea}`,
        replies: [`How do I work with ${first}?`],
      }
    }
    if (/(reach out|get in touch|message|text)/.test(t)) {
      const note = lastNote(person)
      return {
        text: guardText(
          `A short note works best. ${note ? `Pick up from your last note: "${note}" ` : ''}${f === 'workplace' ? 'Ask one specific question about the work.' : 'Ask how they are, and mention something you shared.'}`,
          f,
        ),
        replies: [`How do I work with ${first}?`],
      }
    }
    const r = reading(chart, person, style)
    const tick = howTheyTick(person, style)
    const body = r.sections.map((s) => s.text).join(' ')
    const goingCold = isGoingCold(person, now) ? ` It has been a while since you were in touch.` : ''
    return {
      text: guardText(`${r.lensNote} ${tick[0] ? tick[0] + ' ' : ''}${body} Your move: ${r.move}${goingCold}`, f),
      cards: [{ type: 'person', data: { personId: person.id } }],
      replies: [`Prep me for my next meeting with ${first}`, `When is a good day for a hard conversation?`],
    }
  }

  // Add someone.
  if (/(add (a )?(person|someone|contact)|verify|new person)/.test(t)) {
    return {
      text: 'Tell me who they are and where their birthday came from. I will check it with fixed rules before saving.',
      cards: [{ type: 'verify', data: {} }],
    }
  }

  // Goals and reviews.
  if (/(goal|focus|this week|this month|this year)/.test(t)) {
    const horizon = /month/.test(t) ? 'month' : /year/.test(t) ? 'year' : /life|chapter/.test(t) ? 'life' : 'week'
    const goals = activeGoals(data.goals, horizon)
    const lastReview = [...data.reviews].sort((a, b) => b.at.localeCompare(a.at))[0]
    const dayHint = chart
      ? (() => {
          let best = { d: now, s: -1 }
          for (let i = 0; i < 7; i++) {
            const d = addDays(now, i)
            const s = readDay(chart, d).score
            if (s > best.s) best = { d, s }
          }
          return ` Your strongest day for it is ${longDate(best.d)}.`
        })()
      : ''
    return {
      text: goals.length
        ? `Your goals for ${HORIZON_LABEL[horizon]}: ${goals.map((g) => g.title).join('; ')}.${dayHint}${lastReview?.next_focus ? ` Last review you said to focus on: ${lastReview.next_focus}.` : ''}`
        : `You have no goals set for ${HORIZON_LABEL[horizon]}. Add up to three in Plan.${dayHint}`,
      replies: ['Give me my morning brief'],
    }
  }

  // How did it go (pulses).
  if (/(how did|went|go yesterday|pulse|last meeting)/.test(t)) {
    const last = [...data.pulses].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 3)
    const word = { spot_on: 'spot on', mixed: 'mixed', off: 'off' } as const
    return {
      text: last.length
        ? `You rated recent days: ${last.map((p) => `${shortDate(new Date(p.date + 'T12:00'))} ${word[p.rating]}${p.note ? ` ("${p.note}")` : ''}`).join(', ')}. Tap Spot on, Mixed or Off on Today tonight to keep me honest.`
        : 'Rate today on the Today tab tonight (Spot on, Mixed or Off). I use it to tune my advice.',
      replies: ['Give me my morning brief'],
    }
  }

  // Tử Vi and BaZi.
  if (/(tu vi|tuvi|bazi|ba zi|four pillars|tu tru|eastern|chinese)/.test(t) && data.profile.birth) {
    const b = data.profile.birth
    const bz = baZi(b.date, b.time, chart?.utcOffset ?? 7)
    const tv = tuVi(b.date, b.time)
    return {
      text: `${bz.note}${tv ? ` In Tử Vi, ${tv.note}` : ' Tử Vi needs your birth time.'} These are Estimated: schools differ on details.`,
      replies: ['What do you know about me?'],
    }
  }

  // What GURU knows.
  if (/(what do you know|about me|my chart|my sign)/.test(t) && chart) {
    const sun = point(chart, 'Sun')!
    const moon = point(chart, 'Moon')!
    const asc = point(chart, 'Ascendant')
    const s = signOf(sun.lon)
    const m = signOf(moon.lon)
    const text = astro(
      style,
      `You come across as ${s.sun}, you ${m.moon.replace(/^needs/, 'need')}${asc ? `, and people first meet someone ${signOf(asc.lon).rising}` : ''}.${asc ? '' : ' Add your birth time to see your rising sign.'}`,
      `Sun in ${s.name}, Moon in ${m.name}${asc ? `, ${signOf(asc.lon).name} rising` : ', rising sign needs your birth time'}.`,
    )
    return { text, cards: [{ type: 'facts', data: {} }], replies: ['Give me my morning brief'] }
  }

  return {
    text: `I can help with your day, your timing and your people. Try one of these, or ask about someone by name.`,
    replies: STARTER_PROMPTS,
  }
}

export function makeMessage(from: 'user' | 'guru', text: string, extra: Partial<ChatMessage> = {}): ChatMessage {
  return { id: uid('msg'), at: new Date().toISOString(), from, text, ...extra }
}

/** The short "waiting for you" line on the Chat tab. */
export function waitingLine(data: AppData, now = new Date()): string | null {
  const unread = data.inbox.filter((i) => !i.read)
  if (unread.length) return unread[0].text
  const next = data.meetings
    .filter((m) => new Date(m.start) > now)
    .sort((a, b) => a.start.localeCompare(b.start))[0]
  if (next) return `${next.title} at ${hhmm(new Date(next.start))}. Want a quick prep?`
  return null
}
