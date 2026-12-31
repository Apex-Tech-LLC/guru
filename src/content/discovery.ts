import type { SignName } from '../engine/astro'

export type DiscoveryPart = 'rising' | 'moon'
export interface DiscoveryLine { id: string; text: string }
export interface DiscoveryPrompt {
  id: string
  part: DiscoveryPart
  text: string
  options: Record<SignName, DiscoveryLine>
}

// Opaque, permanent ids: the UI renders id/text only, never the internal sign key.
export const DISCOVERY_PROMPTS: readonly DiscoveryPrompt[] = [
  {
    id: 'd01', part: 'rising', text: 'What do people usually notice when they first meet you?',
    options: {
      Aries: { id: 'p17', text: "You say why you came before anyone has offered you a seat." },
      Taurus: { id: 'p42', text: "You answer slowly, even when the people around you are talking fast." },
      Gemini: { id: 'p08', text: "You ask about a book on the shelf, then a photo, then who took it." },
      Cancer: { id: 'p63', text: "You stay beside the person you know until someone else asks you something." },
      Leo: { id: 'p25', text: "You greet the whole table in a voice that people at the other end can hear." },
      Virgo: { id: 'p91', text: "You ask which seat is yours and check where to put your bag." },
      Libra: { id: 'p36', text: "You ask for everyone's name before you start telling them about yourself." },
      Scorpio: { id: 'p74', text: "You listen without saying much about yourself, even when people ask." },
      Sagittarius: { id: 'p50', text: "You tell a story about your trip there, including the part that went wrong." },
      Capricorn: { id: 'p12', text: "You ask how much time you have and what needs to be decided before you leave." },
      Aquarius: { id: 'p87', text: "You question a rule that everyone else at the table follows without thinking." },
      Pisces: { id: 'p39', text: "You stay quiet and look around first, then join the talk closest to you." },
    },
  },
  {
    id: 'd02', part: 'rising', text: 'How do you usually enter a room full of people?',
    options: {
      Aries: { id: 'p56', text: "You go straight to the person you need and start talking while still standing." },
      Taurus: { id: 'p03', text: "You find a comfortable chair, put down your drink and sit there for a while." },
      Gemini: { id: 'p68', text: "You stop at several groups on your way in and talk a little with each one." },
      Cancer: { id: 'p21', text: "You look for someone you already know and take the empty seat beside them." },
      Leo: { id: 'p95', text: "You wave from the doorway and greet people loudly enough for them to turn." },
      Virgo: { id: 'p44', text: "You hang your coat, put your bag away and move a chair out of the doorway." },
      Libra: { id: 'p79', text: "You wait until nobody is speaking, then ask the group if you can join them." },
      Scorpio: { id: 'p06', text: "You stand where you can watch the room before choosing one person to talk to." },
      Sagittarius: { id: 'p31', text: "You go to a group of people you do not know and ask why they came." },
      Capricorn: { id: 'p82', text: "You find the host first to check the plan and when the main part starts." },
      Aquarius: { id: 'p14', text: "You go towards an unusual object in the room and ask someone what it does." },
      Pisces: { id: 'p59', text: "You walk over to the music and stay there until someone starts talking to you." },
    },
  },
  {
    id: 'd03', part: 'rising', text: 'What do people sometimes get wrong about you at first?',
    options: {
      Aries: { id: 'p70', text: "You sound angry when you ask for a quick answer, but you only want to start." },
      Taurus: { id: 'p28', text: "You seem to say no when you only need more time to think about it." },
      Gemini: { id: 'p93', text: "You seem to lose interest when a new question makes you change the subject." },
      Cancer: { id: 'p11', text: "You seem to want to stay alone when you are only waiting to feel welcome." },
      Leo: { id: 'p47', text: "You seem to want all the attention when you only want to make people laugh." },
      Virgo: { id: 'p65', text: "You seem unhappy with the work when you ask about one small part of it." },
      Libra: { id: 'p02', text: "You seem to agree with a plan when you only want to hear everyone first." },
      Scorpio: { id: 'p84', text: "You seem to be hiding something when you only give a short answer." },
      Sagittarius: { id: 'p33', text: "You seem to have promised to come when you were only excited about the idea." },
      Capricorn: { id: 'p60', text: "You seem to be the boss when you ask who is doing each part of the job." },
      Aquarius: { id: 'p19', text: "You seem to be arguing when you ask why the usual way is the only choice." },
      Pisces: { id: 'p76', text: "You seem distracted when you stop talking because someone else went quiet." },
    },
  },
  {
    id: 'd04', part: 'moon', text: 'What do you usually do when you are upset?',
    options: {
      Aries: { id: 'p43', text: "You go for a fast walk before you can sit down and talk about what happened." },
      Taurus: { id: 'p89', text: "You cook a meal you know well and eat somewhere nobody will hurry you." },
      Gemini: { id: 'p16', text: "You call someone and explain what happened, changing your mind as you speak." },
      Cancer: { id: 'p57', text: "You read old messages or call someone who knew you many years ago." },
      Leo: { id: 'p04', text: "You tell someone exactly what happened and hope they agree with you." },
      Virgo: { id: 'p72', text: "You clear a drawer or write a list so there is one thing you can put in order." },
      Libra: { id: 'p30', text: "You think about the talk again and what each of you could have said differently." },
      Scorpio: { id: 'p98', text: "You put your phone away and tell nobody until you know who you can trust." },
      Sagittarius: { id: 'p22', text: "You leave the house and go far across town without any fixed plan." },
      Capricorn: { id: 'p54', text: "You finish the job in front of you before you stop to think about how you feel." },
      Aquarius: { id: 'p80', text: "You write about what happened as if you were describing someone else's day." },
      Pisces: { id: 'p09', text: "You lie down with music on and let yourself cry without trying to explain it." },
    },
  },
  {
    id: 'd05', part: 'moon', text: 'What helps a place feel like home to you?',
    options: {
      Aries: { id: 'p61', text: "You feel at home where you can choose what to do without asking anyone first." },
      Taurus: { id: 'p24', text: "You feel at home with your own pillow, familiar food and the chair you always use." },
      Gemini: { id: 'p86', text: "You feel at home where someone is around to tell you about their day." },
      Cancer: { id: 'p40', text: "You feel at home with family photos and things kept from the places you grew up." },
      Leo: { id: 'p13', text: "You feel at home where people stop what they are doing to say hello to you." },
      Virgo: { id: 'p75', text: "You feel at home when the keys hang on a hook and everything has its place." },
      Libra: { id: 'p29', text: "You feel at home when you eat together and talk about small disagreements." },
      Scorpio: { id: 'p92', text: "You feel at home behind a closed door with one person who keeps your secrets." },
      Sagittarius: { id: 'p07', text: "You feel at home with a packed bag by the door and a map on the wall." },
      Capricorn: { id: 'p53', text: "You feel at home when the bills are paid and your clothes are ready for tomorrow." },
      Aquarius: { id: 'p18', text: "You feel at home with a room of your own where nobody comments on your habits." },
      Pisces: { id: 'p66', text: "You feel at home with soft light and a corner where you can forget the time." },
    },
  },
]

export const DISCOVERY_BOTH: DiscoveryLine = { id: 'both', text: 'Both, or not sure' }
export const DISCOVERY_RESULTS = {
  clear: { id: 'r01', text: 'Your answers fit these hours best. This is a best guess, not proof of your birth time.' },
  leaning: { id: 'r02', text: 'Your answers lean towards these hours, but not by much. Keep the second option in mind.' },
  open: { id: 'r03', text: 'Your answers did not settle it. You can use your birthday only.' },
} as const
