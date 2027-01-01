import { DAY_INTENTS, type Answer, type Answers, type DayIntent } from '../types'

const later: Answer = u => ({ text: 'I cannot answer this yet.', cards: [], replies: [], topic: u })
export const days = Object.fromEntries(DAY_INTENTS.map(intent => [intent, later])) as Answers<DayIntent>
