import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { readSentence, type SentenceInput } from '../../../src/engine/sentence'
import { hhmm, isoDate } from '../../../src/engine/dates'
import { lines, truthInput, nameInput, thirdLines } from './lines'

const bare = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/[đĐ]/g, 'd')
const rows = (name: string) => readFileSync(new URL(`./${name}.tsv`, import.meta.url), 'utf8').trim().split(/\r?\n/).map(row => row.split('\t'))
function result(line: string, input: SentenceInput) {
  const r = readSentence(line, input)
  return [r.title || '-', r.attendeeIds.join(',') || '-', isoDate(r.start), r.said.time ? hhmm(r.start) : '-', String(r.minutes), r.place || '-', r.unknown.join(',') || '-', [r.said.day && 'day', r.repeats && 'repeats', r.ambiguous.length && 'ambiguous'].filter(Boolean).join(',') || '-']
}
describe('third-round phone entries', () => {
  for (const group of ['a', 'b']) it.each(rows('third-' + group).slice(1))('%s', (line, ...want) => {
    expect(result(line, group === 'a' ? truthInput : nameInput)).toEqual(want)
  })
  it.each(thirdLines)('independent %s: %s', (group, line, ...want) => {
    expect(result(line, group === 'a' ? truthInput : nameInput)).toEqual(want)
  })
})

// Removing the last spelling/case cue changes these genuinely ambiguous names into ordinary words.
const lowerAmbiguities = new Map([
  ['pick up Me at airport flight VN 253 Friday 6:45pm ✈️', 'Me is distinguished from the English pronoun only by its capital.'],
  ['sang nhà Sang lấy đồ rồi 2 đứa qua quán ốc nhậu lúc 7h tối nay', 'Sang is outside a person slot; only its capital identifies the person.'],
  ['sang thu 4 sang nha Me phu don nha don tet', 'Me after nha is outside a person slot.'],
  ['remind me to call Mẹ', 'After folding and lowering, both occurrences are English me.'],
  ['Gặp chị Mai 3h chiều', 'The unknown Mai has no stored identity and becomes the relative word mai.'],
  ['Gọi Mai lúc 5 giờ', 'The unknown Mai has no stored identity and becomes the relative word mai.'],
])
const vietnameseLine = (line: string) => /[^\x00-\x7f]|\b(?:hop|voi|gap|ngay|thu|tuan|thang|chieu|toi|sang|trua|kham|rang)\b/i.test(line)
const twins = [
  ...rows('third-b').slice(1).map(row => ({ line: row[0], input: nameInput })),
  ...rows('more-lines').filter(row => vietnameseLine(row[0])).map(row => ({ line: row[0], input: truthInput })),
  ...rows('fresh-lines').filter(row => vietnameseLine(row[0])).map(row => ({ line: row[0], input: truthInput })),
  ...rows('name-lines').filter(row => vietnameseLine(row[0])).map(row => ({ line: row[0], input: nameInput })),
  ...lines.filter(row => vietnameseLine(row[0])).map(row => ({ line: row[0], input: truthInput })),
  ...thirdLines.filter(row => row[0] === 'b').map(row => ({ line: row[1], input: nameInput })),
]
it.each(twins)('reads accent and case twins: $line', ({ line, input }) => {
  const signature = (text: string) => result(text, input).slice(0, 6).map((cell, i) => i === 0 || i === 5 ? bare(cell).toLowerCase() : cell)
  const original = signature(line)
  expect(signature(bare(line))).toEqual(original)
  if (!lowerAmbiguities.has(line)) expect(signature(bare(line).toLowerCase())).toEqual(original)
})

const meanings: [string, string, string | null, string?][] = [
  ['call Dana thu 3', '2027-01-07', '15:00', 'call Dana'],
  ['meeting voi sep thu 2', '2027-01-11', null, 'meeting voi sep'],
  ['thu 2 gap Thu Ha', '2027-01-11', null, 'gap Thu Ha'],
  ['Thu 2:30', '2027-01-07', '14:30', ''],
  ['Thu 7 Jan', '2027-01-07', null, ''],
  ['Sáng mai sang nhà Sang ăn sáng', '2027-01-08', null, 'sang nhà Sang ăn sáng'],
  ['sang mai sang nha Sang an sang', '2027-01-08', null, 'sang nha Sang an sang'],
  ['thu 3 thu tien nha', '2027-01-12', null, 'thu tien nha'],
  ['gap thu thu 5 3h chieu', '2027-01-07', '15:00', 'gap thu'],
  ['hop voi mai 3h chieu mai', '2027-01-08', '15:00', 'hop'],
  ['ba toi kham benh 8h sang thu 4', '2027-01-13', '08:00', 'ba toi kham benh'],
  ['toi 3h hop', '2027-01-07', '15:00', 'toi hop'],
  ['chin gio toi mai', '2027-01-08', '21:00', ''],
  ['hai me con di cho 9h sang mai', '2027-01-08', '09:00', 'hai me con di cho'],
  ['bay ra Da Nang 6h sang CN', '2027-01-10', '06:00', 'bay ra Da Nang'],
  ['di ngay 3h', '2027-01-07', '15:00', 'di ngay'],
  ['mot 3h chieu', '2027-01-09', '15:00', ''],
  ['3h chieu mot', '2027-01-09', '15:00', ''],
  ['sang qua goi Dana 8h', '2027-01-06', '08:00', 'goi Dana'],
  ['3 ngay 2 dem di choi', '2027-01-07', null, '3 ngay 2 dem di choi'],
  ['hop 11g30', '2027-01-08', '11:30', 'hop'],
  ['hop 9h30mai', '2027-01-08', '09:30', 'hop'],
  ['hop 7h kem 15', '2027-01-07', '18:45', 'hop'],
  ['hop tam gio ruoi sang mai', '2027-01-08', '08:30', 'hop'],
  ['hop 3h cheu mai', '2027-01-08', '15:00', 'hop'],
  ['cúng 1 tháng chạp', '2027-01-08', null],
  ['cúng 29 chạp', '2027-02-05', null],
  ['cúng 30 tết', '2027-02-05', null],
  ['cúng giao thừa', '2027-02-05', null],
  ['cúng rằm tháng giêng', '2027-02-20', null],
  ['cúng mùng 1', '2027-01-08', null],
  ['cúng 15 lunar', '2027-01-22', null],
  ['họp mùng 2 tháng 9 9h', '2027-09-02', '09:00'],
  ['họp mùng 10 tháng 3 9h', '2027-04-16', '09:00'],
  ['họp mùng 5 tháng 5 9h', '2027-06-09', '09:00'],
  ['họp 15/1 DL 9h', '2027-01-15', '09:00', 'họp'],
  ['họp 15/1 âm 9h', '2027-02-20', '09:00'],
  ['họp tháng mười hai 9h', '2027-12-01', '09:00', 'họp'],
  ['họp tháng 3 9h', '2027-03-01', '09:00', 'họp'],
  ['chieu mai hop', '2027-01-08', null, 'hop'],
]
it.each(meanings)('keeps the meaning of %s', (line, day, hour, title) => {
  const r = readSentence(line, nameInput)
  expect(isoDate(r.start)).toBe(day)
  expect(r.said.time).toBe(hour !== null)
  if (hour) expect(hhmm(r.start)).toBe(hour)
  if (title !== undefined) expect(r.title).toBe(title)
})
it('uses afternoon from 13:00 and preserves an explicitly typed 12:30', () => {
  expect(hhmm(readSentence('mai buoi chieu', nameInput).start)).toBe('13:00')
  expect(hhmm(readSentence('mai 12:30 chieu', nameInput).start)).toBe('12:30')
})
it.each([
  ['cuối giờ chiều mai', 15, 17], ['đầu giờ sáng mai', 9, 11],
  ['giữa trưa mai', 12, 14], ['sau giờ làm mai', 17, 22],
  ['trước giờ làm mai', 7, 9], ['sau bữa trưa mai', 13, 17], ['trước bữa trưa mai', 9, 12],
] as const)('chooses inside %s', (line, from, to) => {
  const r = readSentence(line, nameInput)
  expect(r.said.time).toBe(false)
  expect(r.start.getHours()).toBeGreaterThanOrEqual(from)
  expect(r.start.getHours()).toBeLessThan(to)
})

it('ends a complete place at cho while keeping a place name that begins with Cho', () => {
  for (const [line, title, place] of [
    ['hop o phong 204 cho Dana thu 2 9h', 'hop cho Dana', 'phong 204'],
    ['hop o nha hang Dong Phuong cho khach hang 3h chieu mai', 'hop cho khach hang', 'nha hang Dong Phuong'],
    ['gap Dana o benh vien cho ray 9h sang mai', 'gap Dana', 'benh vien cho ray'],
  ]) {
    const r = readSentence(line, nameInput)
    expect([r.title, r.place], line).toEqual([title, place])
    expect(r.attendeeIds, line).toEqual(line.includes('Dana') ? ['dana'] : [])
  }
})

it('preserves whitespace inside a surviving title run', () => {
  const title = 'notes , drafts; keep w/ tags & 9A !!'
  expect(readSentence(title + ' tomorrow 3pm', truthInput).title).toBe(title)
})
