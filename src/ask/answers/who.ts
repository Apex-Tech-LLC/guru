// When GURU cannot tell who is meant: one name for two people, a name it does not know, or nobody at all.
import { callName } from '../../engine/names'
import type { AppData, ChatCard, Person } from '../../types'
import { numberWord } from '../phrase'
import type { Reply, Understood } from '../types'
import { nextQuestions } from '../wording'

/** The name by which an answer calls somebody. */
export function nameOf(data: AppData, id: string): string {
  const person = data.people.find(p => p.id === id)
  return person ? callName(data.people, person) : 'Someone'
}

/** The row that adds somebody, with the name when one was said. */
export const addRow = (name?: string): ChatCard => ({
  type: 'rows', items: [{ icon: 'people', title: name ? `Add ${name}` : 'Add a person', to: { sheet: 'person', ...(name ? { values: { name } } : {}) } }],
})

const latest = (a: Person, b: Person) => (b.lastContact ?? '').localeCompare(a.lastContact ?? '')

/**
 * The answer that asks who is meant, or null when that is clear. `needed`: how many people the answer is about. With 0 only a name that two people
 * share has to be cleared up.
 */
export function whoIsMeant(u: Understood, data: AppData, now: Date, needed = 0): Reply | null {
  const reply = (text: string, cards: ChatCard[], replies: string[]): Reply => ({ text, cards, replies, topic: u }), { people } = data
  if (u.unsure.length) {
    const { name, ids } = u.unsure[0], called = people.filter(p => ids.includes(p.id))
    // Somebody may have been deleted since.
    if (called.length > 1) return reply(`${numberWord(called.length)} people here are called ${name}. Which one do you mean?`, [], called.slice(0, 3).map(p => p.name))
  }
  if (u.people.length >= needed) return null
  if (u.unknown.length) {
    return reply(`I do not know anyone called ${u.unknown[0]}.`, [addRow(u.unknown[0])], nextQuestions([people.length > 0 && { intent: 'reach' }, people.length > 0 && { intent: 'birthday' }, { intent: 'known' }, { intent: 'help' }, { intent: 'day' }], u, data, now))
  }
  if (!people.length) return reply('Nobody has been added yet.', [addRow()], nextQuestions([{ intent: 'day' }, { intent: 'best-time' }, { intent: 'help' }], u, data, now))
  return reply('Who do you mean?', [], [...people].sort(latest).slice(0, 3).map(p => callName(people, p)))
}
