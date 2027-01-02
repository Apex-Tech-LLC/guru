// Words for a message that GURU suggests in Ask. The user reads them and can change them before they go out.
// Nothing in them is invented: no reason, no number of minutes, nothing the user wrote down about that person.
// "{name}" stands only where the message still reads well without it: "Hi {name},", "{name}, …" at the start, or ", {name}".
// For a check-in and a birthday the longer ones come from MESSAGES in prep.ts.

export type SayKind = 'no' | 'later' | 'late' | 'sorry' | 'thanks' | 'bad-news' | 'ask' | 'congrats' | 'comfort'
export interface Wordings { plain: string; short: string; soft: string }

export const SAY: Record<SayKind, Record<'work' | 'personal', Wordings>> = {
  no: {
    work: {
      plain: "Thank you for asking, {name}. I can't take this on now.",
      short: "Sorry, {name}. I can't do this one.",
      soft: 'Thank you for thinking of me, {name}. I have to say no this time. I am telling you now so that you can ask someone else.',
    },
    personal: {
      plain: "Thank you for asking, {name}. I can't this time.",
      short: 'Sorry, {name}. Not this time.',
      soft: 'It is kind of you to ask, {name}. I have to say no this time, but I hope you ask me again.',
    },
  },
  later: {
    work: {
      plain: 'Hi {name}, I need to move our meeting. Which other time suits you this week?',
      short: 'Hi {name}, can we move our meeting to another day?',
      soft: 'I am sorry to do this, {name}, but I need to move our meeting. Please choose a time that suits you.',
    },
    personal: {
      plain: 'Hi {name}, I need to move our plan. Which other day suits you?',
      short: 'Hi {name}, can we do this another day?',
      soft: "I am sorry, {name}, I can't make it as planned. I still want to see you. Which day is good for you?",
    },
  },
  late: {
    work: {
      plain: 'Hi {name}, I will be a little late today. Please start without me.',
      short: '{name}, I will be a little late today.',
      soft: 'I am sorry, {name}. I will be a little late today. Please start without me.',
    },
    personal: {
      plain: 'Hi {name}, I will be a little late. See you soon.',
      short: '{name}, I will be a little late.',
      soft: 'I am sorry to keep you waiting, {name}. I will be a little late.',
    },
  },
  sorry: {
    work: {
      plain: 'I am sorry about this, {name}. It was my mistake, and I will put it right.',
      short: 'Sorry, {name}. My mistake.',
      soft: 'I am sorry, {name}. I should have done this better. Tell me what would help now.',
    },
    personal: {
      plain: 'I am sorry, {name}. I did not handle that well.',
      short: 'Sorry, {name}. That was my fault.',
      soft: 'I am sorry, {name}. I have been thinking about it, and I wish I had done it differently. Can we talk?',
    },
  },
  thanks: {
    work: {
      plain: 'Thank you, {name}. Your help made this easier.',
      short: 'Thank you, {name}.',
      soft: 'I wanted to say thank you, {name}. Your help meant a lot to me.',
    },
    personal: {
      plain: 'Thank you, {name}. That was kind of you.',
      short: 'Thanks so much, {name}.',
      soft: 'I keep thinking about what you did for me, {name}. Thank you.',
    },
  },
  'bad-news': {
    work: {
      plain: 'Hi {name}, something did not go as planned. Do you have ten minutes today?',
      short: '{name}, something went wrong. Can we talk today?',
      soft: 'Hi {name}, I want to tell you this myself. Something did not go as planned, and I would like to go through it with you.',
    },
    personal: {
      plain: 'Hi {name}, I have to tell you something that is not easy. Can I call you?',
      short: '{name}, can I call you? It is important.',
      soft: 'Hi {name}, there is something I want to tell you myself. When would be a quiet time to call?',
    },
  },
  ask: {
    work: {
      plain: 'Hi {name}, I have a request. Do you have ten minutes this week?',
      short: 'Hi {name}, can I ask you for something?',
      soft: 'Hi {name}, I would like your help with something. There is no hurry, tell me when it suits you.',
    },
    personal: {
      plain: 'Hi {name}, may I ask you for a favour?',
      short: '{name}, can you help me with something?',
      soft: 'Hi {name}, I need a little help, and I thought of you. It is fine to say no.',
    },
  },
  congrats: {
    work: {
      plain: 'Congratulations, {name}. That is well deserved.',
      short: 'Congratulations, {name}.',
      soft: 'I was so glad to hear your news, {name}. Congratulations.',
    },
    personal: {
      plain: 'Congratulations, {name}. I am so happy for you.',
      short: 'So happy for you, {name}.',
      soft: 'Your news made my day, {name}. Tell me all about it when you have time.',
    },
  },
  // A loss, an illness or a hard time.
  comfort: {
    work: {
      plain: 'I heard the news, {name}, and I am very sorry. Take the time you need.',
      short: 'I am very sorry, {name}.',
      soft: 'I am very sorry, {name}. You do not need to answer. If I can help with some of your work, just tell me.',
    },
    personal: {
      plain: 'I am so sorry, {name}. I am here if you need me.',
      short: 'I am so sorry, {name}. I am thinking of you.',
      soft: 'I am so sorry, {name}. You do not have to answer. Whenever you want to talk, I will listen.',
    },
  },
}

/** `late` for somebody from work, when a meeting with them is planned today. `at` is its hour, such as "3". */
export const LATE_FOR: Record<keyof Wordings, (at: string) => string> = {
  plain: at => `I will be a little late for our meeting at ${at}. Please start without me.`,
  short: at => `I am a little late for ${at}. Please start.`,
  soft: at => `I am sorry, {name}. I will be a little late for our meeting at ${at}. Please start without me.`,
}

/** The short ones for the two kinds whose other wordings stand in MESSAGES. */
export const SHORT_MESSAGES = {
  'check-in': 'Hi {name}, how are you?',
  birthday: 'Happy birthday, {name}.',
}

// ---------- what GURU says when it writes something down for you ----------
// Nothing is saved before "Save". These sentences only say what the draft holds, and what it will do once it is saved.

export const WRITE = {
  /** Without words there is nothing to draft. */
  tapToWrite: 'Tap the line below, and write it there.',
  birthdayRow: (name: string) => `Add ${name} birthday`,
  /** The rows that open the sheet to write it there. */
  addRow: { note: 'Add a note', 'follow-up': 'Add a reminder', meeting: 'Add a meeting', goal: 'Add a goal', date: 'Add a date', person: 'Add a person' },
  saved: 'Saved.',
  notSaved: 'Not saved.',
  nothing: { save: 'There is nothing open to save.', drop: 'There is nothing open to cancel.', change: 'There is nothing open to change.' },
  savedAlready: 'It is saved already. You can change it here.',
  /** The row under `savedAlready`, by the kind of the draft that was saved. */
  changeRow: { note: 'Change the note', 'follow-up': 'Change the reminder', meeting: 'Change the meeting', goal: 'Change the goal', date: 'Change the date', birthday: 'Change the birthday' },
  /** A change of two fields has up to four sentences. Where more than three follow, "Done." falls away. */
  done: (detail: string) => (detail.match(/[.?](?=\s|$)/g)?.length ?? 0) > 3 ? detail : `Done. ${detail}`,
  cannotChange: 'Tap “Change” to do that.',

  noteMine: 'I will keep this in your notes.',
  notePerson: (name: string) => `I will keep this with ${name}.`,
  noteStranger: (name: string) => `I do not know ${name} yet, so this goes to your own notes.`,
  seenAgain: (day: string) => `You will see it again ${day} when you open GURU.`,
  goesWith: (name: string) => `It goes with ${name} now.`,
  saysAlready: 'It says that already.',
  often: (times: string) => `It is ${times} a week now.`,

  seenToday: 'You will see it on Today.',
  seen: (day: string) => `You will see it ${day} when you open GURU.`,
  /** `at` is the hour as it stands in "at 5". */
  cannotRing: (at: string) => `I cannot ring at ${at}, but your calendar can.`,
  noDay: 'It has no day yet, so you find it under Me. Say a day, and it comes up on Today.',
  dayOver: 'That day is over, so it has no day yet. Say one, and it comes up on Today.',
  changeOver: 'That day is over, so it stays as it is. Say a day that is still ahead.',

  goalGoes: (time: string) => `It goes to your goals for ${time}.`,
  goalTick: 'Tick it each time you do it.',
  /** `most` is the number as a word at the head of a sentence: "Three". */
  goalFull: (most: string, time: string) => `${most} goals for ${time} are open already, and that is the most. Finish or archive one before you save this.`,

  nextToday: 'The next one is today.',
  nextTomorrow: (day: string) => `The next one is tomorrow, ${day}.`,
  nextOn: (day: string) => `The next one is on ${day}.`,
  away: (n: number) => `That is ${n} days from today.`,
  dateKept: 'I will keep this date.',
  keepBirthday: (name: string) => `I will keep this birthday with ${name}.`,
  have: (day: string, name: string) => `I have ${day} for ${name}.`,
  haveAlready: (day: string, name: string) => `I have ${day} for ${name} already.`,
  saveToChange: 'Save this to change it.',
  saveToAddYear: 'Save this to add the year.',
  strangerBirthday: (name: string) => `I do not know ${name} yet. Add ${name}, and the birthday has a place.`,
  itIs: (day: string) => `It is ${day} now.`,

  personKnown: (name: string) => `${name} is in People already.`,
  personNew: 'Tap the line below, and add what you know. A birthday helps most.',
  personNoName: 'Tap the line below, and start with the name.',

  rateGood: 'Good to hear.',
  rateSorry: 'I am sorry to hear that.',
  rateAsk: (day: string) => `Did it match what I said about ${day}?`,
  rateAhead: 'That day is still ahead. Tell me when it is over.',
  rated: { spot_on: 'You said that it matched, and you can change that here.', mixed: 'You said that it matched in part, and you can change that here.', off: 'You said that it did not match, and you can change that here.' },
  rateRow: (day: string) => `Rate ${day}`,
  rateChangeRow: (day: string) => `Change how you rated ${day}`,

  takes: (minutes: number) => `It takes ${minutes} minutes now.`,
  joins: (names: string[]) => `${names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]} are` : `${names[0]} is`} in the meeting now.`,

  /** What GURU says about the hour of a meeting it wrote down. `day` is the day as a sentence names it ("tomorrow", "on Monday"). */
  meeting: {
    noDay: (day: string, at: string) => `You gave no day, so I chose ${day} at ${at}.`,
    noHour: (at: string) => `You gave no hour, so I chose ${at}.`,
    oneOnly: 'I can only keep one meeting, so this is the first one.',
    over: 'That time is over. Change the day, or save it if it took place.',
    outside: (from: string, to: string) => `I only look at the hours you are up, from ${from} to ${to}.`,
    blind: 'I can say whether it is a good hour when I know your birthday.',
    best: { named: (day: string) => `That is your best hour ${day}.`, chosen: (day: string) => `That is your best time ${day}.`, ofDay: 'That is your best time of the day.' },
    good: 'That is a good hour for you.',
    works: 'That works.',
    ordinary: 'It is an ordinary hour.',
    ordinaryForYou: 'It is an ordinary hour for you.',
    slow: 'That hour is slow for you, so expect delays.',
    easier: 'That hour is easier for you.',
    bestAt: (range: string, day: string, forIt: boolean) => `Your best time ${forIt ? 'for it ' : ''}${day} is from ${range}.`,
    easierAt: (range: string) => `It is easier from ${range}.`,
    taken: 'You already have a meeting then.',
    freeAt: (range: string, how: 'best' | 'good' | 'even') => `From ${range} you are free${how === 'best' ? ', and that is your best hour' : how === 'good' ? ', and that is a good hour for you' : ''}.`,
    nothingFree: 'You already have a meeting then, and no other hour is free for it that day.',
    nextBegins: (at: string) => `Your next meeting begins at ${at}, before this one ends.`,
    /** `names` is the list as a sentence writes it ("Tom and Ann"). */
    strangers: (names: string, many: boolean) => `I do not know ${names} yet, so only ${many ? 'their names stand' : 'the name stands'} there.`,
    itIs: (when: string) => `It is ${when} now.`,
    noOther: 'No other good time stands out.',
    plannedAlready: (when: string) => `${when} is planned already.`,
    overAlready: (when: string) => `${when} is over already.`,
    allGone: 'Those times are planned or over.',
    both: 'That is a good hour for both of you.',
    bothAt: (day: string, range: string) => `${day} from ${range} is good for both of you.`,
  },
}

/** Words for a message (`say`). */
export const MESSAGE = {
  here: 'Here are the words. You can change them before they go out.',
  softer: 'Here is a softer one.',
  shorter: 'Here is a shorter one.',
  another: 'Here is another one.',
  allShown: 'Those are all the words I have. You can change them before they go out.',
  about: 'Tell me what it is about, and I give you words for it.',
}
