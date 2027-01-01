import { calendarFile, googleLink, type CalendarItem } from '../services/calendarOut'
import { commit, getData } from '../state/store'
import { toast } from '../parts'
import { isIos } from './device'
import { openSheet } from './sheet'
import { tell } from './tell'

let pending: CalendarItem | null = null
function send(item: CalendarItem, app: 'google' | 'file'): void {
  if (app === 'google') {
    // With noopener the answer is null even when the tab has opened, so it says nothing.
    window.open(googleLink(item), '_blank', 'noopener,noreferrer')
    toast('Google Calendar is open. Save the event there. Google reminds you the way you set it there.')
  } else {
    void calendarFile([item], 'guru-event').then(result => {
      if (result === 'shared' || result === 'downloaded') toast(isIos() ? 'Saved to Files? Open it there to add the event.' : 'Calendar file ready. Open it to add the event.')
      else if (result === 'failed') toast('The calendar file could not be saved. Try again.')
    })
  }
}
export function addTo(item: CalendarItem): void {
  const app = getData().settings.calendarApp
  if (app === 'ask') { pending = item; openSheet('calendar-app', null, { add: '1' }) }
  else send(item, app)
}
export function chooseCalendar(app: 'google' | 'file', add = false): void {
  const result = commit(data => { data.settings.calendarApp = app })
  if (!result.ok) { tell(result, ''); return }
  const item = add ? pending : null
  pending = null
  if (item) send(item, app)
}
