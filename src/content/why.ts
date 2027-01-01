import type { Target } from './day'
import type { Ruler } from './windows'
export interface ReasonCopy { up: string; down: string }

export const WHY_DAY: Record<Target, ReasonCopy> = {
  Sun: { up: 'You come across clearly', down: 'People may be slow to notice you' },
  Moon: { up: 'Home and family feel easier', down: 'You may tire sooner than usual' },
  Mercury: { up: 'What you say is easy to understand', down: 'Messages are easy to misread' },
  Venus: { up: 'Requests and thanks come easily', down: 'Money and favours need more care' },
  Mars: { up: 'You have strength for the hard part', down: 'Patience is short, yours too' },
  Jupiter: { up: 'There is room for a bigger plan', down: 'It is easy to promise too much' },
  Saturn: { up: 'Long, careful work goes well', down: 'Things take longer than planned' },
  Ascendant: { up: 'First meetings are easier', down: 'You may want to be left alone' },
  Midheaven: { up: 'Good work gets noticed', down: 'Praise may come late' },
}

export const WHY_HOUR: Record<Ruler, ReasonCopy> = {
  Sun: { up: 'It is easier to speak up now', down: 'It is harder to get attention now' },
  Moon: { up: 'Talks feel easier this hour', down: 'Moods change quickly this hour' },
  Mercury: { up: 'Your thinking is quick and clear', down: 'Details slip this hour' },
  Venus: { up: 'It is easier to agree now', down: 'It is easy to agree too fast' },
  Mars: { up: 'You can push through something hard', down: 'Small things can turn into arguments' },
  Jupiter: { up: 'Bigger ideas feel possible', down: 'It is easy to go too far' },
  Saturn: { up: 'It is easier to concentrate', down: 'Work feels heavier this hour' },
}

export const WHY_DATE = {
  Day: { strong: 'Your whole day is strong', steady: 'The day itself is ordinary', slow: 'The day itself is slower' },
  Phase: { growing: 'The moon is growing, which suits a start', shrinking: 'The moon is getting smaller, which suits finishing' },
  Person: { up: 'It is a good day for {name}', both: 'It is a good day for {name} too', down: 'It is a slower day for {name}' },
  Check: { down: 'Mistakes slip in more easily that week' },
}

export const LEARNED: Record<Ruler, string> = {
  Sun: 'bright', Moon: 'emotional', Mercury: 'busy, talkative', Venus: 'friendly', Mars: 'restless', Jupiter: 'generous', Saturn: 'serious',
}
export const LEARNED_LINES = {
  both: 'Your answers taught GURU that {up} days count more for you, and {down} ones less.',
  up: 'Your answers taught GURU that {up} days count more for you.',
  down: 'Your answers taught GURU that {down} days count less for you.',
}

export const RECAP = {
  hours: '{n} of your {m} good meetings were in a best or good hour.',
  hour: 'Your good meeting was in a best or good hour.',
  hourOther: 'Your good meeting was in an ordinary or careful hour.',
  person: 'Meetings with {name} mostly go well. {n}\u00a0of\u00a0{m} did.',
  careful: "Careful hours went as well as the others for you. You don't need to plan around them.",
  days: 'GURU was right about {n} of your last {m} strong days.',
  need: 'After 5 meetings with an answer, GURU can show what works for you. {k} to go.',
  noGood: 'None of your last {m} meetings went well. Keep a note of what got in the way.',
}
