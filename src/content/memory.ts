// What GURU says when it looks back, says what it knows, and reads the user's own record. Every sentence stands here once.
// `n` is a number as a word ("Two", "one") where a sentence needs it; the user's own words are never part of a text in here except in quotation marks.

export const KNOWN = {
  /** "Your birthday, your birth time within an hour, 6 people and 8 goals." */
  mine: (parts: string) => `${parts.charAt(0).toUpperCase()}${parts.slice(1)}.`,
  told: (parts: string) => `You told me about ${parts}.`,
  stays: (device: string) => `All of it stays on this ${device}.`,
  nothing: 'Nothing yet. Add your birthday first, and I can tell you which days and hours are yours.',
  birthday: 'birthday',
  birthTime: (estimated: boolean) => estimated ? 'birth time within an hour' : 'birth time',
  notesOnly: (n: number) => n === 1 ? 'one note' : `${n} notes`,
  born: 'Told by you',
  rated: (rated: number) => `You rated ${rated} of the last 14 days`,
  addBirthday: 'Add your birthday',
  oneNote: (when: string) => `One note, from ${when}.`,
  notes: (n: string, names: string, when: string) => `${n} notes about ${names}. The newest is from ${when}.`,
  manyNotes: (n: number, names: string) => `I have ${n} notes about ${names}. The newest eight stand here.`,
  lines: (n: string, names: string) => `${n} ${n === 'One' ? 'line' : 'lines'} about ${names}.`,
  none: (names: string) => `You have not written anything about ${names} yet.`,
  hasOne: (term: string) => `One of your notes has “${term}” in it.`,
  has: (n: string, term: string) => `${n} of your notes have “${term}” in them.`,
  hasMany: (n: number, term: string) => `I found ${n} notes with “${term}” in them. The newest eight stand here.`,
  hasNone: (term: string) => `None of your notes has “${term}” in it.`,
  family: (n: string, names: string) => n === 'One' ? `One person stands here as family: ${names}.` : `${n} people stand here as family: ${names}.`,
  noFamily: 'Nobody is added as family yet. A person\'s role is on their page.',
}

/** The time as the subject of "for ...": "on 20 December" becomes "20 December". */
const bare = (span: string): string => span.replace(/^(?:in|from|on) /, '')

export const BACK = {
  times: (n: string, span: string, names: string) => /^\d/.test(n) ? `You met ${names} ${n} times ${span}.` : `${n} times ${span}.`,
  last: (day: string) => `The last one was on ${day}.`,
  once: (span: string, day: string) => `Once ${span}, on ${day}.`,
  never: (name: string, span: string) => `No meeting with ${name} is written down for ${bare(span)}.`,
  counted: (names: string, n: string) => `You met ${names} ${n} times`,
  countedOnce: (names: string, day: string) => `You met ${names} once, on ${day}`,
  lastSeven: 'in the last seven days',
  dayWas: { spot_on: 'You said that the day matched.', mixed: 'You said that the day matched in part.', off: 'You said that the day did not match.' },
  lastMet: (name: string, day: string) => `You last met ${name} ${day}.`,
  noMeeting: (name: string) => `No meeting with ${name} is written down.`,
  lastOne: (day: string) => `Your last meeting was ${day}.`,
  nth: (word: string, day: string) => `Your ${word} meeting was ${day}.`,
  none: 'No meeting is written down.',
  meetings: (n: string, span: string) => /^\d/.test(n) ? `You had ${n} meetings ${span}` : `${n} ${n === 'One' ? 'meeting' : 'meetings'} ${span}`,
  allWell: (n: number) => n === 1 ? ', and it went well.' : n === 2 ? ', and both went well.' : ', and all went well.',
  someWell: (n: string) => `, and ${n} went well.`,
  rated: (rated: string, day: string, matched: string) => `You rated ${rated} ${day}, and ${matched}.`,
  matchedAll: (n: number) => n === 1 ? 'it matched' : n === 2 ? 'both of them matched' : 'all of them matched',
  matchedNone: (n: number) => n === 1 ? 'it did not match' : 'none of them matched',
  matched: (n: string) => `${n} of them matched`,
  noRating: (span: string) => `You did not rate a day ${span}.`,
  nothing: (span: string) => `Nothing is written down for ${bare(span)}.`,
  ahead: 'That time has not come yet.',
  met: (names: string, span: string) => `You met ${names} ${span}.`,
  metNobody: (span: string) => `You did not meet anybody ${span}.`,
  latestEight: 'The latest eight stand here.',
  ordinal: ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'],
}

export const GOALS = {
  open: (n: string) => `${n} ${n === 'One' ? 'is' : 'are'} open.`,
  both: (done: string, open: string) => `${done} ${done === 'One' ? 'is' : 'are'} done and ${open.toLowerCase()} ${open === 'One' ? 'is' : 'are'} open.`,
  allDone: 'Every goal is done.',
  needs: (title: string, more: string, times: string) => `“${title}” needs ${more} more ${times}.`,
  none: (period: string) => `You have no goals ${period} yet.`,
  period: { week: 'for this week', month: 'for this month', year: 'for this year', life: 'for life' },
  /** `n`: the number as a word, "two". */
  ticks: (title: string, count: number, n: string, span: string, of?: string) => `“${title}” has ${count === 0 ? 'no ticks' : of ? `${n} of its ${of} ticks` : count === 1 ? 'one tick' : `${n} ticks`} ${/^(?:last|this|next) /.test(span) ? 'for ' : ''}${span}.`,
  noHabit: (span: string) => `You had no goal to tick ${span}.`,
  tick: 'Tick it below, and it counts for today.',
  tickDone: 'Tick it below, and it is done.',
  tickedAlready: 'It counts for today already.',
  doneAlready: (title: string) => `“${title}” is done already.`,
  finishedNone: (span: string) => `You finished no goal ${span}.`,
  finishedOne: (span: string, title: string) => `You finished one goal ${span}: “${title}”.`,
  finishedMany: (n: string, span: string) => `You finished ${n} goals ${span}.`,
  unknown: 'I did not find that goal. Here are your goals this week.',
}

export const WORKED = {
  hours: 'So far your best and good hours do.',
  hoursNot: 'So far your best and good hours have not done better than others.',
  hoursWait: 'Not enough meetings yet to tell.',
  needBirthday: 'Add your birthday first, and I can tell you whether my timing worked.',
}

export const CHARTS = {
  needBirthday: 'Add your birthday first, and I can draw your chart.',
  sun: (sign: string) => `Your Sun is in ${sign}`,
  moon: (sign: string) => `your Moon is in ${sign}`,
  risingIs: (sign: string) => `${sign} is rising`,
  needTime: ' For your Rising sign I need the hour of your birth.',
  needCity: ' For your Rising sign I need the city where you were born.',
  year: (name: string, animal: string) => `You were born in the year ${name}, the year of the ${animal}.`,
  tuviTime: ' Tử Vi needs the hour you were born.',
  bazi: 'Your four pillars are the year, the month, the day and the hour of your birth.',
  bazi3: 'Your three pillars are the year, the month and the day of your birth. BaZi needs the hour for the fourth.',
  places: 'The same birth reads differently in another city. It changes how people meet you and what work rewards.',
  placesNeed: 'For Places I need the hour and the city of your birth.',
  onlyYours: 'I draw this chart only for you.',
  theirSun: (name: string, sign: string) => `${name} Sun is in ${sign}`,
  theirMoon: (sign: string) => `the Moon is in ${sign}`,
  bornIn: (name: string, year: string, animal: string) => `${name} was born in the year ${year}, the year of the ${animal}.`,
  their: { birthday: (name: string) => `I need ${name} birthday for that.`, year: (name: string) => `I need ${name} birth year for that.`, time: (name: string) => `I need ${name} birth time for that.` },
  addFor: { birthday: (name: string) => `Add ${name} birthday`, year: (name: string) => `Add ${name} birth year`, time: (name: string) => `Add ${name} birth time` },
  rows: { show: 'Show the chart', tuvi: 'Your Tử Vi', bazi: 'Your BaZi', places: 'Places', time: 'Add your birth time', city: 'Add your birth city', birthday: 'Add your birthday' },
}

/** The rows of `help`: names as they stand in Me. */
export const HELP_ROWS = {
  all: 'What else GURU can do',
  addPerson: 'Add a person', contacts: 'Import contacts',
  calendarOut: 'Put the next 30 days in my calendar', calendarIn: 'Import a calendar', calendarInSub: 'From a file',
  reminder: 'Add a reminder',
  mornings: 'Mornings and calendar',
  editBirth: 'Edit your birth details', birthTime: 'Your birth time',
  backup: 'Save a backup', delete: 'Delete everything',
  ai: 'AI answers', data: 'Your data',
  server: 'Your own GURU server', look: 'Light or dark',
  hours: 'Hours you are up', work: 'Work', where: 'Where you are now',
  noMeeting: 'No meeting is planned. You can add one here.',
}
