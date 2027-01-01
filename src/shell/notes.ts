// Which one note stands on top of Today, if any. Pure: the page draws it and does what its button says.
import { daysBetween, parseIsoDate } from '../engine/dates'
import { changesSince } from '../lib/backup'
import { formatOf } from '../lib/format'
import type { InstallState } from '../pwa/install'
import type { AppData } from '../types'

export type NoteKind = 'keep' | 'calendar' | 'backup' | 'install'
export interface HomeNoteInput {
  data: AppData; now: Date
  keep: { title: string; text: string } | null; install: InstallState; device: 'phone' | 'tablet' | 'computer'
  /** The page is today's own, not another day's. */
  today: boolean
  /** The banner "GURU can't save right now." stands. */
  banner: boolean
}
export interface HomeNoteCard {
  kind: NoteKind; title: string; text: string; button: string
  /** What "Not now" writes into `settings.seen`. */
  seen: { key: string; value: string }
}

const TWO_WEEKS = 14
const calendarDay = (value: string): Date => /^\d{4}-\d{2}-\d{2}$/.test(value) ? parseIsoDate(value) : new Date(value)
const since = (value: string | undefined, now: Date): number => value && !Number.isNaN(+calendarDay(value)) ? daysBetween(calendarDay(value), now) : Infinity

export function homeNote({ data, now, keep, install, device, today, banner }: HomeNoteInput): HomeNoteCard | null {
  if (!today || banner) return null
  const { seen, backup } = data.settings, moment = now.toISOString(), opened = since(seen.opened, now), f = formatOf(data.settings)
  const later = opened >= 1 && opened !== Infinity
  const resting = (key: string) => since(seen[key], now) < TWO_WEEKS

  if (keep && later && !resting('home-screen'))
    return { kind: 'keep', ...keep, button: 'Show me how', seen: { key: 'home-screen', value: moment } }

  const file = seen['thirty-days']
  if (file && !data.settings.morning.on && seen['thirty-note'] !== file) {
    const first = since(file, now), end = new Date(calendarDay(file)); end.setDate(end.getDate() + 29)
    if (first >= 25 && first <= 59)
      return { kind: 'calendar', title: 'Your calendar runs out of mornings', text: `The 30 days you added ${first > 29 ? 'ended' : 'end'} on ${f.day(end)}.`, button: 'Add the next 30', seen: { key: 'thirty-note', value: file } }
  }

  const old = backup ? since(backup.at, now) >= 30 : opened >= 14 && opened !== Infinity
  if (old && !data.profile.sampleBirth && data.rev - (backup?.rev ?? 0) >= 10 && !resting('backup-note')) {
    return { kind: 'backup', title: 'Time for a backup', button: 'Save a backup', seen: { key: 'backup-note', value: moment },
      text: backup ? `The last one is from ${f.day(new Date(backup.at))}. ${changesSince(data)}` : `You have not saved one yet. Everything stands only on this ${device}.` }
  }

  if (install === 'available' && later && !seen['home-note'])
    return { kind: 'install', title: device === 'computer' ? 'Open GURU like an app' : 'Put GURU on your home screen', text: device === 'computer' ? 'It gets its own window and works without internet.' : 'It opens like an app and works without internet.', button: 'Install', seen: { key: 'home-note', value: moment } }
  return null
}
