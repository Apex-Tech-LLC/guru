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
    id: 'd01', part: 'rising', text: 'What do people tend to notice when they first meet you?',
    options: {
      Aries: { id: 'p17', text: "You say what you came for before anyone has offered you a seat." },
      Taurus: { id: 'p42', text: "You take your time answering, even when the talk around you speeds up." },
      Gemini: { id: 'p08', text: "You ask about a book on the shelf, then a photo, then who took it." },
      Cancer: { id: 'p63', text: "You stay beside the person you know until someone brings you into the talk." },
      Leo: { id: 'p25', text: "You greet the whole table, with a voice that carries to the other end." },
      Virgo: { id: 'p91', text: "You ask which seat is yours and check where to put your bag." },
      Libra: { id: 'p36', text: "You ask for everyone's name before you start telling them about yourself." },
      Scorpio: { id: 'p74', text: "You listen without saying much about yourself, even when people ask." },
      Sagittarius: { id: 'p50', text: "You tell a story about getting there, including the bit that went wrong." },
      Capricorn: { id: 'p12', text: "You ask how long you have and what needs to be settled before you leave." },
      Aquarius: { id: 'p87', text: "You question a rule everyone else at the table seems to take for granted." },
      Pisces: { id: 'p39', text: "You let a silence sit while you look around, then join whatever talk is nearest." },
    },
  },
  {
    id: 'd02', part: 'rising', text: 'How do you usually enter a room full of people?',
    options: {
      Aries: { id: 'p56', text: "You head straight to the person you need and start the conversation standing up." },
      Taurus: { id: 'p03', text: "You find a comfortable chair, put down your drink and settle in for a while." },
      Gemini: { id: 'p68', text: "You stop at several groups on your way in, picking up a little talk at each." },
      Cancer: { id: 'p21', text: "You look for a familiar face and take the empty place beside them." },
      Leo: { id: 'p95', text: "You wave from the doorway and greet people loudly enough for them to turn." },
      Virgo: { id: 'p44', text: "You hang your coat, tuck your bag away and move a chair out of the walkway." },
      Libra: { id: 'p79', text: "You wait for a gap in the talk, then ask the group if you can join them." },
      Scorpio: { id: 'p06', text: "You stand where you can watch the room before choosing one person to talk to." },
      Sagittarius: { id: 'p31', text: "You walk up to a group you don't know and ask what brought them there." },
      Capricorn: { id: 'p82', text: "You find the host first to check the plan and when the main part starts." },
      Aquarius: { id: 'p14', text: "You head towards the odd object in the room and ask someone what it does." },
      Pisces: { id: 'p59', text: "You drift towards the music and pause there until someone starts talking to you." },
    },
  },
  {
    id: 'd03', part: 'rising', text: 'What do people sometimes get wrong about you at first?',
    options: {
      Aries: { id: 'p70', text: "You sound angry when you ask for a quick answer, though you just want to start." },
      Taurus: { id: 'p28', text: "You seem to have said no when you are still taking time to think it over." },
      Gemini: { id: 'p93', text: "You seem to have lost interest when a new question takes you off the subject." },
      Cancer: { id: 'p11', text: "You seem unwilling to join in when you are waiting to feel welcome." },
      Leo: { id: 'p47', text: "You seem to want the floor when you tell a story meant to get people laughing." },
      Virgo: { id: 'p65', text: "You seem unhappy with the work when you ask about one small part of it." },
      Libra: { id: 'p02', text: "You seem to agree with a plan when you are making room to hear each person out." },
      Scorpio: { id: 'p84', text: "You seem to be hiding something when you keep an ordinary answer short." },
      Sagittarius: { id: 'p33', text: "You seem to have promised to come when you were only excited about the idea." },
      Capricorn: { id: 'p60', text: "You seem to be in charge when you ask who is doing each part of the job." },
      Aquarius: { id: 'p19', text: "You seem to be arguing when you ask why the usual way is the only choice." },
      Pisces: { id: 'p76', text: "You seem distracted when you stop talking to notice someone else going quiet." },
    },
  },
  {
    id: 'd04', part: 'moon', text: 'What do you tend to do when you are upset?',
    options: {
      Aries: { id: 'p43', text: "You go for a fast walk before you can sit down and talk about what happened." },
      Taurus: { id: 'p89', text: "You make the same familiar meal and eat somewhere nobody will hurry you." },
      Gemini: { id: 'p16', text: "You call someone and talk it through, changing your mind as you hear yourself." },
      Cancer: { id: 'p57', text: "You look through old messages or call someone who knew you years ago." },
      Leo: { id: 'p04', text: "You tell someone exactly what happened and wait for them to take your side." },
      Virgo: { id: 'p72', text: "You clear a drawer or write a list so there is one thing you can put in order." },
      Libra: { id: 'p30', text: "You replay the conversation and work out what you could both have said differently." },
      Scorpio: { id: 'p98', text: "You put your phone away and tell nobody until you know who you can talk to." },
      Sagittarius: { id: 'p22', text: "You leave the usual rooms and take a long trip across town with no fixed plan." },
      Capricorn: { id: 'p54', text: "You finish the task in front of you and deal with how you feel once it is done." },
      Aquarius: { id: 'p80', text: "You write down what happened as if it happened to someone you have never met." },
      Pisces: { id: 'p09', text: "You lie down with music on and let yourself cry without finding words for it." },
    },
  },
  {
    id: 'd05', part: 'moon', text: 'What helps a place feel like home to you?',
    options: {
      Aries: { id: 'p61', text: "You feel at home where you can get up and do things without asking anyone first." },
      Taurus: { id: 'p24', text: "You feel at home with your own pillow, familiar food and the chair you always use." },
      Gemini: { id: 'p86', text: "You feel at home where someone is around to swap small stories about the day." },
      Cancer: { id: 'p40', text: "You feel at home with family photos and things kept from the places you grew up." },
      Leo: { id: 'p13', text: "You feel at home where people put down what they are doing to greet you." },
      Virgo: { id: 'p75', text: "You feel at home when the keys have a hook and you know where everything goes." },
      Libra: { id: 'p29', text: "You feel at home with a shared meal and time to talk through small disagreements." },
      Scorpio: { id: 'p92', text: "You feel at home behind a closed door with one person who keeps your confidence." },
      Sagittarius: { id: 'p07', text: "You feel at home with a spare bag by the door and a place to spread out maps." },
      Capricorn: { id: 'p53', text: "You feel at home when the bills are paid and tomorrow's clothes are laid out." },
      Aquarius: { id: 'p18', text: "You feel at home with a room of your own where nobody comments on your habits." },
      Pisces: { id: 'p66', text: "You feel at home with soft light and a corner where you can lose track of time." },
    },
  },
]

export const DISCOVERY_BOTH: DiscoveryLine = { id: 'both', text: 'Both, or not sure' }
export const DISCOVERY_RESULTS = {
  clear: { id: 'r01', text: 'Your answers point to this window. It is a best guess, not proof of your birth time.' },
  leaning: { id: 'r02', text: 'Your answers lean towards this window. Keep the other window in mind too.' },
  open: { id: 'r03', text: 'Your answers did not settle it. You can keep your birthday without choosing a time.' },
} as const
