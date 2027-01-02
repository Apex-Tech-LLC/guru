import { expect, it } from 'vitest'
import { readSentence, wordOwners } from '../../../src/engine/sentence'
import { hhmm, isoDate } from '../../../src/engine/dates'
import { lines, truthInput, namePeople } from './lines'

it('reads 5,000 independently composed English and Vietnamese meeting forms', () => {
  let seed = 0x51e17
  const pick = <T>(values: T[]): T => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return values[Math.floor((seed / 4294967296) * values.length)]
  }
  const allPeople = {
    ...truthInput,
    people: [...truthInput.people, ...namePeople.filter((person) => person.id !== 'dana')],
  }
  const bare = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').replace(/[đĐ]/g, 'd')
  const enDays = [
    ['tomorrow', '2027-01-08'],
    ['Friday', '2027-01-08'],
    ['next Monday', '2027-01-11'],
    ['20 January', '2027-01-20'],
    ['2027-02-03', '2027-02-03'],
    ['on 13/1', '2027-01-13'],
    ['the 20th of March', '2027-03-20'],
    ['Jan. 15', '2027-01-15'],
    ['Mon 1/11', '2027-01-11'],
    ['5th of next month', '2027-02-05'],
    ['a week from tomorrow', '2027-01-15'],
    ['every other Friday', '2027-01-08'],
    ['every two weeks on Friday', '2027-01-08'],
  ]
  const viDays = [
    ['ngày mai', '2027-01-08'],
    ['thứ sáu', '2027-01-08'],
    ['thứ hai tuần sau', '2027-01-11'],
    ['ngày 20 tháng 1', '2027-01-20'],
    ['T2', '2027-01-11'],
    ['ngày 12/1', '2027-01-12'],
    ['thứ 3 ngày 12/1', '2027-01-12'],
    ['thứ 6 này', '2027-01-08'],
    ['ngày 5 tháng sau', '2027-02-05'],
    ['thứ hai tới', '2027-01-11'],
    ['thứ sáu hàng tuần', '2027-01-08'],
  ]
  const errors: string[] = [],
    distinct = new Set<string>()
  for (let n = 0; n < 5000; n++) {
    const vi = n % 2 === 0
    const title = pick(
      vi
        ? ['Họp ngân sách', 'Giai đoạn 2', 'Xem "thứ hai"', 'Bản 2.0', 'Họp "tháng 3"']
        : ['Phase 2 review', 'March launch', 'Top 5 ideas', 'Version 2.0', 'Review "Friday at 5"', 'Q1 review'],
    )
    const people = pick([
      ['Dana', 'dana'],
      ['Minh Tran', 'minh'],
      ['Linh', 'linh'],
      ['Priya and Alex', 'priya,alex'],
      ['Dana Whitfield', 'dana'],
      ['May', 'may'],
      ['Tuấn', 'tuan'],
      ['Thắng', 'thang'],
      ['Mai', 'mai'],
      ['Bill', 'bill'],
      ['June', 'june'],
      ['Sơn', 'son'],
      ['My', 'my'],
      ['An', 'an'],
      ['Mẹ', 'me'],
      ['Sang', 'sang'],
      ['Thu', 'thu'],
      ['Art', 'art'],
      ['Grace', 'grace'],
      ['Long', 'long'],
      ['Vân', 'van'],
    ])
    const name = vi ? people[0].replace(' and ', ' và ') : people[0]
    const [day, date] = pick(vi ? viDays : enDays)
    const [hour, time] = pick(
      vi
        ? [
            ['lúc 14h30', '14:30'],
            ['lúc 9h', '09:00'],
            ['lúc 15 giờ', '15:00'],
            ['lúc 10 giờ rưỡi', '10:30'],
            ['lúc ba giờ chiều', '15:00'],
            ['lúc 8g30', '08:30'],
            ['lúc 9 giờ kém 15 sáng', '08:45'],
            ['khoảng 14h', '14:00'],
          ]
        : [
            ['at 3pm', '15:00'],
            ['at 09:15', '09:15'],
            ['at 14:30', '14:30'],
            ['at 10am', '10:00'],
            ['at 9h30', '09:30'],
            ['at ten', '10:00'],
            ['at ten thirty', '10:30'],
            ['at 1500', '15:00'],
            ['at 8a-9a', '08:00'],
            ['at 10:30a', '10:30'],
            ['from 9am', '09:00'],
          ],
    )
    const [length, minutes] = pick(
      vi
        ? [
            ['45 phút', '45'],
            ['2 tiếng', '120'],
            ['30 phút', '30'],
            ['30p', '30'],
            ['1 tiếng rưỡi', '90'],
          ]
        : [
            ['for 45 min', '45'],
            ['for 2 hours', '120'],
            ['30min', '30'],
            ['1h15', '75'],
          ],
    )
    const [location, place] = pick(
      vi
        ? [
            ['ở Google', 'Google'],
            ['tại Phở 24', 'Phở 24'],
            ['ở văn phòng', 'văn phòng'],
          ]
        : [
            ['at Uchi', 'Uchi'],
            ['in the office', 'the office'],
            ['in room 204', 'room 204'],
            ['at Mountain View', 'Mountain View'],
          ],
    )
    const withName = (vi ? 'với ' : 'with ') + name
    let line = pick([
      [title, withName, day, hour, length, location],
      [day, hour, title, location, withName, length],
      [title, location, length, withName, day, hour],
      [title, hour, day, length, withName, location],
      [length, title, withName, location, day, hour],
    ]).join(' ')
    if (vi && n % 4 === 0) line = bare(line)
    const expectedTitle = vi && n % 4 === 0 ? bare(title) : title
    const expectedPlace = vi && n % 4 === 0 ? bare(place) : place
    distinct.add(line)
    const result = readSentence(line, allPeople)
    const actual = {
      title: result.title,
      people: result.attendeeIds,
      date: isoDate(result.start),
      time: hhmm(result.start),
      minutes: result.minutes,
      place: result.place,
      unknown: result.unknown,
    }
    const expected = {
      title: expectedTitle,
      people: people[1].split(','),
      date,
      time,
      minutes: Number(minutes),
      place: expectedPlace,
      unknown: [],
    }
    if (JSON.stringify(actual) !== JSON.stringify(expected)) {
      errors.push(line + '\n' + JSON.stringify(actual) + '\n' + JSON.stringify(expected))
      continue
    }

    const owned = wordOwners(line, allPeople)
    // The token ledger must account for every non-space character in the original.
    expect(
      owned
        .map((t) => t.text)
        .join('')
        .replace(/\s/gu, ''),
      line,
    ).toBe(line.replace(/\s/gu, ''))
    for (const token of owned) {
      expect(line.slice(token.from, token.to), line).toBe(token.text)
      if (token.owner === 'title') expect(result.title.toLowerCase(), line).toContain(token.text.toLowerCase())
    }
  }
  expect(distinct.size).toBeGreaterThan(4000)
  expect(errors.slice(0, 20), errors.slice(0, 20).join('\n')).toEqual([])
}, 120000)

it('keeps inferred hours within the meaning of the activity', () => {
  for (const [line, , , day, time] of lines) {
    if (time !== '-') continue
    const r = readSentence(line, truthInput),
      hour = r.start.getHours() + r.start.getMinutes() / 60
    expect(isoDate(r.start), line).toBe(day)
    const t = line.toLowerCase()
    if (/dinner|supper|ăn tối/u.test(t)) expect(hour, line).toBeGreaterThanOrEqual(18)
    else if (/breakfast|ăn sáng/u.test(t)) expect(hour, line).toBeLessThan(10)
    else if (/lunch|ăn trưa/u.test(t) && !/after|before/.test(t)) {
      expect(hour, line).toBeGreaterThanOrEqual(11.5)
      expect(hour + 0.5, line).toBeLessThanOrEqual(14)
    } else if (/morning|sáng/u.test(t)) expect(hour + 0.5, line).toBeLessThanOrEqual(12)
    else if (/afternoon|chiều/u.test(t)) {
      expect(hour, line).toBeGreaterThanOrEqual(12)
      expect(hour + 0.5, line).toBeLessThanOrEqual(17)
    }
  }
})

it('reads 2,000 lines in under the generous CI budget', () => {
  const started = performance.now()
  for (let n = 0; n < 2000; n++) readSentence(lines[n % lines.length][0], truthInput)
  expect((performance.now() - started) / 2000).toBeLessThan(20)
})

it('keeps ordinary Vietnamese titles through five orders, with marks removed and in mixed lines', () => {
  const titles = ['tư vấn', 'thu tiền', 'thu hồ sơ', 'bàn giao', 'sang tên xe', 'sang nhượng', 'mua nam châm', 'tập bay', 'hải sản', 'hài lòng', 'hẹn hò', 'chiếu phim', 'thang máy', 'tháng lương', 'tuần tra', 'sầu riêng', 'đền bù', 'mai mối', 'ba mẹ', 'năm mới', 'tối ưu', 'tâm linh', 'đầu tư', 'cá nhân', 'môi cười', 'kem flan',
    'đám cưới', 'thử áo', 'thử váy', 'thử giày', 'bà tôi', 'ba tôi', 'hai mẹ con', 'hai bố con', 'cả nhà', 'thu nhập', 'thủ tục', 'sáng tạo', 'thưởng thức', 'ngay lập tức', 'ngày công', 'tăng ca', 'ban ngày', 'buổi đầu tiên', 'cuối cùng', 'đầu bếp', 'đầu gối', 'giữa đường', 'mới mua', 'bữa cơm', 'một mình', 'mỗi người', 'ba lô', 'bảy màu', 'chín chắn', 'tám chuyện', 'thang bộ', 'tối đa', 'sau cùng', 'trước mặt']
  const bare = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/[đĐ]/g, 'd')
  const orders = [[0, 1, 2, 3, 4, 5], [2, 3, 0, 5, 1, 4], [0, 5, 4, 1, 2, 3], [0, 3, 2, 4, 1, 5], [4, 0, 1, 5, 2, 3]]
  const errors: string[] = []
  for (const title of titles) for (const order of orders) for (const variant of [0, 1, 2]) {
    const pieces = [title, variant === 2 ? 'with Dana' : 'với Dana', 'thứ 6', 'lúc 14h30', '45 phút', 'ở bệnh viện Bình Minh']
    const typed = order.map(i => pieces[i]).join(' '), line = variant ? bare(typed) : typed
    const r = readSentence(line, truthInput)
    const got = [r.title, r.attendeeIds.join(','), isoDate(r.start), hhmm(r.start), r.minutes, r.place]
    const want = [variant ? bare(title) : title, 'dana', '2027-01-08', '14:30', 45, variant ? 'benh vien Binh Minh' : 'bệnh viện Bình Minh']
    if (JSON.stringify(got) !== JSON.stringify(want)) errors.push(line + '\n' + JSON.stringify({ got, want }))
  }
  expect(errors.slice(0, 10), errors.slice(0, 10).join('\n')).toEqual([])
})
