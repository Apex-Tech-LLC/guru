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
