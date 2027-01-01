import { calendarFile, googleLink, type CalendarItem } from '../services/calendarOut'
import { commit, getData } from '../state/store'
import { toast } from '../parts'
import { openSheet } from './sheet'
import { tell } from './tell'

let pending: CalendarItem | null = null
function send(item: CalendarItem, app: 'google' | 'file'): void {
  if (app === 'google') {
    const opened = window.open(googleLink(item), '_blank', 'noopener,noreferrer')
    // noopener may return null even when the new tab opened.
    void opened
    toast('Google Calendar is open. Save the event there. Google reminds you the way you set it there.')
  } else {
    void calendarFile([item], 'guru-event').then(result => {
      if (result === 'shared' || result === 'downloaded') toast('Calendar file ready. Open it to add the event.')
      else if (result === 'failed') toast('The calendar file could not be saved. Try again.')
    })
  }
}
export function addTo(item: CalendarItem): void {
  const app = getData().settings.calendarApp
  if (app === 'ask') { pending = item; openSheet('calendar-app') }
  else send(item, app)
}
export function chooseCalendar(app: 'google' | 'file'): void {
  const result = commit(data => { data.settings.calendarApp = app })
  if (!result.ok) { tell(result, ''); return }
  const item = pending
  pending = null
  if (item) send(item, app)
}
export function forgetCalendarItem(): void { pending = null }
