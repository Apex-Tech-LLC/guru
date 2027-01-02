// What takes place has its own hours: lunch at lunch time, drinks in the evening, a standup before noon.
// A line without an hour takes them from here, and so does every time that GURU recommends for it.
import { lookup, words, type Word } from './pieces'
import { dictionary } from './words'

/** A word after it makes the activity only describe something else: "party planning call", "dinner menu review", "concert tickets". */
const DESCRIBES = new Set([
  'planning', 'plan', 'plans', 'menu', 'review', 'tickets', 'ticket', 'prep', 'preparation', 'budget', 'invitations', 'invitation', 'invites',
  'playlist', 'reservation', 'reservations', 'booking', 'bookings', 'ideas', 'list', 'notes', 'costs', 'cost', 'bill', 'recipe', 'recipes',
  'photos', 'supplies', 'decorations', 'checklist',
])
/** In Vietnamese the thing that is described comes first: "kế hoạch tiệc" (party plan), "thực đơn ăn tối" (dinner menu), "danh sách", "chi phí", "vé". */
const HEADS = new Set(['hoach', 'don', 'sach', 'phi', 'vé'])
/** What the user says about the time is no activity: "before lunch", "after dinner". */
const TIME_WORDS = new Set(['before', 'after', 'until', 'till', 'truoc', 'sau'])
/** "Show" as a verb: the word after it is a person, a pronoun or an article. */
const OBJECTS = new Set(['me', 'you', 'him', 'her', 'us', 'them', 'it', 'the', 'a', 'an', 'my', 'your', 'our', 'his', 'their', 'this', 'that', 'everyone', 'everybody', 'all'])

function takesPlace(tokens: Word[], index: number, end: number): boolean {
  if (TIME_WORDS.has(tokens[index - 1]?.folded)) return false
  // Without its marks, "nhậu" (drinks) is "nhau" (each other): it is drinks at the start of a line or after "đi" (go) only.
  if (tokens[index].raw === 'nhau' && index > 0 && tokens[index - 1].folded !== 'di') return false
  if (HEADS.has(tokens[index - 1]?.folded) || tokens[index - 1]?.raw === 'vé') return false
  const next = tokens[end]
  if (next && DESCRIBES.has(next.folded)) return false
  if (tokens[index].folded !== 'show' || !next) return true
  const calendar = dictionary('weekdays')[next.key] !== undefined || dictionary('months')[next.key] !== undefined
  return !OBJECTS.has(next.folded) && (calendar || !/^\p{Lu}/u.test(next.text))
}

/** What takes place in these words: its hours, and how long it usually takes (a meal, or an evening out, an hour; the rest half an hour). `skip` says which words are not to be read. */
export function activityOf(tokens: Word[], waking: [number, number], skip: (index: number) => boolean = () => false): { hours: [number, number]; minutes: number } | null {
  for (let i = 0; i < tokens.length; i++) {
    if (skip(i)) continue
    const meal = lookup(tokens, i, dictionary('meals'))
    if (meal && takesPlace(tokens, i, meal.end)) return { hours: meal.value, minutes: 60 }
    const side = lookup(tokens, i, dictionary('occasions'))
    if (!side || !takesPlace(tokens, i, side.end)) continue
    if (side.value === 'evening') return { hours: [18, waking[1]], minutes: 60 }
    return { hours: side.value === 'afternoon' ? [13, 17] : [waking[0], 12], minutes: 30 }
  }
  return null
}

export const activityFrame = (tokens: Word[], waking: [number, number], skip?: (index: number) => boolean): [number, number] | null => activityOf(tokens, waking, skip)?.hours ?? null

/** The hours of what takes place in this text, or null when it can take place at any hour. */
export const activityHours = (text: string, waking: [number, number]): [number, number] | null => activityFrame(words(text), waking)

/** How long what takes place in this text usually takes, or null when the text has no activity. */
export const activityMinutes = (text: string, waking: [number, number]): number | null => activityOf(words(text), waking)?.minutes ?? null
