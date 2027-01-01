import type { AskContext, Understood } from './types'

/** What a typed line asks for. */
export function understand(text: string, _context: AskContext): Understood {
  return { intent: 'lost', people: [], unknown: [], unsure: [], text: text.trim() }
}
