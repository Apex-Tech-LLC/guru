import { TALK_INTENTS, type Answer, type Answers, type TalkIntent } from '../types'

const later: Answer = u => ({ text: 'I cannot answer this yet.', cards: [], replies: [], topic: u })
export const talk = Object.fromEntries(TALK_INTENTS.map(intent => [intent, later])) as Answers<TalkIntent>
