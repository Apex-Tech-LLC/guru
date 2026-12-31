import type { Line } from './day'
export type Ruler = 'Sun' | 'Moon' | 'Mercury' | 'Venus' | 'Mars' | 'Jupiter' | 'Saturn'

export const GOOD_FOR: Record<Ruler, { work: string[]; evening: string[]; home: string[] }> = {
  Sun: { work: ['requests and first meetings', 'showing your finished work', 'speaking up in a group'], evening: ['telling someone what you want', 'sharing something you made', 'an hour on your own project'], home: ['making time for your own plans', 'choosing things the way you like', 'being the one who decides'] },
  Moon: { work: ['one-to-ones and easy talks', 'asking how people are doing', 'a proper lunch with someone'], evening: ['a talk at home or a call', 'calling someone you miss', 'a slow dinner'], home: ['cooking and easy conversation', 'time with family', 'making your home comfortable'] },
  Mercury: { work: ['writing, numbers and email', 'explaining the next step', 'checking dates and details'], evening: ['messages you owe people', 'reading and studying', 'planning tomorrow'], home: ['errands and sorting papers', 'forms, bills and bookings', 'a call to get something fixed'] },
  Venus: { work: ['prices and thank-you notes', 'asking for a favour', 'settling a small disagreement'], evening: ['a meal with someone you like', 'making up after an argument', 'choosing a small gift'], home: ['mending and making things nicer', 'having people over', 'buying something you will keep'] },
  Mars: { work: ['the hard task you keep moving', 'saying what you disagree with', 'fast, focused work'], evening: ['the task that takes extra effort', 'the call you keep avoiding', 'an awkward chore, done quickly'], home: ['a household task you keep delaying', 'doing the difficult chore', 'building or fixing something'] },
  Jupiter: { work: ['bigger proposals and introductions', 'learning from someone senior', 'asking for more'], evening: ['planning a trip or a class', 'a talk about the future', 'trying food you do not know'], home: ['learning something from a friend', 'going somewhere new', 'saying yes to an invitation'] },
  Saturn: { work: ['careful work without interruptions', 'contracts and long documents', 'planning the next three months'], evening: ['looking over the week ahead', 'paying what is due', 'an early night'], home: ['repairs and clearing out', 'sorting papers into one folder', 'the job you do once a year'] },
}

export const CAREFUL: Record<Ruler, Line[]> = {
  Sun: [
    { id: 'careful-sun-01', text: 'Keep it to routine work.', when: 'work' },
    { id: 'words-2c62e7d4f25dd4fe', text: 'Let someone else present it.', when: 'work' },
    { id: 'careful-sun-03', text: 'Save your request for another hour.', when: 'any' },
    { id: 'words-70ca611b73e737c5', text: 'Share the news after this.', when: 'any' },
    { id: 'words-80854a6021fc0ced', text: 'Ask for comments before approval.', when: 'any' },
    { id: 'words-63e23fb853ff6bf2', text: 'Do something that needs no audience.', when: 'any' },
  ],
  Moon: [
    { id: 'careful-moon-01', text: 'Let the call go to voicemail.', when: 'any' },
    { id: 'words-65fc11563dcadab5', text: 'Eat before you talk about it.', when: 'any' },
    { id: 'careful-moon-03', text: 'Find a quiet corner for your break.', when: 'any' },
    { id: 'words-267f3d9b0a541cae', text: 'Keep the talk short and kind.', when: 'any' },
    { id: 'words-a6e71d8face50e65', text: 'Leave the family question for later.', when: 'any' },
    { id: 'words-ccc1679dad9d9895', text: 'Rest your eyes for ten minutes.', when: 'any' },
  ],
  Mercury: [
    { id: 'careful-mercury-01', text: 'Draft it now, send it later.', when: 'any' },
    { id: 'words-814583c3ad4078bc', text: 'Read the total back before you agree.', when: 'any' },
    { id: 'careful-mercury-03', text: 'Check that the attachment opens.', when: 'work' },
    { id: 'words-cf5e485c023f3787', text: 'Write down what was said.', when: 'any' },
    { id: 'words-69409cd297a2b523', text: 'Confirm the time and the address.', when: 'any' },
    { id: 'words-f8331cc568a8b7d9', text: 'Agree to nothing in writing yet.', when: 'any' },
  ],
  Venus: [
    { id: 'words-e978c2d0bbee1ab1', text: 'Check the total before you pay.', when: 'any' },
    { id: 'careful-venus-02', text: 'Keep the thank-you simple.', when: 'any' },
    { id: 'words-cdcc2cb59f716ad2', text: 'Wait before you change the price.', when: 'work' },
    { id: 'words-408c6126610c274d', text: 'Look, but do not buy yet.', when: 'any' },
    { id: 'words-f5e9cfb34a835405', text: 'Talk about money another hour.', when: 'any' },
    { id: 'words-8fa67a0255ca52aa', text: 'Let a short reply pass.', when: 'any' },
  ],
  Mars: [
    { id: 'careful-mars-01', text: 'Take the walk first.', when: 'any' },
    { id: 'words-2a75760d5a992dce', text: 'Lower your voice before you answer.', when: 'any' },
    { id: 'words-ee7d0cac0eb57f99', text: 'Put the phone down before you reply.', when: 'any' },
    { id: 'words-8bc141121c357455', text: 'Take time with the difficult step.', when: 'any' },
    { id: 'words-5e032f794aeef534', text: 'Pause before you press send.', when: 'any' },
    { id: 'words-ee615ad706711c6a', text: 'Agree to finish the talk later.', when: 'any' },
  ],
  Jupiter: [
    { id: 'careful-jupiter-01', text: 'Offer the smaller version first.', when: 'any' },
    { id: 'words-b5074e3bd4393db4', text: 'Check the dates before you add more.', when: 'any' },
    { id: 'careful-jupiter-04', text: 'Ask what the extra cost covers.', when: 'any' },
    { id: 'words-d9d6885a085f65ce', text: 'Count your hours before you promise.', when: 'any' },
    { id: 'words-86b0e6ce7e2becb2', text: 'Read the rules of the free trial.', when: 'any' },
    { id: 'words-dc2b24a6011dfaa8', text: 'Keep the plan as it is for now.', when: 'any' },
  ],
  Saturn: [
    { id: 'careful-saturn-01', text: 'Finish the page you are on.', when: 'any' },
    { id: 'words-22337d7c69064542', text: 'Take one job off the list.', when: 'any' },
    { id: 'words-83275f6206d930b1', text: 'Read the end date before you renew.', when: 'any' },
    { id: 'words-d24ae691c4dc7836', text: 'Ask who is responsible for the rest.', when: 'any' },
    { id: 'words-e0618b6d44797182', text: 'Accept that it will take longer.', when: 'any' },
    { id: 'words-6cc56bf27943a77f', text: 'Mark your place and take a break.', when: 'any' },
  ],
}
