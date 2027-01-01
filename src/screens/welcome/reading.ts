import type { AppData } from '../../types'
import { dayReading } from '../../reading/day'

const word = { best: 'Best', good: 'Good', careful: 'Careful' }
export function morningReading(data: AppData, now: Date) {
  const own = data.profile.sampleBirth ? { ...data, profile: { ...data.profile, birth: undefined } } : data
  const day = dayReading(own, now, now)
  return { day, title: day.kind ? `Today is a ${day.kind.toLowerCase()} for you` : 'Today', hour: day.next ? `${word[day.next.kind]} ${day.next.when}.` : null, note: day.next ? `${day.kind ? day.kind + '. ' : ''}${word[day.next.kind]} ${day.next.when}` : day.kind ?? 'Today' }
}
