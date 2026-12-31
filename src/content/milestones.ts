export type MilestoneKind = 'jupiter-return' | 'saturn-square' | 'saturn-opposition' | 'saturn-return' | 'uranus-square' | 'uranus-opposition' | 'uranus-return' | 'neptune-square' | 'pluto-square' | 'node-return'
export interface MilestoneCopy { title: string; past: string; now: string; ahead: string }
export interface ChapterCopy { title: string; text: string; question: string }

export const MILESTONES: Record<MilestoneKind, MilestoneCopy> = {
  'jupiter-return': { title: 'A new round of chances', past: 'Think of what you started around then, and who helped you.', now: 'Say yes to one thing that is a little too big for you. Learning counts.', ahead: 'Have one bigger wish ready. This is when to ask for it.' },
  'saturn-square': { title: 'A test of your plans', past: 'Something may have felt hard around then. Notice what you kept anyway.', now: 'Check what is worth the effort. Let one duty end.', ahead: 'Go into it with fewer promises. One thing may need rebuilding.' },
  'saturn-opposition': { title: 'The check on what you built', past: 'You may have compared your life with the plan. The plan was only a guess.', now: 'Look at what works. Repair it before you start something new.', ahead: 'Write down what you have built so far. Keep the page for then.' },
  'saturn-return': { title: 'The big review', past: 'Think about what ended and what lasted. Neither tells the whole story.', now: 'Decide what you want to keep for good. Put one choice in writing.', ahead: 'Finish old business first: debts, papers and one honest talk.' },
  'uranus-square': { title: 'The wish to go your own way', past: 'You may have broken a rule around then. Some rules deserved it.', now: 'Change one thing quickly and the rest slowly.', ahead: 'Leave some time free before agreeing to another commitment.' },
  'uranus-opposition': { title: 'The midlife change', past: 'Name what changed and what you kept. You do not have to defend either.', now: 'Choose one part of your life to do differently. Give it three months.', ahead: 'Notice what you daydream about. It is a useful clue.' },
  'uranus-return': { title: 'A second freedom', past: 'Tell someone about a rule you were right to break.', now: 'Do it your own way today, and let others adjust.', ahead: 'Keep the habits you love. Drop the ones you never liked.' },
  'neptune-square': { title: 'When old dreams are checked', past: 'Some dreams changed shape. One of them may still be yours.', now: 'Separate what you hope from what you know. Ask for the missing facts.', ahead: 'Keep one dream that is only for you.' },
  'pluto-square': { title: 'Letting go of what is over', past: 'One thing may have ended around then. Look at what grew in its place.', now: 'Stop working for something that is already over.', ahead: 'Decide what you would not want to lose. The rest can change.' },
  'node-return': { title: 'Back to the question of direction', past: 'Recall who you wanted to become back then. Part of it may be true now.', now: 'Meet someone who does what you want to do. Ask how they began.', ahead: 'Put on paper where you think you are going. Read it again then.' },
}

export const CHAPTERS: ChapterCopy[] = [
  { title: 'First places', text: 'The first rooms and voices stay with us. Keep one thing from that time.', question: 'What made an ordinary day feel safe?' },
  { title: 'Learning the world', text: 'Early interests are easy to forget. Look for one you would enjoy again.', question: 'When nobody was grading it, what did you choose?' },
  { title: 'Finding your voice', text: 'You are allowed to try things and stop again. Keep the one you do without being told.', question: 'Which things do you do when nobody is checking?' },
  { title: 'Trying things out', text: 'Jobs, cities, people: trying is the work of these years. Give each one a fair month.', question: 'Is there something you want to try next?' },
  { title: 'Building the base', text: 'Choose a few things to do properly: one skill, one home, a few people. The rest can stay small.', question: 'What do you want to be true in ten years?' },
  { title: 'Taking charge', text: 'Look at the decisions that are yours to make. Explain one clearly, and let others make theirs.', question: 'Which decision have you been leaving to someone else?' },
  { title: 'Choosing again', text: 'Half of the old plan may no longer fit. Keep the half that does.', question: 'Would you choose the same work again today?' },
  { title: 'Using what you built', text: 'You can do more than you give yourself credit for. Use one skill you have been saving.', question: 'Are you saving something for later that you could use now?' },
  { title: 'Passing it on', text: 'Show someone how you do it, including the mistake that taught you most.', question: 'Who would you like to teach?' },
  { title: 'Your own hours', text: 'The calendar may still be full. Keep a little regular time for something you want to do.', question: 'How would you spend a free morning?' },
  { title: 'Saying what matters', text: 'Tell people what you want and how they can help. It is easier for them to know.', question: 'Who should hear it from you first?' },
  { title: 'Telling the story', text: 'Choose a photograph and tell someone the part it does not show.', question: 'How did you meet the people in it?' },
  { title: 'Days that are yours', text: 'Small pleasures matter most now: the chair, the tea, the call. Ask for them.', question: 'Could someone make tomorrow a little easier?' },
]
