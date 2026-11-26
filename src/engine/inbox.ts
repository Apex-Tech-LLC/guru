// The holding box: notes GURU writes while you are away (morning brief,
// a check-in after a meeting, birthdays, people going cold). New items are
// added once per day each; reading one never deletes it.
import type { AppData, InboxItem } from '../types'
import { addDays, hhmm, isoDate } from './dates'
import { birthdayWhen, daysSinceContact, daysToBirthday, isGoingCold } from './people'
import { herePlace, myChart } from './profile'
import { QUALITY_LABEL, dayWindows, readDay } from './timing'

export function refreshInbox(data: AppData, now = new Date()): InboxItem[] {
  const today = isoDate(now)
  const have = new Set(data.inbox.map((i) => i.id))
  const add: InboxItem[] = []
  const push = (item: Omit<InboxItem, 'read' | 'at'> & { at?: string }) => {
    if (have.has(item.id)) return
    add.push({ at: item.at ?? now.toISOString(), read: false, ...item })
  }

  const chart = myChart(data.profile)
  if (chart) {
    const day = readDay(chart, now)
    const w = dayWindows(chart, now, herePlace(data.profile), data.settings.readingStyle)
    const firstMeeting = data.meetings
      .filter((m) => m.start.slice(0, 10) === today || isoDate(new Date(m.start)) === today)
      .sort((a, b) => a.start.localeCompare(b.start))[0]
    const meetText = firstMeeting ? ` First up: ${firstMeeting.title} at ${hhmm(new Date(firstMeeting.start))}.` : ''
    const at = new Date(now)
    at.setHours(6, 30, 0, 0)
    push({
      id: `brief-${today}`,
      at: (at < now ? at : now).toISOString(),
      kind: 'Morning brief',
      text: `${QUALITY_LABEL[day.quality]}.${w.best ? ` Your best hour is ${w.best.label}.` : ''}${meetText}`,
      actions: [
        { label: 'Read the brief', message: 'Give me my morning brief' },
        { label: 'Open Today', link: '#/today' },
      ],
    })
  }

  // A check-in for yesterday's meetings with no pulse yet.
  const yesterday = isoDate(addDays(now, -1))
  const met = data.meetings.filter((m) => isoDate(new Date(m.start)) === yesterday)
  const pulsed = data.pulses.some((p) => p.date === yesterday)
  if (met.length && !pulsed) {
    const m = met[0]
    push({
      id: `checkin-${yesterday}`,
      kind: 'Check-in',
      text: `How did "${m.title}" go yesterday? One tap helps GURU learn.`,
      actions: [{ label: 'Tell GURU', message: `How did ${m.title} go?` }],
    })
  }

  for (const p of data.people) {
    const n = daysToBirthday(p, now)
    if (n !== null && n <= 7) {
      push({
        id: `bday-${p.id}-${now.getFullYear()}`,
        kind: 'Birthday',
        text: `${p.name.split(' ')[0]}'s birthday is ${birthdayWhen(n)}.`,
        actions: [
          { label: 'Open', link: `#/people/${p.id}` },
          { label: 'Ideas', message: `What should I do for ${p.name.split(' ')[0]}'s birthday?` },
        ],
      })
    }
    if (isGoingCold(p, now) && p.circle !== 'everyone') {
      const days = daysSinceContact(p, now)
      push({
        id: `cold-${p.id}-${today.slice(0, 7)}`,
        kind: 'Going cold',
        text: `You have not been in touch with ${p.name.split(' ')[0]} for ${days} days.`,
        actions: [{ label: 'Reach out', message: `Help me reach out to ${p.name.split(' ')[0]}` }],
      })
    }
  }
  return add
}

export function unreadCount(items: InboxItem[]): number {
  return items.filter((i) => !i.read).length
}
