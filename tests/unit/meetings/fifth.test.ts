import { expect, it } from 'vitest'
import { readSentence, readWhen, readPeople, type When } from '../../../src/engine/sentence'
import { hhmm, isoDate } from '../../../src/engine/dates'
import { bare, nameInput, truthInput } from './lines'

const people = [
  ...truthInput.people,
  ...nameInput.people.filter((person) => !truthInput.people.some((existing) => existing.id === person.id)),
]
const input = { ...truthInput, people }
interface Example {
  text: string
  day: string | null
  to?: string
  part?: When['part']
  clock?: string
  at?: string
  minutes?: number
  title?: string
  rest?: string
  place?: string
  ids?: string[]
  meetingDay?: string
  back?: boolean
  queryOnly?: boolean
}
const rules: [string, Example[]][] = [
  [
    'counts from the named anchor',
    [
      { text: 'a week from Tuesday', day: '2027-01-19', title: '', rest: '' },
      { text: 'two weeks from Friday', day: '2027-01-22', title: '', rest: '' },
      { text: 'dentist two weeks from today at 3', day: '2027-01-21', clock: '15:00', title: 'dentist' },
      { text: '3 days from tomorrow', day: '2027-01-11', title: '', rest: '' },
      { text: 'khám răng hai tuần kể từ hôm nay lúc 15h', day: '2027-01-21', clock: '15:00', title: 'khám răng' },
      { text: 'ba ngày tính từ ngày mai', day: '2027-01-11', title: '', rest: '' },
      { text: 'week of January 18', day: '2027-01-18', to: '2027-01-24', queryOnly: true },
      { text: 'two days from January 30', day: '2027-02-01', title: '' },
      { text: 'one month from January 31', day: '2027-02-28', title: '' },
      { text: 'một tháng kể từ ngày 31/1', day: '2027-02-28', title: '' },
      { text: 'checkup three weeks from Monday at 11am', day: '2027-02-01', clock: '11:00', title: 'checkup' },
      { text: 'send quote 4 days from today at noon', day: '2027-01-11', clock: '12:00', title: 'send quote' },
      { text: 'one month from February 28', day: '2027-03-28', title: '' },
      { text: 'gọi Dana bốn ngày kể từ hôm nay lúc 9h sáng', day: '2027-01-11', clock: '09:00', title: 'gọi Dana' },
      { text: 'tập hai tuần tính từ thứ 3 lúc 18h', day: '2027-01-26', clock: '18:00', title: 'tập' },
      { text: 'hai ngày kể từ ngày 20/1', day: '2027-01-22', title: '' },
    ],
  ],
  [
    'current weekdays look ahead unless the question looks back',
    [
      { text: 'how is this Monday', day: '2027-01-11', queryOnly: true },
      { text: 'my Wednesday', day: '2027-01-13', queryOnly: true },
      { text: 'this Thursday', day: '2027-01-07', title: '' },
      { text: 'thứ 2 này', day: '2027-01-11', title: '' },
      { text: 'chiều thứ 4 này', day: '2027-01-13', part: 'afternoon', at: '13:00', title: '' },
      { text: 'thứ 5 này', day: '2027-01-07', title: '' },
      { text: 'this Monday', day: '2027-01-04', back: true, queryOnly: true },
      { text: 'this Friday', day: '2027-01-01', back: true, queryOnly: true },
      { text: 'thứ 4 này', day: '2027-01-06', back: true, queryOnly: true },
      { text: 'is my Tuesday a good day', day: '2027-01-12', queryOnly: true },
      { text: 'this Sunday at 10am', day: '2027-01-10', clock: '10:00', title: '' },
      { text: 'call this Saturday at 11am', day: '2027-01-09', clock: '11:00', title: 'call' },
      { text: 'sáng thứ 3 này', day: '2027-01-12', part: 'morning', at: '09:00', title: '' },
      { text: 'họp thứ 7 này lúc 15h', day: '2027-01-09', clock: '15:00', title: 'họp' },
      { text: 'thứ 3 này có rảnh không', day: '2027-01-12', queryOnly: true },
    ],
  ],
  [
    'joins two calendar endpoints without stealing a lone suffix',
    [
      { text: 'from Monday to Thursday', day: '2027-01-11', to: '2027-01-14', queryOnly: true, rest: '' },
      { text: 'March through May', day: '2027-03-01', to: '2027-05-31', queryOnly: true },
      { text: 'từ thứ 2 tới thứ 5', day: '2027-01-11', to: '2027-01-14', queryOnly: true, rest: '' },
      { text: 'tu thu hai toi thu nam', day: '2027-01-11', to: '2027-01-14', queryOnly: true, rest: '' },
      { text: 'thu 2 toi thu 6', day: '2027-01-11', to: '2027-01-15', queryOnly: true },
      { text: '15/1 tới 20/1', day: '2027-01-15', to: '2027-01-20', queryOnly: true },
      { text: 'tháng 3 tới tháng 5', day: '2027-03-01', to: '2027-05-31', queryOnly: true },
      { text: 'thứ 2 tới', day: '2027-01-11', title: '' },
      { text: 'Tuesday through Saturday', day: '2027-01-12', to: '2027-01-16', queryOnly: true },
      { text: 'between January 18 and January 22', day: '2027-01-18', to: '2027-01-22', queryOnly: true },
      { text: 'từ thứ 3 tới chủ nhật', day: '2027-01-12', to: '2027-01-17', queryOnly: true },
      { text: '20/2 tới 23/2', day: '2027-02-20', to: '2027-02-23', queryOnly: true },
      { text: 'từ tháng 6 tới tháng 8', day: '2027-06-01', to: '2027-08-31', queryOnly: true },
      { text: 'ngày mai tới thứ 7', day: '2027-01-08', to: '2027-01-09', queryOnly: true },
    ],
  ],
  [
    'keeps wide day parts and schedules inside their qualified frames',
    [
      {
        text: 'coffee with Dana late afternoon tomorrow',
        day: '2027-01-08',
        part: 'afternoon',
        at: '16:00',
        title: 'coffee',
      },
      {
        text: 'gym in the early morning',
        day: '2027-01-07',
        part: 'morning',
        meetingDay: '2027-01-08',
        at: '07:00',
        place: '',
        title: 'gym',
      },
      { text: 'read mid-morning tomorrow', day: '2027-01-08', part: 'morning', at: '09:00', title: 'read' },
      { text: 'walk late Friday night', day: '2027-01-08', part: 'evening', at: '21:00', title: 'walk' },
      { text: 'họp với Dana chiều muộn mai', day: '2027-01-08', part: 'afternoon', at: '16:00', title: 'họp' },
      { text: 'tập đầu giờ sáng mai', day: '2027-01-08', part: 'morning', at: '07:00', title: 'tập' },
      { text: 'đọc giữa buổi sáng mai', day: '2027-01-08', part: 'morning', at: '09:00', title: 'đọc' },
      { text: 'họp đầu buổi chiều mai', day: '2027-01-08', part: 'afternoon', at: '13:00', title: 'họp' },
      { text: 'đi bộ tối khuya mai', day: '2027-01-08', part: 'evening', at: '21:00', title: 'đi bộ' },
      { text: 'call early afternoon tomorrow', day: '2027-01-08', part: 'afternoon', at: '12:00', title: 'call' },
      { text: 'call late morning tomorrow', day: '2027-01-08', part: 'morning', at: '10:00', title: 'call' },
      { text: 'call early evening tomorrow', day: '2027-01-08', part: 'evening', at: '17:00', title: 'call' },
      { text: 'read late tonight', day: '2027-01-07', part: 'evening', at: '21:00', title: 'read' },
      {
        text: 'write notes early morning on Saturday',
        day: '2027-01-09',
        part: 'morning',
        at: '07:00',
        title: 'write notes',
      },
      {
        text: 'call Dana mid-afternoon on Monday',
        day: '2027-01-11',
        part: 'afternoon',
        at: '14:00',
        title: 'call Dana',
      },
      { text: 'đọc sách cuối buổi sáng thứ 7', day: '2027-01-09', part: 'morning', at: '10:00', title: 'đọc sách' },
      { text: 'xem báo sáng sớm ngày mai', day: '2027-01-08', part: 'morning', at: '07:00', title: 'xem báo' },
      { text: 'call Friday late evening', day: '2027-01-08', part: 'evening', at: '21:00', title: 'call' },
      { text: 'hẹn Dana cuối giờ chiều thứ 2', day: '2027-01-11', part: 'afternoon', at: '16:00', title: 'hẹn Dana' },
    ],
  ],
  [
    'keeps a question part alongside a larger span',
    [
      {
        text: 'which afternoon next week',
        day: '2027-01-11',
        to: '2027-01-17',
        part: 'afternoon',
        queryOnly: true,
        rest: 'which',
      },
      {
        text: 'what morning this week is good for a talk',
        day: '2027-01-04',
        to: '2027-01-10',
        part: 'morning',
        queryOnly: true,
      },
      { text: 'mornings next week', day: '2027-01-11', to: '2027-01-17', part: 'morning', queryOnly: true, rest: '' },
      { text: 'evenings this week', day: '2027-01-04', to: '2027-01-10', part: 'evening', queryOnly: true },
      {
        text: 'buổi chiều nào tuần sau tốt nhất',
        day: '2027-01-11',
        to: '2027-01-17',
        part: 'afternoon',
        queryOnly: true,
      },
      { text: 'buổi sáng nào tháng sau rảnh', day: '2027-02-01', to: '2027-02-28', part: 'morning', queryOnly: true },
      {
        text: 'afternoons are best for me next month',
        day: '2027-02-01',
        to: '2027-02-28',
        part: 'afternoon',
        queryOnly: true,
      },
      {
        text: 'which evenings can I use in March',
        day: '2027-03-01',
        to: '2027-03-31',
        part: 'evening',
        queryOnly: true,
      },
      {
        text: 'find a morning for me over next week',
        day: '2027-01-11',
        to: '2027-01-17',
        part: 'morning',
        queryOnly: true,
      },
      { text: 'tuần sau buổi sáng nào rảnh', day: '2027-01-11', to: '2027-01-17', part: 'morning', queryOnly: true },
      {
        text: 'tháng 4 có buổi chiều nào đẹp',
        day: '2027-04-01',
        to: '2027-04-30',
        part: 'afternoon',
        queryOnly: true,
      },
      { text: 'cuối tuần này sáng nào hợp', day: '2027-01-09', to: '2027-01-10', part: 'morning', queryOnly: true },
    ],
  ],
  [
    'seasons are question spans and never places',
    [
      { text: 'in the summer', day: '2027-06-01', to: '2027-08-31', queryOnly: true, rest: '' },
      { text: 'in the fall', day: '2027-09-01', to: '2027-11-30', queryOnly: true, rest: '' },
      { text: 'over the winter', day: '2026-12-01', to: '2027-02-28', queryOnly: true, rest: '' },
      {
        text: 'trip to the coast in the summer',
        day: '2027-06-01',
        to: '2027-08-31',
        title: 'trip to the coast in the summer',
        place: '',
      },
      { text: 'đi biển vào mùa hè', day: '2027-06-01', to: '2027-08-31', title: 'đi biển vào mùa hè', place: '' },
      {
        text: 'gia hạn hộ chiếu vào mùa thu',
        day: '2027-09-01',
        to: '2027-11-30',
        title: 'gia hạn hộ chiếu vào mùa thu',
        place: '',
      },
      {
        text: 'plan holidays during the summer',
        day: '2027-06-01',
        to: '2027-08-31',
        title: 'plan holidays during the summer',
        place: '',
      },
      {
        text: 'renew documents over the fall',
        day: '2027-09-01',
        to: '2027-11-30',
        title: 'renew documents over the fall',
        place: '',
      },
      { text: 'how is the autumn', day: '2027-09-01', to: '2027-11-30', queryOnly: true },
      {
        text: 'lên lịch chơi trong mùa hè',
        day: '2027-06-01',
        to: '2027-08-31',
        title: 'lên lịch chơi trong mùa hè',
        place: '',
      },
      { text: 'du lịch vào mùa đông', day: '2026-12-01', to: '2027-02-28', title: 'du lịch vào mùa đông', place: '' },
      { text: 'đi cắm trại mùa xuân', day: '2027-03-01', to: '2027-05-31', title: 'đi cắm trại mùa xuân', place: '' },
    ],
  ],
  [
    'counts half calendar units',
    [
      { text: 'half a year from now', day: '2027-07-07', title: '', rest: '' },
      { text: 'in half a month', day: '2027-01-22', title: '', rest: '' },
      { text: 'in a month and a half', day: '2027-02-22', title: '', rest: '' },
      { text: 'in a year and a half', day: '2028-07-07', title: '', rest: '' },
      { text: 'nửa năm nữa', day: '2027-07-07', title: '', rest: '' },
      { text: 'nửa tháng nữa', day: '2027-01-22', title: '', rest: '' },
      { text: 'một tháng rưỡi nữa', day: '2027-02-22', title: '', rest: '' },
      { text: 'một năm rưỡi nữa', day: '2028-07-07', title: '', rest: '' },
      { text: 'in half an unknown unit', day: null, title: 'in half an unknown unit' },
      { text: 'review in half a year', day: '2027-07-07', title: 'review' },
      { text: 'half a month from now', day: '2027-01-22', title: '' },
      { text: 'book leave in two months and a half', day: '2027-03-22', title: 'book leave' },
      { text: 'họp sau nửa tháng', day: '2027-01-22', title: 'họp' },
      { text: 'ba tháng rưỡi nữa', day: '2027-04-22', title: '' },
      { text: 'một năm rưỡi kể từ hôm nay', day: '2028-07-07', title: '' },
    ],
  ],
  [
    'distinguishes sau a counted unit from after a clock hour',
    [
      { text: 'call Dana in 30 minutes', day: '2027-01-07', clock: '14:38', title: 'call Dana' },
      { text: 'gọi Tuấn sau 30 phút', day: '2027-01-07', clock: '14:38', title: 'gọi Tuấn' },
      { text: 'sau 2 tiếng', day: '2027-01-07', clock: '16:08', title: '' },
      { text: 'sau 3 ngày', day: '2027-01-10', title: '' },
      { text: 'sau 2 tuần', day: '2027-01-21', title: '' },
      { text: 'sau 1 tháng', day: '2027-02-07', title: '' },
      { text: 'gọi Dana sau 5h chiều mai', day: '2027-01-08', clock: '17:00', title: 'gọi Dana' },
      { text: 'gọi Dana sau 5 giờ chiều mai', day: '2027-01-08', clock: '17:00', title: 'gọi Dana' },
      { text: 'remind me in 45 minutes', day: '2027-01-07', clock: '14:53', title: 'remind me' },
      { text: 'sau 90 phút gọi Dana', day: '2027-01-07', clock: '15:38', title: 'gọi Dana' },
      { text: 'gặp Dana sau 3 tiếng', day: '2027-01-07', clock: '17:08', title: 'gặp Dana' },
      { text: 'xét nghiệm sau 5 ngày', day: '2027-01-12', title: 'xét nghiệm' },
      { text: 'hẹn Dana sau 3 tuần', day: '2027-01-28', title: 'hẹn Dana' },
      { text: 'check sau 2 tháng', day: '2027-03-07', title: 'check' },
    ],
  ],
  [
    'reads native clock parts across an English word boundary',
    [
      {
        text: 'họp Q2 launch 2h-4h chiều thứ 3',
        day: '2027-01-12',
        clock: '14:00',
        minutes: 120,
        title: 'họp Q2 launch',
      },
      {
        text: 'brainstorm cho launch 2h-4h chiều thứ 3',
        day: '2027-01-12',
        clock: '14:00',
        minutes: 120,
        title: 'brainstorm cho launch',
      },
      {
        text: 'họp weekly sync với team design 3h chều mai',
        day: '2027-01-08',
        clock: '15:00',
        title: 'họp sync với team design',
      },
      { text: 'plan release 1h-3h chiều mai', day: '2027-01-08', clock: '13:00', minutes: 120, title: 'plan release' },
      { text: 'review design 3h chều thứ 7', day: '2027-01-09', clock: '15:00', title: 'review design' },
      { text: 'launch 2h-4h chều mai', day: '2027-01-08', clock: '14:00', minutes: 120, title: 'launch' },
      {
        text: 'workshop branding 1h-2h chiều thứ 4',
        day: '2027-01-13',
        clock: '13:00',
        minutes: 60,
        title: 'workshop branding',
      },
      { text: 'demo cho customer 2h chều ngày mai', day: '2027-01-08', clock: '14:00', title: 'demo cho customer' },
      {
        text: 'họp sprint planning 3h-5h chiều thứ 6',
        day: '2027-01-08',
        clock: '15:00',
        minutes: 120,
        title: 'họp sprint planning',
      },
      { text: 'readout roadmap 4h chiều ngày mai', day: '2027-01-08', clock: '16:00', title: 'readout roadmap' },
      {
        text: 'gặp Dana after launch 1h-4h chều thứ 7',
        day: '2027-01-09',
        clock: '13:00',
        minutes: 180,
        title: 'gặp Dana after launch',
      },
      { text: 'budget sync 2h chều thứ 2', day: '2027-01-11', clock: '14:00', title: 'budget sync' },
    ],
  ],
  [
    'requires the mother meaning of ma',
    [
      { text: 'đi đám ma bố anh Hải', day: null, ids: [] },
      { text: 'xem phim ma với Thu', day: null, ids: ['thu'] },
      { text: 'chơi ma sói với team', day: null, ids: [] },
      { text: 'goi cho ma toi nay', day: '2027-01-07', ids: ['me'] },
      { text: 'an com voi ma chu nhat', day: '2027-01-10', ids: ['me'] },
      { text: 'gặp má tối nay', day: '2027-01-07', ids: ['me'] },
      { text: 'watch a ghost movie with Dana', day: null, ids: ['dana'] },
      { text: 'call my mom tomorrow', day: '2027-01-08', ids: ['mom'] },
      { text: 'đọc truyện ma với Dana tối mai', day: '2027-01-08', ids: ['dana'] },
      { text: 'đi viếng đám ma ông bạn', day: null, ids: [] },
      { text: 'xem ma sói với Dana', day: null, ids: ['dana'] },
      { text: 'tham ma sang mai', day: '2027-01-08', ids: ['me'] },
      { text: 'an com voi ma toi mai', day: '2027-01-08', ids: ['me'] },
      { text: 'đưa má về nhà mai', day: '2027-01-08', ids: ['me'] },
      { text: 'meet Mom Saturday', day: '2027-01-09', ids: ['mom'] },
    ],
  ],
  [
    'names the day part expressed by a question frame',
    [
      { text: 'before lunch', day: '2027-01-07', part: 'morning', rest: '', queryOnly: true },
      { text: 'before work tomorrow', day: '2027-01-08', part: 'morning', rest: '', queryOnly: true },
      { text: 'after lunch', day: '2027-01-07', part: 'afternoon', rest: '', queryOnly: true },
      { text: 'after work Friday', day: '2027-01-08', part: 'evening', rest: '', queryOnly: true },
      { text: 'after dinner tomorrow', day: '2027-01-08', part: 'evening', rest: '', queryOnly: true },
      { text: 'trước bữa trưa', day: '2027-01-07', part: 'morning', rest: '', queryOnly: true },
      { text: 'sau bữa trưa mai', day: '2027-01-08', part: 'afternoon', rest: '', queryOnly: true },
      { text: 'sau giờ làm mai', day: '2027-01-08', part: 'evening', rest: '', queryOnly: true },
      { text: 'cuối giờ chiều mai', day: '2027-01-08', part: 'afternoon', rest: '', queryOnly: true },
      {
        text: 'could we chat before lunch Friday',
        day: '2027-01-08',
        part: 'morning',
        rest: 'could we chat',
        queryOnly: true,
      },
      { text: 'Monday after lunch', day: '2027-01-11', part: 'afternoon', rest: '', queryOnly: true },
      { text: 'is next Tuesday after work okay', day: '2027-01-12', part: 'evening', rest: 'is okay', queryOnly: true },
      { text: 'mai trước giờ làm', day: '2027-01-08', part: 'morning', rest: '', queryOnly: true },
      { text: 'thứ 3 sau bữa trưa', day: '2027-01-12', part: 'afternoon', rest: '', queryOnly: true },
      { text: 'ngày mai sau bữa tối', day: '2027-01-08', part: 'evening', rest: '', queryOnly: true },
    ],
  ],
  [
    'keeps ordinal, deadline, move and new-year context',
    [
      { text: 'pay rent on the first', day: '2027-02-01', title: 'pay rent' },
      { text: 'review on the fifteenth at 3pm', day: '2027-01-15', clock: '15:00', title: 'review' },
      { text: 'pay rent on the twenty first of February', day: '2027-02-21', title: 'pay rent' },
      { text: 'review on the first floor', day: null, title: 'review on the first floor' },
      { text: 'pay rent on the first in the morning', day: '2027-02-01', part: 'morning', title: 'pay rent' },
      { text: 'review on the twenty-first of February 2028', day: '2028-02-21', title: 'review' },
      { text: 'interview the first candidate', day: null, title: 'interview the first candidate' },
      { text: 'send Dana the deck by end of day', day: null, clock: '17:00', title: 'send Dana the deck' },
      { text: 'prepone the review to Friday at 4pm', day: '2027-01-08', clock: '16:00', title: 'prepone the review' },
      { text: 'shift the review to tomorrow at 10am', day: '2027-01-08', clock: '10:00', title: 'shift the review' },
      {
        text: 'bring forward the review to Monday at 9am',
        day: '2027-01-11',
        clock: '09:00',
        title: 'bring forward the review',
      },
      { text: 'đi chúc tết ông bà mùng 2', day: '2027-02-07' },
      { text: 'thăm ông bà đầu năm mùng 3', day: '2027-02-08' },
      { text: 'họp mùng 4 tháng giêng', day: '2027-02-09' },
      { text: 'file invoice on the seventh of March', day: '2027-03-07', title: 'file invoice' },
      { text: 'take notes on the first floor tomorrow', day: '2027-01-08', title: 'take notes on the first floor' },
      { text: 'email Priya by end of day tomorrow', day: '2027-01-08', clock: '17:00', title: 'email Priya' },
      { text: 'prepone checkup to tomorrow at 4pm', day: '2027-01-08', clock: '16:00', title: 'prepone checkup' },
      { text: 'shift call to Friday noon', day: '2027-01-08', clock: '12:00', title: 'shift call' },
      {
        text: 'bring forward the demo to this Saturday at 9am',
        day: '2027-01-09',
        clock: '09:00',
        title: 'bring forward the demo',
      },
      { text: 'lì xì đầu năm mùng 5', day: '2027-02-10' },
    ],
  ],
]

for (const [rule, examples] of rules) {
  it.each(examples)(`${rule}: $text`, (example) => {
    const typed = [...new Set([example.text, bare(example.text), bare(example.text).toLowerCase()])]
    for (const text of typed) checkExample(text, example)
  })
}
function checkExample(text: string, example: Example) {
  const options = { ...input, back: example.back }
  const question = readWhen(text, options)
  expect([question.from, question.to], text).toEqual([example.day, example.to ?? example.day])
  if ('part' in example) expect(question.part, text).toBe(example.part)
  if ('rest' in example) expect(bare(question.rest).toLowerCase(), text).toBe(bare(example.rest!).toLowerCase())
  if (example.clock) expect(question.start && hhmm(question.start), text).toBe(example.clock)
  if (example.minutes) expect(question.minutes, text).toBe(example.minutes)
  if (example.to || (example.part && !example.clock)) expect(question.start, text).toBeNull()
  if (example.queryOnly) return
  const meeting = readSentence(text, options)
  if (example.day && !example.to) expect(isoDate(meeting.start), text).toBe(example.meetingDay ?? example.day)
  if (example.at || example.clock) expect(hhmm(meeting.start), text).toBe(example.at ?? example.clock)
  if (example.minutes) expect(meeting.minutes, text).toBe(example.minutes)
  if ('title' in example) expect(bare(meeting.title).toLowerCase(), text).toBe(bare(example.title!).toLowerCase())
  if ('place' in example) expect(meeting.place, text).toBe(example.place)
  if (example.ids) {
    expect(meeting.attendeeIds, text).toEqual(example.ids)
    expect(readPeople(text, options).ids, text).toEqual(example.ids)
  }
}

it('clips qualified frames and takes their first free slot', () => {
  const busy = [{ start: new Date(2027, 0, 8, 16), end: new Date(2027, 0, 8, 16, 30) }]
  const windows = [{ start: new Date(2027, 0, 8, 17), end: new Date(2027, 0, 8, 18), kind: 'best' }]
  const meeting = readSentence('call late afternoon tomorrow', { ...input, busy, windows })
  expect(hhmm(meeting.start)).toBe('16:30')
  const clipped = readSentence('call early morning tomorrow', { ...input, waking: [10, 22] })
  expect([isoDate(clipped.start), hhmm(clipped.start)]).toEqual(['2027-01-08', '10:00'])
})

it('retains the four meanings explicitly left alone', () => {
  expect(hhmm(readSentence('call before noon tomorrow', input).start)).toBe('12:00')
  expect(isoDate(readSentence('họp trước thứ 6', input).start)).toBe('2027-01-08')
  expect(readSentence('dinner at TGI Fridays tomorrow', input).place).toBe('TGI Fridays')
  expect(readSentence('ask Dana about his time tomorrow', input).title).toBe('ask Dana about his time')
})
