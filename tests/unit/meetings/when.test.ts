import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { readWhen, readSentence } from '../../../src/engine/sentence'
import { isoDate, hhmm } from '../../../src/engine/dates'
import { truthInput } from './lines'
const cases: [string, string | null, string | null, string | null, string | null, string | null, string][] = [
  ['how is tomorrow', 'day', '2027-01-08', '2027-01-08', null, null, 'how is'],
  ['and Monday?', 'day', '2027-01-11', '2027-01-11', null, null, 'and ?'],
  ['next week', 'week', '2027-01-11', '2027-01-17', null, null, ''],
  ['this week', 'week', '2027-01-04', '2027-01-10', null, null, ''],
  ['this weekend', 'weekend', '2027-01-09', '2027-01-10', null, null, ''],
  ['how does March look', 'month', '2027-03-01', '2027-03-31', null, null, 'how does look'],
  ['this year', 'year', '2027-01-01', '2027-12-31', null, null, ''],
  ['in 2028', 'year', '2028-01-01', '2028-12-31', null, null, ''],
  ['is Friday at 3 good for Dana', 'day', '2027-01-08', '2027-01-08', '15:00', null, 'is good for Dana'],
  ['best time tomorrow morning', 'day', '2027-01-08', '2027-01-08', null, 'morning', 'best time'],
  ['tonight', 'day', '2027-01-07', '2027-01-07', null, 'evening', ''],
  ['in two weeks', 'day', '2027-01-21', '2027-01-21', null, null, ''],
  ['20 January', 'day', '2027-01-20', '2027-01-20', null, null, ''],
  ['ngày mai thế nào', 'day', '2027-01-08', '2027-01-08', null, null, 'thế nào'],
  ['tuần sau', 'week', '2027-01-11', '2027-01-17', null, null, ''],
  ['tháng sau', 'month', '2027-02-01', '2027-02-28', null, null, ''],
  ['chiều nay', 'day', '2027-01-07', '2027-01-07', null, 'afternoon', ''],
  ['is 4 pm good', null, null, null, '16:00', null, 'is good'],
  ['no time here', null, null, null, null, null, 'no time here'],
  ['how are things', null, null, null, null, null, 'how are things'],
  ['with May', null, null, null, null, null, 'with May'],
  ['Call March', null, null, null, null, null, 'Call March'],
  ['Review "March 3"', null, null, null, null, null, 'Review "March 3"'],
  ['yesterday', 'day', '2027-01-06', '2027-01-06', null, null, ''],
  ['last Friday', 'day', '2027-01-01', '2027-01-01', null, null, ''],
  ['next Saturday', 'day', '2027-01-16', '2027-01-16', null, null, ''],
  ['next month', 'month', '2027-02-01', '2027-02-28', null, null, ''],
  ['February', 'month', '2027-02-01', '2027-02-28', null, null, ''],
  ['tomorrow 9-5', 'day', '2027-01-08', '2027-01-08', '09:00', null, ''],
  ['Friday night', 'day', '2027-01-08', '2027-01-08', null, 'evening', ''],
  ['T2 lúc 9h', 'day', '2027-01-11', '2027-01-11', '09:00', null, ''],
  ['ngày 12/1 lúc 14h', 'day', '2027-01-12', '2027-01-12', '14:00', null, ''],
  ['what about 20-25 January', 'days', '2027-01-20', '2027-01-25', null, null, 'what about'],
  ['this afternoon', 'day', '2027-01-07', '2027-01-07', null, 'afternoon', ''],
]
it.each(cases)('reads the time in a question: %s', (text, span, from, to, time, part, rest) => {
  const r = readWhen(text, { ...truthInput, people: [...truthInput.people, { id: 'march', name: 'March' }] })
  expect({
    span: r.span,
    from: r.from,
    to: r.to,
    time: r.start ? hhmm(r.start) : null,
    part: r.part,
    rest: r.rest,
  }).toEqual({ span, from, to, time, part, rest })
  expect(r.minutes).toBe(text === 'tomorrow 9-5' ? 480 : null)
})
it.each([0, 1, 6])('respects week start %s', (weekStart) => {
  const r = readWhen('this week', { ...truthInput, weekStart })
  expect(r.from).toBe(['2027-01-03', '2027-01-04', '', '', '', '', '2027-01-02'][weekStart])
})
it.each([
  [2027, 11, 31, '2028-01-01'],
  [2027, 1, 28, '2027-03-01'],
  [2028, 1, 28, '2028-02-29'],
  [2027, 2, 13, '2027-03-14'],
  [2027, 10, 6, '2027-11-07'],
  [2027, 0, 10, '2027-01-11'],
])('uses local calendar arithmetic at %s %s %s', (y, m, d, expected) => {
  const r = readSentence('tomorrow at 9am', { ...truthInput, now: new Date(Number(y), Number(m), Number(d), 23, 50) })
  expect(isoDate(r.start)).toBe(expected)
  expect(hhmm(r.start)).toBe('09:00')
})
it('keeps explicit repeat, length, and hour information separate', () => {
  const r = readWhen('every Monday at 9 for 45 minutes', truthInput)
  expect(r.repeats).toBe(true)
  expect(r.minutes).toBe(45)
  expect(r.rest).toBe('')
})

it('keeps the part of the day named by a repeat', () => {
  const r = readWhen('every morning', truthInput)
  expect(r.repeats).toBe(true)
  expect(r.part).toBe('morning')
  expect(r.rest).toBe('')
})

it.each(
  readFileSync(new URL('./fresh-when.tsv', import.meta.url), 'utf8')
    .trim()
    .split(/\r?\n/),
)('reviewer query: %s', (row) => {
  const [line, span, from, to, start, part, rest] = row.split('\t')
  const result = readWhen(line, truthInput)
  expect(
    [
      result.span ?? '-',
      result.from ?? '-',
      result.to ?? '-',
      result.start ? hhmm(result.start) : '-',
      result.part ?? '-',
      result.rest || '-',
    ],
    line,
  ).toEqual([span, from, to, start, part, rest])
})

it.each([
  ['thang 3 ra sao', 'month', '2027-03-01', null, 'ra sao'],
  ['toi mai the nao', 'day', '2027-01-08', 'evening', 'the nao'],
])('reads unaccented compound forms even beside an English-looking word: %s', (line, span, from, part, rest) => {
  expect(readWhen(line!, truthInput)).toMatchObject({ span, from, part, rest })
})

const foldQuery = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').replace(/[đĐ]/g, 'd').toLowerCase()
it.each(readFileSync(new URL('./fresh-when.tsv', import.meta.url), 'utf8').trim().split(/\r?\n/).map(row => row.split('\t')[0]).filter(line => /[^\x00-\x7f]|\b(?:mot|tuan|thang|ngay|chieu|cuoi|giua|ram|buoi|hom)\b/i.test(line)))('keeps query meaning without marks and capitals: %s', line => {
  const signature = (text: string) => {
    const r = readWhen(text, truthInput)
    return { ...r, rest: foldQuery(r.rest) }
  }
  const unmarked = line.normalize('NFD').replace(/\p{M}/gu, '').replace(/[đĐ]/g, 'd')
  expect(signature(unmarked)).toEqual(signature(line))
  expect(signature(unmarked.toLowerCase())).toEqual(signature(line))
})
