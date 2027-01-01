import { MEMORY_INTENTS, type Answer, type Answers, type MemoryIntent } from '../types'

const later: Answer = u => ({ text: 'I cannot answer this yet.', cards: [], replies: [], topic: u })
export const memory = Object.fromEntries(MEMORY_INTENTS.map(intent => [intent, later])) as Answers<MemoryIntent>
