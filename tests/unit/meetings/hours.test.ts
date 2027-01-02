// What takes place has its own hours and its own length: a table of lines in both languages, and the choice of an hour among good parts.
import { describe, expect, it } from 'vitest'
import { hhmm, isoDate } from '../../../src/engine/dates'
import { readSentence, type SentenceInput } from '../../../src/engine/sentence'
import { truthInput } from './lines'

const day = (d: Date): string => `${isoDate(d)} ${hhmm(d)}`
// line, title, the day and hour it is read to (nothing good is known), the length when the reader is told that an hour is usual
const TABLE: [string, string, string, number][] = [
  ["Lunch with Linh tomorrow", "Lunch", "2027-01-08 11:30", 60],
  ["Breakfast with Alex on Saturday", "Breakfast", "2027-01-09 09:00", 60],
  ["Brunch with Mom on Sunday", "Brunch", "2027-01-10 10:00", 60],
  ["Dinner with Mom on Sunday", "Dinner", "2027-01-10 18:00", 60],
  ["Supper with Linh on Saturday", "Supper", "2027-01-09 18:00", 60],
  ["Drinks with Linh tomorrow", "Drinks", "2027-01-08 18:00", 60],
  ["Party on Saturday", "Party", "2027-01-09 18:00", 60],
  ["Concert with Linh on Saturday", "Concert", "2027-01-09 18:00", 60],
  ["Movie with Linh tomorrow", "Movie", "2027-01-08 18:00", 60],
  ["Theatre with Mom on Sunday", "Theatre", "2027-01-10 18:00", 60],
  ["Cinema with Linh on Sunday", "Cinema", "2027-01-10 18:00", 60],
  ["Show with Linh on Saturday", "Show", "2027-01-09 18:00", 60],
  ["Standup tomorrow", "Standup", "2027-01-08 09:00", 60],
  ["Afternoon tea with Mom on Saturday", "Afternoon tea", "2027-01-09 13:00", 60],
  ["Lunch meeting tomorrow", "Lunch meeting", "2027-01-08 11:30", 60],
  ["Dinner date on Saturday", "Dinner date", "2027-01-09 18:00", 60],
  ["Birthday party on Saturday", "Birthday party", "2027-01-09 18:00", 60],
  ["Party planning call tomorrow", "Party planning call", "2027-01-08 09:00", 60],
  ["Dinner menu review tomorrow", "Dinner menu review", "2027-01-08 09:00", 60],
  ["Concert tickets tomorrow", "Concert tickets", "2027-01-08 09:00", 60],
  ["Show Dana the slides tomorrow", "Show Dana the slides", "2027-01-08 09:00", 60],
  ["Show me the numbers tomorrow", "Show me the numbers", "2027-01-08 09:00", 60],
  ["Lunch menu review on Monday", "Lunch menu review", "2027-01-11 09:00", 60],
  ["Drinks budget review on Monday", "Drinks budget review", "2027-01-11 09:00", 60],
  ["Movie night on Friday", "Movie night", "2027-01-08 18:00", 60],
  ["Call before lunch tomorrow", "Call before lunch", "2027-01-08 09:00", 60],
  ["Call after dinner tomorrow", "Call after dinner", "2027-01-08 09:00", 60],
  ["Call after work tomorrow", "Call after work", "2027-01-08 17:00", 60],
  ["Call this evening", "Call", "2027-01-07 18:00", 60],
  ["Call tomorrow morning", "Call", "2027-01-08 09:00", 60],
  ["Coffee with Linh tomorrow", "Coffee", "2027-01-08 09:00", 60],
  ["Lunch with Tom tomorrow", "Lunch with Tom", "2027-01-08 11:30", 60],
  ["Lunch at 1 tomorrow", "Lunch", "2027-01-08 13:00", 60],
  ["Dinner at 8 tomorrow", "Dinner", "2027-01-08 20:00", 60],
  ["Lunch for 45 minutes tomorrow", "Lunch", "2027-01-08 11:30", 45],
  ["Dinner for 2 hours on Saturday", "Dinner", "2027-01-09 18:00", 120],
  ["Lunch at noon on Friday", "Lunch", "2027-01-08 12:00", 60],
  ["Dinner 7 on Friday", "Dinner", "2027-01-08 19:00", 60],
  ["Breakfast at 8 tomorrow", "Breakfast", "2027-01-08 08:00", 60],
  ["Standup at 9 tomorrow", "Standup", "2027-01-08 09:00", 60],
  ["Drinks at 9 on Friday", "Drinks", "2027-01-08 21:00", 60],
  ["Party at 10 on Saturday", "Party", "2027-01-09 22:00", 60],
  ["Movie at 8 tomorrow", "Movie", "2027-01-08 20:00", 60],
  ["Concert at 7:30 on Saturday", "Concert", "2027-01-09 19:30", 60],
  ["Lunch today", "Lunch", "2027-01-07 11:30", 60],
  ["Dinner today", "Dinner", "2027-01-07 18:00", 60],
  ["Breakfast today", "Breakfast", "2027-01-07 07:00", 60],
  ["Drinks today", "Drinks", "2027-01-07 18:00", 60],
  ["ăn trưa với Linh ngày mai", "ăn trưa", "2027-01-08 11:30", 60],
  ["cơm trưa với Mom ngày mai", "cơm trưa", "2027-01-08 11:30", 60],
  ["bữa trưa với Linh ngày mai", "bữa trưa", "2027-01-08 11:30", 60],
  ["ăn sáng với Alex thứ bảy", "ăn sáng", "2027-01-09 09:00", 60],
  ["bữa sáng với Alex ngày mai", "bữa sáng", "2027-01-08 09:00", 60],
  ["ăn tối với Linh ngày mai", "ăn tối", "2027-01-08 18:00", 60],
  ["cơm tối với Mom chủ nhật", "cơm tối", "2027-01-10 18:00", 60],
  ["bữa tối với Linh ngày mai", "bữa tối", "2027-01-08 18:00", 60],
  ["nhậu với Linh ngày mai", "nhậu", "2027-01-08 18:00", 60],
  ["tiệc thứ bảy", "tiệc", "2027-01-09 18:00", 60],
  ["xem phim với Linh ngày mai", "xem phim", "2027-01-08 18:00", 60],
  ["hòa nhạc với Linh thứ bảy", "hòa nhạc", "2027-01-09 18:00", 60],
  ["an trua voi Linh ngay mai", "an trua", "2027-01-08 11:30", 60],
  ["com tối voi Mom chu nhat", "com tối", "2027-01-10 18:00", 60],
  ["bua toi voi Linh ngay mai", "bua toi", "2027-01-08 18:00", 60],
  ["nhau voi Linh ngay mai", "nhau", "2027-01-08 18:00", 60],
  ["xem phim voi Linh ngay mai", "xem phim", "2027-01-08 18:00", 60],
  ["hoa nhac voi Linh thu bay", "hoa nhac", "2027-01-09 18:00", 60],
  ["họp sáng mai", "họp", "2027-01-08 09:00", 60],
  ["gặp Linh tối mai", "gặp Linh", "2027-01-08 18:00", 60],
  ["Lunch with Linh for 30 minutes tomorrow", "Lunch", "2027-01-08 11:30", 30],
]

describe('a table of lines: the hour, the length and the title', () => {
  it('holds more than sixty lines, in both languages', () => {
    expect(TABLE.length).toBeGreaterThanOrEqual(60)
    expect(TABLE.filter(row => /[ăâêôơưđạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/.test(row[0])).length).toBeGreaterThan(10)
  })
  for (const [line, title, start, minutes] of TABLE) it(`${line}: ${title}, ${start}, ${minutes} minutes`, () => {
    const read = readSentence(line, { ...truthInput, minutes: 60 })
    expect([read.title, day(read.start), read.minutes]).toEqual([title, start, minutes])
    // Without the usual length a line takes half an hour, unless it says how long.
    expect(readSentence(line, truthInput).minutes).toBe(read.said.minutes ? minutes : 30)
  })
})

const at = (h: number, m = 0, d = 8): Date => new Date(2027, 0, d, h, m)
const windows = (...list: [number, number, 'best' | 'good' | 'careful', number?][]): SentenceInput['windows'] =>
  list.map(([from, to, kind, d = 8]) => ({ start: at(Math.floor(from), (from % 1) * 60, d), end: at(Math.floor(to), (to % 1) * 60, d), kind }))
const read = (line: string, input: Partial<SentenceInput>) => readSentence(line, { ...truthInput, ...input })

describe('a line without an hour takes the best good part that holds the meeting', () => {
  it('takes the best before the good one, and the earlier of two', () => {
    expect(hhmm(read('Call tomorrow', { windows: windows([9, 10, 'good'], [15, 16, 'best'], [11, 12, 'best']) }).start)).toBe('11:00')
    expect(hhmm(read('Call tomorrow', { windows: windows([14, 15, 'good'], [10, 11, 'good']) }).start)).toBe('10:00')
  })
  it('cuts a part at the hours of the activity', () => {
    expect(hhmm(read('Lunch tomorrow', { windows: windows([10, 13, 'best']) }).start)).toBe('11:30')
    expect(hhmm(read('Lunch tomorrow', { windows: windows([13, 17, 'best']) }).start)).toBe('13:00')
    // Half an hour has to be left inside lunch: from 1:45 pm only 15 minutes are.
    expect(hhmm(read('Lunch tomorrow', { windows: windows([13.75, 17, 'best']) }).start)).toBe('11:30')
  })
  it('cuts a part at a meeting and at now, and the whole meeting has to be free from its start', () => {
    const busy = [{ start: at(10, 15), end: at(11, 30) }]
    // The part from 10:00 to 10:15 is too short; the one from 11:30 is not.
    expect(hhmm(read('Call tomorrow', { windows: windows([10, 12, 'best']), busy }).start)).toBe('11:30')
    expect(hhmm(read('Call tomorrow', { windows: windows([10, 12, 'best']), busy: [{ start: at(10, 30), end: at(11, 30) }] }).start)).toBe('10:00')
    // From 10:00 an hour is not free, so the meeting of an hour goes to the next part.
    expect(hhmm(read('Call tomorrow', { windows: windows([10, 11, 'best'], [14, 15, 'good']), busy: [{ start: at(10, 30), end: at(11, 30) }], minutes: 60 }).start)).toBe('14:00')
    expect(hhmm(read('Call today', { windows: windows([13, 16, 'good', 7]) }).start)).toBe('14:10')
  })
  it('wants half of a long meeting in the part: 30 of 120 minutes are no part', () => {
    const only = windows([10, 10.5, 'best'], [13, 15, 'good'])
    expect(hhmm(read('Block 2 hours for the report tomorrow', { windows: only, minutes: 120 }).start)).toBe('13:00')
    expect(hhmm(read('Call tomorrow', { windows: only }).start)).toBe('10:00')
  })
  it('lets the end run past the part', () => {
    expect(hhmm(read('Lunch tomorrow', { windows: windows([13, 14, 'good']), minutes: 60 }).start)).toBe('13:00')
    expect(hhmm(read('Lunch with Linh tomorrow', { windows: windows([13, 13.5, 'good']), minutes: 90 }).start)).toBe('11:30')
  })
  it('takes an ordinary hour when nothing is good, and keeps away from a slow one first', () => {
    const slow = windows([9, 11, 'careful'])
    expect(hhmm(read('Call tomorrow', { windows: slow }).start)).toBe('11:00')
    expect(hhmm(read('Lunch on Saturday', { windows: windows([11, 13.2, 'careful', 9]) }).start)).toBe('13:15')
    // Work hours are all slow: the rest of the waking hours is free of it. When nothing is, a slow hour is taken.
    expect(hhmm(read('Call tomorrow', { windows: windows([9, 17, 'careful']) }).start)).toBe('07:00')
    expect(hhmm(read('Call tomorrow', { windows: windows([7, 22, 'careful']) }).start)).toBe('09:00')
  })
  it('keeps at least half an hour of the hours of the activity after the start of an ordinary hour', () => {
    expect(hhmm(read('Lunch on Saturday', { windows: windows([11.5, 13.4, 'careful', 9]) }).start)).toBe('13:25')
    // From 1:40 pm only 20 minutes of lunch are left: a slow hour is better than that.
    expect(hhmm(read('Lunch on Saturday', { windows: windows([11.5, 13.6, 'careful', 9]) }).start)).toBe('11:30')
  })
  it('stays as it was without good windows', () => {
    expect(hhmm(read('Call tomorrow', {}).start)).toBe('09:00')
    expect(hhmm(read('Lunch tomorrow', {}).start)).toBe('11:30')
  })
})
