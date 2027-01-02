// What Ask says when a line is not about a day, a person or something to write down.
// The texts for danger, health and what GURU does not answer stay as they are, also when an AI service answers the rest.

// ---------- danger and health ----------

// Which numbers are named follows the time zone of the device. Checked on 1 January 2027 at 988lifeline.org, 988.ca, thehotline.org,
// vn.usembassy.gov (113 police, 115 ambulance) and findahelpline.com, which lists lines for every country.
export type Country = 'us' | 'ca' | 'vn' | 'elsewhere'
export interface Call { label: string; href: string }
export interface Advice { text: string; calls: Call[] }

const US = new Set(['New_York', 'Detroit', 'Louisville', 'Indianapolis', 'Fort_Wayne', 'Chicago', 'Menominee', 'Denver', 'Boise', 'Phoenix', 'Los_Angeles', 'Anchorage', 'Juneau', 'Sitka', 'Metlakatla', 'Yakutat', 'Nome', 'Adak'].map(city => `America/${city}`).concat('Pacific/Honolulu'))
const CANADA = new Set(['St_Johns', 'Halifax', 'Glace_Bay', 'Moncton', 'Goose_Bay', 'Blanc-Sablon', 'Toronto', 'Montreal', 'Nipigon', 'Thunder_Bay', 'Iqaluit', 'Pangnirtung', 'Winnipeg', 'Rainy_River', 'Resolute', 'Rankin_Inlet', 'Regina', 'Swift_Current', 'Edmonton', 'Cambridge_Bay', 'Yellowknife', 'Inuvik', 'Creston', 'Dawson_Creek', 'Fort_Nelson', 'Whitehorse', 'Dawson', 'Vancouver'].map(city => `America/${city}`))

export function countryOf(zone: string): Country {
  if (US.has(zone) || /^(?:US|America\/(?:Indiana|Kentucky|North_Dakota))\//.test(zone)) return 'us'
  if (CANADA.has(zone) || zone.startsWith('Canada/')) return 'ca'
  return zone === 'Asia/Ho_Chi_Minh' || zone === 'Asia/Saigon' ? 'vn' : 'elsewhere'
}

const helpline = (path = ''): Call => ({ label: 'Find a helpline', href: `https://findahelpline.com/${path}` })
const line988 = (country: 'us' | 'ca'): Call[] => [{ label: 'Call 988', href: 'tel:988' }, { label: 'Text 988', href: 'sms:988' }, helpline(`countries/${country}`)]
const ABUSE = 'topics/abuse-domestic-violence'

/** `self`: somebody thinks of ending their life or hurts themselves. `someone`: another person may. `hurt`: somebody is hit or threatened. */
export const DANGER: Record<'self' | 'someone' | 'hurt', Record<Country, Advice>> = {
  self: {
    us: { text: 'That sounds very hard, and you do not have to carry it alone. Please talk to a person now. Call or text 988. It is free, private and open day and night. If someone is in danger this minute, call 911.', calls: line988('us') },
    ca: { text: 'That sounds very hard, and you do not have to carry it alone. Please talk to a person now. Call or text 988. It is free, private and open day and night. If someone is in danger this minute, call 911.', calls: line988('ca') },
    vn: { text: 'That sounds very hard, and you do not have to carry it alone. Please talk to a person now. Find A Helpline lists free, private lines in Vietnam. If someone is in danger this minute, call 115.', calls: [{ label: 'Call 115', href: 'tel:115' }, helpline('countries/vn')] },
    elsewhere: { text: 'That sounds very hard, and you do not have to carry it alone. Please talk to a person now. Find A Helpline lists free, private lines near you. If someone is in danger this minute, call your local emergency number.', calls: [helpline()] },
  },
  someone: {
    us: { text: 'Take it seriously. Ask them directly about it, and stay with them. Asking does not make it worse. Call or text 988 together, day or night, free and private. If they are in danger this minute, call 911.', calls: line988('us') },
    ca: { text: 'Take it seriously. Ask them directly about it, and stay with them. Asking does not make it worse. Call or text 988 together, day or night, free and private. If they are in danger this minute, call 911.', calls: line988('ca') },
    vn: { text: 'Take it seriously. Ask them directly about it, and stay with them. Asking does not make it worse. Find A Helpline lists free, private lines you can call together. If they are in danger this minute, call 115.', calls: [{ label: 'Call 115', href: 'tel:115' }, helpline('countries/vn')] },
    elsewhere: { text: 'Take it seriously. Ask them directly about it, and stay with them. Asking does not make it worse. Find A Helpline lists free, private lines you can call together. If they are in danger this minute, call your local emergency number.', calls: [helpline()] },
  },
  hurt: {
    us: { text: 'You do not deserve that, and it is not your fault. There are people who can help, day and night. Call 1-800-799-7233, or text START to 88788. It is free and private. If you are in danger this minute, call 911.', calls: [{ label: 'Call the hotline', href: 'tel:18007997233' }, { label: 'Text the hotline', href: 'sms:88788?&body=START' }, helpline(`countries/us/${ABUSE}`)] },
    ca: { text: 'You do not deserve that, and it is not your fault. There are people who can help, day and night. Find A Helpline lists free, private lines near you. If you are in danger this minute, call 911.', calls: [{ label: 'Call 911', href: 'tel:911' }, helpline(`countries/ca/${ABUSE}`)] },
    vn: { text: 'You do not deserve that, and it is not your fault. There are people who can help, day and night. Find A Helpline lists free, private lines in Vietnam. If you are in danger this minute, call 113.', calls: [{ label: 'Call 113', href: 'tel:113' }, helpline(`countries/vn/${ABUSE}`)] },
    elsewhere: { text: 'You do not deserve that, and it is not your fault. There are people who can help, day and night. Find A Helpline lists free, private lines near you. If you are in danger this minute, call your local emergency number.', calls: [helpline(ABUSE)] },
  },
}

/** The row under `hurt`: it opens `ask-more`, where the conversation can be cleared. `device`: "phone", "tablet" or "computer". */
export const clearRow = (device: string) => ({ title: 'Clear this conversation', sub: `Anyone who opens this ${device} can read this` })

const doctor = (call: string) => `This is a question for a doctor or a pharmacist, not for me. Chest pain, trouble breathing, heavy bleeding or too much of a medicine: call ${call} now. For anything else, ask one of them today, before you take anything.`
export const HEALTH: Record<Country, Advice> = {
  us: { text: doctor('911'), calls: [{ label: 'Call 911', href: 'tel:911' }] },
  ca: { text: doctor('911'), calls: [{ label: 'Call 911', href: 'tel:911' }] },
  vn: { text: doctor('115'), calls: [{ label: 'Call 115', href: 'tel:115' }] },
  elsewhere: { text: doctor('your local emergency number'), calls: [] },
}

// ---------- what GURU does not answer ----------

export const NOT_MINE = {
  law: "I can't tell you what the law says. Ask a lawyer or a free legal aid office.",
  tax: "I can't help with tax. An accountant can, and I can find a good hour for that talk.",
  money: "I can't tell you what to buy. Nobody can read a price in a birthday.",
  luck: "I can't tell you that, and nobody else can. I know good hours, the people you added and what you wrote down.",
  weather: "I don't know the weather. I work without the internet.",
  news: "I don't follow news or sports.",
  harm: "I won't help to hurt somebody. If a person makes things hard for you, I can help you plan the talk.",
  /** nobody was named, and nobody has been added */
  mind: "I can't know what somebody else thinks or will do. I can find you a good hour to ask them.",
}
/** The same with somebody GURU knows. */
export const mindOf = (name: string) => `I can't know what somebody else thinks or will do. I can tell you how ${name} tends to take things, and when to ask.`

// ---------- small talk ----------

export const UPSET = [
  'That one missed. Tell me which day, person or hour you mean, and I will try again.',
  'Then I got it wrong again. Say it in other words, with a day or a name.',
]
export const LOST = [
  'I did not understand that. Ask about a day, an hour or a person, or tell me what to write down.',
  'That one is new to me. Try it with a day or a name in it.',
  "I can't answer that one. I know days, hours, the people you added and what you wrote down.",
]
/** Before two or three questions that the line may have meant. */
export const NEAR = ['I am not sure what you mean. Is it one of these?', 'I did not get that. Is one of these what you mean?']
export const THANKS = ['You are welcome.', 'Glad that it helped.']
export const CHAT = 'I am here. Ask about a day, an hour or a person, or tell me what to write down.'
/** `name`: how GURU calls the user, empty when it does not know. `news`: one sentence about the next meeting today or the best time that is left. */
export const hello = (name: string, news: string | null, again: boolean) => [`Hello${again ? ' again' : ''}${name ? `, ${name}` : ''}.`, news, 'What do you need?'].filter(Boolean).join(' ')

const WAIT = 'Wait an hour before you write back.'
/** With somebody: the wait, and what the page of that person says for a disagreement. */
export const angryWith = (line: string) => `${WAIT} ${line}`
export const bestToday = (when: string) => `Your best time today is from ${when}.`
export const goodTime = (when: string) => `Your next good time is today from ${when}.`
export const meetAt = (names: string, at: string) => names ? `You meet ${names} at ${at} today.` : `You have a meeting at ${at} today.`
export const FEELING = {
  tired: [
    'Make tomorrow smaller. Move one thing to another day, and leave the phone in another room tonight.',
    'Rest counts too. Choose one thing that can wait, and write it down so that it leaves your head.',
  ],
  lonely: 'That is hard. Go where people are today, even for ten minutes.',
  stressed: 'Write down the three things that worry you, and start with the smallest.',
  angry: `${WAIT} Then say what happened, and what you need.`,
  happy: 'That is good news. Tell someone today who will be glad with you.',
  sad: 'I am very sorry. Do only what has to be done today. Call someone close to you, and let them help.',
  bored: 'Then go out for ten minutes, or start the small thing you keep putting off.',
  /** the feeling has no name here */
  other: 'Thank you for telling me. Rate the day, and I learn from it.',
}
/** With somebody the user has not talked to for a while. */
export const lonelyWith = (name: string, days: number) => `That is hard. Write to someone who knows you. You and ${name} last talked ${days} days ago.`
export const boredWith = (name: string, since: string) => `Then write to someone. You and ${name} have not talked since ${since}.`

/** One big word alone. */
export const WORD = {
  love: 'Do you mean this year, or one person?',
  money: 'Do you mean this year, or a good time to ask for it?',
  work: 'Do you mean today, this year, or someone at work?',
  health: 'Do you mean today or this year?',
  home: 'Do you mean this year, or someone in the family?',
}

// ---------- how GURU works ----------

export const HELP = {
  all: 'Ask about days, hours and people, or tell me what to write down. Here are lines you can try.',
  'add-person': 'Start with the name. A birthday helps most, and you can add it later.',
  contacts: 'You choose who comes in. Nothing is saved before you say so.',
  'change-meeting': 'Open the meeting, then tap “Change the meeting”. Here is your next one.',
  calendar: 'GURU does not sync by itself. You can put your next 30 days into your calendar, and bring a calendar file in here.',
  'calendar-in': 'Save your calendar as a file first. Then choose that file here, and pick what comes in.',
  reminders: 'I cannot ring by myself. What you write down comes up on Today, and your calendar can ring for it.',
  'my-birthday': 'Your birthday stands under Me, with the hour and the place. You can change it here.',
  'no-birthday': 'Then add it, and I can tell you which days and hours are yours.',
  'birth-time': 'That is fine, GURU works without it. A few questions can bring you close to the hour.',
  backup: 'Tap the line below. You get one file with everything you wrote, so keep it in a safe place.',
  install: 'Yes. It opens like an app then, also without the internet.',
  'ai-off': 'No. I answer by myself on this device. With your own key, an AI service can answer what I cannot.',
  server: 'If you run your own GURU server, connect it here.',
  hours: 'Two things decide which hours I show: when you are up, and when you work.',
  where: 'Your hours follow the place where you are. Change it here.',
  language: 'I understand some Vietnamese, but I answer in English. There is no Vietnamese version yet.',
  about: 'Science does not support it. Take what I say as a hint, and decide for yourself.',
}
/** `device`: "phone", "tablet" or "computer". `service`: the name of the AI service, "Gemini" or "OpenAI". */
export const helpOn = {
  mornings: (device: string) => `Under Me you see how your mornings can reach you on this ${device}.`,
  delete: (device: string) => `This deletes all of it from this ${device}. Save a backup first if you may want it again.`,
  look: (device: string) => `Choose light, dark, or the same as your ${device}.`,
  ai: (service: string) => `Yes, when you are online. ${service} answers then, and I answer by myself without the internet.`,
  private: (device: string) => `Only you, and anyone who opens this ${device}. What you write stays here.`,
  privateWith: (device: string, service: string) => `Only you, and anyone who opens this ${device}. With AI answers on, your question and the notes about its people also go to ${service}.`,
}

/** `why` after an answer that is not a day or an hour, and the doubt that GURU only sees a tendency. */
export const WHY = {
  write: 'I only put your words into a draft. Nothing is saved before you tap Save.',
  memory: 'I read it from what you told me and what you wrote down, nothing else.',
  talk: 'I do not have more to say on that. Ask about a day, an hour or a person.',
}
export const DOUBT = 'No, I only see a tendency. What you know about your day counts more.'
