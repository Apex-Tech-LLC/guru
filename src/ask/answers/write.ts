import { WRITE_INTENTS, type Answer, type Answers, type WriteIntent } from '../types'

const later: Answer = u => ({ text: 'I cannot answer this yet.', cards: [], replies: [], topic: u })
export const write = Object.fromEntries(WRITE_INTENTS.map(intent => [intent, later])) as Answers<WriteIntent>
