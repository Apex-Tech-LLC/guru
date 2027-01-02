// What Ask says about an AI service that did not answer, and when a service is asked at all. Small on purpose: the page needs it before the service file is loaded.
import type { Reply, Understood } from './types'

/** Why GURU's own answer stands where the service's should have been. */
export type Why = 'slow' | 'offline' | 'limit' | 'empty' | 'key'

/** The line under an answer until the next question. `name`: "Gemini", "OpenAI" or "your AI service". */
export function whyLine(why: Why, name: string): string {
  const who = name.charAt(0).toUpperCase() + name.slice(1)
  switch (why) {
    case 'slow': return `${who} took too long, so GURU answered by itself.`
    case 'offline': return `${who} could not be reached, so GURU answered by itself.`
    case 'limit': return `${who} takes no more questions right now, so GURU answered by itself.`
    case 'empty': return `${who} gave no answer, so GURU answered by itself.`
    case 'key': return 'Your key no longer works, so GURU answered by itself.'
  }
}

/** How long a service may take before GURU's own answer stands in its place. */
export const SERVICE_SECONDS = 20

const WRITING: readonly string[] = ['note', 'follow-up', 'meeting', 'goal', 'date', 'new-person', 'rate', 'change', 'save', 'drop']
const FIXED: readonly string[] = ['danger', 'health', 'help', 'not-mine']

/** The ability that an answer came from: "why?" and "another one" belong to the one before. */
export const abilityOf = (u: Pick<Understood, 'intent' | 'of'>): string => u.intent === 'why' || u.intent === 'other' ? u.of ?? 'lost' : u.intent

/** Whether an AI service is asked at all. Writing something down, danger, health, help, what GURU does not answer, and every answer that acts on a draft stay with GURU. */
export function wantsService(u: Understood, reply: Reply): boolean {
  const ability = abilityOf(u)
  if (reply.act || WRITING.includes(ability) || FIXED.includes(ability)) return false
  return ability !== 'say' || reply.cards.some(card => card.type === 'words')
}

/** "https://…", or "http://…" on this device itself. Null when the address is fine, else the sentence that says what is wrong. */
export function addressProblem(text: string): string | null {
  let url: URL
  try { url = new URL(text.trim()) } catch { return 'Use an address that begins with https://.' }
  const here = url.hostname === 'localhost' || url.hostname === '127.0.0.1' || url.hostname === '[::1]'
  return url.protocol === 'https:' || url.protocol === 'http:' && here ? null : 'Use an address that begins with https://.'
}
