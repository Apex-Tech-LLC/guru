import type { SignName } from '../engine/astro'
import type { Element5 } from '../engine/eastern'

export const POINT_ABOUT: Record<string, string> = {
  Sun: 'What drives you', Moon: 'What calms you', Mercury: 'How you think and talk',
  Venus: 'What you like, and how you show it', Mars: 'How you go after things',
  Jupiter: 'Where things grow easily', Saturn: 'Where you take your time',
  Uranus: 'Where you do it your own way', Neptune: 'Where you dream',
  Pluto: 'Where you change completely', Ascendant: 'How people meet you', Midheaven: 'What you are known for',
}
/** How it shows, then one thing that helps. */
export const PLANET_LINES: Record<'Mercury' | 'Venus' | 'Mars' | 'Jupiter' | 'Saturn' | 'Midheaven', Record<SignName, string>> = {
  Mercury: {
    Aries: 'You say a thing the moment you think it. Count to three before the difficult ones.',
    Taurus: 'You think slowly, and then you are sure. Ask for a day before you answer.',
    Gemini: 'You think out loud and jump from one idea to the next. Write down the one that matters.',
    Cancer: 'You remember what was said, and how it was said. Check what they meant before it stays with you.',
    Leo: 'When you explain something, people listen. Leave them room to answer.',
    Virgo: 'You find the mistake in the second line. Say first what is good about the rest.',
    Libra: 'You look for the fair way to say it. Sometimes the short way is kinder.',
    Scorpio: 'You hear what people leave out. Ask about it instead of guessing.',
    Sagittarius: 'You see the big idea before the details. Let someone check the dates.',
    Capricorn: 'You speak when you are sure. Share the half-finished idea too.',
    Aquarius: 'Your ideas come from an unusual side. Say how you got there, so others can follow.',
    Pisces: 'You think in pictures and feelings. Put the facts in writing, so that nothing gets lost.',
  },
  Venus: {
    Aries: 'When you like someone, they know it the same day. Give quiet people time to answer.',
    Taurus: 'You like things that last, and you show love by being there. Say it in words sometimes.',
    Gemini: 'You like people you can talk to for hours. Send the message in the middle of the day.',
    Cancer: 'You look after people and remember what they like. Tell them what you would like, too.',
    Leo: 'You give a lot, and you like to be thanked. Say so when a thank you is missing.',
    Virgo: 'You show love by fixing small things for people. Let someone do the same for you.',
    Libra: 'You like beauty, good manners and a friendly table. Say what you want before you say yes.',
    Scorpio: 'You like few people, and those completely. Let them know that they belong to the few.',
    Sagittarius: 'You like people who laugh and go places. Tell them when you will be back.',
    Capricorn: 'You show love by being reliable. Small warm words count as well.',
    Aquarius: 'You like people who are a little different, and you give them room. Tell them when you miss them.',
    Pisces: 'You love gently and forgive quickly. Keep some of that kindness for yourself.',
  },
  Mars: {
    Aries: 'You go straight for it. Check who is coming with you before you start.',
    Taurus: 'You start slowly, and then nobody can stop you. Choose well what you start.',
    Gemini: 'You go after several things at once. Finish one of them before lunch.',
    Cancer: 'You fight hardest for your own people. Do it for yourself once in a while.',
    Leo: 'You do your best work when someone is watching. Pick people who tell you the truth.',
    Virgo: 'You get there by doing the small things right. Decide when it is good enough.',
    Libra: 'You try to win without a fight. Say early what you will not give up.',
    Scorpio: 'You decide quietly, and then you do not let go. Tell people what you are after.',
    Sagittarius: 'You aim far and start today. Check how much time you really have.',
    Capricorn: 'You make a plan and finish it. Take the evening off when it is done.',
    Aquarius: 'You do it your own way or not at all. Explain the way, and people will help.',
    Pisces: 'You work when the mood is right. Keep one hour a day free for the thing that matters.',
  },
  Jupiter: {
    Aries: 'Things grow for you when you go first. Try it before you have read everything about it.',
    Taurus: 'What you build slowly grows: savings, a garden, a skill. Keep adding a little.',
    Gemini: 'Questions and new people take you further. Talk to one person you do not know this month.',
    Cancer: 'Good things start at your table. Invite people home.',
    Leo: 'Things grow for you when you show your work. Let people see it early.',
    Virgo: 'Being useful opens doors for you. Get a little better at one thing every week.',
    Libra: 'You get further with somebody beside you. Find a person to do it with.',
    Scorpio: 'Going deep pays off for you. One subject is enough.',
    Sagittarius: 'You grow when you go somewhere: a trip, a course, another language.',
    Capricorn: 'Patience and a plan take you far. Do the next step, even a small one.',
    Aquarius: 'You grow in a group with a good idea. Bring people together.',
    Pisces: 'You help without counting, and it comes back to you. Look once a year who helps you.',
  },
  Saturn: {
    Aries: 'You learned to wait before you go first. You may start without being sure.',
    Taurus: 'Feeling safe about money takes you time. Write down how much is enough.',
    Gemini: 'You check your words twice. People would like to hear the first version too.',
    Cancer: 'You learned early to look after yourself. Let someone cook for you.',
    Leo: 'Being seen is not easy for you. Show one thing you made to one person.',
    Virgo: 'You want it without a single mistake. Hand it in when it is good.',
    Libra: 'You choose your people slowly and keep them long. Tell them what you need.',
    Scorpio: 'Trust takes you a long time. Give it in small pieces.',
    Sagittarius: 'You want to be sure before you believe something. Talk to one person who disagrees.',
    Capricorn: 'You carry a lot and rarely complain. Share the load before it gets heavy.',
    Aquarius: 'You need friends, and you need room. Tell them when you want a quiet week.',
    Pisces: 'You feel more than you show. One fixed hour of rest every day helps.',
  },
  Midheaven: {
    Aries: 'For starting what others only talk about.',
    Taurus: 'For good work that lasts.',
    Gemini: 'For explaining things so that everyone understands.',
    Cancer: 'For looking after people, at work too.',
    Leo: 'For leading with warmth, and for work with your name on it.',
    Virgo: 'For getting the details right when it counts.',
    Libra: 'For being fair, and for bringing two sides together.',
    Scorpio: 'For finding out what is really going on.',
    Sagittarius: 'For seeing far, and for saying what you think.',
    Capricorn: 'For finishing difficult things and keeping your word.',
    Aquarius: 'For ideas that nobody else had.',
    Pisces: 'For imagination, and for knowing how people feel.',
  },
}
/** Everybody of the same age has these three in the same signs, so only the part of life is personal. */
export const SLOW_LINES: Record<'Uranus' | 'Neptune' | 'Pluto', string> = {
  Uranus: 'Rules make you impatient. Ask for room to try it differently.',
  Neptune: 'You dream more than you check. Ask someone for the facts.',
  Pluto: 'You go all the way, or not at all.',
}
/** The part of life each house stands for. It follows the sign: "Sun in Pisces, 11th house: friends and groups". */
export const HOUSE_WORDS = [
  'first impressions', 'money and things you own', 'talking, learning, brothers and sisters', 'home and family',
  'fun, children and making things', 'daily work and health', 'life with a partner', 'shared money and big changes',
  'travel, study and beliefs', 'career', 'friends and groups', 'rest and time alone',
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
  slow: 'These move so slowly that people your age have them in the same signs.',
  slowHouse: 'The part of life they touch is your own.',
  bazi: 'You are {element}: {meaning}. Most {most}, least {least}. People and seasons with {least} round you out.',
  hourMissing: 'Add your birth time to see the hour pillar.',
  borrowed: 'Open. Read it with “{opposite}”, the square across from it.',
  lunar: '{day} tháng {month}{leap}, hour of the {hour}',
  leap: ' (leap month)',
}
