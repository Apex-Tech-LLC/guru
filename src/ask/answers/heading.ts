// What a meeting is called: the line the user typed, without the day, the hour, the length and the place, and without the words of the command.
import { wordOwners } from '../../engine/sentence'
import type { AppData } from '../../types'
import { sentenceInput } from '../context'
import { cap, fold } from './shared'

/** The words of a command that stand in front of what the meeting is. */
const COMMANDS = ['set up', 'put', 'add', 'arrange', 'plan', 'schedule', 'block', 'book', 'dat lich', 'len lich']
/** "Book a call" is a command, "book a table" is the name of the thing. */
const GATHERINGS = new Set(['meeting', 'call', 'chat', 'sync', 'catch', 'appointment', 'session', 'interview', 'demo', 'review', 'standup', 'lunch', 'dinner', 'breakfast', 'brunch', 'coffee', 'drinks'])
const ARTICLES = new Set(['a', 'an', 'the', 'my', 'one'])
const INDEFINITE = new Set(['a', 'an'])
const LEADING = new Set(['for', 'to', 'with', 'about', 'of', 'on', 'at'])
/** "Put it at 3 pm" names nothing. */
const POINTING = new Set(['it', 'that', 'this', 'them'])
const MARKS = new Set([',', ';', ':', '.', '?', '!'])

const lead = (words: string[], at: number, command: string): number => {
  const parts = command.split(' ')
  return parts.every((part, n) => fold(words[at + n] ?? '') === part) ? parts.length : 0
}

/** How many words at the front are a command, and the article after it. */
function commandLength(words: string[]): number {
  for (const command of COMMANDS) {
    const n = lead(words, 0, command)
    if (!n) continue
    const next = n + (ARTICLES.has(fold(words[n] ?? '')) ? 1 : 0)
    if (command === 'book' && !GATHERINGS.has(fold(words[next] ?? ''))) return 0
    return next
  }
  return 0
}

/** The title of a meeting from the line that was typed, or null when nothing but the time was said. */
export function headingOf(line: string, data: AppData, now: Date): string | null {
  const owners = wordOwners(line, sentenceInput(data, now)).filter(w => w.owner === 'title' || w.owner === 'person')
  const texts = owners.map(w => w.text), command = commandLength(texts)
  // "Schedule a call": the reader of the line has taken the command away already, and the article stays.
  let from = command < texts.length ? command : 0
  if (!command && INDEFINITE.has(fold(texts[0] ?? '')) && texts.length > 1) from = 1
  const introduced = (n: number) => LEADING.has(fold(texts[n])) && (command > 0 || owners[n].owner === 'person')
  while (from < texts.length - 1 && introduced(from)) from++
  const kept = owners.slice(from)
  if (!kept.length || kept.every(w => POINTING.has(fold(w.text)))) return null
  const text = kept.map((w, n) => (n && !MARKS.has(w.text) ? ' ' : '') + w.text).join('').trim()
  return kept.every(w => w.owner === 'person') ? `Meeting with ${kept.filter(w => !LEADING.has(fold(w.text))).map(w => w.text).join(' ')}` : cap(text)
}
