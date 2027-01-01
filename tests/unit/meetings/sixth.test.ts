import { expect, it } from 'vitest'
import { readSentence, readWhen, readPeople } from '../../../src/engine/sentence'
import { isoDate, hhmm } from '../../../src/engine/dates'
import { bare, doorCells, truthInput, nameInput } from './lines'

const input = {
  ...truthInput,
  people: [
    ...truthInput.people,
    ...nameInput.people.filter((person) => !truthInput.people.some((other) => other.id === person.id)),
  ],
}
interface Example {
  rule: number
  text: string
  when: string
  title?: string
  day?: string
  clock?: string
  minutes?: number
  ids?: string[]
  repeats?: boolean
  rest?: string
}
const examples: Example[] = [
  { rule: 8, text: 'the last week of March', when: '2027-03-29..2027-04-04' },
  { rule: 8, text: 'tuần cuối tháng 3', when: '2027-03-29..2027-04-04' },
  {
    rule: 1,
    text: 'reschedule review to February 14 instead of January 20, 2027',
    when: '2027-02-14',
    title: 'reschedule review',
  },
  { rule: 1, text: 'move review to Friday instead of the 20th', when: '2027-01-08', title: 'move review' },
  { rule: 11, text: 'họp t2 4pm', when: '2027-01-11T16:00', title: 'họp', repeats: false },
  { rule: 11, text: 'họp thứ 3 5 người lúc 10h', when: '2027-01-12T10:00', title: 'họp 5 người', repeats: false },
  { rule: 2, text: 'mười hai tháng rưỡi nữa', when: '2028-01-22', day: '2028-01-22' },
  {
    rule: 1,
    text: 'move review from next Monday to next Wednesday 10am',
    when: '2027-01-13T10:00',
    title: 'move review',
  },
  {
    rule: 1,
    text: 'change reminder to February 14 instead of January 20',
    when: '2027-02-14',
    title: 'change reminder',
  },
  { rule: 1, text: 'dời lịch sang 18/1 thay vì 15/1', when: '2027-01-18', title: 'dời lịch' },

  {
    rule: 1,
    text: 'shift the review with Dana from Monday to Friday 11am',
    when: '2027-01-08T11:00',
    title: 'shift the review',
    day: '2027-01-08',
    clock: '11:00',
    minutes: 30,
  },
  {
    rule: 1,
    text: 'change checkup from February 3 to February 9 at 10am',
    when: '2027-02-09T10:00',
    title: 'change checkup',
    day: '2027-02-09',
    clock: '10:00',
  },
  {
    rule: 1,
    text: 'move dinner from 6pm to 8pm tomorrow',
    when: '2027-01-08T20:00',
    title: 'move dinner',
    day: '2027-01-08',
    clock: '20:00',
    minutes: 30,
  },
  {
    rule: 1,
    text: 'move breakfast to 10am instead of 9am tomorrow',
    when: '2027-01-08T10:00',
    title: 'move breakfast',
    day: '2027-01-08',
    clock: '10:00',
  },
  {
    rule: 1,
    text: 'chuyển hẹn với Tuấn từ thứ 2 sang thứ 6 lúc 10h sáng',
    when: '2027-01-08T10:00',
    title: 'chuyển hẹn',
    day: '2027-01-08',
    clock: '10:00',
    ids: ['tuan'],
  },
  {
    rule: 1,
    text: 'đổi lịch khám từ 15/1 qua 22/1 9h sáng',
    when: '2027-01-22T09:00',
    title: 'đổi lịch khám',
    day: '2027-01-22',
    clock: '09:00',
  },
  {
    rule: 1,
    text: 'dời họp từ 1h thành 3h chiều mai',
    when: '2027-01-08T15:00',
    title: 'dời họp',
    day: '2027-01-08',
    clock: '15:00',
    minutes: 30,
  },
  {
    rule: 1,
    text: 'dời cafe sang 10h sáng thay vì 8h sáng mai',
    when: '2027-01-08T10:00',
    title: 'dời cafe',
    day: '2027-01-08',
    clock: '10:00',
  },
  {
    rule: 1,
    text: 'move the sync with Priya from Tuesday to Thursday 2pm',
    when: '2027-01-14T14:00',
    title: 'move the sync',
    day: '2027-01-14',
    clock: '14:00',
  },

  {
    rule: 2,
    text: 'call Dana in three and a half hours',
    when: '2027-01-07T17:38',
    title: 'call Dana',
    clock: '17:38',
    minutes: 30,
  },
  {
    rule: 2,
    text: 'read for two and a half hours tomorrow at 9am',
    when: '2027-01-08T09:00+150',
    title: 'read',
    day: '2027-01-08',
    clock: '09:00',
    minutes: 150,
  },
  { rule: 2, text: 'two and a half months from now', when: '2027-03-22', title: '', day: '2027-03-22' },
  { rule: 2, text: 'in two and a half weeks', when: '2027-01-24', title: '', day: '2027-01-24' },
  {
    rule: 2,
    text: 'sau 3 tiếng rưỡi gọi Dana',
    when: '2027-01-07T17:38',
    title: 'gọi Dana',
    clock: '17:38',
    minutes: 30,
  },
  { rule: 2, text: '1 tiếng rưỡi nữa gọi mẹ', when: '2027-01-07T15:38', title: 'gọi mẹ', clock: '15:38', minutes: 30 },
  { rule: 2, text: 'hai tuần rưỡi nữa', when: '2027-01-24', title: '', day: '2027-01-24' },

  {
    rule: 3,
    text: 'call Dana an hour from now',
    when: '2027-01-07T15:08',
    title: 'call Dana',
    clock: '15:08',
    minutes: 30,
  },
  { rule: 3, text: 'half an hour from now', when: '2027-01-07T14:38', title: '', clock: '14:38', minutes: 30 },
  { rule: 3, text: 'send report 90 minutes from now', when: '2027-01-07T15:38', title: 'send report', clock: '15:38' },
  { rule: 3, text: 'an hour and a half from now', when: '2027-01-07T15:38', title: '', clock: '15:38', minutes: 30 },
  { rule: 3, text: 'trong 45 phút nữa gọi Dana', when: '2027-01-07T14:53', title: 'gọi Dana', clock: '14:53' },
  {
    rule: 3,
    text: 'nhắn Dana trong 2 tiếng nữa',
    when: '2027-01-07T16:08',
    title: 'nhắn Dana',
    clock: '16:08',
    minutes: 30,
  },

  {
    rule: 4,
    text: 'review on the 18th of this month at 9am',
    when: '2027-01-18T09:00',
    day: '2027-01-18',
    clock: '09:00',
  },
  {
    rule: 4,
    text: 'call on the 12th of next month at noon',
    when: '2027-02-12T12:00',
    day: '2027-02-12',
    clock: '12:00',
  },
  {
    rule: 4,
    text: 'họp 10h sáng 18 tháng này',
    when: '2027-01-18T10:00',
    title: 'họp',
    day: '2027-01-18',
    clock: '10:00',
  },
  {
    rule: 4,
    text: 'gặp Dana 12 tháng sau 9h sáng',
    when: '2027-01-07..2028-01-06 morning',
    title: 'gặp Dana',
    day: '2028-01-07',
    clock: '09:00',
  },
  { rule: 4, text: '20 tháng trước', when: '2026-12-20', title: '', day: '2026-12-20' },
  { rule: 4, text: '10 tháng tới', when: '2027-01-07..2027-11-06', title: '', day: '2027-11-07' },
  { rule: 4, text: '3 tháng 2', when: '2027-02-03', day: '2027-02-03' },
  { rule: 4, text: '3 tháng nữa', when: '2027-04-07', day: '2027-04-07' },

  { rule: 5, text: 'which evening next week is free', when: '2027-01-11..2027-01-17 evening' },
  { rule: 5, text: 'what afternoon in February works', when: '2027-02-01..2027-02-28 afternoon' },
  { rule: 5, text: 'tối nào tuần sau rảnh', rest: 'rảnh', when: '2027-01-11..2027-01-17 evening' },
  { rule: 5, text: 'trưa nào tuần này hợp', when: '2027-01-04..2027-01-10 midday' },
  { rule: 5, text: 'sáng nào trong tháng 2 rảnh', rest: 'rảnh', when: '2027-02-01..2027-02-28 morning' },
  { rule: 5, text: 'chiều nào tháng này tốt', when: '2027-01-01..2027-01-31 afternoon' },

  { rule: 6, text: 'from Monday morning to Friday evening', when: '2027-01-11..2027-01-15' },
  { rule: 6, text: 'Tuesday afternoon through Thursday afternoon', when: '2027-01-12..2027-01-14 afternoon' },
  { rule: 6, text: 'tomorrow evening or Saturday morning', when: '2027-01-08..2027-01-09' },
  { rule: 6, text: 'từ sáng thứ 2 tới tối thứ 6', when: '2027-01-11..2027-01-15' },
  { rule: 6, text: 'chiều thứ 3 tới chiều thứ 5', when: '2027-01-12..2027-01-14 afternoon' },
  { rule: 6, text: 'tối mai hay sáng thứ 7', when: '2027-01-08..2027-01-09' },

  { rule: 7, text: 'the 18th or the 19th', when: '2027-01-18..2027-01-19' },
  { rule: 7, text: 'the 23rd or 24th', when: '2027-01-23..2027-01-24' },
  { rule: 7, text: 'this weekend or next', when: '2027-01-09..2027-01-17' },
  { rule: 7, text: 'ngày 18 hay 19', when: '2027-01-18..2027-01-19' },
  { rule: 7, text: 'ngày 23 và 24', when: '2027-01-23..2027-01-24' },
  { rule: 7, text: 'cuối tuần này hay cuối tuần sau', when: '2027-01-09..2027-01-17' },

  { rule: 8, text: 'the first half of March', when: '2027-03-01..2027-03-15' },
  { rule: 8, text: 'the second half of January', when: '2027-01-16..2027-01-31' },
  { rule: 8, text: 'the first half of the year', when: '2027-01-01..2027-06-30' },
  { rule: 8, text: 'the last week of the month', when: '2027-01-25..2027-01-31' },
  { rule: 8, text: 'nửa cuối tháng 2', when: '2027-02-16..2027-02-28' },
  { rule: 8, text: 'nửa đầu năm nay', when: '2027-01-01..2027-06-30' },
  { rule: 8, text: 'nửa cuối năm', when: '2027-07-01..2027-12-31' },
  { rule: 8, text: 'mười ngày đầu tháng 4', when: '2027-04-01..2027-04-10' },
  { rule: 8, text: 'the first ten days of March', when: '2027-03-01..2027-03-10' },

  { rule: 9, text: 'the day after Christmas', when: '2027-12-26', day: '2027-12-26' },
  { rule: 9, text: 'the day before Tet', when: '2027-02-05', day: '2027-02-05' },
  { rule: 9, text: 'the weekend after Tet', when: '2027-02-13..2027-02-14' },
  { rule: 9, text: 'Christmas week', when: '2027-12-20..2027-12-26' },
  { rule: 9, text: 'the Monday after next', when: '2027-01-18', day: '2027-01-18' },
  { rule: 9, text: 'two Fridays from now', when: '2027-01-15', day: '2027-01-15', repeats: false },
  { rule: 9, text: 'hôm trước tết', when: '2027-02-05', day: '2027-02-05' },
  { rule: 9, text: 'cuối tuần sau tết', when: '2027-02-13..2027-02-14' },

  {
    rule: 10,
    text: 'meeting at the end of the day tomorrow with Dana',
    when: '2027-01-08T16:30',
    title: 'meeting',
    day: '2027-01-08',
    clock: '16:30',
  },
  { rule: 10, text: 'review at the start of next week', when: '2027-01-11', title: 'review', day: '2027-01-11' },
  { rule: 10, text: 'by end of week', when: '2027-01-07..2027-01-08' },
  { rule: 10, text: 'by the end of the month', when: '2027-01-07..2027-01-31' },
  {
    rule: 10,
    text: 'gọi Dana cuối ngày mai',
    when: '2027-01-08T16:30',
    title: 'gọi Dana',
    day: '2027-01-08',
    clock: '16:30',
  },
  { rule: 10, text: 'họp đầu tuần sau', when: '2027-01-11..2027-01-12', day: '2027-01-11' },
  { rule: 10, text: 'gặp Dana cuối tháng', when: '2027-01-21..2027-01-31' },

  { rule: 11, text: 'Will and May 3pm', when: '2027-01-07T15:00', ids: ['will', 'may'], clock: '15:00' },
  { rule: 11, text: 'May and Will 3pm', when: '2027-01-07T15:00', ids: ['may', 'will'], clock: '15:00' },
  { rule: 11, text: 'retro w Priya & May 14:00', when: '2027-01-08T14:00', ids: ['priya', 'may'], clock: '14:00' },
  {
    rule: 11,
    text: 'tập gym 6h sáng thứ 2 4 6',
    when: '2027-01-08T06:00',
    day: '2027-01-08',
    clock: '06:00',
    title: 'tập gym',
    repeats: true,
  },
  {
    rule: 11,
    text: 'họp t2 t4 t6 15h',
    when: '2027-01-08T15:00',
    day: '2027-01-08',
    clock: '15:00',
    title: 'họp',
    repeats: true,
  },
  { rule: 11, text: 'make it 4', when: '2027-01-07T16:00', clock: '16:00' },
  { rule: 11, text: 'thôi 4h đi', when: '2027-01-07T16:00', clock: '16:00' },
  { rule: 11, text: 'make it 45 minutes', when: '-+45', minutes: 45 },
  { rule: 11, text: 'make it 2 people', when: '-', title: 'make it 2 people' },
  { rule: 2, text: 'remind Alex in four and a half hours', when: '2027-01-07T18:38', clock: '18:38' },
  { rule: 2, text: 'sau 4 tiếng rưỡi nhắn Minh', when: '2027-01-07T18:38', title: 'nhắn Minh' },
  { rule: 2, text: 'gọi Linh 2 tiếng rưỡi nữa', when: '2027-01-07T16:38', title: 'gọi Linh' },
  { rule: 2, text: 'in one and a half months', when: '2027-02-22', day: '2027-02-22' },
  { rule: 2, text: 'ba tháng rưỡi nữa', when: '2027-04-22', day: '2027-04-22' },
  { rule: 2, text: 'read for three and a half hours Friday at 8am', when: '2027-01-08T08:00+210', minutes: 210 },
  { rule: 3, text: 'email Alex twenty minutes from now', when: '2027-01-07T14:28', title: 'email Alex' },
  { rule: 3, text: 'stretch two hours from now', when: '2027-01-07T16:08', title: 'stretch' },
  { rule: 3, text: 'water plants half an hour from now', when: '2027-01-07T14:38', title: 'water plants' },
  { rule: 3, text: 'trong 10 phút nữa gọi Linh', when: '2027-01-07T14:18', title: 'gọi Linh' },
  { rule: 3, text: 'gửi ảnh trong 3 tiếng nữa', when: '2027-01-07T17:08', title: 'gửi ảnh' },
  { rule: 3, text: 'nhắc Minh trong 25 phút nữa', when: '2027-01-07T14:33', title: 'nhắc Minh' },
  { rule: 4, text: 'demo on the 22nd of this month at 11am', when: '2027-01-22T11:00', title: 'demo' },
  { rule: 4, text: 'book on the 14th of next month', when: '2027-02-14', day: '2027-02-14' },
  { rule: 4, text: 'hẹn Linh 24 tháng này 8h sáng', when: '2027-01-24T08:00', title: 'hẹn Linh' },
  {
    rule: 4,
    text: 'họp 11 tháng tới 3h chiều',
    when: '2027-01-07..2027-12-06 afternoon',
    title: 'họp',
    day: '2027-12-07',
    clock: '15:00',
  },
  { rule: 4, text: 'gặp Minh 19 tháng trước', when: '2026-12-19', title: 'gặp Minh' },
  { rule: 4, text: 'kiểm tra 27 tháng sau', when: '2027-02-27', title: 'kiểm tra' },
  { rule: 5, text: 'which morning in March suits Alex', when: '2027-03-01..2027-03-31 morning' },
  { rule: 5, text: 'which afternoon this weekend is quiet', when: '2027-01-09..2027-01-10 afternoon' },
  { rule: 5, text: 'what evening next month is open', when: '2027-02-01..2027-02-28 evening' },
  { rule: 5, text: 'sáng nào tháng sau gặp Linh', when: '2027-02-01..2027-02-28 morning' },
  { rule: 5, text: 'chiều nào trong tháng 4 tiện', when: '2027-04-01..2027-04-30 afternoon' },
  { rule: 5, text: 'tối nào cuối tuần này trống', when: '2027-01-09..2027-01-10 evening' },
  { rule: 6, text: 'Wednesday morning or Friday evening', when: '2027-01-13..2027-01-15' },
  { rule: 6, text: 'Saturday morning through Sunday morning', when: '2027-01-09..2027-01-10 morning' },
  { rule: 6, text: 'tomorrow afternoon or Monday evening', when: '2027-01-08..2027-01-11' },
  { rule: 6, text: 'từ trưa thứ 4 đến chiều thứ 6', when: '2027-01-13..2027-01-15' },
  { rule: 6, text: 'sáng thứ 7 hay sáng chủ nhật', when: '2027-01-09..2027-01-10 morning' },
  { rule: 6, text: 'chiều mai hoặc tối thứ 2', when: '2027-01-08..2027-01-11' },
  { rule: 7, text: 'the 25th or the 26th', when: '2027-01-25..2027-01-26' },
  { rule: 7, text: 'the 14th and 16th', when: '2027-01-14..2027-01-16' },
  { rule: 7, text: 'the 11th or 13th', when: '2027-01-11..2027-01-13' },
  { rule: 7, text: 'ngày 25 hay 27', when: '2027-01-25..2027-01-27' },
  { rule: 7, text: 'ngày 14 và 16', when: '2027-01-14..2027-01-16' },
  { rule: 7, text: 'ngày 11 hoặc 13', when: '2027-01-11..2027-01-13' },
  { rule: 8, text: 'the second half of April', when: '2027-04-16..2027-04-30' },
  { rule: 8, text: 'the first five days of June', when: '2027-06-01..2027-06-05' },
  { rule: 8, text: 'the last week of February', when: '2027-02-22..2027-02-28' },
  { rule: 8, text: 'nửa đầu tháng 5', when: '2027-05-01..2027-05-15' },
  { rule: 8, text: 'bảy ngày đầu tháng 6', when: '2027-06-01..2027-06-07' },
  { rule: 8, text: 'nửa cuối năm sau', when: '2028-07-01..2028-12-31' },
  { rule: 9, text: 'the day before Halloween', when: '2027-10-30', day: '2027-10-30' },
  { rule: 9, text: 'the day after Thanksgiving', when: '2027-11-26', day: '2027-11-26' },
  { rule: 9, text: 'three Wednesdays from now', when: '2027-01-27', day: '2027-01-27', repeats: false },
  { rule: 9, text: 'hôm sau giáng sinh', when: '2027-12-26', day: '2027-12-26' },
  { rule: 9, text: 'ngày trước noel', when: '2027-12-24', day: '2027-12-24' },
  { rule: 9, text: 'cuối tuần sau noel', when: '2028-01-01..2028-01-02' },
  { rule: 10, text: 'send notes at the end of the day Friday', when: '2027-01-08T16:30', title: 'send notes' },
  { rule: 10, text: 'finish filing by the end of the week', when: '2027-01-07..2027-01-08', day: '2027-01-08' },
  { rule: 10, text: 'planning at the beginning of next week', when: '2027-01-11', title: 'planning' },
  { rule: 10, text: 'họp cuối ngày thứ 6 với Linh', when: '2027-01-08T16:30', title: 'họp' },
  { rule: 10, text: 'gọi Minh cuối ngày mai', when: '2027-01-08T16:30', title: 'gọi Minh' },
  { rule: 10, text: 'xem hồ sơ cuối ngày thứ 2', when: '2027-01-11T16:30', title: 'xem hồ sơ' },
  { rule: 11, text: 'Will and May 5pm', when: '2027-01-07T17:00', ids: ['will', 'may'] },
  { rule: 11, text: 'review w Dana & May 11:30', when: '2027-01-08T11:30', ids: ['dana', 'may'] },
  { rule: 11, text: 'change it to 5', when: '2027-01-07T17:00', title: '' },
  { rule: 11, text: 'what about 6 instead', when: '2027-01-07T18:00', title: '' },
  { rule: 11, text: 'đổi thành 5', when: '2027-01-07T17:00', title: '' },
  { rule: 11, text: 'thôi 3h đi', when: '2027-01-07T15:00', title: '' },
  { rule: 11, text: 'tập 7h sáng thứ 3 5 7', when: '2027-01-09T07:00', repeats: true, title: 'tập' },
  { rule: 11, text: 'gặp nhóm 9h thứ 2, 4, 6', when: '2027-01-08T09:00', repeats: true, title: 'gặp nhóm' },
]

it.each(examples)('round six rule $rule: $text', (example) => {
  for (const text of new Set([example.text, bare(example.text), bare(example.text).toLowerCase()])) {
    expect(doorCells(text, input)[0], text).toBe(example.when)
    const meeting = readSentence(text, input)
    if (example.title !== undefined)
      expect(bare(meeting.title).toLowerCase(), text).toBe(bare(example.title).toLowerCase())
    if (example.day) expect(isoDate(meeting.start), text).toBe(example.day)
    if (example.clock) expect(hhmm(meeting.start), text).toBe(example.clock)
    if (example.minutes) expect(meeting.minutes, text).toBe(example.minutes)
    if (example.ids) {
      expect(meeting.attendeeIds, text).toEqual(example.ids)
      expect(readPeople(text, input).ids, text).toEqual(example.ids)
    }
    if (example.repeats !== undefined) expect(meeting.repeats, text).toBe(example.repeats)
    const query = readWhen(text, input)
    if (example.rest !== undefined) expect(bare(query.rest).toLowerCase(), text).toBe(bare(example.rest).toLowerCase())
    if ([6, 7, 8, 9].includes(example.rule)) expect(query.rest, text).toBe('')
    if (example.rule === 1) expect(meeting.said.minutes, text).toBe(false)
    if (query.from !== query.to) expect(query.start, text).toBeNull()
  }
})

it('keeps unrelated spans and established meal and name meanings', () => {
  expect(readWhen('from Monday to Friday', input)).toMatchObject({ from: '2027-01-11', to: '2027-01-15' })
  expect(readSentence('ăn cơm với ma', input).attendeeIds).toEqual([])
  expect(hhmm(readSentence('late lunch tomorrow', input).start)).toBe('11:30')
  expect(hhmm(readSentence('early dinner tomorrow', input).start)).toBe('18:00')
})

it('places an end-of-day meeting in the last free work slot', () => {
  const busy = [{ start: new Date(2027, 0, 8, 16), end: new Date(2027, 0, 8, 16, 45) }]
  for (const text of ['review at the end of the day tomorrow', 'họp cuối ngày mai', 'hop cuoi ngay mai']) {
    const actual = readSentence(text, { ...input, busy })
    expect([isoDate(actual.start), hhmm(actual.start), actual.minutes, actual.place]).toEqual([
      '2027-01-08',
      '15:30',
      30,
      '',
    ])
    expect(hhmm(readWhen(text, { ...input, busy }).start!)).toBe('15:30')
  }
})


interface ReviewExample extends Omit<Example, 'rule'> {
  point: number
  timeSaid?: boolean
}
const reviewExamples: ReviewExample[] = [
  {
    point: 1,
    text: 'tối CN 6:30pm ăn tối nhà ngoại',
    when: '2027-01-10T18:30',
    title: 'ăn tối nhà ngoại',
    repeats: false,
  },
  { point: 1, text: 'họp thứ 2 3:30pm', when: '2027-01-11T15:30', title: 'họp', repeats: false },
  { point: 1, text: 'thứ 7 7.30 tối ăn cưới', when: '2027-01-09T19:30', title: 'ăn cưới', repeats: false },
  { point: 1, text: 't2 5.30pm đón con', when: '2027-01-11T17:30', title: 'đón con', repeats: false },
  { point: 1, text: 'thứ 3 7-8h tối học đàn', when: '2027-01-12T19:00+60', minutes: 60, repeats: false },
  { point: 1, text: 'thứ 5 2-3pm họp', when: '2027-01-14T14:00+60', minutes: 60, repeats: false },
  { point: 1, text: 'CN 6:30pm được không', when: '2027-01-10T18:30', repeats: false },
  { point: 1, text: 'thứ 7 6/2 đi chùa', when: '2027-02-06', title: 'đi chùa', repeats: false },
  { point: 1, text: 'CN 7/2 tổng vệ sinh', when: '2027-02-07', title: 'tổng vệ sinh', repeats: false },
  { point: 1, text: 'thứ 2 4 6 tuần sau thế nào', when: '2027-01-11..2027-01-15', timeSaid: false },
  { point: 1, text: 'thứ 2, 4, 6 tuần sau', when: '2027-01-11..2027-01-15', timeSaid: false },
  { point: 1, text: 't2 t4 t6 tuần sau', when: '2027-01-11..2027-01-15', timeSaid: false },
  { point: 1, text: 'thứ 4 4:45pm gọi Linh', when: '2027-01-13T16:45', title: 'gọi Linh', repeats: false },
  { point: 1, text: 'thứ 6 6.15 tối mua đồ', when: '2027-01-08T18:15', title: 'mua đồ', repeats: false },
  { point: 1, text: 't3 6-7pm tập', when: '2027-01-12T18:00+60', title: 'tập', repeats: false },
  { point: 1, text: 'thứ 2, 4 tuần sau gặp nhóm', when: '2027-01-11..2027-01-13', timeSaid: false },
  { point: 2, text: '6 tháng tới công việc ra sao', when: '2027-01-07..2027-07-06', day: '2027-07-07' },
  { point: 2, text: '3 tháng tới', when: '2027-01-07..2027-04-06', day: '2027-04-07' },
  {
    point: 2,
    text: 'tái khám 6 tháng sau',
    when: '2027-01-07..2027-07-06',
    day: '2027-07-07',
    title: 'tái khám',
  },
  { point: 2, text: '2 tháng trước', when: '2026-11-07', day: '2026-11-07' },
  { point: 2, text: 'họp 9h sáng 20 tháng sau', when: '2027-02-20T09:00', title: 'họp' },
  { point: 2, text: '15 tháng này', when: '2027-01-15' },
  { point: 2, text: 'mùng 3 tháng sau', when: '2027-02-03' },
  { point: 2, text: 'ngày 3 tháng sau', when: '2027-02-03' },
  { point: 2, text: '4 tháng tới học hành ra sao', when: '2027-01-07..2027-05-06', day: '2027-05-07' },
  { point: 2, text: 'tái khám 8 tháng sau', when: '2027-01-07..2027-09-06', day: '2027-09-07' },
  { point: 2, text: '5 tháng trước', when: '2026-08-07', day: '2026-08-07' },
  { point: 2, text: 'hẹn ngày 8 tháng tới', when: '2027-02-08', day: '2027-02-08' },
  { point: 3, text: 'trong 3 ngày tới', when: '2027-01-07..2027-01-09', rest: '' },
  { point: 3, text: 'trong 30 ngày tới', when: '2027-01-07..2027-02-05', rest: '' },
  { point: 3, text: 'trong nửa tháng tới', when: '2027-01-07..2027-01-21', rest: '' },
  { point: 3, text: 'gọi mẹ trong 30 phút nữa', when: '2027-01-07T14:38', title: 'gọi mẹ' },
  {
    point: 3,
    text: 'họp với Tuấn trong 2 tiếng chiều mai',
    when: '2027-01-08+120 afternoon',
    day: '2027-01-08',
    minutes: 120,
    title: 'họp',
    timeSaid: false,
  },
  {
    point: 3,
    text: 'tập gym trong 1 tiếng lúc 6h sáng mai',
    when: '2027-01-08T06:00+60',
    title: 'tập gym',
    minutes: 60,
  },
  { point: 3, text: 'học trong 45 phút tối nay 8h', when: '2027-01-07T20:00+45', title: 'học', minutes: 45 },
  { point: 3, text: 'gọi mẹ trong 30 phút', when: '-+30', title: 'gọi mẹ', minutes: 30, timeSaid: false },
  { point: 3, text: 'trong 5 ngày sau', when: '2027-01-07..2027-01-11', rest: '' },
  { point: 3, text: 'trong 2 tuần tới', when: '2027-01-07..2027-01-20', rest: '' },
  {
    point: 3,
    text: 'đọc trong 90 phút sáng mai',
    when: '2027-01-08+90 morning',
    minutes: 90,
    title: 'đọc',
    timeSaid: false,
  },
  { point: 3, text: 'nhắn Linh trong 15 phút nữa', when: '2027-01-07T14:23', title: 'nhắn Linh' },
  { point: 4, text: 'thứ 2 hay thứ 3 ra mắt tốt hơn', when: '2027-01-11..2027-01-12', repeats: false },
  { point: 4, text: 'Monday or Tuesday for the launch', when: '2027-01-11..2027-01-12', repeats: false },
  { point: 4, text: 'Wednesday or Friday for filming', when: '2027-01-13..2027-01-15', repeats: false },
  { point: 4, text: 'Saturday or Sunday for a picnic', when: '2027-01-09..2027-01-10', repeats: false },
  { point: 4, text: 'thứ 4 hay thứ 6 chụp ảnh', when: '2027-01-13..2027-01-15', repeats: false },
  { point: 4, text: 'thứ 7 hoặc chủ nhật đi chơi', when: '2027-01-09..2027-01-10', repeats: false },
  { point: 5, text: 'move our call from 3 to 4 tomorrow', when: '2027-01-08T16:00', title: 'move our call' },
  {
    point: 5,
    text: 'move dinner with Mom from 6 to 7 tomorrow',
    when: '2027-01-08T19:00',
    title: 'move dinner',
  },
  {
    point: 5,
    text: 'change dinner from 7 to 8 on Saturday',
    when: '2027-01-09T20:00',
    title: 'change dinner',
  },
  { point: 5, text: 'push gym from 5 to 6 tonight', when: '2027-01-07T18:00', title: 'push gym' },
  {
    point: 5,
    text: 'reschedule call with Alex to 4 instead of 3 on Monday',
    when: '2027-01-11T16:00',
    title: 'reschedule call',
  },
  {
    point: 5,
    text: 'move dentist to Friday at 2 instead of Thursday',
    when: '2027-01-08T14:00',
    title: 'move dentist',
  },
  {
    point: 5,
    text: 'switch dentist to the 20th at 2pm instead of the 19th',
    when: '2027-01-20T14:00',
    title: 'switch dentist',
  },
  {
    point: 5,
    text: 'switch my dentist to January 20 at 2 instead of the 19th',
    when: '2027-01-20T14:00',
    title: 'switch my dentist',
  },
  { point: 5, text: 'move review from 2 to 5 tomorrow', when: '2027-01-08T17:00', title: 'move review' },
  { point: 5, text: 'shift dinner from 6 to 8 Friday', when: '2027-01-08T20:00', title: 'shift dinner' },
  { point: 5, text: 'dời họp từ 2 sang 4 mai', when: '2027-01-08T16:00', title: 'dời họp' },
  { point: 5, text: 'đổi hẹn từ 3 qua 5 ngày mai', when: '2027-01-08T17:00', title: 'đổi hẹn' },
  { point: 6, text: 'chuyển buổi học sang 8h tối thứ 6', when: '2027-01-08T20:00', title: 'chuyển buổi học' },
  { point: 6, text: 'dời học từ 7h sang 8h tối mai', when: '2027-01-08T20:00', title: 'dời học' },
  {
    point: 6,
    text: 'dời buổi học từ 7h tối thứ 4 sang 8h tối thứ 6',
    when: '2027-01-08T20:00',
    title: 'dời buổi học',
  },
  { point: 6, text: 'học 8h tối thứ 6', when: '2027-01-08T20:00', title: 'học' },
  { point: 6, text: 'dời tập từ 6h sang 7h tối mai', when: '2027-01-08T19:00', title: 'dời tập' },
  { point: 6, text: 'chuyển học sang 9h tối thứ 7', when: '2027-01-09T21:00', title: 'chuyển học' },
  {
    point: 6,
    text: 'move class from 7am to 8 in the evening Friday',
    when: '2027-01-08T20:00',
    title: 'move class',
  },
  {
    point: 6,
    text: 'shift class to 9 in the evening tomorrow',
    when: '2027-01-08T21:00',
    title: 'shift class',
  },
  {
    point: 7,
    text: 'dời lịch khám từ sáng thứ 2 sang chiều thứ 4 3h',
    when: '2027-01-13T15:00',
    title: 'dời lịch khám',
  },
  { point: 7, text: 'dời họp từ chiều thứ 3 sang sáng thứ 6 9h', when: '2027-01-08T09:00', title: 'dời họp' },
  {
    point: 7,
    text: 'chuyển lịch từ tối thứ 4 qua chiều thứ 7 4h',
    when: '2027-01-09T16:00',
    title: 'chuyển lịch',
  },
  {
    point: 7,
    text: 'move review from Monday morning to Friday afternoon 3pm',
    when: '2027-01-08T15:00',
    title: 'move review',
  },
  {
    point: 7,
    text: 'reschedule class from Saturday evening to Sunday morning 10am',
    when: '2027-01-10T10:00',
    title: 'reschedule class',
  },
  {
    point: 8,
    text: 'change money from 9am to 10am tomorrow',
    when: '2027-01-08T09:00+60',
    title: 'change money',
    minutes: 60,
  },
  {
    point: 8,
    text: 'move house from 8am to 10am Saturday',
    when: '2027-01-09T08:00+120',
    title: 'move house',
    minutes: 120,
  },
  {
    point: 8,
    text: 'đổi tiền từ 9h đến 10h sáng mai',
    when: '2027-01-08T09:00+60',
    title: 'đổi tiền',
    minutes: 60,
  },
  {
    point: 8,
    text: 'chuyển tiền từ 10h đến 11h sáng mai',
    when: '2027-01-08T10:00+60',
    title: 'chuyển tiền',
    minutes: 60,
  },
  {
    point: 8,
    text: 'chuyển khoản từ 2h đến 3h chiều mai',
    when: '2027-01-08T14:00+60',
    title: 'chuyển khoản',
    minutes: 60,
  },
  {
    point: 8,
    text: 'chuyển nhà từ 8h đến 10h sáng thứ 7',
    when: '2027-01-09T08:00+120',
    title: 'chuyển nhà',
    minutes: 120,
  },
  {
    point: 8,
    text: 'đổi xe từ 3h đến 4h chiều thứ 6',
    when: '2027-01-08T15:00+60',
    title: 'đổi xe',
    minutes: 60,
  },
  ...[
    'is the 15th ok',
    'is the 15th a good day to sign',
    'is the 15th any good',
    'would the 15th work',
    'does the 15th suit',
    'is the 15th free',
    'how is the 15th for travel',
    'the 15th then',
    'what about the 15th then',
    'the 15th instead',
  ].map((text) => ({ point: 9, text, when: '2027-01-15' })),
  ...['is the 3rd time lucky', 'is the 5th floor quiet', 'my 30th birthday'].map((text) => ({
    point: 9,
    text,
    when: '-',
  })),
  {
    point: 9,
    text: 'meeting at the 5th avenue office monday 10',
    when: '2027-01-11T10:00',
    title: 'meeting at the 5th avenue office',
  },
  { point: 9, text: 'would the 22nd suit Dana', when: '2027-01-22' },
  { point: 9, text: 'is the 28th available', when: '2027-01-28' },
  { point: 9, text: 'ngày 18 được không', when: '2027-01-18' },
  { point: 9, text: 'ngày 24 có rảnh không', when: '2027-01-24' },
  { point: 10, text: 'Mon–Fri', when: '2027-01-11..2027-01-15' },
  { point: 10, text: 'Jan 12–14', when: '2027-01-12..2027-01-14' },
  { point: 10, text: '3–4pm', when: '2027-01-07T15:00+60' },
  { point: 10, text: 'Tue—Thu', when: '2027-01-12..2027-01-14' },
  { point: 10, text: 'Feb 8—10', when: '2027-02-08..2027-02-10' },
  { point: 10, text: 'họp 2–3h chiều mai', when: '2027-01-08T14:00+60' },
  { point: 10, text: 'từ thứ 2—thứ 6', when: '2027-01-11..2027-01-15' },
  { point: 11, text: 'the 20th, 21st or 22nd', when: '2027-01-20..2027-01-22', rest: '' },
  { point: 11, text: 'ngày 20 hoặc 21 hoặc 22', when: '2027-01-20..2027-01-22', rest: '' },
  { point: 11, text: 'the 17th, 18th or 19th', when: '2027-01-17..2027-01-19', rest: '' },
  { point: 11, text: 'the 25th, 26th and 28th', when: '2027-01-25..2027-01-28', rest: '' },
  { point: 11, text: 'ngày 17 hay 18 hay 19', when: '2027-01-17..2027-01-19', rest: '' },
  { point: 11, text: 'ngày 25, 26 hoặc 28', when: '2027-01-25..2027-01-28', rest: '' },
  { point: 12, text: 'the week after Tet', when: '2027-02-08..2027-02-14' },
  { point: 12, text: 'tuần sau tết', when: '2027-02-08..2027-02-14' },
  { point: 12, text: 'the week after Christmas', when: '2027-12-27..2028-01-02' },
  { point: 12, text: 'hôm sau rằm', when: '2027-01-23' },
  { point: 12, text: 'the last ten days of January', when: '2027-01-22..2027-01-31' },
  { point: 12, text: 'at the start of next month', when: '2027-02-01..2027-02-10' },
  { point: 12, text: 'đầu tháng sau', when: '2027-02-01..2027-02-10' },
  { point: 12, text: 'the end of the year', when: '2027-10-01..2027-12-31' },
  { point: 12, text: 'late this year', when: '2027-10-01..2027-12-31' },
  { point: 12, text: 'cuối năm nay', when: '2027-10-01..2027-12-31' },
  { point: 12, text: 'early next year', when: '2028-01-01..2028-03-31' },
  { point: 12, text: 'đầu năm sau', when: '2028-01-01..2028-03-31' },
  { point: 12, text: 'the week after Halloween', when: '2027-11-01..2027-11-07' },
  { point: 12, text: 'the last five days of April', when: '2027-04-26..2027-04-30' },
  { point: 12, text: 'bảy ngày cuối tháng 2', when: '2027-02-22..2027-02-28' },
  { point: 12, text: 'đầu năm tới', when: '2028-01-01..2028-03-31' },
  { point: 13, text: 'yoga Tue/Thu 7pm', when: '2027-01-07T19:00', title: 'yoga', repeats: true },
  { point: 13, text: 'gym Mon/Wed/Fri 6am', when: '2027-01-08T06:00', title: 'gym', repeats: true },
  { point: 13, text: 'yoga t3/t5 7h tối', when: '2027-01-07T19:00', title: 'yoga', repeats: true },
  { point: 13, text: 'run Tue/Thu/Sat 8am', when: '2027-01-09T08:00', title: 'run', repeats: true },
  { point: 13, text: 'swim Mon/Fri 5pm', when: '2027-01-08T17:00', title: 'swim', repeats: true },
  { point: 13, text: 'tập t2/t4/t6 9h', when: '2027-01-08T09:00', title: 'tập', repeats: true },
  { point: 13, text: 'học t3/t7 7h tối', when: '2027-01-09T19:00', title: 'học', repeats: true },
  { point: 14, text: 'the last 10 days', when: '2026-12-29..2027-01-07' },
  { point: 14, text: '10 ngày qua', when: '2026-12-29..2027-01-07' },
  { point: 14, text: 'in the past two weeks', when: '2026-12-25..2027-01-07' },
  { point: 14, text: '2 tuần qua', when: '2026-12-25..2027-01-07' },
  { point: 14, text: 'over the last 3 months', when: '2026-10-08..2027-01-07' },
  { point: 14, text: '3 tháng qua', when: '2026-10-08..2027-01-07' },
  { point: 14, text: '3 tháng vừa rồi', when: '2026-10-08..2027-01-07' },
  { point: 14, text: 'the past few days', when: '2027-01-05..2027-01-07' },
  { point: 14, text: 'mấy ngày qua', when: '2027-01-05..2027-01-07' },
  { point: 14, text: 'mấy tháng qua', when: '2026-10-08..2027-01-07' },
  { point: 14, text: 'within 10 days', when: '2027-01-07..2027-01-16' },
  { point: 14, text: 'within the next month', when: '2027-01-07..2027-02-06' },
  { point: 14, text: 'trong vòng 2 tuần', when: '2027-01-07..2027-01-20' },
  { point: 14, text: 'the past month', when: '2026-12-01..2026-12-31' },
  { point: 14, text: 'tháng qua', when: '2026-12-01..2026-12-31' },
  { point: 14, text: 'the last five days', when: '2027-01-03..2027-01-07' },
  { point: 14, text: 'over the past four weeks', when: '2026-12-11..2027-01-07' },
  { point: 14, text: '5 ngày qua', when: '2027-01-03..2027-01-07' },
  { point: 14, text: 'trong vòng 3 tuần', when: '2027-01-07..2027-01-27' },
]
it.each(reviewExamples)('review point $point: $text', (example) => {
  for (const text of new Set([example.text, bare(example.text), bare(example.text).toLowerCase()])) {
    expect(doorCells(text, input)[0], text).toBe(example.when)
    const actual = readSentence(text, input),
      query = readWhen(text, input)
    if (example.title !== undefined)
      expect(bare(actual.title).toLowerCase(), text).toBe(bare(example.title).toLowerCase())
    if (example.day) expect(isoDate(actual.start), text).toBe(example.day)
    if (example.clock) expect(hhmm(actual.start), text).toBe(example.clock)
    if (example.minutes) expect(actual.minutes, text).toBe(example.minutes)
    if (example.repeats !== undefined) {
      expect(actual.repeats, text).toBe(example.repeats)
      expect(query.repeats, text).toBe(example.repeats)
    }
    if (example.rest !== undefined) expect(query.rest, text).toBe(example.rest)
    if (example.timeSaid !== undefined) expect(actual.said.time, text).toBe(example.timeSaid)
  }
})
