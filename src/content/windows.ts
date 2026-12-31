import type { Line } from './day'
export type Ruler = 'Sun' | 'Moon' | 'Mercury' | 'Venus' | 'Mars' | 'Jupiter' | 'Saturn'

/** Before work hours, inside them on a workday, after them, or the middle of a day off. */
export type Slot = 'morning' | 'work' | 'evening' | 'home'

export const GOOD_FOR: Record<Ruler, Record<Slot, string[]>> = {
  Sun: { morning: ['a few minutes only for you', 'getting ready without hurry', 'choosing the day\'s first task'], work: ['requests and first meetings', 'showing your finished work', 'speaking up in a group'], evening: ['telling someone what you want', 'sharing something you made', 'an hour on your own project'], home: ['making time for your own plans', 'choosing things the way you like', 'being the one who decides'] },
  Moon: { morning: ['breakfast at the table', 'a slow start with someone', 'five quiet minutes'], work: ['one-to-ones and easy talks', 'asking how people are doing', 'a proper lunch with someone'], evening: ['a talk at home or a call', 'calling someone you miss', 'a slow dinner'], home: ['cooking and easy conversation', 'time with family', 'making your home comfortable'] },
  Mercury: { morning: ['writing today\'s list', 'reading a few pages', 'short messages and plans'], work: ['writing, numbers and email', 'explaining the next step', 'checking dates and details'], evening: ['messages you owe people', 'reading and studying', 'planning tomorrow'], home: ['errands and sorting papers', 'forms, bills and bookings', 'a call to get something fixed'] },
  Venus: { morning: ['wearing something you like', 'a kind word at breakfast', 'music while you get ready'], work: ['prices and thank-you notes', 'asking for a favour', 'settling a small disagreement'], evening: ['a meal with someone you like', 'making up after an argument', 'choosing a small gift'], home: ['mending and making things nicer', 'having people over', 'buying something you will keep'] },
  Mars: { morning: ['exercise before the day starts', 'a brisk walk', 'one chore, out of the way'], work: ['the hard task you keep moving', 'saying what you disagree with', 'fast, focused work'], evening: ['exercise or a long walk', 'the call you keep avoiding', 'an awkward chore, done quickly'], home: ['a household task you keep delaying', 'sport and fresh air', 'building or fixing something'] },
  Jupiter: { morning: ['twenty minutes of learning', 'taking a new way to work', 'thinking about the bigger plan'], work: ['bigger proposals and introductions', 'learning from someone senior', 'asking for more time or money'], evening: ['planning a trip or a class', 'a talk about the future', 'trying food you do not know'], home: ['learning something from a friend', 'going somewhere new', 'saying yes to an invitation'] },
  Saturn: { morning: ['putting the day in order', 'an early start on quiet work', 'the form you put aside'], work: ['careful work without interruptions', 'contracts and long documents', 'planning the next three months'], evening: ['looking over the week ahead', 'paying what is due', 'an early night'], home: ['repairs and clearing out', 'sorting papers into one folder', 'the job you do once a year'] },
}

export const CAREFUL: Record<Ruler, Line[]> = {
  Sun: [
    { id: 'careful-sun-01', text: 'Keep it to routine work.', when: 'work' },
    { id: 'words-2ad1c2da27bdf7f4', text: 'Not the hour to present. Take notes.', when: 'work' },
    { id: 'careful-sun-03', text: 'Save your request for another hour.', when: 'any' },
    { id: 'words-211a52fb88962f23', text: 'Share your news later.', when: 'any' },
    { id: 'words-1dfa61818493960d', text: 'Listen more than you talk.', when: 'any' },
    { id: 'words-3462ececf8342e97', text: 'Do something nobody has to see yet.', when: 'any' },
  ],
  Moon: [
    { id: 'careful-moon-01', text: 'Let the call go to voicemail.', when: 'any' },
    { id: 'words-f7918797cd1d95aa', text: 'Eat something before a hard talk.', when: 'any' },
    { id: 'careful-moon-03', text: 'Find a quiet corner for your break.', when: 'work' },
    { id: 'words-c986f57520e38d5b', text: 'Keep talks short and kind.', when: 'any' },
    { id: 'words-a6e71d8face50e65', text: 'Leave the family question for later.', when: 'any' },
    { id: 'words-ccc1679dad9d9895', text: 'Rest your eyes for ten minutes.', when: 'any' },
  ],
  Mercury: [
    { id: 'careful-mercury-01', text: 'Draft it now, send it later.', when: 'any' },
    { id: 'words-f15949cd42522676', text: 'Check every number twice.', when: 'any' },
    { id: 'words-b96ca0edd74976e7', text: 'Open the attachment before you send it.', when: 'work' },
    { id: 'words-cf5e485c023f3787', text: 'Write down what was said.', when: 'any' },
    { id: 'words-69409cd297a2b523', text: 'Confirm the time and the address.', when: 'any' },
    { id: 'words-e6240dece3390389', text: 'Put nothing in writing yet.', when: 'any' },
  ],
  Venus: [
    { id: 'words-e978c2d0bbee1ab1', text: 'Check the total before you pay.', when: 'any' },
    { id: 'words-d16dcf7e26ece12e', text: 'Do not say yes just to be nice.', when: 'any' },
    { id: 'words-6dff3467cafce588', text: 'Keep your price as it is.', when: 'work' },
    { id: 'words-408c6126610c274d', text: 'Look, but do not buy yet.', when: 'any' },
    { id: 'words-3afcd6c90b8fecaf', text: 'Talk about money later.', when: 'any' },
    { id: 'words-e3a95373a7ce9971', text: 'A short reply may mean nothing.', when: 'any' },
  ],
  Mars: [
    { id: 'words-233f9d787aa693c7', text: 'Walk for five minutes before you answer.', when: 'any' },
    { id: 'words-6d5fe159bd50b6ca', text: 'Lower your voice before you reply.', when: 'any' },
    { id: 'words-86bafe8e6413ccfe', text: 'Put the phone down and wait.', when: 'any' },
    { id: 'words-03fea1d9e4c3cf19', text: 'Take care with sharp tools and in traffic.', when: 'any' },
    { id: 'words-5e032f794aeef534', text: 'Pause before you press send.', when: 'any' },
    { id: 'words-dcc6629e64a3b821', text: 'If it turns into an argument, stop.', when: 'any' },
  ],
  Jupiter: [
    { id: 'careful-jupiter-01', text: 'Offer the smaller version first.', when: 'any' },
    { id: 'words-f5f6975c396bf7d8', text: 'Look at your calendar before you say yes.', when: 'any' },
    { id: 'words-02513a5f7932b561', text: 'Ask what it costs before you agree.', when: 'any' },
    { id: 'words-d9d6885a085f65ce', text: 'Count your hours before you promise.', when: 'any' },
    { id: 'words-ec8bed3f2a844b6d', text: 'Read the small print of any good offer.', when: 'any' },
    { id: 'words-dc2b24a6011dfaa8', text: 'Keep the plan as it is for now.', when: 'any' },
  ],
  Saturn: [
    { id: 'words-96ac056440262c12', text: 'Finish one thing before the next.', when: 'any' },
    { id: 'words-383d9d57c9791011', text: 'Take one task off your list.', when: 'any' },
    { id: 'words-2e3631a6cb25607d', text: 'Allow twice the time you planned.', when: 'any' },
    { id: 'words-decc8fe59dfc624d', text: 'Ask for help before you get stuck.', when: 'any' },
    { id: 'words-f74f898100cb5721', text: 'Expect delays. Bring something to do.', when: 'any' },
    { id: 'words-bdf78b263279f728', text: 'Stop for a real break.', when: 'work' },
  ],
}
