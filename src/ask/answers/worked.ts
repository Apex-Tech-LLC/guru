// Whether the hours that GURU names have held for the user: the record, and what the meetings showed.
import { KNOWN, WORKED } from '../../content/memory'
import { WRITE } from '../../content/say'
import { addDays, isoDate, startOfDay } from '../../engine/dates'
import { record, recap } from '../../reading/recap'
import type { Answer } from '../types'
import { asked } from './asked'
import { daySpan, follow, reply, rowsCard } from './shared'

export const worked: Answer = asked((u, data, now) => {
  const today = isoDate(now), tomorrow = daySpan(isoDate(addDays(startOfDay(now), 1)))
  if (!data.profile.birth) {
    return reply(u, WORKED.needBirthday, [rowsCard({ icon: 'sun', title: KNOWN.addBirthday, to: { href: '#/welcome/1' } })], follow(u, data, now, { intent: 'day' }, { intent: 'help' }))
  }
  const { lines, need } = recap(data, now), hours = u.topic === 'hours'
  const rows = lines.map(line => ({ title: line.text }))
  if (hours) {
    const own = lines.find(line => line.id === 'meeting-hours')
    return reply(u, own ? own.holds ? WORKED.hours : WORKED.hoursNot : WORKED.hoursWait, rows.length ? [rowsCard(...rows)] : need ? [rowsCard({ title: need })] : [],
      follow(u, data, now, { intent: 'worked' }, { intent: 'best-time' }, { intent: 'best-time', when: tomorrow }))
  }
  const rated = data.pulses.some(p => !p.meetingId && p.date === today)
  const more = !rows.length && need ? [{ title: need }, ...rated ? [] : [{ icon: 'check', title: WRITE.rateRow('today'), to: { sheet: 'rate', id: today } }]] : rows
  return reply(u, record(data, now).line, more.length ? [rowsCard(...more)] : [], follow(u, data, now, { intent: 'worked', topic: 'hours' }, { intent: 'help', topic: 'about' }, { intent: 'day', when: tomorrow }))
})
