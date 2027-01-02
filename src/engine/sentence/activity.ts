// What takes place has its own hours: lunch at lunch time, drinks in the evening, a standup before noon.
// A line without an hour takes them from here, and so does every time that GURU recommends for it.
import { lookup, words } from './pieces'
import { dictionary } from './words'

/** The hours of the activity in these words, or null when it can take place at any hour. */
export function activityHours(text: string, waking: [number, number]): [number, number] | null {
  const tokens = words(text)
  for (let i = 0; i < tokens.length; i++) {
    const meal = lookup(tokens, i, dictionary('meals'))
    if (meal) return meal.value
    const side = lookup(tokens, i, dictionary('occasions'))?.value
    if (side) return side === 'evening' ? [18, waking[1]] : [waking[0], 12]
  }
  return null
}
