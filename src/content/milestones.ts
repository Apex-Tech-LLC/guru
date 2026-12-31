export type MilestoneKind = 'jupiter-return' | 'saturn-square' | 'saturn-opposition' | 'saturn-return' | 'uranus-square' | 'uranus-opposition' | 'uranus-return' | 'neptune-square' | 'pluto-square' | 'node-return'
export interface MilestoneCopy { title: string; past: string; now: string; ahead: string }
export interface ChapterCopy { title: string; text: string; question: string }

export const MILESTONES: Record<MilestoneKind, MilestoneCopy> = {
  "jupiter-return": {
    "title": "Another chance to learn",
    "past": "Look back at what you tried. Keep the lesson even if the plan ended.",
    "now": "Choose one thing to learn and book the first session.",
    "ahead": "Keep a list of courses or places you want to try. Compare the real costs."
  },
  "saturn-square": {
    "title": "Reviewing your duties",
    "past": "Notice which duties you accepted by choice and which you had no choice about.",
    "now": "List what is due this month. Renegotiate one deadline before it is missed.",
    "ahead": "Write down your regular duties. Leave time before accepting another."
  },
  "saturn-opposition": {
    "title": "Halfway through a long job",
    "past": "Compare the original plan with the work you actually did. Both belong in the account.",
    "now": "Check what still needs doing. Change the plan to match the hours available.",
    "ahead": "Keep a dated record of what you finish. It will help you review the bigger job."
  },
  "saturn-return": {
    "title": "Choosing what you can keep",
    "past": "Some commitments lasted; others cost too much. Neither makes the whole stretch a mistake.",
    "now": "Read your standing commitments. Keep the ones you can complete and give notice on the rest.",
    "ahead": "Check the terms of the promises you keep renewing. Decide which deserve another year."
  },
  "uranus-square": {
    "title": "A first change of route",
    "past": "Think about the rule you questioned. Keep what the experiment taught you.",
    "now": "Try a small change to the routine before replacing it altogether.",
    "ahead": "Find a way to test the different route without giving up the one you need."
  },
  "uranus-opposition": {
    "title": "The wish for something different",
    "past": "Name what changed and what you kept. You do not need to defend every choice again.",
    "now": "Choose one part of the week to do differently. Review it after a month.",
    "ahead": "Notice the part of your routine you keep wanting to escape. Plan a small alternative."
  },
  "uranus-return": {
    "title": "Your own way, again",
    "past": "Look for the choices that remained yours through all the changes. Write one down.",
    "now": "Keep a routine because it suits you, rather than because it has always been there.",
    "ahead": "Tell someone which routines you want help keeping and which you would like to change."
  },
  "neptune-square": {
    "title": "Checking the old plan",
    "past": "Set the old plan beside what happened. Give yourself credit for what you could not know.",
    "now": "Separate what you know from what you hope. Ask for the missing detail.",
    "ahead": "Check the facts behind a plan you have kept for years. Update one assumption."
  },
  "pluto-square": {
    "title": "Deciding which duties are yours",
    "past": "Recall who had a say. Name the choices that were available to you then.",
    "now": "Take one agreement out for review. Write down what you can decide and what you cannot.",
    "ahead": "File the agreements that affect your time. Note when each can be reviewed."
  },
  "node-return": {
    "title": "An old question, asked again",
    "past": "Read an old note or letter. Notice whether you would give the same answer now.",
    "now": "Revisit a choice you keep returning to. Decide one small part of it with today's facts.",
    "ahead": "Save a note about the question on your mind. Give yourself a date to return to it."
  }
}

export const CHAPTERS: ChapterCopy[] = [
  {
    "title": "Early places",
    "text": "The rooms and voices of early life may stay with you. Name one thing that helped you feel safe.",
    "question": "What made an ordinary day feel safe?"
  },
  {
    "title": "Learning the world",
    "text": "Early interests can be easy to forget. Look for one interest you would enjoy trying again.",
    "question": "When nobody was grading it, what did you choose?"
  },
  {
    "title": "Trying your own voice",
    "text": "Some early choices were yours; some were made for you. Give the younger version of you that distinction.",
    "question": "Looking back, which choice was actually yours?"
  },
  {
    "title": "Trying a way to live",
    "text": "You may still be trying out ways to live. Test one plan for a month before calling it the plan.",
    "question": "Could you try it for a month before promising a year?"
  },
  {
    "title": "A more stable routine",
    "text": "Practise a useful skill or call someone you trust. Keep one regular habit that helps your week.",
    "question": "Is there one thing that would make next week easier?"
  },
  {
    "title": "Making the decisions",
    "text": "Review the decisions you make. Write one clearly enough for someone else to continue the task.",
    "question": "Which decision needs your name beside it?"
  },
  {
    "title": "Helping with what you know",
    "text": "You do not have to turn experience into advice. Offer one practical thing if someone requests help.",
    "question": "Who could use something you already know?"
  },
  {
    "title": "Using what you have built",
    "text": "Review what is still useful to you. Use one skill or possession you keep saving for later.",
    "question": "Are you ready to use something you keep saving?"
  },
  {
    "title": "Passing on the useful part",
    "text": "Write down how to do something others ask you about. Include the mistake that taught you most.",
    "question": "Who would you like to teach a useful task?"
  },
  {
    "title": "Choosing your hours",
    "text": "Your hours may still be busy. Protect a small regular slot for something you want to do.",
    "question": "Where could you keep half an hour for yourself?"
  },
  {
    "title": "Saying what you want",
    "text": "Tell the people around you how you want help offered. Put one preference in writing.",
    "question": "How would you like people to offer help?"
  },
  {
    "title": "Looking back in company",
    "text": "Pick a photograph and tell someone the part the picture misses. Allow time for their questions.",
    "question": "Which story would you like someone to hear from you?"
  },
  {
    "title": "The days that are yours",
    "text": "Let an ordinary pleasure have a place in the day. Tell someone what makes it easier to enjoy.",
    "question": "Can someone help make tomorrow more comfortable?"
  }
]
