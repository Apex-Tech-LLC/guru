import type { Element5 } from '../engine/eastern'

export const POINT_ABOUT: Record<string, string> = {
  Sun: 'What drives you', Moon: 'What calms you', Mercury: 'How you think and talk',
  Venus: 'What you like, and how you show it', Mars: 'How you go after things',
  Jupiter: 'Where things grow easily', Saturn: 'Where you take your time',
  Uranus: 'Where you do it your own way', Neptune: 'Where you dream',
  Pluto: 'Where you change completely', Ascendant: 'How people meet you', Midheaven: 'What you are known for',
}
export const HOUSE_LINES = [
  'It shows in how you walk into a room.',
  'It shows most in money and the things you own.',
  'It shows most when you talk and learn, and with brothers and sisters.',
  'It shows most at home and with family.',
  'It shows most in fun, with children, and when you make things.',
  'It shows most in daily work and in how you look after your health.',
  'It shows most with a partner.',
  'It shows most when money is shared, and when life changes.',
  'It shows most when you travel, study or ask what you believe.',
  'It shows most in your career.',
  'It shows most with friends and groups.',
  'It shows most when you rest or are alone.',
]
export const PLACE_LINES = {
  rising: { Earth: 'You come across as steady and practical.', Fire: 'People meet a more direct, lively you.', Air: 'People meet a more curious, talkative you.', Water: 'You come across as calm and kind.' },
  midheaven: { Air: 'Work rewards ideas, writing and knowing people.', Earth: 'Work rewards being reliable and building slowly.', Fire: 'Work rewards going first and showing what you can do.', Water: 'Work rewards patience and understanding people.' },
}
export const PALACE_NAMES: Record<string, string> = {
  Mệnh: 'You', 'Phụ Mẫu': 'Parents', 'Phúc Đức': 'Inner peace', 'Điền Trạch': 'Home', 'Quan Lộc': 'Career',
  'Nô Bộc': 'Friends', 'Thiên Di': 'Travel', 'Tật Ách': 'Health', 'Tài Bạch': 'Money', 'Tử Tức': 'Children',
  'Phu Thê': 'Partner', 'Huynh Đệ': 'Siblings',
}
export const ELEMENT_WORDS: Record<Element5, string> = {
  Wood: 'growth, plans and patience with people', Fire: 'warmth, speed and being seen',
  Earth: 'steadiness, care and keeping promises', Metal: 'clarity, rules and clean decisions',
  Water: 'ideas, movement and reading a room',
}
export const CHART_WORDS = {
  bazi: 'You are {element}: {meaning}. Most {most}, least {least}. People and seasons with {least} round you out.',
  hourMissing: 'Add your birth time to see the hour pillar.',
  borrowed: 'Open. Read it with “{opposite}”, the square across from it.',
  lunar: 'Lunar day {day}, month {month}{leap}. {cuc}. {element}.',
  leap: ' (leap month)',
}
