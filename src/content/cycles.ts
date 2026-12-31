export type SlowBody = 'Jupiter' | 'Saturn' | 'Uranus' | 'Neptune' | 'Pluto'
export type CyclePoint = 'Sun' | 'Moon' | 'Mercury' | 'Venus' | 'Mars' | 'Ascendant' | 'Midheaven'
export interface CycleCopy { title: string; text: string }

export const CYCLES: Record<SlowBody, Record<CyclePoint, { open: CycleCopy; test: CycleCopy }>> = {
  Saturn: {
    Sun: { open: { title: 'Work you can finish properly', text: 'Choose one piece of work to finish properly, even if it takes longer.' }, test: { title: 'A serious look at your direction', text: 'Check which duties still matter. Drop one that doesn\'t, and finish the rest properly.' } },
    Moon: { open: { title: 'A calmer routine at home', text: 'Give the housework fixed days, so you have to think about it less.' }, test: { title: 'Too many duties at home', text: 'List the duties at home. Ask someone to take one whole job, including the planning.' } },
    Mercury: { open: { title: 'A plan worth keeping', text: 'Turn the rough notes into a plan another person could follow.' }, test: { title: 'The paperwork needs time', text: 'Start the forms early. Read the small print again on a different day.' } },
    Venus: { open: { title: 'People who keep their word', text: 'Spend time with the few who do. Put a little money aside each month.' }, test: { title: 'What this really costs', text: 'Add up what it costs you in money and time before you say yes again.' } },
    Mars: { open: { title: 'A pace you can keep', text: 'Give the hard task the same hour each day, and stop on time.' }, test: { title: 'Effort needs a limit', text: 'Slow is normal now. Break the job into parts and rest between them.' } },
    Ascendant: { open: { title: 'A more serious introduction', text: 'Say a little less, keep your word, and dress for the work you want.' }, test: { title: 'Too much to carry alone', text: 'Sleep more, see the doctor you keep putting off, and ask for help with one thing.' } },
    Midheaven: { open: { title: 'A record of good work', text: 'Save examples of your work with dates. Use them when you ask for more.' }, test: { title: 'A heavy stretch at work', text: 'Ask which duties are really yours, and for how long. Finish those first.' } },
  },
  Jupiter: {
    Sun: { open: { title: 'Time for your own idea', text: 'Show one person the idea you keep putting aside. Ask who else should see it.' }, test: { title: 'More plans than hours', text: 'Count the hours the new idea needs before you promise a finished version.' } },
    Moon: { open: { title: 'Time to enjoy your home', text: 'Invite people over. Make one room nicer, even if it is small.' }, test: { title: 'Too much going on at home', text: 'Put everyone\'s plans on one page. Leave one day with nothing on it.' } },
    Mercury: { open: { title: 'Something worth learning', text: 'Choose one subject and find a person who can answer your questions.' }, test: { title: 'Too many things to learn at once', text: 'Finish one lesson before you start another. Keep a list for later.' } },
    Venus: { open: { title: 'A generous stretch', text: 'Ask for the help or the price you need. Say exactly what it is.' }, test: { title: 'Easy to spend too much', text: 'Set a limit before you offer money or time, and say it out loud.' } },
    Mars: { open: { title: 'Strength for something big', text: 'Start the project that felt too big. Give it the first hour of the day.' }, test: { title: 'The job keeps growing', text: 'Write down where the job ends. Anything after that is a new job.' } },
    Ascendant: { open: { title: 'More people to meet', text: 'Say yes to one introduction a week. Have one sentence ready about what you do.' }, test: { title: 'Too many invitations', text: 'Choose the two that matter most and rest on the other evenings.' } },
    Midheaven: { open: { title: 'More room at work', text: 'Ask for the bigger job while your work is noticed. Put the request in writing.' }, test: { title: 'A bigger title needs details', text: 'Before you accept, get the pay, the duties and the hours in writing.' } },
  },
  Uranus: {
    Sun: { open: { title: 'Room to be different', text: 'Try the bolder version of yourself on one small project first.' }, test: { title: 'Tired of the old role', text: 'Write down which part of the role no longer fits before you leave all of it.' } },
    Moon: { open: { title: 'A different home routine', text: 'Change one daily routine at home and see whether the day gets easier.' }, test: { title: 'Changes at home', text: 'Plans may change more than once. Decide the one thing that stays the same.' } },
    Mercury: { open: { title: 'New ways to do small jobs', text: 'Try one new tool or method each month. Keep the ones that save you time.' }, test: { title: 'Plans keep changing', text: 'Keep the latest plan in one place, with its date at the top.' } },
    Venus: { open: { title: 'A different kind of company', text: 'Spend time with someone you do not usually meet. Start with a short visit.' }, test: { title: 'Wanting more freedom', text: 'Say what you want to change and ask what they need. Decide nothing in one night.' } },
    Mars: { open: { title: 'A faster way to do it', text: 'Try a different method on the slowest step. Compare it with the old one.' }, test: { title: 'The urge to quit halfway', text: 'Wait one night before you quit anything. Take extra care with tools and driving.' } },
    Ascendant: { open: { title: 'A new look', text: 'Change one thing people see: your hair, your clothes or how you introduce yourself.' }, test: { title: 'Restless with yourself', text: 'Change one thing at a time, and give it a month before the next one.' } },
    Midheaven: { open: { title: 'A different working week', text: 'Ask to try the new schedule for a month, with a date to review it.' }, test: { title: 'Preparing for changes at work', text: 'Keep your papers and contacts in order so you can respond to a change.' } },
  },
  Neptune: {
    Sun: { open: { title: 'Time to imagine', text: 'Make something nobody asked for: music, a garden, a letter, a picture.' }, test: { title: 'Hard to name what you want', text: 'Write what an ordinary good day would contain. Start with the first hour.' } },
    Moon: { open: { title: 'A softer home life', text: 'Give yourself a place to sit without a screen, even for ten minutes a day.' }, test: { title: 'Feelings are hard to read', text: 'Sleep before you decide what a feeling means. Ask instead of guessing.' } },
    Mercury: { open: { title: 'A page for unfinished ideas', text: 'Keep a notebook for your unfinished ideas. Check the facts later.' }, test: { title: 'Read everything twice', text: 'Details slip. Get dates and amounts in writing and repeat them back.' } },
    Venus: { open: { title: 'Making things for pleasure', text: 'Cook, sew, paint or plant something just because you like it.' }, test: { title: 'A lovely offer, missing details', text: 'Ask what is included and what it costs before you agree to the offer.' } },
    Mars: { open: { title: 'A gentler way to begin', text: 'Let the work be easy at first. Twenty minutes a day is enough to begin.' }, test: { title: 'Tired without knowing why', text: 'Rest before you push harder. Write down for a week where your time goes.' } },
    Ascendant: { open: { title: 'Easier to be yourself', text: 'Talk a little less about your job and a little more about what you like.' }, test: { title: 'People may misread you', text: 'Say plainly what you want and what you do not. Repeat it if it matters.' } },
    Midheaven: { open: { title: 'Trying another kind of work', text: 'Try the work you dream about on a small scale, beside the work that pays.' }, test: { title: 'Unclear what the job is', text: 'Ask who decides when your work is done, and what they will check.' } },
  },
  Pluto: {
    Sun: { open: { title: 'Stronger than you were', text: 'Take back one decision you have been leaving to other people.' }, test: { title: 'A struggle over who decides', text: 'Choose the one thing that is worth it. Let the smaller ones go.' } },
    Moon: { open: { title: 'Old feelings, finally quieter', text: 'Tell the story to someone you trust, or write it down for yourself.' }, test: { title: 'Old family matters return', text: 'Say what you can help with now. You do not have to repair the past.' } },
    Mercury: { open: { title: 'Getting to the real question', text: 'Find the one question behind the problem that keeps coming back. Ask it.' }, test: { title: 'A conversation that repeats', text: 'Write down the point you still disagree on. Arrange one talk about that point.' } },
    Venus: { open: { title: 'Fewer, better things', text: 'A good stretch for ending one thing that costs you more than it gives.' }, test: { title: 'Giving more than you get', text: 'Say what you can afford to give. Look again at anything that keeps costing more.' } },
    Mars: { open: { title: 'Effort with a clear result', text: 'Choose a difficult job with a clear end. Keep a record of what gets finished.' }, test: { title: 'An argument that takes over', text: 'Stop when the talk starts to repeat. Write down what would settle it.' } },
    Ascendant: { open: { title: 'A new version of you', text: 'Keep the habits that are yours. Give up one you only keep for other people.' }, test: { title: 'People may test your limits', text: 'Decide what you will not discuss. Say it once, calmly.' } },
    Midheaven: { open: { title: 'Taking charge of one part', text: 'Take charge of one part of the work, and agree in writing where it ends.' }, test: { title: 'A struggle for control at work', text: 'Keep to facts and dates. Get it in writing who decides what.' } },
  },
}
