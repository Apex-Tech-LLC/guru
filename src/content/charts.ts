import type { Element5 } from '../engine/eastern'

export const POINT_ABOUT: Record<string, string> = {
  Sun: 'What drives you', Moon: 'What calms you', Mercury: 'How you think and talk',
  Venus: 'What you like, and how you show it', Mars: 'How you go after things',
  Jupiter: 'Where things grow easily', Saturn: 'Where you take your time',
  Uranus: 'Where you do it your own way', Neptune: 'Where you dream',
  Pluto: 'Where you change completely', Ascendant: 'How people meet you', Midheaven: 'What you are known for',
}
export const HOUSE_ENDINGS = [
  'how you walk into a room', 'money and the things you own', 'talking, learning, brothers and sisters',
  'home and family', 'fun, children and making things', 'daily work and health', 'a partner',
  'shared money and hard changes', 'travel, study and belief', 'your career', 'friends and groups', 'rest and time alone',
]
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
  house: 'You show it most with {area}.',
  bazi: 'You are {element}: {meaning}. Most {most}, least {least}. People and seasons with {least} round you out.',
  hourMissing: 'Add your birth time to see the hour pillar.',
  palace: 'Here, {stars}.',
  borrowed: 'With no main star here, read the stars in the opposite square.',
  place: 'In {place}, people meet you this way: {meets} Your work is seen this way: {work}',
  lunar: 'Lunar day {day}, month {month}{leap}. {cuc}. {element}.',
  leap: ' (leap month)',
}
