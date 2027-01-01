import type { AppData } from '../types'
import type { Examples, Starter } from './types'

/** Exactly four first questions from the user's own day, or about one person when their page led here. */
export function startersFor(_data: AppData, _now: Date, _about: string | null = null): Starter[] {
  return [
    { icon: 'clock', text: 'When is my best hour today?', sub: 'Find a time' },
    { icon: 'check', text: 'What is planned today?', sub: 'See your day' },
    { icon: 'people', text: 'Who should I write to?', sub: 'Keep in touch' },
    { icon: 'note', text: 'Remind me to call the bank tomorrow', sub: 'Write something down' },
  ]
}
/** Groups of questions for the sheet "What else GURU can do". */
export function examplesFor(_data: AppData, _now: Date): Examples[] {
  return []
}
