/** Optional explanations shown only when astrology terms are enabled. */
export type DayKey = 'sun' | 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat'

export const GLOSSARY: Record<string, string> = {
  "Sun": "The part about being seen, owning your work and saying what you want.",
  "Moon": "The part about home, everyday care and what helps you rest.",
  "Mercury": "The part about messages, numbers and getting a plan across.",
  "Venus": "The part about thanks, tastes, money and requests between people.",
  "Mars": "The part about starting hard tasks, disagreement and physical effort.",
  "Jupiter": "The part about learning, larger requests and trying a wider plan.",
  "Saturn": "The part about limits, long commitments and work that needs time.",
  "Uranus": "The part about changing a routine and testing another way.",
  "Neptune": "The part about imagination, uncertainty and details that need checking.",
  "Pluto": "The part about control, difficult endings and agreements that need a closer look.",
  "Ascendant": "The point rising at birth, used for introductions and first impressions.",
  "Midheaven": "The highest point at birth, used for public work and direction.",
  "Aries": "A direct way of beginning; useful when the first step needs taking.",
  "Taurus": "A patient way of working; useful when a change needs time to be tried.",
  "Gemini": "A way of thinking through questions and conversation.",
  "Cancer": "A way of noticing who needs care and what helps a place feel familiar.",
  "Leo": "A way of putting something of yourself into what you make.",
  "Virgo": "A way of checking details and making the next attempt more useful.",
  "Libra": "A way of comparing choices and allowing time for another view.",
  "Scorpio": "A way of asking what lies behind the first answer, with care for privacy.",
  "Sagittarius": "A way of starting with the larger reason and looking beyond the usual plan.",
  "Capricorn": "A way of turning an intention into duties and dates.",
  "Aquarius": "A way of questioning the usual method and testing an alternative.",
  "Pisces": "A way of listening first and taking time to put a feeling into words.",
  "conjunction": "Two points sit close together; their themes are read as one combined task.",
  "sextile": "Two points are about sixty degrees apart; their themes offer a useful opening.",
  "square": "Two points are about ninety degrees apart; their themes ask for an adjustment.",
  "trine": "Two points are about one hundred and twenty degrees apart; their themes work together.",
  "opposition": "Two points face each other; their themes need separate turns or a shared agreement."
}

export const DAY_NAME: Record<DayKey, string> = {
  "sun": "Sun's day",
  "mon": "Moon's day",
  "tue": "Mars's day",
  "wed": "Mercury's day",
  "thu": "Jupiter's day",
  "fri": "Venus's day",
  "sat": "Saturn's day"
}
