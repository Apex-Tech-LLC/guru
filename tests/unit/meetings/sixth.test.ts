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
    when: '2027-02-12T09:00',
    title: 'gặp Dana',
    day: '2027-02-12',
    clock: '09:00',
  },
  { rule: 4, text: '20 tháng trước', when: '2026-12-20', title: '', day: '2026-12-20' },
  { rule: 4, text: '10 tháng tới', when: '2027-02-10', title: '', day: '2027-02-10' },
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
  { rule: 4, text: 'họp 11 tháng tới 3h chiều', when: '2027-02-11T15:00', title: 'họp' },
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
