import { readFileSync } from 'node:fs'
import { readSentence, readWhen, readPeople } from '../../../src/engine/sentence'
import { hhmm, isoDate } from '../../../src/engine/dates'
import type { SentenceInput } from '../../../src/engine/sentence'
process.env.TZ = 'America/Los_Angeles'

export const truthInput: SentenceInput = {
  now: new Date(2027, 0, 7, 14, 8),
  people: [
    ['dana', 'Dana Whitfield'],
    ['minh', 'Minh Tran'],
    ['priya', 'Priya Natarajan'],
    ['alex', 'Alex Romero'],
    ['linh', 'Linh Pham'],
    ['mom', 'Mom'],
    ['will', 'Will Chen'],
    ['may', 'May Lee'],
  ].map(([id, name]) => ({ id, name })),
  dayFirst: false,
  waking: [7, 22],
  workHours: [9, 17],
  workdays: [1, 2, 3, 4, 5],
}
export const lines: [string, string, string, string, string, string, string, string, string][] = [
  ['Dinner at 8', 'Dinner', '-', '2027-01-07', '20:00', '30', '-', '-', '-'],
  ["Table for 4 at Luigi's on Saturday at 8", 'Table for 4', '-', '2027-01-09', '20:00', '30', "Luigi's", '-', 'day'],
  ['Movie night Friday 8', 'Movie night', '-', '2027-01-08', '20:00', '30', '-', '-', 'day'],
  ['Gym 6', 'Gym 6', '-', '2027-01-07', '-', '30', '-', '-', '-'],
  ['Gym tomorrow at 6', 'Gym', '-', '2027-01-08', '18:00', '30', '-', '-', 'day'],
  ['Breakfast with Linh Saturday at 9', 'Breakfast', 'linh', '2027-01-09', '09:00', '30', '-', '-', 'day'],
  ['Dentist Monday 8:30', 'Dentist', '-', '2027-01-11', '08:30', '30', '-', '-', 'day'],
  ['Flight to Boston 14 Jan 6:45am', 'Flight to Boston', '-', '2027-01-14', '06:45', '30', '-', '-', 'day'],
  ['Pick up the kids at 3', 'Pick up the kids', '-', '2027-01-07', '15:00', '30', '-', '-', '-'],
  [
    'Pick up Linh from the airport tomorrow at 11:30',
    'Pick up Linh from the airport',
    'linh',
    '2027-01-08',
    '11:30',
    '30',
    '-',
    '-',
    'day',
  ],
  ['Zoom with Priya 10am PT tomorrow', 'Zoom', 'priya', '2027-01-08', '10:00', '30', '-', '-', 'day'],
  ['Call Dana back', 'Call Dana back', 'dana', '2027-01-07', '-', '30', '-', '-', '-'],
  ['Call Dana after lunch', 'Call Dana after lunch', 'dana', '2027-01-07', '-', '30', '-', '-', '-'],
  ['Dana 3pm', 'Dana', 'dana', '2027-01-07', '15:00', '30', '-', '-', '-'],
  [
    'Dana and Minh, tomorrow, 4pm, contract',
    'Dana and Minh, contract',
    'dana,minh',
    '2027-01-08',
    '16:00',
    '30',
    '-',
    '-',
    'day',
  ],
  ['Lunch w/ Priya tmrw 12:30', 'Lunch', 'priya', '2027-01-08', '12:30', '30', '-', '-', 'day'],
  ['Lunch with Linh & Alex Sunday 1pm', 'Lunch', 'linh,alex', '2027-01-10', '13:00', '30', '-', '-', 'day'],
  ['Catch up with Alex next week', 'Catch up', 'alex', '2027-01-11', '-', '30', '-', '-', '-'],
  ['Catch up with Alex next Tuesday at 10', 'Catch up', 'alex', '2027-01-12', '10:00', '30', '-', '-', 'day'],
  [
    'Meeting about the March launch on Friday at 2',
    'Meeting about the March launch',
    '-',
    '2027-01-08',
    '14:00',
    '30',
    '-',
    '-',
    'day',
  ],
  ['March planning with Dana Monday at 11', 'March planning', 'dana', '2027-01-11', '11:00', '30', '-', '-', 'day'],
  ['Mar planning', 'Mar planning', '-', '2027-01-07', '-', '30', '-', '-', '-'],
  ['Sunday brunch with Mom at 11', 'brunch', 'mom', '2027-01-10', '11:00', '30', '-', '-', 'day'],
  ['Sun 10 walk', 'walk', '-', '2027-01-10', '10:00', '30', '-', '-', 'day'],
  ['Board meeting 2027-02-03 9:00', 'Board meeting', '-', '2027-02-03', '09:00', '30', '-', '-', 'day'],
  ['Board meeting Feb 3rd, 9-11am', 'Board meeting', '-', '2027-02-03', '09:00', '120', '-', '-', 'day'],
  ['Board meeting 3 February 2027 from 9 to 11', 'Board meeting', '-', '2027-02-03', '09:00', '120', '-', '-', 'day'],
  [
    'Sign the lease with the landlord on Wed 20 Jan at 5pm',
    'Sign the lease with the landlord',
    '-',
    '2027-01-20',
    '17:00',
    '30',
    '-',
    '-',
    'day',
  ],
  ['Yoga every Tuesday and Thursday at 7', 'Yoga', '-', '2027-01-12', '07:00', '30', '-', '-', 'day,repeats'],
  ['Piano lesson every week on Monday at 4', 'Piano lesson', '-', '2027-01-11', '16:00', '30', '-', '-', 'day,repeats'],
  ['Daily standup 9:15', 'Daily standup', '-', '2027-01-08', '09:15', '30', '-', '-', 'repeats'],
  ['Doctor in the morning', 'Doctor', '-', '2027-01-08', '-', '30', '-', '-', '-'],
  ['Doctor tomorrow morning', 'Doctor', '-', '2027-01-08', '-', '30', '-', '-', 'day'],
  ['Doctor appointment tonight at 7', 'Doctor appointment', '-', '2027-01-07', '19:00', '30', '-', '-', 'day'],
  [
    'Interview at Google on Monday at 10 in Mountain View',
    'Interview in Mountain View',
    '-',
    '2027-01-11',
    '10:00',
    '30',
    'Google',
    '-',
    'day',
  ],
  [
    'Interview for the design role Tuesday 3 to 4pm',
    'Interview for the design role',
    '-',
    '2027-01-12',
    '15:00',
    '60',
    '-',
    '-',
    'day',
  ],
  [
    'Send Minh the numbers by noon tomorrow',
    'Send Minh the numbers',
    'minh',
    '2027-01-08',
    '12:00',
    '30',
    '-',
    '-',
    'day',
  ],
  ['1:1 with Dana Thursday 3pm', '1:1', 'dana', '2027-01-07', '15:00', '30', '-', '-', 'day'],
  ['One to one with Dana', 'One to one', 'dana', '2027-01-07', '-', '30', '-', '-', '-'],
  ["Dana's review Friday 11", "Dana's review", '-', '2027-01-08', '11:00', '30', '-', '-', 'day'],
  ["Review Dana's plan Friday 11", "Review Dana's plan", '-', '2027-01-08', '11:00', '30', '-', '-', 'day'],
  [
    'Meet with Anna Maria Lopez and Dana on Jan 12 at 9',
    'Meet with Anna Maria Lopez',
    'dana',
    '2027-01-12',
    '09:00',
    '30',
    '-',
    'Anna Maria Lopez',
    'day',
  ],
  ['Meet Anna at 4', 'Meet Anna', '-', '2027-01-07', '16:00', '30', '-', 'Anna', '-'],
  ['Coffee with Will on Friday 9am', 'Coffee', 'will', '2027-01-08', '09:00', '30', '-', '-', 'day'],
  ['Will Chen at 4pm', 'Will Chen', 'will', '2027-01-07', '16:00', '30', '-', '-', '-'],
  ['Will call Dana at 5', 'Will call Dana', 'dana', '2027-01-07', '17:00', '30', '-', '-', '-'],
  ['May at 2', 'May', 'may', '2027-01-08', '14:00', '30', '-', '-', '-'],
  ['Lunch with May in May', 'Lunch', 'may', '2027-05-03', '-', '30', '-', '-', '-'],
  ['Meeting in room 204 at 10 tomorrow', 'Meeting', '-', '2027-01-08', '10:00', '30', 'room 204', '-', 'day'],
  ['Meeting at 10 in room 204 tomorrow', 'Meeting', '-', '2027-01-08', '10:00', '30', 'room 204', '-', 'day'],
  ['Kickoff 11/01 at 14:00', 'Kickoff', '-', '2027-11-01', '14:00', '30', '-', '-', 'day'],
  ['Kickoff on 13/1 at 14:00', 'Kickoff', '-', '2027-01-13', '14:00', '30', '-', '-', 'day'],
  ['Kickoff 1/13 2pm', 'Kickoff', '-', '2027-01-13', '14:00', '30', '-', '-', 'day'],
  [
    'Trip to Đà Lạt with Linh 20-25 January',
    'Trip to Đà Lạt 20-25 January',
    'linh',
    '2027-01-20',
    '-',
    '30',
    '-',
    '-',
    'day',
  ],
  ['Conference 20 to 22 January', 'Conference 20 to 22 January', '-', '2027-01-20', '-', '30', '-', '-', 'day'],
  ['Vacation from 1 Feb to 7 Feb', 'Vacation from 1 Feb to 7 Feb', '-', '2027-02-01', '-', '30', '-', '-', 'day'],
  ['Ăn trưa với Linh ngày mai', 'Ăn trưa', 'linh', '2027-01-08', '-', '30', '-', '-', 'day'],
  ['Meeting Minh 2h', 'Meeting Minh', 'minh', '2027-01-07', '-', '120', '-', '-', '-'],
  ['Meeting Minh 14h', 'Meeting Minh', 'minh', '2027-01-08', '14:00', '30', '-', '-', '-'],
  ['Meeting with Minh for 2h tomorrow at 9', 'Meeting', 'minh', '2027-01-08', '09:00', '120', '-', '-', 'day'],
  ['Workshop tomorrow 9-5', 'Workshop', '-', '2027-01-08', '09:00', '480', '-', '-', 'day'],
  ['Workshop tomorrow 9 to 5', 'Workshop', '-', '2027-01-08', '09:00', '480', '-', '-', 'day'],
  ['Workshop tomorrow 9am till 5pm', 'Workshop', '-', '2027-01-08', '09:00', '480', '-', '-', 'day'],
  ['Two hour workshop with Priya on Monday at 1', 'workshop', 'priya', '2027-01-11', '13:00', '120', '-', '-', 'day'],
  ['90 min workshop with Priya Monday 1pm', 'workshop', 'priya', '2027-01-11', '13:00', '90', '-', '-', 'day'],
  ['Review 45m Dana fri 2', 'Review Dana', 'dana', '2027-01-08', '14:00', '45', '-', '-', 'day'],
  ['Call Linh in 2 hours', 'Call Linh', 'linh', '2027-01-07', '16:08', '30', '-', '-', 'day'],
  ['Call Linh in 20 minutes', 'Call Linh', 'linh', '2027-01-07', '14:28', '30', '-', '-', 'day'],
  ['Call Linh in an hour', 'Call Linh', 'linh', '2027-01-07', '15:08', '30', '-', '-', 'day'],
  ['Call Linh now', 'Call Linh', 'linh', '2027-01-07', '14:08', '30', '-', '-', 'day'],
  ['Lunch', 'Lunch', '-', '2027-01-08', '-', '30', '-', '-', '-'],
  ['at 5', '-', '-', '2027-01-07', '17:00', '30', '-', '-', '-'],
  ['5pm', '-', '-', '2027-01-07', '17:00', '30', '-', '-', '-'],
  ['tomorrow', '-', '-', '2027-01-08', '-', '30', '-', '-', 'day'],
  ['next month', '-', '-', '2027-02-01', '-', '30', '-', '-', '-'],
  ['end of the month', '-', '-', '2027-01-31', '-', '30', '-', '-', 'day'],
  ['Payroll on the last day of the month', 'Payroll', '-', '2027-01-31', '-', '30', '-', '-', 'day'],
  ['Birthday of Linh 19 July', 'Birthday of Linh', 'linh', '2027-07-19', '-', '30', '-', '-', 'day'],
  [
    "New Year's Eve dinner with Mom 31 December 7pm",
    "New Year's Eve dinner",
    'mom',
    '2027-12-31',
    '19:00',
    '30',
    '-',
    '-',
    'day',
  ],
  ['Christmas dinner 25 Dec 6pm', 'Christmas dinner', '-', '2027-12-25', '18:00', '30', '-', '-', 'day'],
  ['Tết with family 6 February', 'Tết with family', '-', '2027-02-06', '-', '30', '-', '-', 'day'],
  ['"Meet at 5" rehearsal Friday 6pm', '"Meet at 5" rehearsal', '-', '2027-01-08', '18:00', '30', '-', '-', 'day'],
  ['Movie "Friday" with Alex on Saturday 8pm', 'Movie "Friday"', 'alex', '2027-01-09', '20:00', '30', '-', '-', 'day'],
  ['Read "The 7 Habits" at 9pm', 'Read "The 7 Habits"', '-', '2027-01-07', '21:00', '30', '-', '-', '-'],
  [
    'Visit 221B Baker Street at 2 tomorrow',
    'Visit 221B Baker Street',
    '-',
    '2027-01-08',
    '14:00',
    '30',
    '-',
    '-',
    'day',
  ],
  ['Meeting at 5 Hanover Square at 3pm', 'Meeting', '-', '2027-01-07', '15:00', '30', '5 Hanover Square', '-', '-'],
  ['Phở 24 with Linh 12:30', 'Phở 24', 'linh', '2027-01-08', '12:30', '30', '-', '-', '-'],
  ['Version 2.0 launch Monday 10', 'Version 2.0 launch', '-', '2027-01-11', '10:00', '30', '-', '-', 'day'],
  ['Q1 review Jan 14 10-11:30', 'Q1 review', '-', '2027-01-14', '10:00', '90', '-', '-', 'day'],
  ['Top 5 ideas with Dana Friday 1', 'Top 5 ideas', 'dana', '2027-01-08', '13:00', '30', '-', '-', 'day'],
  ['Room 5 check at 4', 'Room 5 check', '-', '2027-01-07', '16:00', '30', '-', '-', '-'],
  ['Team of 12 dinner Friday 7', 'Team of 12 dinner', '-', '2027-01-08', '19:00', '30', '-', '-', 'day'],
  ['Bus 42 at 8:15 tomorrow', 'Bus 42', '-', '2027-01-08', '08:15', '30', '-', '-', 'day'],
  [
    'Dinner with Linh, Alex, and Minh at Uchi Friday 7:30',
    'Dinner',
    'linh,alex,minh',
    '2027-01-08',
    '19:30',
    '30',
    'Uchi',
    '-',
    'day',
  ],
  [
    'Meet my sister Hoa at the station at 6',
    'Meet my sister Hoa',
    '-',
    '2027-01-07',
    '18:00',
    '30',
    'the station',
    '-',
    '-',
  ],
  ["Meet Dana's boss Friday at 2", "Meet Dana's boss", '-', '2027-01-08', '14:00', '30', '-', '-', 'day'],
  ['Ask Priya for the report Monday', 'Ask Priya for the report', 'priya', '2027-01-11', '-', '30', '-', '-', 'day'],
  ['Ask for the report', 'Ask for the report', '-', '2027-01-07', '-', '30', '-', '-', '-'],
  ['Email Dana re: budget 4pm', 'Email Dana re: budget', 'dana', '2027-01-07', '16:00', '30', '-', '-', '-'],
  ['Talk to HR on Monday at 9', 'Talk to HR', '-', '2027-01-11', '09:00', '30', '-', '-', 'day'],
  ['Talk with IT about the VPN', 'Talk with IT about the VPN', '-', '2027-01-07', '-', '30', '-', '-', '-'],
  ['Pay rent 1 Feb', 'Pay rent', '-', '2027-02-01', '-', '30', '-', '-', 'day'],
  ['Pay rent on the 1st', 'Pay rent', '-', '2027-02-01', '-', '30', '-', '-', 'day'],
  ['Renew passport by March', 'Renew passport', '-', '2027-03-01', '-', '30', '-', '-', '-'],
  ['Renew passport before 15 March', 'Renew passport', '-', '2027-03-15', '-', '30', '-', '-', 'day'],
  ['Until when is the shop open', 'Until when is the shop open', '-', '2027-01-07', '-', '30', '-', '-', '-'],
  [
    'Meeting tomorrow at noon with Dana at the office about rates for 45 minutes',
    'Meeting about rates',
    'dana',
    '2027-01-08',
    '12:00',
    '45',
    'the office',
    '-',
    'day',
  ],
  ['lunch w dana fri noon', 'lunch', 'dana', '2027-01-08', '12:00', '30', '-', '-', 'day'],
  ['dr appt 1/20 930am', 'dr appt', '-', '2027-01-20', '09:30', '30', '-', '-', 'day'],
  ['call w priya mon 930', 'call', 'priya', '2027-01-11', '09:30', '30', '-', '-', 'day'],
  ['call w priya mon 9.30', 'call', 'priya', '2027-01-11', '09:30', '30', '-', '-', 'day'],
  ['coffee 10.30 tomorrow with linh', 'coffee', 'linh', '2027-01-08', '10:30', '30', '-', '-', 'day'],
  ['coffee at 10.30am with linh', 'coffee', 'linh', '2027-01-08', '10:30', '30', '-', '-', '-'],
  ['Dinner 8', 'Dinner', '-', '2027-01-07', '20:00', '30', '-', '-', '-'],
  ['Dana 3', 'Dana', 'dana', '2027-01-07', '15:00', '30', '-', '-', '-'],
  ['Lunch 12 tomorrow with Alex', 'Lunch', 'alex', '2027-01-08', '12:00', '30', '-', '-', 'day'],
  ['Discuss phase 2 tomorrow', 'Discuss phase 2', '-', '2027-01-08', '-', '30', '-', '-', 'day'],
  ['Run 5 km Saturday 8', 'Run 5 km', '-', '2027-01-09', '08:00', '30', '-', '-', 'day'],
  ['Friday 5 km run with Alex at 7', '5 km run', 'alex', '2027-01-08', '07:00', '30', '-', '-', 'day'],
  ['Call 555-123-4567 tomorrow at 9', 'Call 555-123-4567', '-', '2027-01-08', '09:00', '30', '-', '-', 'day'],
  ['Pay $300 to Priya Monday', 'Pay $300 to Priya', 'priya', '2027-01-11', '-', '30', '-', '-', 'day'],
  ['Lunch @ Uchi 12:30 w/ Dana', 'Lunch', 'dana', '2027-01-08', '12:30', '30', 'Uchi', '-', '-'],
  ['Call with Dana on Zoom tomorrow 3pm', 'Call', 'dana', '2027-01-08', '15:00', '30', 'Zoom', '-', 'day'],
  [
    'Call with Alex tomorrow 3pm https://meet.example.com/abc-10-20',
    'Call',
    'alex',
    '2027-01-08',
    '15:00',
    '30',
    'https://meet.example.com/abc-10-20',
    '-',
    'day',
  ],
  [
    'Talk to Priya in person Friday 10',
    'Talk to Priya in person',
    'priya',
    '2027-01-08',
    '10:00',
    '30',
    '-',
    '-',
    'day',
  ],
  ['Call Kim 9am ET Friday', 'Call Kim', '-', '2027-01-08', '06:00', '30', '-', 'Kim', 'day'],
  ['Demo for Alex 17:00 GMT on 12 January', 'Demo for Alex', 'alex', '2027-01-12', '09:00', '30', '-', '-', 'day'],
  ["Linh's birthday Saturday 7pm", "Linh's birthday", 'linh', '2027-01-09', '19:00', '30', '-', '-', 'day'],
  ['Mondays at 9 team sync', 'team sync', '-', '2027-01-11', '09:00', '30', '-', '-', 'day,repeats'],
  ['Water the plants every day at 8pm', 'Water the plants', '-', '2027-01-07', '20:00', '30', '-', '-', 'repeats'],
  ['Rent due the first Monday of February', 'Rent due', '-', '2027-02-01', '-', '30', '-', '-', 'day'],
  ['Meet Dana the day after tomorrow at 4', 'Meet Dana', 'dana', '2027-01-09', '16:00', '30', '-', '-', 'day'],
  ['Exam a week from Monday at 9', 'Exam', '-', '2027-01-18', '09:00', '30', '-', '-', 'day'],
  ['Coffee with Linh this weekend', 'Coffee', 'linh', '2027-01-09', '-', '30', '-', '-', '-'],
  ['Drinks after work Friday with Will', 'Drinks after work', 'will', '2027-01-08', '-', '30', '-', '-', 'day'],
  ['Offsite all day Friday', 'Offsite', '-', '2027-01-08', '09:00', '480', '-', '-', 'day'],
  ["Dentist at 3 o'clock on Tuesday", 'Dentist', '-', '2027-01-12', '15:00', '30', '-', '-', 'day'],
  ['Meeting Dana 11 to 2 Monday', 'Meeting Dana', 'dana', '2027-01-11', '11:00', '180', '-', '-', 'day'],
  ['Friday 8 meeting with Dana at 3', 'meeting', 'dana', '2027-01-08', '15:00', '30', '-', '-', 'day'],
  ['Lunch with Priya Fri 15', 'Lunch', 'priya', '2027-01-15', '-', '30', '-', '-', 'day'],
  ['Coffee Sat 14 with Linh', 'Coffee', 'linh', '2027-01-09', '14:00', '30', '-', '-', 'day'],
  ['Họp với Minh 3 giờ chiều mai', 'Họp', 'minh', '2027-01-08', '15:00', '30', '-', '-', 'day'],
  ['Họp với Minh lúc 9h30 sáng mai', 'Họp', 'minh', '2027-01-08', '09:30', '30', '-', '-', 'day'],
  ['Cà phê với Linh chủ nhật 9h', 'Cà phê', 'linh', '2027-01-10', '09:00', '30', '-', '-', 'day'],
  ['Ăn tối với Mom tối nay 7 giờ', 'Ăn tối', 'mom', '2027-01-07', '19:00', '30', '-', '-', 'day'],
  ['Khám răng thứ hai 8h30', 'Khám răng', '-', '2027-01-11', '08:30', '30', '-', '-', 'day'],
  ['Họp nhóm thứ ba tuần sau 10h', 'Họp nhóm', '-', '2027-01-12', '10:00', '30', '-', '-', 'day'],
  [
    'Đám cưới Linh ngày 15 tháng 2 lúc 5 giờ chiều',
    'Đám cưới Linh',
    'linh',
    '2027-02-15',
    '17:00',
    '30',
    '-',
    '-',
    'day',
  ],
  ['Đi Đà Lạt ngày 20 tháng 1', 'Đi Đà Lạt', '-', '2027-01-20', '-', '30', '-', '-', 'day'],
  ['Nộp báo cáo trước thứ sáu', 'Nộp báo cáo', '-', '2027-01-08', '-', '30', '-', '-', 'day'],
  ['Ăn sáng với Linh thứ bảy 8h', 'Ăn sáng', 'linh', '2027-01-09', '08:00', '30', '-', '-', 'day'],
  ['Họp ngày 12/1 lúc 14h', 'Họp', '-', '2027-01-12', '14:00', '30', '-', '-', 'day'],
  ['Đi bác sĩ sáng thứ tư', 'Đi bác sĩ', '-', '2027-01-13', '-', '30', '-', '-', 'day'],
  ['Xem phim với Alex tối thứ sáu 8h', 'Xem phim', 'alex', '2027-01-08', '20:00', '30', '-', '-', 'day'],
  ['Trả tiền nhà ngày 1 tháng 2', 'Trả tiền nhà', '-', '2027-02-01', '-', '30', '-', '-', 'day'],
  ['Họp cuối tháng', 'Họp', '-', '2027-01-31', '-', '30', '-', '-', 'day'],
  ['Ăn cơm với mẹ trưa chủ nhật', 'Ăn cơm với mẹ', '-', '2027-01-10', '-', '30', '-', '-', 'day'],
  ['Họp lúc 10 giờ rưỡi sáng thứ sáu', 'Họp', '-', '2027-01-08', '10:30', '30', '-', '-', 'day'],
  ['Họp T2 9h với Dana', 'Họp', 'dana', '2027-01-11', '09:00', '30', '-', '-', 'day'],
  ['hop voi Minh 3h chieu mai', 'hop', 'minh', '2027-01-08', '15:00', '30', '-', '-', 'day'],
  ['Gọi Dana lúc 4 giờ', 'Gọi Dana', 'dana', '2027-01-07', '16:00', '30', '-', '-', '-'],
  ['Gọi Mai lúc 5 giờ', 'Gọi Mai', '-', '2027-01-07', '17:00', '30', '-', 'Mai', '-'],
  ['Gọi Priya 2 tiếng nữa', 'Gọi Priya', 'priya', '2027-01-07', '16:08', '30', '-', '-', 'day'],
  ['Họp nhóm mỗi thứ hai lúc 9h', 'Họp nhóm', '-', '2027-01-11', '09:00', '30', '-', '-', 'day,repeats'],
  ['Chạy bộ mỗi ngày 6h sáng', 'Chạy bộ', '-', '2027-01-08', '06:00', '30', '-', '-', 'repeats'],
  ['Họp tuần sau với Minh', 'Họp', 'minh', '2027-01-11', '-', '30', '-', '-', '-'],
  [
    'Ăn trưa với Linh và Alex ở Phở 24 ngày mai 12h',
    'Ăn trưa',
    'linh,alex',
    '2027-01-08',
    '12:00',
    '30',
    'Phở 24',
    '-',
    'day',
  ],
  ['Họp ở văn phòng sáng mai 9h', 'Họp', '-', '2027-01-08', '09:00', '30', 'văn phòng', '-', 'day'],
  ['Họp với Dana 45 phút chiều mai 2h', 'Họp', 'dana', '2027-01-08', '14:00', '45', '-', '-', 'day'],
  ['Họp 2 tiếng với Minh thứ sáu 1h', 'Họp', 'minh', '2027-01-08', '13:00', '120', '-', '-', 'day'],
  ['Phỏng vấn ở Google thứ ba 2h30 chiều', 'Phỏng vấn', '-', '2027-01-12', '14:30', '30', 'Google', '-', 'day'],
  ['Họp từ 2h đến 4h chiều mai', 'Họp', '-', '2027-01-08', '14:00', '120', '-', '-', 'day'],
]

export const namePeople = [
  ['dana', 'Dana Whitfield'],
  ['an', 'An Nguyễn'],
  ['my', 'My Lê'],
  ['me', 'Mẹ'],
  ['tuan', 'Tuấn Trần'],
  ['thu', 'Thu Hà'],
  ['son', 'Sơn Phạm'],
  ['long', 'Long Vũ'],
  ['mai', 'Mai Hoàng'],
  ['sang', 'Sang Đỗ'],
  ['thang', 'Thắng Bùi'],
  ['van', 'Vân Anh'],
  ['bill', 'Bill Carter'],
  ['art', 'Art Lopez'],
  ['mark', 'Mark Olsen'],
  ['grace', 'Grace Kim'],
  ['june', 'June Park'],
].map(([id, name]) => ({ id, name }))
export const nameInput = { ...truthInput, people: namePeople }

export const thirdLines = `a	bring spare charger w Priya tmrw 830p	bring spare charger	priya	2027-01-08	20:30	30	-	-	day
a	bread dough check with Dana Fri 11am	bread dough check	dana	2027-01-08	11:00	30	-	-	day
a	boardgame rules with Will Chen Jan 16 2pm	boardgame rules	will	2027-01-16	14:00	30	-	-	day
a	mend backpack at home Sunday 9am	mend backpack	-	2027-01-10	09:00	30	home	-	day
a	tea tasting w May Lee on the 18th 4:15p	tea tasting	may	2027-01-18	16:15	30	-	-	day
a	record bird sounds Sat 06:45	record bird sounds	-	2027-01-09	06:45	30	-	-	day
a	lend lens to Alex Romero tomorrow 5pm	lend lens to Alex Romero	alex	2027-01-08	17:00	30	-	-	day
a	crossword with Mom next Monday noon	crossword	mom	2027-01-11	12:00	30	-	-	day
a	return borrowed books Tue 9-1130	return borrowed books	-	2027-01-12	09:00	150	-	-	day
a	pack donation boxes Wed 16:00 for 45 min	pack donation boxes	-	2027-01-13	16:00	45	-	-	day
a	practice knots Thursday 2:30pm	practice knots	-	2027-01-07	14:30	30	-	-	day
a	backup camera cards 25/1/27 at 17:00	backup camera cards	-	2027-01-25	17:00	30	-	-	day
a	call Linh tomorrow 1:30p via Discord	call Linh	linh	2027-01-08	13:30	30	Discord	-	day
a	watch meteor lecture on Teams Jan 30 7pm	watch meteor lecture	-	2027-01-30	19:00	30	Teams	-	day
a	pie crust lesson w Dana 1/20 10a	pie crust lesson	dana	2027-01-20	10:00	30	-	-	day
a	fold laundry with Priya tmrw 15:45	fold laundry	priya	2027-01-08	15:45	30	-	-	day
a	translate recipe w Minh Tran Jan 19 11.00	translate recipe	minh	2027-01-19	11:00	30	-	-	day
a	swap seedlings at the office Friday 12:30	swap seedlings	-	2027-01-08	12:30	30	the office	-	day
a	practice scales with May tomorrow 12:30pm	practice scales	may	2027-01-08	12:30	30	-	-	day
a	name the photo folders mon wed fri 19:00	name the photo folders	-	2027-01-08	19:00	30	-	-	day,repeats
a	write postcards in a fortnight 09:15	write postcards	-	2027-01-21	09:15	30	-	-	day
a	check in w Alex next Friday 930	check in	alex	2027-01-15	09:30	30	-	-	day
a	print route map tomorrow ~930	print route map	-	2027-01-08	09:30	30	-	-	day
a	reserve sewing machine Febuary 9 at 3pm	reserve sewing machine	-	2027-02-09	15:00	30	-	-	day
a	drawing club thrusday 6pm	drawing club	-	2027-01-07	18:00	30	-	-	day
a	collect repaired shoes tommorow 10am	collect repaired shoes	-	2027-01-08	10:00	30	-	-	day
a	label jars w/ Priya tomorrow 4pm !!	label jars	priya	2027-01-08	16:00	30	-	-	day
a	coffee with June on the 15th 14:00	coffee with June	-	2027-01-15	14:00	30	-	June	day
a	plan new shelves w Dana Sat 2:30-3:45p	plan new shelves	dana	2027-01-09	14:30	75	-	-	day
a	sort old coins with Linh next tue 7:15p	sort old coins	linh	2027-01-12	19:15	30	-	-	day
b	dán nhãn hộp với An Nguyễn thứ 6 9h	dán nhãn hộp	an	2027-01-08	09:00	30	-	-	day
b	gấp hạc giấy với Mai Hoàng sáng mốt 8h30	gấp hạc giấy	mai	2027-01-09	08:30	30	-	-	day
b	mot 4h chieu dem sach cho Tuấn Trần	dem sach cho Tuấn Trần	tuan	2027-01-09	16:00	30	-	-	day
b	đổi chậu cây với My Lê trưa mai 12h30	đổi chậu cây	my	2027-01-08	12:30	30	-	-	day
b	thu tien mua hoa voi Thu Ha thu 6 10h	thu tien mua hoa	thu	2027-01-08	10:00	30	-	-	day
b	bàn giao chìa khóa với Dana 3h chiều mai	bàn giao chìa khóa	dana	2027-01-08	15:00	30	-	-	day
b	sang ten xe 11g30 ngay 15.1	sang ten xe	-	2027-01-15	11:30	30	-	-	day
b	gói bánh cùng nhà 7h sáng CN	gói bánh cùng nhà	-	2027-01-10	07:00	30	-	-	day
b	lay khung anh voi Sang Do 9h30mai	lay khung anh	sang	2027-01-08	09:30	30	-	-	day
b	in tài liệu thứ 2 tuần sau nữa lúc 14h	in tài liệu	-	2027-01-18	14:00	30	-	-	day
b	chuyen ke sach voi Long Vu 15-1 16h	chuyen ke sach	long	2027-01-15	16:00	30	-	-	day
b	mua nam cham voi Bill Carter T7 9h	mua nam cham	bill	2027-01-09	09:00	30	-	-	day
b	may tui vai voi Van Anh thu 4 13h	may tui vai	van	2027-01-13	13:00	30	-	-	day
b	chụp ảnh gia đình 8h sáng mùng 2 tết	chụp ảnh gia đình mùng 2 tết	-	2027-02-07	08:00	30	-	-	day
b	đưa Mẹ đi thử kính ngày 22/1 9h	đưa Mẹ đi thử kính	me	2027-01-22	09:00	30	-	-	day
b	đầu tháng 2 chuyển bàn với Dana lúc 10h	chuyển bàn	dana	2027-02-01	10:00	30	-	-	day
b	giua thang sau thu am voi Grace Kim 11h	thu am	grace	2027-02-15	11:00	30	-	-	day
b	chọn vải với Sơn Phạm thứ 3 lúc 14h30	chọn vải	son	2027-01-12	14:30	30	-	-	day
b	gửi áo cho anh Thắng Bùi ngày 18/1 16h	gửi áo cho anh Thắng Bùi	thang	2027-01-18	16:00	30	-	-	day
b	buổi sáng mai 8h xếp tủ sách	xếp tủ sách	-	2027-01-08	08:00	30	-	-	day
b	9 giờ kém 15 sáng thứ 6 tư vấn online	tư vấn online	-	2027-01-08	08:45	30	-	-	day
b	9h sáng mai mua kem flan ở tiệm bánh Hoa Mai	mua kem flan	-	2027-01-08	09:00	30	tiệm bánh Hoa Mai	-	day
b	ôn từ vựng với chị Grace Kim mai 11h	ôn từ vựng	grace	2027-01-08	11:00	30	-	-	day
b	giuong moi giao 3h chieu thu 2	giuong moi giao	-	2027-01-11	15:00	30	-	-	day
b	mỗi tháng ngày 15 lọc ảnh lúc 9h	lọc ảnh	-	2027-01-15	09:00	30	-	-	day,repeats
b	copy thẻ nhớ với Dana 3/4 9h sáng	copy thẻ nhớ	dana	2027-04-03	09:00	30	-	-	day
b	check mic với Bill Carter 19h thứ 2, 4, 6	check mic	bill	2027-01-08	19:00	30	-	-	day,repeats
b	cafe voice với June Park mai 1pm qua Messenger	cafe voice	june	2027-01-08	13:00	30	Messenger	-	day
b	sửa dây đàn 10h sáng mùng 8 tháng 3	sửa dây đàn	-	2027-03-08	10:00	30	-	-	day
b	đem hạt giống đi chùa rằm tháng giêng 8h sáng	đem hạt giống đi chùa rằm tháng giêng	-	2027-02-20	08:00	30	-	-	day`.trim().split('\n').map(row => row.split('\t'))

export const bare = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/[đĐ]/g, 'd')
export const rows = (name: string) => readFileSync(new URL(`./${name}.tsv`, import.meta.url), 'utf8').trim().split(/\r?\n/).map(row => row.split('\t'))
export function sentenceCells(line: string, input: SentenceInput) {
  const r = readSentence(line, input)
  return [r.title || '-', r.attendeeIds.join(',') || '-', isoDate(r.start), r.said.time ? hhmm(r.start) : '-', String(r.minutes), r.place || '-', r.unknown.join(',') || '-', [r.said.day && 'day', r.repeats && 'repeats', r.ambiguous.length && 'ambiguous'].filter(Boolean).join(',') || '-']
}
export function doorInput(world: string): SentenceInput {
  const input = world[0] === 'b' ? nameInput : truthInput
  return { ...input, back: world.includes('<'), people: input.people.map(p=>({...p,role:p.id==='dana'?'boss':undefined})) }
}
export function doorCells(text: string, input: SentenceInput) {
  const w = readWhen(text,input), people = readPeople(text,input)
  let cell = w.from ? w.from === w.to ? w.from : `${w.from}..${w.to}` : w.start ? isoDate(w.start) : '-'
  if (w.start) cell += `T${hhmm(w.start)}`
  if (w.minutes) cell += `+${w.minutes}`
  if (w.part && !w.start && w.from) cell += ' ' + w.part
  return [cell,[...people.ids,...people.unknown.map(n=>'?'+n)].join(',') || '-']
}
