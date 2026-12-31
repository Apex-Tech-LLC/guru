/** Optional explanations shown only when astrology terms are enabled. */
export type DayKey = 'sun' | 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat'

export const GLOSSARY: Record<string, string> = {
  Sun: 'Who you are at the centre, and what you want to be known for.',
  Moon: 'Your feelings and habits, and what makes you feel safe.',
  Mercury: 'How you think, write and talk.',
  Venus: 'What you like, how you show care, and money.',
  Mars: 'How you act, argue and use your strength.',
  Jupiter: 'Where things grow: learning, travel and trust.',
  Saturn: 'Where things take time: duty, limits and skill.',
  Uranus: 'Where you want freedom and sudden change.',
  Neptune: 'Where things are unclear: dreams, art and wishful thinking.',
  Pluto: 'Where things end and begin again, and who has control.',
  Ascendant: 'The sign rising in the east when you were born. How people first meet you.',
  Midheaven: 'The highest point of your chart. Work, reputation and direction.',
  Aries: 'Direct and quick to begin.',
  Taurus: 'Patient, practical and steady.',
  Gemini: 'Curious, talkative and quick to learn.',
  Cancer: 'Caring, careful and loyal to home.',
  Leo: 'Warm, proud and generous.',
  Virgo: 'Precise, useful and good with details.',
  Libra: 'Fair, polite and fond of company.',
  Scorpio: 'Private, intense and loyal.',
  Sagittarius: 'Open, honest and always going somewhere.',
  Capricorn: 'Serious, disciplined and ambitious.',
  Aquarius: 'Independent, friendly and full of ideas.',
  Pisces: 'Gentle, imaginative and quick to feel.',
  conjunction: 'Two planets in the same place. They act as one.',
  sextile: 'About 60 degrees apart. They help each other if you make a small effort.',
  square: 'About 90 degrees apart. They want different things, and that makes you work.',
  trine: 'About 120 degrees apart. They work together easily.',
  opposition: 'On opposite sides of the sky. You feel both and have to balance them.',
}

export const DAY_NAME: Record<DayKey, string> = {
  sun: 'Sun\'s day',
  mon: 'Moon\'s day',
  tue: 'Mars\'s day',
  wed: 'Mercury\'s day',
  thu: 'Jupiter\'s day',
  fri: 'Venus\'s day',
  sat: 'Saturn\'s day',
}
