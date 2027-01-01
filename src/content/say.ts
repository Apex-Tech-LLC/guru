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
