import type { Line } from './day'
export type TurningKind = 'new-moon' | 'full-moon' | 'season' | 'check-start' | 'check-end' | 'sun-eclipse' | 'moon-eclipse'
export type YearTone = 'open' | 'test' | 'mixed' | 'quiet'

export const HOLIDAYS: { month: number; day: number; title: string; text: string }[] = [
  { month: 1, day: 1, title: 'Tết, the lunar new year', text: 'A new lunar year starts. Clear small debts and old messages before it.' },
  { month: 1, day: 15, title: 'Rằm tháng Giêng', text: 'The first full moon of the lunar year. Many families go to the temple.' },
  { month: 3, day: 10, title: 'Giỗ Tổ Hùng Vương', text: "Hùng Kings' Day, a public holiday in Vietnam. Offices there are closed." },
  { month: 5, day: 5, title: 'Tết Đoan Ngọ', text: 'Families eat fruit and sticky rice wine early in the morning.' },
  { month: 7, day: 15, title: 'Vu Lan', text: 'A day to thank your parents, or to remember them.' },
  { month: 8, day: 15, title: 'Trung Thu', text: 'The Mid-Autumn moon. A good evening to be with children.' },
  { month: 12, day: 23, title: 'Ông Công Ông Táo', text: "The kitchen gods' day, a week before Tết. Clean the kitchen and cook something good." },
]

export const TURNING: Record<TurningKind, { title: string; lines: Line[] }> = {
  'new-moon': {
    title: 'A small beginning',
    lines: [
      { id: 'turn-new-01', text: 'Start one small thing this week.' },
      { id: 'words-2fd9c0ac94c7cffe', text: 'Choose something you can try for two weeks.' },
      { id: 'words-495ab0ba4e183b92', text: 'Begin a habit small enough to keep on a bad day.' },
      { id: 'words-3347a44ae6b45b4f', text: 'Put the first date in your calendar.' },
      { id: 'words-e4fe6e78f414b1ce', text: 'Tell one person what you are starting.' },
      { id: 'words-f7d87f097db6585b', text: 'Write down the first step and do it before the weekend.' },
    ],
  },
  'full-moon': {
    title: 'Time to finish',
    lines: [
      { id: 'words-5c9bf4b2c84e81d6', text: 'Look at what you started two weeks ago. Finish it or drop it.' },
      { id: 'words-74038f8c62cb0bbc', text: 'Choose the task that is nearly done and complete it.' },
      { id: 'words-a551a8a80b0f31e8', text: 'Show someone the finished part.' },
      { id: 'words-1dcff0b9e8804fb6', text: 'Clear one table, one inbox or one list.' },
      { id: 'words-d42ae6a2c699053a', text: 'Decide what you are no longer going to do.' },
      { id: 'words-859a0c9c2d216aa2', text: 'Finish one thing before you begin another.' },
    ],
  },
  season: {
    title: 'A change of season',
    lines: [
      { id: 'words-830e58209e1f90f7', text: 'Look at the next three months and choose one aim.' },
      { id: 'words-fcd4471d86dea891', text: 'Put one visit and one rest day in the calendar.' },
      { id: 'words-8f4d5dcfc4e9b9f8', text: 'Keep the habit that worked. Drop the one that did not.' },
      { id: 'words-d8a5ceea3bbfcb09', text: 'Change something at home for the new season.' },
      { id: 'words-749e6d6d4478c981', text: 'Check your plans against the time you really have.' },
      { id: 'words-7045b0c46c204981', text: 'Write down what you want to keep from the last three months.' },
    ],
  },
  'check-start': {
    title: 'Three weeks of double-checking',
    lines: [
      { id: 'turn-check-start-01', text: 'Confirm dates, addresses and amounts until {until}.' },
      { id: 'words-083245050f816c77', text: 'Keep a copy of every change until {until}.' },
      { id: 'words-dec97d57329bef30', text: 'Open the attachment before you send it. This lasts until {until}.' },
      { id: 'words-7aacee93dc5ac7e7', text: 'Allow extra time for travel and repairs until {until}.' },
      { id: 'words-71293d85bcb05812', text: 'Read every agreement twice before {until}.' },
      { id: 'words-0f7c8c9cb21741c0', text: 'Write changes down, with the date, until {until}.' },
    ],
  },
  'check-end': {
    title: 'Details settle again',
    lines: [
      { id: 'words-50d488fea08f9c93', text: 'Check which new dates are now confirmed.' },
      { id: 'words-090c16b059c622e5', text: 'Read the paper you put aside, and decide.' },
      { id: 'words-299536920bb2d457', text: 'Restart the task you paused.' },
      { id: 'words-c4d4f87f76affc81', text: 'Throw away the old versions.' },
      { id: 'words-851441ec3bf97af9', text: 'Ask whether the appointment is still at the same time.' },
      { id: 'words-dd97293c67bd92ed', text: 'Send the message you kept as a draft.' },
    ],
  },
  'sun-eclipse': {
    title: 'Wait before a big decision',
    lines: [
      { id: 'words-2ec39caa086597d3', text: 'Wait a few days before the big decision, if you can.' },
      { id: 'words-fabebf78ddc6ebde', text: 'Keep your options open until you have the missing facts.' },
      { id: 'words-93d4d48196bb46d4', text: 'Ask for more time instead of guessing.' },
      { id: 'words-92a82f629c7e630f', text: 'Write the choices down and come back to them next week.' },
      { id: 'turn-sun-eclipse-05', text: 'Save the announcement until you have checked the facts.' },
      { id: 'words-38ff611c20cb2b24', text: 'Choose the step you can still take back.' },
    ],
  },
  'moon-eclipse': {
    title: 'Let things settle first',
    lines: [
      { id: 'words-04320b637c8c984f', text: 'Allow a few days before you decide what this means.' },
      { id: 'words-0fcfe40d5a27c308', text: 'Give a strong feeling two nights before you act on it.' },
      { id: 'words-a5c0ddb8547926d3', text: 'Separate what you know from what you fear.' },
      { id: 'words-1087455360053f45', text: 'Leave the unfinished talk for next week, and say so.' },
      { id: 'words-03d5c08454b07a88', text: 'Look at the whole account before you judge it.' },
      { id: 'words-90cea80c12f90acf', text: 'Keep the evening free and the phone quiet.' },
    ],
  },
}

export const YEAR: Record<YearTone, Line[]> = {
  open: [
    { id: 'year-open-01', text: 'More chances until {until}. Choose two and finish them.' },
    { id: 'words-a445e12f3a54267f', text: 'There is room for something bigger until {until}. Ask for it early.' },
    { id: 'words-5a4c9db63ee195e0', text: 'Good months for starting run until {until}. Take the first step this week.' },
    { id: 'words-c90af14c0379b10e', text: 'Use the time before {until} to learn one thing properly.' },
    { id: 'words-5440c0d75bf7e049', text: 'Your plans can grow until {until}. Leave space for one surprise.' },
  ],
  test: [
    { id: 'year-test-01', text: 'A demanding stretch begins in {from}. Make fewer promises and keep them.' },
    { id: 'words-af94a1d0df575e57', text: 'Finish old work before {from}. The months after it are for fewer things, done well.' },
    { id: 'words-f0af2a90414dace3', text: 'From {from}, take on less and rest more.' },
    { id: 'words-c51e9ae80715f8e1', text: 'Check long agreements before {from}, especially the end dates.' },
    { id: 'words-32f40763d8970ad1', text: 'The year gets heavier from {from}. Decide now what you will not do.' },
  ],
  mixed: [
    { id: 'year-mixed-01', text: 'Use the months before {until} to begin. From {from}, finish what you started.' },
    { id: 'words-d8eaf2b911c2a521', text: 'Start big things before {until}. Keep the months from {from} lighter.' },
    { id: 'words-b0cd961a3f1bd0c4', text: 'Two parts this year: begin until {until}, repair and finish from {from}.' },
    { id: 'words-97da1dd1da8b9fcf', text: 'Say yes before {until}. Say no more often from {from}.' },
    { id: 'words-0dd4b2875d27719d', text: 'Ask early. Use the easier months until {until}; keep plans smaller from {from}.' },
  ],
  quiet: [
    { id: 'words-3dc98b8780bffa6b', text: 'A calm year. Choose one useful habit and keep it.' },
    { id: 'words-49090b3bd526cc82', text: 'Steady plans this year. Finish one thing before adding another.' },
    { id: 'words-52cf61008608ba68', text: 'An even year. Practise one skill and keep a record of what improves.' },
    { id: 'words-fc304ab25a9e222c', text: 'Your own plans can guide this year. Choose one direction to follow.' },
    { id: 'words-c4e95cf23ce7c0b9', text: 'A year for ordinary good things. Protect your rest.' },
  ],
}
