// Asking in a test: one line in, the checked reply out. The same way for the tests of writing, memory and talk.
import { expect } from 'vitest'
import { answer } from '../../../src/ask/answer'
import { contextOf } from '../../../src/ask/context'
import type { Reply, Understood } from '../../../src/ask/types'
import { understand } from '../../../src/ask/understand'
import type { AppData } from '../../../src/types'
import { NOW, ZONE, checkReply, sam, talked } from './check'
import { lines } from './talks'

export interface Asked { u: Understood; reply: Reply; data: AppData }
export interface Where { now?: Date; zone?: string; sentences?: number }

/** Reads the line, answers it, and checks what every answer has to hold. `data` of the result is the conversation after it. */
export function ask(line: string, data: AppData = sam(), { now = NOW, zone = ZONE, sentences = 3 }: Where = {}): Asked {
  const before = JSON.stringify(data), u = understand(line, contextOf(data, now)), meant = JSON.stringify(u)
  const reply = answer(u, data, now, zone)
  expect(JSON.stringify(data), 'an answer changes no data').toBe(before)
  expect(JSON.stringify(u), 'an answer changes nothing of what was understood').toBe(meant)
  checkReply(reply, data, now, { astro: u.intent === 'charts', sentences })
  return { u, reply, data: talked(data, line, reply) }
}

/** Answers what was meant, without reading a line: for the talks whose wording `understand` does not know yet. */
export function answerTo(meant: Understood, data: AppData = sam(), { now = NOW, zone = ZONE, sentences = 3 }: Where = {}): Reply {
  const before = JSON.stringify(data), asked = JSON.stringify(meant), reply = answer(meant, data, now, zone)
  expect(JSON.stringify(data), 'an answer changes no data').toBe(before)
  expect(JSON.stringify(meant), 'an answer changes nothing of what was understood').toBe(asked)
  checkReply(reply, data, now, { astro: meant.intent === 'charts', sentences })
  return reply
}

/** The cards of a reply, each as a talk file writes it. */
export const cardLines = (reply: Reply): string[] => reply.cards.flatMap(lines)
export const plain = (text: string): string => text.replace(/[\u00a0\u202f]/g, ' ')
