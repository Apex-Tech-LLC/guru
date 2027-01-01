import { PEOPLE_INTENTS, type Answer, type Answers, type PeopleIntent } from '../types'

const later: Answer = u => ({ text: 'I cannot answer this yet.', cards: [], replies: [], topic: u })
export const people = Object.fromEntries(PEOPLE_INTENTS.map(intent => [intent, later])) as Answers<PeopleIntent>
