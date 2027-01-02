// What Ask understands and what it answers with. Plain values only: nothing in here sends, saves or draws.
// A question runs through `understand` (words to `Understood`) and then through `answer` (`Understood` to `Reply`).
import type { IconName } from '../parts/icons'
import type { AppData, ChatCard, Horizon, Purpose } from '../types'
import type { Situation } from '../content/people'
import type { SentenceInput } from '../engine/sentence'

/** Days and hours: answers/days.ts */
export const DAY_INTENTS = ['day', 'best-time', 'good-time', 'agenda', 'free', 'year', 'life', 'when-is'] as const
/** People: answers/people.ts */
export const PEOPLE_INTENTS = ['person', 'match', 'prep', 'open', 'birthday', 'reach'] as const
/** Writing down: answers/write.ts */
export const WRITE_INTENTS = ['note', 'follow-up', 'meeting', 'goal', 'date', 'new-person', 'rate', 'say', 'change', 'save', 'drop'] as const
/** What GURU knows and can do: answers/memory.ts */
export const MEMORY_INTENTS = ['back', 'known', 'worked', 'goals', 'charts', 'help'] as const
/** Talk, and what GURU does not answer: answers/talk.ts */
export const TALK_INTENTS = ['danger', 'health', 'not-mine', 'word', 'feeling', 'hello', 'thanks', 'chat', 'upset', 'lost'] as const

export type DayIntent = typeof DAY_INTENTS[number]
export type PeopleIntent = typeof PEOPLE_INTENTS[number]
export type WriteIntent = typeof WRITE_INTENTS[number]
export type MemoryIntent = typeof MEMORY_INTENTS[number]
export type TalkIntent = typeof TALK_INTENTS[number]
/** An intent that some ability answers. */
export type Ability = DayIntent | PeopleIntent | WriteIntent | MemoryIntent | TalkIntent
/** `why` ("why?") and `other` ("another one") are about the answer before: `of` names its ability, which answers them too. */
export type Intent = Ability | 'why' | 'other'
export const ABILITIES: readonly Ability[] = [...DAY_INTENTS, ...PEOPLE_INTENTS, ...WRITE_INTENTS, ...MEMORY_INTENTS, ...TALK_INTENTS]

/** A time that was meant. Days are local calendar days, `from` and `to` both belong to it. */
export interface Span {
  kind: 'day' | 'days' | 'weekend' | 'week' | 'month' | 'year'
  from: string
  to: string
  /** '15:00': an hour of a single day */
  at?: string
  /** how long, when that was said */
  minutes?: number
  part?: 'morning' | 'midday' | 'afternoon' | 'evening'
}

/** What a line may have meant. Its people, its time and its words stand in the `Understood` itself. */
export type Guess = Pick<Understood, 'purpose' | 'situation' | 'topic' | 'message' | 'pick'> & { intent: Ability }

export interface Understood {
  intent: Intent
  /** For `why` and `other`, and for a statement that changes the subject of an ability ("no, for tomorrow") */
  of?: Ability
  /** Ids. Nobody means the user alone */
  people: string[]
  /** Names that GURU has no person for */
  unknown: string[]
  /** One name, more than one person: GURU asks which one */
  unsure: { name: string; ids: string[] }[]
  when?: Span
  purpose?: Purpose
  situation?: Situation
  /** The user's own words, as typed: what to keep, the activity ("sign the lease"), the line for the sentence reader (`meeting`) or the words to look for */
  text?: string
  /** A word from a fixed list of the ability: 'tet', 'tuvi', 'tax', 'work', 'backup' … */
  topic?: string
  pick?: 'best' | 'worst'
  unit?: 'hour' | 'day'
  /** "the second one": 1 is the first, -1 the last */
  nth?: number
  /** The next one of its kind: "my next meeting with Dana" */
  next?: true
  what?: 'meetings' | 'goals' | 'days' | 'people' | 'birthday' | 'mine'
  message?: 'no' | 'later' | 'late' | 'sorry' | 'thanks' | 'bad-news' | 'ask' | 'congrats' | 'comfort' | 'check-in' | 'birthday'
  tone?: 'short' | 'soft'
  horizon?: Horizon
  perWeek?: number
  minutes?: number
  place?: string
  lunar?: true
  /** "is that really so": the answer before is doubted */
  doubt?: true
  /** It has happened already: "I called mom" */
  done?: true
  /** What an answer named, for the next question: moments in the order they stood there. A day without an hour is '2027-01-12' */
  offered?: { at: string; minutes: number; meetingId?: string }[]
  /** What was shown before, so that "another one" shows something new: ids of people, or wordings */
  shown?: string[]
  /** For `lost`: what the line may have meant, the likeliest first, at most three */
  near?: Guess[]
}

export interface AskContext extends SentenceInput {
  /** What the answer before was about */
  last: Understood | null
  /** The person whose page led here. Counts for the first question, before `last` */
  about: string | null
}

export interface Reply {
  /** One to three sentences that answer the question */
  text: string
  cards: ChatCard[]
  /** At most three next questions. `understand` must understand each of them right after this answer */
  replies: string[]
  /** The question with everything the next one may refer to: `people`, `when`, `purpose`, `text`, `offered`, `shown` */
  topic: Understood
  /** For the draft card that is still open: save it, drop it, or put the draft card of this reply in its place */
  act?: 'save-draft' | 'drop-draft' | 'replace-draft'
}

/** `zone` is the time zone of the device: it says where help is near. Every other fact comes from `data`. */
export type Answer = (u: Understood, data: AppData, now: Date, zone: string) => Reply
export type Answers<K extends Ability> = Record<K, Answer>

/** A first question that fits this user today. */
export interface Starter { icon: IconName; text: string; sub: string }
/** Things to ask, for the sheet "What else GURU can do". */
export interface Examples { title: string; lines: string[] }
