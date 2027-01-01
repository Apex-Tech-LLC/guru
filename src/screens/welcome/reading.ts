import type { AppData } from '../../types'
import type { MorningWay } from '../../pwa/mornings'
import { parseIsoDate } from '../../engine/dates'
import { formatOf } from '../../lib/format'
import { countKinds, morningTitle, type ThirtyDays } from '../../services/thirtyDays'
import { dayReading } from '../../reading/day'

const word = { best: 'Best', good: 'Good', careful: 'Careful' }
export function morningReading(data: AppData, now: Date) {
  const own = data.profile.sampleBirth ? { ...data, profile: { ...data.profile, birth: undefined } } : data
  const day = dayReading(own, now, now)
  return { day, title: day.kind ? `Today is a ${day.kind.toLowerCase()} for you` : 'Today', hour: day.next ? `${word[day.next.kind]} ${day.next.when}.` : null, note: morningTitle(day) }
}

export function welcomeMorningReading(data: AppData, way: MorningWay, ready: ThirtyDays) {
  const wake = parseIsoDate(ready.first, 0); wake.setMinutes(Math.round(data.settings.waking[0] * 60))
  const also = countKinds(ready, data.settings.morning.kinds.filter(k => k !== 'brief'))
  return {
    intro: way === 'calendar' ? 'GURU puts 30 mornings into your calendar, each with your best hour.' : way === 'browser' ? `One short note each morning. Your browser picks the time. Before ${formatOf(data.settings).time(wake)} it makes no sound.` : 'One short note each morning, from your GURU server.',
    also: also ? `Also in it: ${also}.` : null,
  }
}
